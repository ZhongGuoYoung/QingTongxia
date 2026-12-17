/**
 * Parent flowering time matching with paired intervals and manual review.
 *
 * Dates and overlap describe timing only; disaster assessments belong to module 3.
 */
import { Fragment, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import { IconInfoOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { byDiagnosis, colors, label } from './monitor.ts'
import { DiagPill, shortDate } from './PlotSummary.tsx'
// Temporarily disabled plot row brushing; re-enable with useGrowthBrush when needed.
// import { useGrowthBrush } from './use-growth-brush.ts'
import growthCss from './Growth.module.css'
import css from './GrowthViews.module.css'

const DAY_MS = 86_400_000

/** Diagnosis quick-filter state for the flowering analysis view. */
export type FloweringDiagFilter = '' | 'risk' | 'pending' | 'good'
type FloweringSort = 'status' | 'overlap' | 'difference' | 'missing' | 'town'

/** Props for {@link GrowthFloweringView}. */
export interface GrowthFloweringViewProps {
  readonly plots: readonly GrowthPlot[]
  readonly day: string
  readonly t: SceneT
  readonly docked?: boolean | undefined
  readonly diagCounts: { readonly risk: number; readonly pending: number; readonly good: number; readonly missing: number }
  readonly diagFilter: FloweringDiagFilter
  readonly missing: boolean
  readonly selectedPlotId: string
  readonly hoveredPlotId: string | null
  readonly onDiagFilterChange: (next: FloweringDiagFilter) => void
  readonly onMissingChange: (next: boolean) => void
  readonly onSelectPlot: (plotId: string) => void
  readonly onHoverPlot: (plotId: string | null) => void
  readonly onBrushPlots?: ((ids: readonly string[]) => void) | undefined
}

function buildTicks(leftMs: number, rightMs: number): { label: string; pct: number }[] {
  const span = rightMs - leftMs + DAY_MS
  if (!Number.isFinite(span) || span <= 0) return []
  const count = span / DAY_MS > 45 ? 5 : 4
  return Array.from({ length: count }, (_, idx) => {
    const ratio = idx / (count - 1)
    const ms = Math.round(leftMs + (rightMs - leftMs) * ratio)
    const iso = new Date(ms).toISOString().slice(0, 10)
    return { label: shortDate(iso), pct: ((ms - leftMs) / span) * 100 }
  })
}

/**
 * Render the full-width parent flowering time matching.
 * @param props - Filtered flowering plots, timing counters, and linkage callbacks.
 * @returns Full-width flowering analysis stage.
 */
export function GrowthFloweringView({
  plots,
  day,
  t,
  docked = false,
  diagCounts,
  diagFilter,
  missing,
  selectedPlotId,
  hoveredPlotId,
  onDiagFilterChange,
  onMissingChange,
  onSelectPlot,
  onHoverPlot,
}: GrowthFloweringViewProps): ReactNode {
  const [sortBy, setSortBy] = useState<FloweringSort>('status')
  // Temporarily disabled plot row brushing.
  // const brush = useGrowthBrush((ids) => { onBrushPlots?.(ids) })

  const { leftMs, rightMs, spanMs, hasRange } = useMemo(() => {
    let minMs = Infinity
    let maxMs = -Infinity
    for (const item of plots) {
      for (const line of [item.male, item.female]) {
        if (line.window) {
          const s = Date.parse(line.window.start)
          const e = Date.parse(line.window.end)
          if (Number.isFinite(s)) minMs = Math.min(minMs, s)
          if (Number.isFinite(e)) maxMs = Math.max(maxMs, e)
        }
      }
    }
    const valid = Number.isFinite(minMs) && Number.isFinite(maxMs) && maxMs >= minMs
    if (!valid) return { leftMs: 0, rightMs: 0, spanMs: DAY_MS, hasRange: false }
    const padMin = minMs - 2 * DAY_MS
    const padMax = maxMs + 2 * DAY_MS
    return { leftMs: padMin, rightMs: padMax, spanMs: padMax - padMin + DAY_MS, hasRange: true }
  }, [plots])

  const pct = (ms: number): string => `${Math.max(0, Math.min(100, ((ms - leftMs) / spanMs) * 100))}%`
  const widthPct = (start: number, end: number): string => `${Math.max(1.2, ((end - start + DAY_MS) / spanMs) * 100)}%`
  const ticks = useMemo(() => (hasRange ? buildTicks(leftMs, rightMs) : []), [hasRange, leftMs, rightMs])
  const dayPct = hasRange ? ((Date.parse(day) - leftMs) / spanMs) * 100 : -1

  const sorted = useMemo(() => {
    return [...plots].sort((a, b) => {
      if (sortBy === 'overlap') {
        return (a.diagnosis.overlap ?? 999) - (b.diagnosis.overlap ?? 999) || byDiagnosis(a, b)
      }
      if (sortBy === 'difference') {
        return Math.abs(b.diagnosis.difference ?? -1) - Math.abs(a.diagnosis.difference ?? -1) || byDiagnosis(a, b)
      }
      if (sortBy === 'missing') {
        return Number(b.diagnosis.status === 'missing') - Number(a.diagnosis.status === 'missing') || byDiagnosis(a, b)
      }
      if (sortBy === 'town') {
        return a.town.localeCompare(b.town) || byDiagnosis(a, b)
      }
      return byDiagnosis(a, b)
    })
  }, [plots, sortBy])

  const groups = useMemo(() => [...Map.groupBy(sorted, item => item.town)], [sorted])

  return (
    <section
      className={docked ? css.dockedFlowering : css.fullViewStage}
      aria-label={t('growth.floweringTitle')}
    >
      {docked ? (
        <div className={css.dockedFlowerToolbar}>
          <div className={css.dockedFlowerMeta}>
            <span className={css.metaPill}>{t('growth.flowerOutcomePending')}</span>
            <Tooltip label={t('growth.dailyCountsHint')} side="bottom">
              <span className={css.infoTipBtn} tabIndex={0} aria-label={t('growth.dailyCountsHint')}>
                <IconInfoOutlineRegular size={14} />
              </span>
            </Tooltip>
          </div>
          <div className={css.viewToolbar}>
            <select
              className={css.commandBtn}
              aria-label={t('growth.sortFlowering')}
              value={sortBy}
              onChange={(event) => { setSortBy(event.target.value as FloweringSort) }}
            >
              <option value="status">{t('growth.sortMatch')}</option>
              <option value="overlap">{t('growth.sortOverlap')}</option>
              <option value="difference">{t('growth.sortDifference')}</option>
              <option value="missing">{t('growth.sortMissing')}</option>
              <option value="town">{t('growth.sortTown')}</option>
            </select>

          </div>
        </div>
      ) : (
        <header className={css.viewHeader}>
          <div className={css.viewTitleRow}>
            <h2 className={css.viewTitle}>{t('growth.viewFlowering')}</h2>
            <span className={css.metaPill}>{plots.length}{t('growth.plotsUnit')}</span>
            <span className={css.metaPill}>{t('growth.flowerOutcomeLabel')}：{t('growth.flowerOutcomePending')}</span>
            <Tooltip label={t('growth.dailyCountsHint')} side="bottom">
              <span className={css.infoTipBtn} tabIndex={0} aria-label={t('growth.dailyCountsHint')}>
                <IconInfoOutlineRegular size={15} />
              </span>
            </Tooltip>
          </div>

          <div className={css.viewToolbar}>
            <select
              className={css.commandBtn}
              aria-label={t('growth.sortFlowering')}
              value={sortBy}
              onChange={(event) => { setSortBy(event.target.value as FloweringSort) }}
            >
              <option value="status">{t('growth.sortMatch')}</option>
              <option value="overlap">{t('growth.sortOverlap')}</option>
              <option value="difference">{t('growth.sortDifference')}</option>
              <option value="missing">{t('growth.sortMissing')}</option>
              <option value="town">{t('growth.sortTown')}</option>
            </select>


          </div>
        </header>
      )}

      <div className={docked ? css.dockedFlowerBody : css.viewScrollBody}>
        <div className={docked ? css.kpiGridLarge : css.townsKpiRow}>
          {(['risk', 'pending', 'good'] as const).map((status) => {
            const active = !missing && diagFilter === status
            const count = diagCounts[status]
            return (
              <button
                key={status}
                type="button"
                className={active ? `${css.kpiCardLarge} ${css.kpiCardLargeActive}` : css.kpiCardLarge}
                aria-pressed={active}
                onClick={() => {
                  onMissingChange(false)
                  onDiagFilterChange(diagFilter === status ? '' : status)
                }}
              >
                <span className={css.kpiLabelLarge}>
                  <i className={growthCss.kpiDot} style={{ background: colors[status] }} aria-hidden="true" />
                  <span>{label(t, status)}</span>
                </span>
                <span className={status === 'risk' && count > 0 ? `${css.kpiNumberLarge} ${css.kpiNumberRisk}` : css.kpiNumberLarge}>
                  {count}
                  <small className={css.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
                </span>
              </button>
            )
          })}
          <button
            type="button"
            className={missing ? `${css.kpiCardLarge} ${css.kpiCardLargeActive}` : css.kpiCardLarge}
            aria-pressed={missing}
            aria-label={t('growth.incomplete')}
            onClick={() => {
              onDiagFilterChange('')
              onMissingChange(!missing)
            }}
          >
            <span className={css.kpiLabelLarge}>
              <i className={growthCss.kpiDot} style={{ background: colors.missing }} aria-hidden="true" />
              <span>{t('growth.missing')}</span>
            </span>
            <span className={css.kpiNumberLarge}>
              {diagCounts.missing}
              <small className={css.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
            </span>
          </button>
        </div>



        {plots.length === 0 ? (
          <p className={growthCss.emptyState}>{t('growth.empty')}</p>
        ) : (
          <div
            className={docked ? css.flowerDockedBoard : css.flowerMatrixBoard}
            onMouseLeave={() => { onHoverPlot(null) }}
          >
            {docked ? (
              hasRange && (
                <div className={css.flowerDockedRuler}>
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
                  </div>
                </div>
              )
            ) : (
              <div className={css.flowerMatrixHead}>
                <span>{t('growth.plot')}</span>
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
                </div>
                <span>{t('growth.flowerMatchLabel')}</span>
              </div>
            )}

            {groups.map(([townName, rows]) => {
              const area = rows.reduce((sum, item) => sum + (item.area_mu ?? 0), 0)
              return (
                <Fragment key={townName}>
                  <div className={css.ganttGroupHeader}>
                    <span>{townName} · {rows.length} · {area.toFixed(0)} {t('growth.mu')}</span>
                  </div>
                  {rows.map((item) => {
                    const d = item.diagnosis
                    const pollen = item.male.window
                    const silk = item.female.window
                    const oStart = pollen && silk ? Math.max(Date.parse(pollen.start), Date.parse(silk.start)) : 0
                    const oEnd = pollen && silk ? Math.min(Date.parse(pollen.end), Date.parse(silk.end)) : 0
                    const overlap = pollen && silk && oEnd >= oStart ? { start: oStart, end: oEnd } : null
                    const deltaShort = d.difference === null
                      ? ''
                      : `${d.difference > 0 ? '+' : ''}${d.difference}${t('growth.daysUnit')}`
                    const isSelected = item.plot_id === selectedPlotId
                    const isHovered = item.plot_id === hoveredPlotId
                    const baseRowClass = docked ? css.flowerDockedCard : css.flowerMatrixRow
                    const rowClass = isSelected
                      ? `${baseRowClass} ${css.ganttRowSelected}`
                      : isHovered
                        ? `${baseRowClass} ${css.ganttRowHovered}`
                        : baseRowClass

                    const trackNode = (
                      <div
                        className={css.flowerTrackBox}
                        onClick={() => { onSelectPlot(item.plot_id) }}
                      >
                        {item.land_status || !hasRange ? (
                          <span className={css.metaPill}>
                            {item.land_status ? label(t, item.land_status.land_status) : t('growth.missing')}
                          </span>
                        ) : (
                          <>
                            <div className={css.flowerLane} title={pollen ? `${t('growth.pollen')} ${pollen.start} ~ ${pollen.end}` : undefined}>
                              {pollen && (
                                <span
                                  className={css.flowerBarPollen}
                                  style={{
                                    left: pct(Date.parse(pollen.start)),
                                    width: widthPct(Date.parse(pollen.start), Date.parse(pollen.end)),
                                  }}
                                />
                              )}
                            </div>
                            <div className={css.flowerLane} title={silk ? `${t('growth.silk')} ${silk.start} ~ ${silk.end}` : undefined}>
                              {silk && (
                                <span
                                  className={css.flowerBarSilk}
                                  style={{
                                    left: pct(Date.parse(silk.start)),
                                    width: widthPct(Date.parse(silk.start), Date.parse(silk.end)),
                                  }}
                                />
                              )}
                            </div>
                            {overlap && (
                              <span
                                className={css.flowerBarOverlap}
                                style={{ left: pct(overlap.start), width: widthPct(overlap.start, overlap.end) }}
                              />
                            )}
                            {dayPct >= 0 && dayPct <= 100 && <span className={css.dayLine} style={{ left: `${dayPct}%` }} />}
                          </>
                        )}
                      </div>
                    )

                    if (docked) {
                      return (
                        <div
                          key={item.plot_id}
                          data-growth-plot={item.plot_id}
                          className={rowClass}
                          onMouseEnter={() => { onHoverPlot(item.plot_id) }}
                          onClick={() => { onSelectPlot(item.plot_id) }}
                        >
                          <div className={css.flowerDockedTop}>
                            <button
                              type="button"
                              className={css.ganttPlotBtn}
                              onClick={(event) => {
                                event.stopPropagation()
                                onSelectPlot(item.plot_id)
                              }}
                            >
                              {item.plot_name}
                            </button>
                            <div className={css.flowerDockedSignals}>
                              {d.overlap !== null && (
                                <span className={d.status === 'risk' ? `${css.overlapReadout} ${css.overlapReadoutRisk}` : css.overlapReadout}>
                                  {t('growth.overlapShortUnit')} {d.overlap}{t('growth.daysUnit')}
                                  {deltaShort ? ` · ${deltaShort}` : ''}
                                </span>
                              )}
                              <DiagPill t={t} status={d.status} />
                            </div>
                          </div>

                          {trackNode}

                          <div className={css.flowerDockedBottom}>
                            <span className={css.ganttPlotMeta}>
                              {item.area_mu !== null && <span>{item.area_mu}{t('growth.mu')}</span>}
                              {item.variety && <span>· {item.variety}</span>}
                            </span>
                          </div>
                        </div>
                      )
                    }

                    return (
                      <div
                        key={item.plot_id}
                        data-growth-plot={item.plot_id}
                        className={rowClass}
                        onMouseEnter={() => { onHoverPlot(item.plot_id) }}
                      >
                        <div className={css.ganttPlotCell}>
                          <button
                            type="button"
                            className={css.ganttPlotBtn}
                            onClick={() => { onSelectPlot(item.plot_id) }}
                          >
                            {item.plot_name}
                          </button>
                          <div className={css.ganttPlotMeta}>
                            {item.area_mu !== null && <span>{item.area_mu}{t('growth.mu')}</span>}
                            {item.variety && <span>· {item.variety}</span>}
                          </div>
                        </div>

                        {trackNode}

                        <div className={css.flowerMetricsCol}>
                          <div className={css.flowerMetricTop}>
                            {d.overlap !== null && (
                              <span className={d.status === 'risk' ? `${css.overlapReadout} ${css.overlapReadoutRisk}` : css.overlapReadout}>
                                {t('growth.overlapShortUnit')} {d.overlap}{t('growth.daysUnit')}
                                {deltaShort ? ` · ${deltaShort}` : ''}
                              </span>
                            )}
                            <DiagPill t={t} status={d.status} />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </Fragment>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
