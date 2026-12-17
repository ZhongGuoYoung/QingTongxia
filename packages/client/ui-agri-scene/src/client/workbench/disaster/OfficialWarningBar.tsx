/**
 * Collapsible official/mock weather warning bar for module 3 (risk monitoring).
 *
 * Displays active meteorological warning signals, notes county-level (640381)
 * matching granularity, summarizes affected plots and their growth stages, and
 * injects a structured impact-assessment draft prompt into the assistant.
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AgriRiskAssessmentListItem,
  AgriRiskScanPlotSummary,
  AgriWeatherWarning,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import type { DisasterT } from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link OfficialWarningBar}. */
export interface OfficialWarningBarProps {
  readonly t: DisasterT
  readonly warnings: readonly AgriWeatherWarning[]
  readonly error?: string | null | undefined
  readonly onRetry?: (() => void) | undefined
  readonly plotSummaries: ReadonlyMap<string, AgriRiskScanPlotSummary>
  readonly assessments: readonly AgriRiskAssessmentListItem[]
  readonly onDraftWarning?: ((prompt: string, warning: AgriWeatherWarning) => void) | undefined
  readonly onRegisterEvent?: ((warning: AgriWeatherWarning, plotIds: readonly string[]) => void) | undefined
  readonly registeringWarningId?: string | null | undefined
}

function severityLabelKey(severity: string): SceneKey {
  switch (severity.toLowerCase()) {
    case 'red': return 'disaster.warning.severity.red'
    case 'orange': return 'disaster.warning.severity.orange'
    case 'yellow': return 'disaster.warning.severity.yellow'
    case 'blue': return 'disaster.warning.severity.blue'
    default: return 'disaster.warning.severity.unknown'
  }
}

function severityBadgeClass(severity: string): string {
  const s = severity.toLowerCase()
  if (s === 'red') return css.badgeCritical ?? ''
  if (s === 'orange') return css.badgeHigh ?? ''
  if (s === 'yellow') return css.badgeModerate ?? ''
  if (s === 'blue') return css.badgeInfo ?? ''
  return ''
}

function formatTs(value: string | null): string {
  if (!value) return '—'
  return value.replace('T', ' ').slice(0, 16)
}

function buildStageDistribution(
  t: DisasterT,
  plotSummaries: ReadonlyMap<string, AgriRiskScanPlotSummary>,
  assessments: readonly AgriRiskAssessmentListItem[],
): { readonly totalPlots: number; readonly stageCounts: ReadonlyArray<readonly [string, number]> } {
  const stageByPlot = new Map<string, string>()
  for (const a of assessments) {
    if (!plotSummaries.has(a.plotId)) continue
    if (a.growthStage && !stageByPlot.has(a.plotId)) {
      stageByPlot.set(a.plotId, a.growthStage)
    }
  }
  const counts = new Map<string, number>()
  for (const [plotId, summary] of plotSummaries.entries()) {
    const label = summary.landStatus === 'harvested'
      ? t('disaster.land.harvested')
      : summary.landStatus === 'not_sown'
        ? t('disaster.land.notSown')
        : stageByPlot.get(plotId) ?? t('disaster.warning.severity.unknown')
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const stageCounts = [...counts.entries()].sort((a, b) => b[1] - a[1])
  return { totalPlots: plotSummaries.size, stageCounts }
}

/**
 * Render an on-demand collapsible bar for active official or scenario mock warnings.
 * @param props - Active warnings, scan plot/stage context, retry and draft callbacks.
 * @returns Warning bar node, or `null` when there are no active warnings or errors.
 */
export function OfficialWarningBar({
  t,
  warnings,
  error,
  onRetry,
  plotSummaries,
  assessments,
  onDraftWarning,
  onRegisterEvent,
  registeringWarningId,
}: OfficialWarningBarProps): ReactNode {
  const [expanded, setExpanded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftedId, setDraftedId] = useState<string | null>(null)

  const dist = useMemo(
    () => buildStageDistribution(t, plotSummaries, assessments),
    [assessments, plotSummaries, t],
  )

  if (error) {
    return (
      <div className={css.warningBar} role="status">
        <div className={css.warningBarHead}>
          <span className={css.subText}>{t('disaster.warning.loadFailed', { message: error })}</span>
          {onRetry && (
            <button type="button" className={css.ghostBtn} onClick={onRetry}>
              {t('workbench.retry')}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (warnings.length === 0) return null

  const active = warnings.find(w => w.warningId === selectedId) ?? warnings[0]!

  const handleDraft = (warning: AgriWeatherWarning): void => {
    if (!onDraftWarning) return
    const stageText = dist.stageCounts.length > 0
      ? dist.stageCounts.map(([stage, count]) => `${stage}: ${count}`).join('、')
      : t('disaster.warning.noStageData')
    const mockTag = warning.isMock ? t('disaster.warning.mockPromptTag') : ''
    const prompt = t('disaster.warning.draftPrompt', {
      mockTag,
      headline: warning.headline,
      area: `${warning.areaName ?? ''}（${warning.areaCode}）`,
      severity: t(severityLabelKey(warning.severity)),
      issuedAt: formatTs(warning.issuedAt),
      expiresAt: formatTs(warning.expiresAt),
      content: warning.content,
      plotCount: String(dist.totalPlots),
      stages: stageText,
    })
    onDraftWarning(prompt, warning)
    setDraftedId(warning.warningId)
  }

  return (
    <section className={css.warningBar} aria-label={t('disaster.warning.barLabel')}>
      <div className={css.warningBarHead}>
        <div className={css.warningSummary}>
          <span className={`${css.badge} ${css.badgeHigh}`}>
            {t('disaster.warning.countBadge', { count: String(warnings.length) })}
          </span>
          <span className={[css.badge, severityBadgeClass(active.severity)].filter(Boolean).join(' ')}>
            {t(severityLabelKey(active.severity))}
          </span>
          {active.isMock && (
            <span className={`${css.badge} ${css.badgeInfo}`}>{t('disaster.warning.mockBadge')}</span>
          )}
          <span className={css.warningHeadline}>{active.headline}</span>
          <span className={css.subText}>
            {t('disaster.warning.granularityHint', { code: active.areaCode })}
          </span>
        </div>
        <div className={css.group}>
          {onRegisterEvent && (
            <button
              type="button"
              className={css.primaryBtn}
              disabled={registeringWarningId === active.warningId}
              onClick={() => onRegisterEvent(active, [...plotSummaries.keys()])}
            >
              {registeringWarningId === active.warningId
                ? t('disaster.action.registeringEvent')
                : t('disaster.action.registerEvent')}
            </button>
          )}
          {onDraftWarning && (
            <button
              type="button"
              className={css.warnBtn}
              onClick={() => handleDraft(active)}
            >
              {draftedId === active.warningId ? t('disaster.warning.drafted') : t('disaster.warning.draftAction')}
            </button>
          )}
          <button
            type="button"
            className={css.ghostBtn}
            aria-expanded={expanded}
            onClick={() => setExpanded(prev => !prev)}
          >
            {expanded ? t('disaster.warning.collapse') : t('disaster.warning.expand')}
          </button>
        </div>
      </div>

      {expanded && (
        <div className={css.warningDetail}>
          {warnings.length > 1 && (
            <div className={css.group} role="tablist" aria-label={t('disaster.warning.barLabel')}>
              {warnings.map(w => (
                <button
                  key={w.warningId}
                  type="button"
                  role="tab"
                  aria-selected={w.warningId === active.warningId}
                  className={w.warningId === active.warningId ? `${css.segBtn} ${css.segBtnActive}` : css.segBtn}
                  onClick={() => setSelectedId(w.warningId)}
                >
                  {w.headline}
                </button>
              ))}
            </div>
          )}
          <div className={css.warningMeta}>
            <span>
              {t('disaster.warning.areaLabel')}: {active.areaName ?? '—'}（{active.areaCode}）
            </span>
            <span>
              {t('disaster.warning.timeLabel')}: {formatTs(active.issuedAt)} ~ {formatTs(active.expiresAt)}
            </span>
            <span>
              {t('disaster.warning.affectedPlots', { count: String(dist.totalPlots) })}
              {dist.stageCounts.length > 0
                ? `（${dist.stageCounts.map(([stage, count]) => `${stage} ${count}`).join(' / ')}）`
                : ''}
            </span>
          </div>
          <p className={css.warningContent}>{active.content}</p>
          <p className={css.subText}>{t('disaster.warning.granularityNotice', { code: active.areaCode })}</p>
        </div>
      )}
    </section>
  )
}
