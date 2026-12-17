/**
 * Full-width season growth Gantt view with a single compact toolbar, default
 * recent window (-10d ~ +15d), sticky weather & date header, calm stripe-free
 * stage bars and independently sourced weather tracks.
 */
import { Fragment, useMemo, useState } from 'react'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import type {
  GrowthMonitor,
  GrowthPlot,
  GrowthWeatherSeriesResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { IconInfoOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { colors, label, stageName, type Role } from './monitor.ts'
import { shortDate } from './PlotSummary.tsx'
import {
  buildReferenceLanes,
  resolveIntervalSourceKind,
  sourceKindLocaleKey,
  type IntervalSourceKind,
} from './source-kind.ts'
import { GrowthWeatherTrack } from './GrowthWeatherTrack.tsx'
// Temporarily disabled plot row brushing; re-enable with useGrowthBrush when needed.
// import { useGrowthBrush } from './use-growth-brush.ts'
import analysisCss from './GrowthAnalysis.module.css'
import css from './GrowthViews.module.css'

const DAY_MS = 86_400_000
const RECENT_BACK_DAYS = 10
const RECENT_FORWARD_DAYS = 15
const MIN_LABEL_WIDTH_PCT = 4.5
const PLOT_LANE_HEIGHT = 26
const PLOT_LANE_TOP_OFFSET = 2

type LegendSourceGroup = 'observed' | 'onset' | 'calendar' | 'plan'

function legendGroupOf(kind: IntervalSourceKind): LegendSourceGroup {
  switch (kind) {
    case 'field_observed':
    case 'manual_verified':
      return 'observed'
    case 'onset_confirmed':
      return 'onset'
    case 'annual_plan_reference':
      return 'plan'
    case 'calendar_estimated':
    case 'missing':
      return 'calendar'
  }
}

interface PackedPlotInterval {
  readonly iv: GrowthMonitor['items_by_id'][string]['female']['intervals'][number]
  readonly origIdx: number
  readonly startMs: number
  readonly endMs: number
  readonly lane: number
}

function packPlotIntervals(
  intervals: readonly GrowthMonitor['items_by_id'][string]['female']['intervals'][number][],
  leftMs: number,
  rightMs: number,
): { readonly items: readonly PackedPlotInterval[]; readonly laneCount: number } {
  const visible: { iv: PackedPlotInterval['iv']; origIdx: number; startMs: number; endMs: number }[] = []
  intervals.forEach((iv, origIdx) => {
    const startMs = Date.parse(iv.start)
    const endMs = Date.parse(iv.end)
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= leftMs && startMs <= rightMs) {
      visible.push({ iv, origIdx, startMs, endMs })
    }
  })
  visible.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs || a.origIdx - b.origIdx)

  const laneEnds: number[] = []
  const items: PackedPlotInterval[] = []
  for (const entry of visible) {
    const clippedStart = Math.max(entry.startMs, leftMs)
    const clippedEnd = Math.min(entry.endMs, rightMs)
    let lane = laneEnds.findIndex(endMs => endMs < clippedStart)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(clippedEnd)
    } else {
      laneEnds[lane] = clippedEnd
    }
    items.push({ ...entry, lane })
  }
  return { items, laneCount: Math.max(1, laneEnds.length) }
}

/** Gantt time window mode: rolling recent (-10d ~ +15d), production season, or all records. */
export type GanttRangeMode = 'recent' | 'season' | 'all'

/** Props for {@link GrowthGanttView}. */
export interface GrowthGanttViewProps {
  readonly data: GrowthMonitor
  readonly plots: readonly GrowthPlot[]
  readonly day: string
  readonly role: Role
  readonly t: SceneT
  readonly selectedPlotId: string
  readonly selectedPlotName?: string | undefined
  readonly hoveredPlotId: string | null
  readonly rangeMode: GanttRangeMode
  readonly onRangeModeChange: (mode: GanttRangeMode) => void
  readonly showReference: boolean
  readonly onToggleReference: () => void
  readonly collapsedTowns: ReadonlySet<string>
  readonly onCollapsedTownsChange: (next: ReadonlySet<string>) => void
  readonly showWeather: boolean
  readonly onToggleWeather: () => void
  readonly availableStations: readonly { readonly id: string; readonly name: string }[]
  readonly selectedStationId: string
  readonly onSelectStation: (stationId: string) => void
  readonly weatherSeries?: GrowthWeatherSeriesResult | undefined
  readonly weatherLoading?: boolean | undefined
  readonly weatherError?: string | undefined
  readonly onRetryWeather?: (() => void) | undefined
  readonly onSelectPlot: (plotId: string) => void
  readonly onHoverPlot: (plotId: string | null) => void
  readonly onBrushPlots?: ((ids: readonly string[]) => void) | undefined
}

function buildTicks(leftMs: number, rightMs: number, mode: GanttRangeMode): { label: string; pct: number }[] {
  const span = rightMs - leftMs + DAY_MS
  if (!Number.isFinite(span) || span <= 0) return []
  const count = mode === 'recent' ? 6 : span / DAY_MS > 90 ? 7 : 5
  return Array.from({ length: count }, (_, idx) => {
    const ratio = idx / (count - 1)
    const ms = Math.round(leftMs + (rightMs - leftMs) * ratio)
    const iso = new Date(ms).toISOString().slice(0, 10)
    return { label: shortDate(iso), pct: ((ms - leftMs) / span) * 100 }
  })
}

function segmentClass(kind: IntervalSourceKind): string {
  switch (kind) {
    case 'field_observed':
    case 'manual_verified':
      return `${css.ganttSeg} ${css.ganttSegFieldObserved}`
    case 'onset_confirmed':
      return `${css.ganttSeg} ${css.ganttSegOnsetConfirmed}`
    case 'annual_plan_reference':
      return `${css.ganttSeg} ${css.ganttSegPlanRef}`
    case 'calendar_estimated':
    case 'missing':
      return `${css.ganttSeg} ${css.ganttSegCalendar}`
  }
}

function compactDeparture(t: SceneT, days: number | null | undefined): string {
  if (days === null || days === undefined || !Number.isFinite(days) || days === 0) return ''
  return days < 0
    ? `${t('growth.departureEarly').slice(0, 1)} ${Math.abs(days)}${t('growth.daysUnit')}`
    : `${t('growth.departureLate').slice(0, 1)} ${days}${t('growth.daysUnit')}`
}

/**
 * Render the full-width season growth Gantt defaulting to a rolling recent window
 * (-10d actual ~ +15d forecast) with on-demand weather alignment.
 * @param props - Monitor snapshot, filtered plots, on-demand weather track, and linkage handlers.
 * @returns Full-width growth Gantt workbench stage.
 */
export function GrowthGanttView({
  data,
  plots,
  day,
  role,
  t,
  selectedPlotId,
  selectedPlotName,
  hoveredPlotId,
  rangeMode,
  onRangeModeChange,
  showReference,
  onToggleReference,
  collapsedTowns,
  onCollapsedTownsChange,
  showWeather,
  onToggleWeather,
  availableStations,
  selectedStationId,
  onSelectStation,
  weatherSeries,
  weatherLoading,
  weatherError,
  onRetryWeather,
  onSelectPlot,
  onHoverPlot,
}: GrowthGanttViewProps): ReactNode {
  const [hoverPct, setHoverPct] = useState<number | null>(null)
  const [hoveredLegendGroup, setHoveredLegendGroup] = useState<LegendSourceGroup | null>(null)
  const year = day.slice(0, 4)

  // Temporarily disabled plot row brushing.
  // const brush = useGrowthBrush((ids) => { onBrushPlots?.(ids) })

  const refLanes = useMemo(
    () => buildReferenceLanes(data.annual_plan ?? [], year),
    [data.annual_plan, year],
  )

  const { leftMs, rightMs, spanMs } = useMemo(() => {
    if (rangeMode === 'recent') {
      const centerMs = Date.parse(day)
      const startMs = centerMs - RECENT_BACK_DAYS * DAY_MS
      const endMs = centerMs + RECENT_FORWARD_DAYS * DAY_MS
      return { leftMs: startMs, rightMs: endMs, spanMs: Math.max(DAY_MS, endMs - startMs + DAY_MS) }
    }
    if (rangeMode === 'season') {
      const startMs = Date.parse(`${year}-03-20`)
      const endMs = Date.parse(`${year}-10-20`)
      return { leftMs: startMs, rightMs: endMs, spanMs: Math.max(DAY_MS, endMs - startMs + DAY_MS) }
    }
    let minMs = Date.parse(`${year}-03-20`)
    let maxMs = Date.parse(`${year}-10-20`)
    for (const item of plots) {
      for (const iv of item[role].intervals) {
        const s = Date.parse(iv.start)
        const e = Date.parse(iv.end)
        if (Number.isFinite(s)) minMs = Math.min(minMs, s)
        if (Number.isFinite(e)) maxMs = Math.max(maxMs, e)
      }
    }
    if (showReference) {
      for (const ref of refLanes.items) {
        minMs = Math.min(minMs, ref.startMs)
        maxMs = Math.max(maxMs, ref.endMs)
      }
    }
    return { leftMs: minMs, rightMs: maxMs, spanMs: Math.max(DAY_MS, maxMs - minMs + DAY_MS) }
  }, [day, plots, rangeMode, refLanes.items, role, showReference, year])

  const pct = (ms: number): string => `${Math.max(0, Math.min(100, ((ms - leftMs) / spanMs) * 100))}%`
  const widthNum = (start: number, end: number): number => {
    const clippedStart = Math.max(start, leftMs)
    const clippedEnd = Math.min(end, rightMs)
    return Math.max(0.6, ((clippedEnd - clippedStart + DAY_MS) / spanMs) * 100)
  }
  const ticks = useMemo(() => buildTicks(leftMs, rightMs, rangeMode), [leftMs, rangeMode, rightMs])
  const dayPct = ((Date.parse(day) - leftMs) / spanMs) * 100
  const groups = useMemo(() => [...Map.groupBy(plots, item => item.town)], [plots])

  const toggleTown = (townName: string): void => {
    const next = new Set(collapsedTowns)
    if (next.has(townName)) next.delete(townName)
    else next.add(townName)
    onCollapsedTownsChange(next)
  }

  const allCollapsed = groups.length > 0 && groups.every(([townName]) => collapsedTowns.has(townName))

  const handleTrackMouseMove = (event: MouseEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = ((event.clientX - rect.left) / rect.width) * 100
    setHoverPct(Math.max(0, Math.min(100, ratio)))
  }

  return (
    <section className={css.fullViewStage} aria-label={t('growth.ganttTitle')}>
      <header className={css.ganttToolbar}>
        <div className={css.viewTitleRow}>
          <span className={css.metaPill}>{label(t, role)} · {plots.length}{t('growth.plotsUnit')}</span>
          <span className={css.ganttToolbarDivider} aria-hidden="true" />
          <div className={css.ganttInlineLegend} role="region" aria-label={t('growth.legend')}>
            <span className={css.sourceLegendHeading}>{t('growth.legendStyleLabel')}</span>
            {(
              [
                ['observed', css.sourceSwatchSolid, t('growth.sourceShortObserved'), t('growth.sourceFieldObserved')],
                ['onset', css.sourceSwatchOnset, t('growth.sourceShortOnset'), t('growth.sourceOnsetConfirmed')],
                ['calendar', css.sourceSwatchCalendar, t('growth.sourceShortCalendar'), t('growth.sourceCalendarEstimated')],
                ['plan', css.sourceSwatchPlanRef, t('growth.sourceShortPlan'), t('growth.sourcePlanReference')],
              ] as const
            ).map(([group, swatchClass, shortText, fullTitle]) => (
              <span
                key={group}
                className={hoveredLegendGroup === group ? `${css.sourceLegendItem} ${css.sourceLegendItemActive}` : css.sourceLegendItem}
                title={fullTitle}
                onMouseEnter={() => { setHoveredLegendGroup(group) }}
                onMouseLeave={() => { setHoveredLegendGroup(null) }}
              >
                <i className={swatchClass} aria-hidden="true" />
                <span>{shortText}</span>
              </span>
            ))}
          </div>
          <Tooltip label={t('growth.ganttSharedRefHint')} side="bottom">
            <span className={css.infoTipBtn} tabIndex={0} aria-label={t('growth.ganttSharedRefHint')}>
              <IconInfoOutlineRegular size={14} />
            </span>
          </Tooltip>
        </div>

        <div className={css.viewToolbar}>
          <div className={css.parentToggle} role="group" aria-label={t('growth.ganttRange')}>
            {(
              [
                ['recent', t('growth.ganttRecent')],
                ['season', t('growth.ganttSeason')],
                ['all', t('growth.ganttAll')],
              ] as const
            ).map(([mode, text]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={rangeMode === mode}
                className={rangeMode === mode ? `${css.parentChip} ${css.parentChipActive}` : css.parentChip}
                onClick={() => { onRangeModeChange(mode) }}
              >
                {text}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={showWeather ? `${css.commandBtn} ${css.commandBtnActive}` : css.commandBtn}
            aria-pressed={showWeather}
            onClick={onToggleWeather}
          >
            {t('growth.weatherToggle')}
          </button>

          {refLanes.items.length > 0 && (
            <button
              type="button"
              className={showReference ? `${css.commandBtn} ${css.commandBtnActive}` : css.commandBtn}
              aria-pressed={showReference}
              onClick={onToggleReference}
            >
              {t('growth.ganttShowReference')}
            </button>
          )}

          {groups.length > 1 && (
            <button
              type="button"
              className={css.commandBtn}
              onClick={() => {
                onCollapsedTownsChange(allCollapsed ? new Set() : new Set(groups.map(([name]) => name)))
              }}
            >
              {allCollapsed ? t('growth.ganttExpandAll') : t('growth.ganttCollapseAll')}
            </button>
          )}
        </div>
      </header>

      <div className={css.ganttScrollBody}>
        <div
          className={css.ganttBoard}
          onMouseLeave={() => { setHoverPct(null); onHoverPlot(null) }}
        >
          <div className={css.ganttStickyHead}>
            {showWeather && (
              <div className={analysisCss.trackRow}>
                <div className={analysisCss.trackMeta}>
                  <span>{selectedPlotName || t('growth.weatherToggle')}</span>
                  {!selectedPlotId && (
                    <select
                      className={css.commandBtn}
                      aria-label={t('growth.weatherStation')}
                      disabled={availableStations.length === 0}
                      value={selectedStationId}
                      onChange={(event) => { onSelectStation(event.target.value) }}
                    >
                      {availableStations.length === 0 ? (
                        <option value="">{t('growth.noAssociatedStation')}</option>
                      ) : (
                        availableStations.map(st => <option key={st.id} value={st.id}>{st.name}</option>)
                      )}
                    </select>
                  )}
                  {weatherError && onRetryWeather && (
                    <button type="button" className={css.commandBtn} onClick={onRetryWeather}>
                      {t('growth.analysisRetry')}
                    </button>
                  )}
                </div>
                {weatherLoading && !weatherSeries ? (
                  <p className={analysisCss.notice}>{t('growth.analysisLoading')}</p>
                ) : weatherError && !weatherSeries ? (
                  <p className={analysisCss.notice}>{weatherError}</p>
                ) : (
                  <GrowthWeatherTrack
                    data={weatherSeries}
                    leftMs={leftMs}
                    rightMs={rightMs}
                    dayPct={dayPct}
                    t={t}
                    hoverPct={hoverPct}
                    onHover={setHoverPct}
                  />
                )}
              </div>
            )}

            <div className={css.ganttRulerRow}>
              <span className={css.ganttRulerLabel}>{t('growth.plot')}</span>
              <div className={css.ganttRulerAxis}>
                {ticks.map((tick, index) => (
                  <span
                    key={`${tick.label}-${index}`}
                    className={
                      index === 0
                        ? `${css.ganttTick} ${css.ganttTickStart}`
                        : index === ticks.length - 1
                          ? `${css.ganttTick} ${css.ganttTickEnd}`
                          : css.ganttTick
                    }
                    style={{ left: `${tick.pct}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
                {dayPct >= 0 && dayPct <= 100 && <span className={css.dayLine} style={{ left: `${dayPct}%` }} />}
                {hoverPct !== null && <span className={css.hoverDayLine} style={{ left: `${hoverPct}%` }} />}
              </div>
            </div>

            {showReference && refLanes.items.length > 0 && (
              <div className={css.ganttRefBand}>
                <div className={css.ganttRefMeta}>
                  <span className={css.ganttRefTitle}>{t('growth.normalPeriod')}</span>
                </div>
                <div className={css.ganttRefTracks}>
                  {Array.from({ length: refLanes.laneCount }, (_, laneIdx) => (
                    <div key={laneIdx} className={css.ganttRefLane}>
                      {refLanes.items
                        .filter(entry => entry.lane === laneIdx && entry.endMs >= leftMs && entry.startMs <= rightMs)
                        .map((entry) => {
                          const w = widthNum(entry.startMs, entry.endMs)
                          return (
                            <span
                              key={entry.plan.stage_code}
                              className={css.ganttRefSeg}
                              title={`${entry.plan.stage_name} (${entry.plan.normal_window_label}: ${entry.startIso} ~ ${entry.endIso})`}
                              style={{ left: pct(Math.max(entry.startMs, leftMs)), width: `${w}%` }}
                            >
                              {w >= MIN_LABEL_WIDTH_PCT ? entry.plan.stage_name : ''}
                            </span>
                          )
                        })}
                    </div>
                  ))}
                  {dayPct >= 0 && dayPct <= 100 && <span className={css.dayLine} style={{ left: `${dayPct}%` }} />}
                  {hoverPct !== null && <span className={css.hoverDayLine} style={{ left: `${hoverPct}%` }} />}
                </div>
              </div>
            )}
          </div>

          {groups.map(([townName, rows]) => {
            const collapsed = collapsedTowns.has(townName)
            const totalArea = rows.reduce((sum, item) => sum + (item.area_mu ?? 0), 0)
            return (
              <Fragment key={townName}>
                <button
                  type="button"
                  className={css.ganttGroupHeader}
                  aria-expanded={!collapsed}
                  onClick={() => { toggleTown(townName) }}
                >
                  <span>{collapsed ? '▸' : '▾'} {townName} · {rows.length}{t('growth.plotsUnit')} · {totalArea.toFixed(0)} {t('growth.mu')}</span>
                </button>
                {!collapsed && rows.map((item) => {
                  const line = item[role]
                  const intervals = line.intervals
                  const packed = packPlotIntervals(intervals, leftMs, rightMs)
                  const trackHeight = packed.laneCount * PLOT_LANE_HEIGHT + PLOT_LANE_TOP_OFFSET * 2
                  const depBadge = compactDeparture(t, line.departure_days)
                  const isSelected = item.plot_id === selectedPlotId
                  const isHovered = item.plot_id === hoveredPlotId
                  const rowClass = isSelected
                    ? `${css.ganttRow} ${css.ganttRowSelected}`
                    : isHovered
                      ? `${css.ganttRow} ${css.ganttRowHovered}`
                      : css.ganttRow
                  const metaLine = [
                    item.area_mu === null ? '' : `${item.area_mu}${t('growth.mu')}`,
                    item.variety ?? '',
                  ].filter(Boolean).join(' · ')

                  return (
                    <div
                      key={item.plot_id}
                      data-growth-plot={item.plot_id}
                      className={rowClass}
                      onMouseEnter={() => { onHoverPlot(item.plot_id) }}
                    >
                      <div className={css.ganttPlotCell}>
                        <div className={css.ganttPlotTop}>
                          <button
                            type="button"
                            className={css.ganttPlotBtn}
                            onClick={() => { onSelectPlot(item.plot_id) }}
                          >
                            {item.plot_name}
                          </button>
                          <span className={css.plotCardSignals}>
                            {depBadge && <span className={css.ganttDepPill}>{depBadge}</span>}
                          </span>
                        </div>
                        {metaLine && <div className={css.ganttPlotMeta}>{metaLine}</div>}
                      </div>

                      <div
                        className={css.ganttTrack}
                        style={{ height: `${trackHeight}px` }}
                        onMouseMove={handleTrackMouseMove}
                        onClick={() => { onSelectPlot(item.plot_id) }}
                      >
                        {item.land_status ? (
                          <span className={css.ganttEmptyTrack}>{label(t, item.land_status.land_status)}</span>
                        ) : intervals.length === 0 ? (
                          <span className={css.ganttEmptyTrack}>{t('growth.sourceShortMissing')}</span>
                        ) : (
                          packed.items.map(({ iv, origIdx, startMs, endMs, lane }) => {
                            const w = widthNum(startMs, endMs)
                            const kind = resolveIntervalSourceKind(line, iv, intervals[origIdx + 1])
                            const name = stageName(t, iv.code, data.stages)
                            const sourceLabel = t(sourceKindLocaleKey(kind))
                            const dimmed = hoveredLegendGroup !== null && legendGroupOf(kind) !== hoveredLegendGroup
                            return (
                              <span
                                key={`${iv.code}-${iv.start}-${origIdx}`}
                                data-source={kind}
                                data-dimmed={dimmed ? 'true' : undefined}
                                className={segmentClass(kind)}
                                title={`${name} · ${iv.start} ~ ${iv.end} · ${sourceLabel}`}
                                style={{
                                  left: pct(Math.max(startMs, leftMs)),
                                  top: `${lane * PLOT_LANE_HEIGHT + PLOT_LANE_TOP_OFFSET}px`,
                                  width: `${w}%`,
                                  '--seg-color': colors[iv.code] ?? colors.unknown,
                                } as CSSProperties}
                              >
                                {w >= MIN_LABEL_WIDTH_PCT ? name : ''}
                              </span>
                            )
                          })
                        )}
                        {dayPct >= 0 && dayPct <= 100 && <span className={css.dayLine} style={{ left: `${dayPct}%` }} />}
                        {hoverPct !== null && <span className={css.hoverDayLine} style={{ left: `${hoverPct}%` }} />}
                      </div>
                    </div>
                  )
                })}
              </Fragment>
            )
          })}
        </div>
      </div>
    </section>
  )
}
