/**
 * Dual-track trigger list view separating observed triggers (for impact assessment)
 * from forecast triggers (for preventive defense), sorted by severity and onset.
 */
import type { ReactNode } from 'react'
import type { AgriRiskScanTriggerItem } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import type { DisasterT, DisasterTrackFilter } from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link TriggerListView}. */
export interface TriggerListViewProps {
  readonly t: DisasterT
  readonly trackFilter: DisasterTrackFilter
  readonly observationTriggers: readonly AgriRiskScanTriggerItem[]
  readonly forecastTriggers: readonly AgriRiskScanTriggerItem[]
  readonly onSelectPlot: (plotId: string) => void
  readonly onOpenFarming?: ((plotId: string) => void) | undefined
  readonly onDraftBrief?: ((item: AgriRiskScanTriggerItem) => void) | undefined
  readonly onRegisterEvent?: ((item: AgriRiskScanTriggerItem) => void) | undefined
  readonly registeringKey?: string | null | undefined
}

function levelBadgeClass(level: string, matchTier: string): string {
  if (matchTier === 'approaching') return css.badgeApproaching ?? ''
  if (level === 'critical') return css.badgeCritical ?? ''
  if (level === 'high') return css.badgeHigh ?? ''
  if (level === 'moderate') return css.badgeModerate ?? ''
  if (level === 'low') return css.badgeLow ?? ''
  return ''
}

function tierLabelKey(tier: string): SceneKey {
  switch (tier) {
    case 'exceeded': return 'disaster.tier.exceeded'
    case 'met': return 'disaster.tier.met'
    case 'approaching': return 'disaster.tier.approaching'
    case 'insufficient_data': return 'disaster.tier.insufficient'
    default: return 'disaster.tier.notMet'
  }
}

function levelLabelKey(level: string): SceneKey {
  switch (level) {
    case 'critical': return 'disaster.level.critical'
    case 'high': return 'disaster.level.high'
    case 'moderate': return 'disaster.level.moderate'
    case 'low': return 'disaster.level.low'
    default: return 'disaster.level.none'
  }
}

function formatWindow(start: string | null, end: string | null): string {
  if (!start && !end) return '—'
  const fmt = (s: string | null) => (s ? s.replace('T', ' ').slice(5, 16) : '—')
  return `${fmt(start)} ~ ${fmt(end)}`
}

interface TrackTableProps {
  readonly t: DisasterT
  readonly title: string
  readonly hint: string
  readonly track: 'observation' | 'forecast'
  readonly items: readonly AgriRiskScanTriggerItem[]
  readonly onSelectPlot: (plotId: string) => void
  readonly onOpenFarming?: ((plotId: string) => void) | undefined
  readonly onDraftBrief?: ((item: AgriRiskScanTriggerItem) => void) | undefined
  readonly onRegisterEvent?: ((item: AgriRiskScanTriggerItem) => void) | undefined
  readonly registeringKey?: string | null | undefined
}

function TrackTable({
  t,
  title,
  hint,
  track,
  items,
  onSelectPlot,
  onOpenFarming,
  onDraftBrief,
  onRegisterEvent,
  registeringKey,
}: TrackTableProps): ReactNode {
  return (
    <section className={css.trackSection} aria-label={title}>
      <div className={css.sectionHead}>
        <div className={css.group}>
          <h2 className={css.sectionTitle}>{title}</h2>
          <span className={css.badge}>{items.length}</span>
        </div>
        <span className={css.sectionHint}>{hint}</span>
      </div>

      {items.length === 0 ? (
        <div className={css.emptyState}>{t('disaster.list.emptyTrack')}</div>
      ) : (
        <div className={css.tableWrap}>
          <table className={css.table}>
            <thead>
              <tr>
                <th>{t('disaster.col.plot')}</th>
                <th>{t('disaster.col.stage')}</th>
                <th>{t('disaster.col.hazard')}</th>
                <th>{t('disaster.col.levelTier')}</th>
                <th>{t('disaster.col.metric')}</th>
                <th>{t('disaster.col.window')}</th>
                <th>{t('disaster.col.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={`${item.assessmentId}-${item.ruleId}-${item.matchTier}`}>
                  <td>
                    <button type="button" className={css.rowBtn} onClick={() => onSelectPlot(item.plotId)}>
                      {item.plotName ?? item.plotId}
                    </button>
                    <div className={css.subText}>
                      {item.town ?? '—'} · {item.plotId}
                      {item.landStatus === 'not_sown' ? ` · ${t('disaster.land.notSown')}` : ''}
                    </div>
                  </td>
                  <td>
                    <div>{item.growthStage ?? '—'}</div>
                    <div className={css.subText}>
                      {item.parentRole === 'female' ? t('growth.female') : item.parentRole === 'male' ? t('growth.male') : '—'}
                      {item.stageWindowStart ? ` · ${formatWindow(item.stageWindowStart, item.stageWindowEnd)}` : ''}
                    </div>
                  </td>
                  <td>
                    <div>{item.hazardLabel}</div>
                    <div className={css.subText}>{item.ruleName} ({item.ruleVersion})</div>
                  </td>
                  <td>
                    <div className={css.group}>
                      <span className={[css.badge, levelBadgeClass(item.riskLevel, item.matchTier)].filter(Boolean).join(' ')}>
                        {t(levelLabelKey(item.riskLevel))} · {t(tierLabelKey(item.matchTier))}
                      </span>
                      {item.reviewStatus === 'overridden' && (
                        <span className={css.badge}>{t('disaster.review.overridden')}</span>
                      )}
                      {item.approachingStatus === 'unconfigured' && (
                        <span className={css.badge}>{t('disaster.approachingUnconfigured')}</span>
                      )}
                    </div>
                    {item.riskLevel !== item.originalRiskLevel && (
                      <div className={css.subText}>
                        {t('disaster.review.originalLevel', { level: t(levelLabelKey(item.originalRiskLevel)) })}
                      </div>
                    )}
                  </td>
                  <td>
                    <div>{item.peakValue === null ? '—' : item.peakValue}</div>
                    <div className={css.subText}>{item.detail}</div>
                  </td>
                  <td>{formatWindow(item.matchedStart, item.matchedEnd)}</td>
                  <td>
                    <div className={css.group}>
                      <button type="button" className={css.ghostBtn} onClick={() => onSelectPlot(item.plotId)}>
                        {t('disaster.action.inspect')}
                      </button>
                      {track === 'observation' && onRegisterEvent && (
                        <button
                          type="button"
                          className={css.primaryBtn}
                          disabled={registeringKey === `${item.assessmentId}-${item.ruleId}`}
                          onClick={() => onRegisterEvent(item)}
                        >
                          {registeringKey === `${item.assessmentId}-${item.ruleId}`
                            ? t('disaster.action.registeringEvent')
                            : t('disaster.action.registerEvent')}
                        </button>
                      )}
                      {track === 'forecast' && onOpenFarming && (
                        <button type="button" className={css.ghostBtn} onClick={() => onOpenFarming(item.plotId)}>
                          {t('disaster.action.openFarming')}
                        </button>
                      )}
                      {onDraftBrief && (
                        <button type="button" className={css.ghostBtn} onClick={() => onDraftBrief(item)}>
                          {t('disaster.action.draftBrief')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/**
 * Render observed and forecast trigger tables strictly separated according to active track filter.
 * @param props - Filtered trigger lists and selection/navigation handlers.
 * @returns Scrollable dual-track list stage.
 */
export function TriggerListView({
  t,
  trackFilter,
  observationTriggers,
  forecastTriggers,
  onSelectPlot,
  onOpenFarming,
  onDraftBrief,
  onRegisterEvent,
  registeringKey,
}: TriggerListViewProps): ReactNode {
  return (
    <div className={css.listStage}>
      {(trackFilter === 'all' || trackFilter === 'observation') && (
        <TrackTable
          t={t}
          title={t('disaster.list.observationTitle')}
          hint={t('disaster.list.observationHint')}
          track="observation"
          items={observationTriggers}
          onSelectPlot={onSelectPlot}
          onDraftBrief={onDraftBrief}
          onRegisterEvent={onRegisterEvent}
          registeringKey={registeringKey}
        />
      )}
      {(trackFilter === 'all' || trackFilter === 'forecast') && (
        <TrackTable
          t={t}
          title={t('disaster.list.forecastTitle')}
          hint={t('disaster.list.forecastHint')}
          track="forecast"
          items={forecastTriggers}
          onSelectPlot={onSelectPlot}
          onOpenFarming={onOpenFarming}
          onDraftBrief={onDraftBrief}
        />
      )}
    </div>
  )
}
