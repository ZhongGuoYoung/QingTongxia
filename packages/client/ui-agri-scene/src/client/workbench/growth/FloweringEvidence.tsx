/** Daily flowering evidence shared by the inspector and filtered inspection exports. */
import type { ReactNode } from 'react'
import type { FloweringDailyCheck, FloweringPlotAnalysis } from '@deepseek-ai/dsh-agri-dashboard/client'
import { IconInfoOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { floweringDayText, weatherElementName, weatherSourceName } from './analysis-format.ts'
import css from './GrowthAnalysis.module.css'

/** Read-only evidence inputs; field decisions remain with the existing decision editor. */
export interface FloweringEvidenceProps {
  readonly data: FloweringPlotAnalysis | undefined
  readonly t: SceneT
  readonly asOf: string
  readonly activeDay: string
}

function summarizeSources(day: FloweringDailyCheck, t: SceneT): string {
  const seen = new Set<string>()
  const parts: string[] = []
  for (const check of day.checks) {
    if (check.source === null) continue
    const label = [check.source_id, weatherSourceName(check.source, t)].filter(Boolean).join(' ')
    if (label && !seen.has(label)) {
      seen.add(label)
      parts.push(label)
    }
  }
  if (parts.length === 0 && day.source !== null) {
    parts.push(weatherSourceName(day.source, t))
  }
  return parts.join(' · ')
}

function summarizeMissing(day: FloweringDailyCheck, t: SceneT): string {
  if (day.missing_fields.length === 0) return ''
  const unique = [...new Set(day.missing_fields.map(field => weatherElementName(field, t)))]
  return `${t('growth.evMissingShort')}${unique.join('、')}`
}

/**
 * Show compact daily counts, source/threshold evidence cards, and pending pollination outcome.
 * @param props - Selected plot assessment and fixed analysis baseline.
 * @returns Explicit missing state or the compact evidence card stack.
 */
export function FloweringEvidence({ data, t, asOf, activeDay }: FloweringEvidenceProps): ReactNode {
  if (!data) return <p className={css.notice}>{t('growth.weatherMissing')}</p>
  const riskLabel = data.risk_level === null
    ? t('growth.unconfiguredRisk')
    : data.risk_level === 'high'
      ? t('growth.wxrisk')
      : t(`growth.wx${data.risk_level}`)
  const metrics = [
    { key: 'overlap', label: t('growth.evOverlap'), value: data.overlap_days, tone: 'neutral' },
    { key: 'risk', label: t('growth.evRisk'), value: data.risk_days, tone: data.risk_days > 0 ? 'risk' : 'neutral' },
    { key: 'clear', label: t('growth.evClear'), value: data.clear_days, tone: 'neutral' },
    { key: 'missing', label: t('growth.evMissing'), value: data.missing_days, tone: 'neutral' },
  ] as const

  return (
    <section className={css.evidence} aria-label={t('growth.dailyEvidence')}>
      <header className={css.evHead}>
        <div className={css.evTitleRow}>
          <h3 className={css.evTitle}>{t('growth.dailyEvidence')}</h3>
          <span className={css.evAsOf}>{asOf}</span>
        </div>
        <Tooltip label={t('growth.dailyCountsHint')} side="top">
          <span className={css.weatherInfoIcon} tabIndex={0} aria-label={t('growth.dailyCountsHint')}>
            <IconInfoOutlineRegular size={14} />
          </span>
        </Tooltip>
      </header>

      <div className={css.evMetrics}>
        {metrics.map(item => (
          <div key={item.key} className={css.evMetricCell} data-tone={item.tone}>
            <span className={css.evMetricLabel}>{item.label}</span>
            <strong className={css.evMetricValue}>{item.value}</strong>
          </div>
        ))}
      </div>

      <div className={css.evStatusRow}>
        <span className={css.evStatusPill}>{riskLabel}</span>
        <span className={css.evStatusPill}>{t('growth.flowerOutcomePending')}</span>
      </div>

      {!data.window_complete && <p className={css.evWarnNote}>{t('growth.flowerMissingWindow')}</p>}

      {data.daily.length > 0 && (
        <div className={css.evCardList}>
          {data.daily.map((day) => {
            const readings = day.checks.map(
              check => `${weatherElementName(check.key, t)} ${check.value}${check.unit} (${check.operator}${check.limit}${check.unit})`,
            )
            const sourceText = summarizeSources(day, t)
            const missingText = summarizeMissing(day, t)
            const metaText = [sourceText, missingText].filter(Boolean).join(' · ')
            return (
              <article
                key={day.day}
                className={css.evCard}
                data-active={day.day === activeDay}
                data-state={day.state}
                title={floweringDayText(day, t)}
              >
                <div className={css.evCardTop}>
                  <span className={css.evCardDate}>{day.day.slice(5)}</span>
                  <span className={css.evStatePill} data-state={day.state}>{t(`growth.wx${day.state}`)}</span>
                  {readings.length > 0 && (
                    <span className={css.evCardReading}>{readings.join(' · ')}</span>
                  )}
                </div>
                {metaText && <div className={css.evCardMeta}>{metaText}</div>}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
