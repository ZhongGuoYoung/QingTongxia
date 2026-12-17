/** Visual stage pills, 8-stage stepper, annual-plan guide banner, and plain-language flowering helpers. */
import type { CSSProperties, ReactNode } from 'react'
import type { AnnualPlanItem, GrowthInterval, GrowthLine, GrowthMonitor, GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import { IconChevronRightOutlineRegular, IconInfoOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { colors, formatDeparture, imminent, label, stage, stageName, type Role } from './monitor.ts'
import { statisticsSource } from './Weather.tsx'
import css from './Growth.module.css'

const DAY_MS = 86_400_000

/**
 * Determine whether a parent line's current stage comes from field observation.
 * @param line - Parent growth line.
 * @returns True when the stage determination is field-observed rather than calendar or archive fallback.
 */
export function isObservedLine(line: GrowthLine): boolean {
  const method = line.current?.determination_method
  if (!method) return false
  return method !== 'calendar' && method !== 'archive' && !method.endsWith('_archive') && !method.endsWith('_calendar')
}

/**
 * Compute whole-day offset from `day` to `target`.
 * @param day - Reference ISO date.
 * @param target - Target ISO date.
 * @returns Signed day difference, or null if invalid.
 */
export function dayOffset(day: string, target: string): number | null {
  const diff = Math.round((Date.parse(target) - Date.parse(day)) / DAY_MS)
  return Number.isFinite(diff) ? diff : null
}

/**
 * Format an ISO date as a short month-day label.
 * @param iso - ISO date string (`YYYY-MM-DD`).
 * @returns `MM-DD` substring.
 */
export function shortDate(iso: string): string {
  return iso.length >= 10 ? iso.slice(5, 10) : iso
}

/**
 * Build a plain-language one-sentence flowering diagnosis for a plot.
 * @param plot - Plot projection containing male/female flower windows and diagnosis.
 * @param t - Locale helper.
 * @returns Concise human-readable flowering takeaway.
 */
export function buildFlowerPlainSentence(plot: GrowthPlot, t: SceneT): string {
  const pollen = plot.male.window
  const silk = plot.female.window
  const d = plot.diagnosis
  if (!pollen || !silk || d.status === 'missing') {
    return t('growth.flowerPlainMissing')
  }
  const pollenRange = `${t('growth.pollen')} ${shortDate(pollen.start)}～${shortDate(pollen.end)}`
  const silkRange = `${t('growth.silk')} ${shortDate(silk.start)}～${shortDate(silk.end)}`
  if (d.overlap === 0) {
    const gap = Math.max(
      0,
      Math.round(
        (Math.max(Date.parse(pollen.start), Date.parse(silk.start))
          - Math.min(Date.parse(pollen.end), Date.parse(silk.end))) / DAY_MS,
      ) - 1,
    )
    const gapNote = gap > 0 ? `${t('growth.flowerGapDays')} ${gap}${t('growth.daysUnit')}，` : ''
    return `${pollenRange}，${silkRange} → ${gapNote}${t('growth.flowerPlainZero')}`
  }
  const overlapText = d.overlap === null ? '' : `${t('growth.flowerPlainOverlap')} ${d.overlap}${t('growth.daysUnit')}`
  const deltaText = d.difference === null
    ? ''
    : `（${t('growth.deltaShort')} ${d.difference > 0 ? '+' : ''}${d.difference}${t('growth.daysUnit')}）`
  return `${pollenRange}，${silkRange} → ${overlapText}${deltaText}`
}

/**
 * Render a colored stage pill with a subtle observed vs forecast indicator dot.
 * @param props - Plot, parent role, and locale helper.
 * @returns Compact color-coded stage badge.
 */
export function StagePill({ t, plot, role }: {
  t: SceneT
  plot: GrowthPlot
  role: Role
}): ReactNode {
  const code = plot.land_status ? plot.land_status.land_status : plot[role].current?.stage_code ?? 'unknown'
  const color = colors[code] ?? '#949ca5'
  const text = stage(t, plot, role)
  const source = plot[role].current?.source
  const observed = !plot.land_status && isObservedLine(plot[role])
  const basisLabel = observed
    ? t('growth.obs')
    : plot[role].current?.determination_method.endsWith('archive')
      ? t('growth.archive')
      : t('growth.forecast')
  const tip = source ? `${text} · ${source}` : `${text} · ${basisLabel}`
  return (
    <span className={css.stagePill} title={tip}>
      <i
        className={observed ? css.stageDotObserved : css.stageDotEstimated}
        style={{ '--dot-color': color } as CSSProperties}
        aria-hidden="true"
      />
      <span className={css.stagePillText}>{text}</span>
    </span>
  )
}

/**
 * Render a colored flowering diagnosis status pill.
 * @param props - Diagnosis status code and locale helper.
 * @returns Compact diagnosis badge.
 */
export function DiagPill({ t, status }: { t: SceneT; status: string }): ReactNode {
  const color = colors[status] ?? '#949ca5'
  return (
    <span className={css.diagBadge} style={{ color }}>
      <i className={css.diagDot} style={{ background: color }} aria-hidden="true" />
      <span>{label(t, status)}</span>
    </span>
  )
}

/**
 * Render a compact next-stage arrow and countdown pill.
 * @param props - Plot, parent role, current date, stage map, and locale helper.
 * @returns Compact stage-shift indicator, or a muted dash when no next stage exists.
 */
export function CountdownBadge({ t, plot, role, day, stages }: {
  t: SceneT
  plot: GrowthPlot
  role: Role
  day: string
  stages: Record<string, string>
}): ReactNode {
  const line = plot[role]
  const next = line.upcoming
  if (!next) return <span className={css.mutedDash}>—</span>
  const nextName = stageName(t, next.code, stages)
  const days = dayOffset(day, next.start)
  const urgent = imminent(plot, role, day)
  const basis = line.current?.determination_method.endsWith('archive') ? t('growth.archive') : t('growth.forecast')
  const tip = `${nextName} · ${next.start} · ${basis}`
  return (
    <span className={css.nextCell} title={tip}>
      <span className={css.nextStageName}>{nextName}</span>
      {days !== null && (
        <span className={urgent ? `${css.countdownPill} ${css.countdownPillUrgent}` : css.countdownPill}>
          {days}{t('growth.daysLater')}
        </span>
      )}
    </span>
  )
}

/**
 * Render the plain-language annual service plan guidance banner for a stage.
 * @param props - Matched annual-plan stage item, optional departure offset, and locale helper.
 * @returns Structured annual-plan risk and service focus card.
 */
export function AnnualGuideBanner({ plan, departureDays, t }: {
  plan: AnnualPlanItem | undefined
  departureDays?: number | null | undefined
  t: SceneT
}): ReactNode {
  if (!plan) return null
  const color = colors[plan.stage_code] ?? '#147a54'
  const depText = formatDeparture(t, departureDays)
  return (
    <details className={css.annualGuideCard} style={{ '--guide-accent': color } as CSSProperties}>
      <summary className={css.annualGuideTop}>
        <IconChevronRightOutlineRegular className={css.annualGuideChevron} size={14} />
        <span className={css.annualGuideBadge}>{t('growth.annualGuideLabel')}</span>
        <span className={css.annualGuideStage}>
          <i className={css.kpiDot} style={{ background: color }} aria-hidden="true" />
          <span>{plan.stage_name}</span>
          {plan.leaf_stage && <small className={css.annualGuideLeaf}>({plan.leaf_stage})</small>}
        </span>
        <span className={css.metaChip}>{t('growth.normalPeriod')} {plan.normal_window_label}</span>
        {depText && <span className={css.departureChip}>{depText}</span>}
        {plan.threshold_summary && (
          <Tooltip label={plan.threshold_summary} side="top">
            <span className={css.infoIconTrigger} tabIndex={0} aria-label={plan.threshold_summary}>
              <IconInfoOutlineRegular size={13} />
            </span>
          </Tooltip>
        )}
      </summary>
      <div className={css.annualGuideDetails}>
        {plan.core_risks.length > 0 && (
          <div className={css.annualGuideRow}>
            <span className={css.annualGuideKey}>{t('growth.coreRisks')}</span>
            <div className={css.annualRiskTags}>
              {plan.core_risks.map(risk => <span key={risk} className={css.annualRiskTag}>{risk}</span>)}
            </div>
          </div>
        )}
        {plan.service_focus && (
          <div className={css.annualGuideRow}>
            <span className={css.annualGuideKey}>{t('growth.serviceFocus')}</span>
            <span className={css.annualGuideVal}>{plan.service_focus}</span>
          </div>
        )}
        {plan.required_products.length > 0 && (
          <div className={css.annualGuideRow}>
            <span className={css.annualGuideKey}>{t('growth.requiredMaterials')}</span>
            <span className={css.annualGuideVal}>{plan.required_products.join(' · ')}</span>
          </div>
        )}
      </div>
    </details>
  )
}

function buildDateTicks(leftMs: number, rightMs: number): { label: string; pct: number }[] {
  const span = rightMs - leftMs + DAY_MS
  if (!Number.isFinite(span) || span <= 0) return []
  const count = 3
  return Array.from({ length: count }, (_, idx) => {
    const ratio = idx / (count - 1)
    const ms = Math.round(leftMs + (rightMs - leftMs) * ratio)
    const iso = new Date(ms).toISOString().slice(0, 10)
    return { label: shortDate(iso), pct: ((ms - leftMs) / span) * 100 }
  })
}

function renderIntervalLane(
  intervals: readonly GrowthInterval[],
  leftMs: number,
  spanMs: number,
  day: string,
  stages: Record<string, string>,
  t: SceneT,
  archiveFallback: boolean,
): ReactNode {
  return intervals.map((interval) => {
    const startMs = Date.parse(interval.start)
    const endMs = Date.parse(interval.end)
    const widthPct = ((endMs - startMs + DAY_MS) / spanMs) * 100
    const leftPct = ((startMs - leftMs) / spanMs) * 100
    const active = day >= interval.start && day <= interval.end
    const color = colors[interval.code] ?? '#949ca5'
    const name = stageName(t, interval.code, stages)
    const basis = interval.observed ? t('growth.obs') : archiveFallback ? t('growth.archive') : t('growth.forecast')
    const segClass = [
      css.timelineSeg,
      interval.observed ? css.timelineSegObserved : css.timelineSegForecast,
      active ? css.timelineSegActive : '',
    ].filter(Boolean).join(' ')
    return (
      <span
        key={interval.code + interval.start}
        className={segClass}
        style={{
          left: `${leftPct}%`,
          width: `${Math.max(widthPct, 1.2)}%`,
          '--seg-color': color,
        } as CSSProperties}
        title={`${name} · ${shortDate(interval.start)} — ${shortDate(interval.end)} · ${basis}`}
      >
        {widthPct >= 13 && <span className={css.timelineSegLabel}>{name}</span>}
      </span>
    )
  })
}

/**
 * Render the single-plot growth summary with an 8-stage stepper, annual-plan guidance,
 * plain-language flowering takeaway, and dual-parent timeline.
 * @param props - Selected plot, dated monitor snapshot, current role, and optional flowering shortcut.
 * @returns Structured visual growth overview.
 */
export function PlotSummary({
  plot,
  data,
  day,
  role = 'female',
  t,
}: {
  plot: GrowthPlot
  data: GrowthMonitor
  day: string
  role?: Role
  t: SceneT
}): ReactNode {
  const stageEntries = Object.entries(data.stages)
  const primaryLine = plot[role]
  const currentCode = plot.land_status ? '' : primaryLine.current?.stage_code ?? ''
  const currentIdx = stageEntries.findIndex(([code]) => code === currentCode)
  const intervalByCode = new Map(primaryLine.intervals.map(item => [item.code, item]))
  const planByCode = new Map((data.annual_plan ?? []).map(item => [item.stage_code, item]))
  const currentPlan = currentCode ? planByCode.get(currentCode) : undefined
  const depText = formatDeparture(t, primaryLine.departure_days)
  const flowerSentence = buildFlowerPlainSentence(plot, t)
  const stageStatsList = primaryLine.statistics ?? []
  const currentStageStat = stageStatsList.find(item => item.code === currentCode) ?? stageStatsList[stageStatsList.length - 1]

  const allIntervals = [...plot.female.intervals, ...plot.male.intervals]
  let leftMs = Infinity
  let rightMs = -Infinity
  for (const item of allIntervals) {
    leftMs = Math.min(leftMs, Date.parse(item.start))
    rightMs = Math.max(rightMs, Date.parse(item.end))
  }
  const hasTimeline = allIntervals.length > 0 && Number.isFinite(leftMs) && Number.isFinite(rightMs)
  const spanMs = hasTimeline ? rightMs - leftMs + DAY_MS : 0
  const dayPct = hasTimeline && spanMs > 0 ? ((Date.parse(day) - leftMs) / spanMs) * 100 : -1
  const ticks = hasTimeline ? buildDateTicks(leftMs, rightMs) : []

  const metaItems: string[] = [
    plot.town,
    ...(plot.enterprise ? [plot.enterprise] : []),
    ...(plot.variety ? [plot.variety] : []),
    ...(plot.area_mu === null ? [] : [`${plot.area_mu} ${t('growth.mu')}`]),
    ...(plot.sowing ? [`${t('growth.sownLabel')} ${shortDate(plot.sowing)}`] : []),
  ]

  return (
    <div className={css.summaryStack}>
      <p className={css.sourceMicro}>{t('growth.matchOnly')}</p>
      <div className={css.metaChipRow}>
        {plot.mock && <span className={css.metaChipAccent}>{t('growth.mock')}</span>}
        {metaItems.map(item => <span key={item} className={css.metaChip}>{item}</span>)}
        {plot.land_status && <span className={css.metaChipAccent}>{label(t, plot.land_status.land_status)}</span>}
        {depText && <span className={css.departureChip}>{depText}</span>}
      </div>

      {stageEntries.length > 0 && (
        <section className={css.visualCard}>
          <header className={css.visualCardHead}>
            <div className={css.visualCardTitleGroup}>
              <span className={css.visualCardTitle}>{label(t, role)} · {stage(t, plot, role)}</span>
              {primaryLine.upcoming && (
                <CountdownBadge t={t} plot={plot} role={role} day={day} stages={data.stages} />
              )}
            </div>
            <span className={css.sourceMicro}>{primaryLine.current?.source ?? ''}</span>
          </header>

          <ol className={css.stepper}>
            {stageEntries.map(([code, name], idx) => {
              const iv = intervalByCode.get(code)
              const isCurrent = idx === currentIdx
              const isDone = plot.land_status?.land_status === 'harvested' || (currentIdx >= 0 && idx < currentIdx)
              const color = colors[code] ?? '#949ca5'
              const itemClass = isCurrent
                ? `${css.stepItem} ${css.stepItemActive}`
                : isDone
                  ? `${css.stepItem} ${css.stepItemDone}`
                  : css.stepItem
              return (
                <li
                  key={code}
                  className={itemClass}
                  style={{ '--step-color': color } as CSSProperties}
                  title={iv ? `${name} · ${shortDate(iv.start)} — ${shortDate(iv.end)}` : name}
                >
                  <span className={css.stepTrackLine} aria-hidden="true" />
                  <span className={css.stepDot} aria-hidden="true" />
                  <span className={css.stepLabel}>{name}</span>
                  <span className={css.stepDate}>
                    {isCurrent
                      ? (iv ? shortDate(iv.start) : t('growth.currentStageBadge'))
                      : iv
                        ? shortDate(iv.start)
                        : '—'}
                  </span>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <AnnualGuideBanner plan={currentPlan} departureDays={primaryLine.departure_days} t={t} />

      <section
        className={css.plainFlowerCard}
        style={{ '--row-accent': colors[plot.diagnosis.status] ?? '#949ca5' } as CSSProperties}
      >
        <div className={css.plainFlowerHead}>
          <DiagPill t={t} status={plot.diagnosis.status} />
        </div>
        <p className={css.plainFlowerText}>{flowerSentence}</p>
      </section>

      {currentStageStat && (
        <section className={css.visualCard}>
          <header className={css.visualCardHead}>
            <span className={css.visualCardTitle}>
              {t('growth.stageWeatherShort')} · {stageName(t, currentStageStat.code, data.stages)}
            </span>
            <span className={css.metaChip}>{currentStageStat.covered}/{currentStageStat.days}</span>
          </header>
          <span className={css.sourceMicro}>{statisticsSource(plot, t)}</span>
          <div className={css.stageStatStrip}>
            <div className={css.stageStatCell}>
              <span className={css.stageStatLabel}>{t('growth.heatShort')}</span>
              <strong className={css.stageStatVal}>{currentStageStat.heat ?? '—'}</strong>
            </div>
            <div className={css.stageStatCell}>
              <span className={css.stageStatLabel}>{t('growth.rainShort')}</span>
              <strong className={css.stageStatVal}>{currentStageStat.rain ?? '—'}</strong>
            </div>
            <div className={css.stageStatCell}>
              <span className={css.stageStatLabel}>{t('growth.hotDaysShort')}</span>
              <strong className={css.stageStatVal}>{currentStageStat.hot ?? '—'}</strong>
            </div>
          </div>
        </section>
      )}

      {hasTimeline && (
        <section className={css.visualCard}>
          <header className={css.visualCardHead}>
            <span className={css.visualCardTitle}>{t('growth.summary')}</span>
            <div className={css.miniLegend}>
              <span className={css.miniLegendItem}>
                <i className={css.swatchSolid} aria-hidden="true" />
                {t('growth.obs')}
              </span>
              <span className={css.miniLegendItem}>
                <i className={css.swatchDashed} aria-hidden="true" />
                {t('growth.forecast')}
              </span>
              <span className={css.miniLegendItem}>
                <i className={css.swatchMarker} aria-hidden="true" />
                {t('growth.currentDay')} {shortDate(day)}
              </span>
            </div>
          </header>

          <div className={css.dualTimeline}>
            <div className={css.rulerRow} aria-hidden="true">
              <div className={css.rulerTrack}>
                {ticks.map((tick, index) => (
                  <span
                    key={`${tick.label}-${index}`}
                    className={
                      index === 0
                        ? `${css.rulerTick} ${css.rulerTickStart}`
                        : index === ticks.length - 1
                          ? `${css.rulerTick} ${css.rulerTickEnd}`
                          : css.rulerTick
                    }
                    style={{ left: `${tick.pct}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>

            {(['female', 'male'] as const).map((parentRole) => {
              const line = plot[parentRole]
              const archiveFallback = Boolean(line.current?.determination_method.endsWith('archive'))
              return (
                <div key={parentRole} className={css.dualTimelineRow}>
                  <div className={css.dualTimelineMeta}>
                    <span className={css.parentTag}>{label(t, parentRole)}</span>
                    <StagePill t={t} plot={plot} role={parentRole} />
                  </div>
                  <div className={css.dualTimelineTrack}>
                    {renderIntervalLane(line.intervals, leftMs, spanMs, day, data.stages, t, archiveFallback)}
                    {dayPct >= 0 && dayPct <= 100 && (
                      <Tooltip label={`${t('growth.currentDay')} ${day}`} side="top">
                        <span className={css.dayMarkTall} style={{ left: `${dayPct}%` }} />
                      </Tooltip>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
