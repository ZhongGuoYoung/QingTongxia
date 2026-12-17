/**
 * Full plot risk evidence inspector (S2).
 *
 * Displays frozen plot metadata, female/male parent lines with cross-stage intervals,
 * rule-by-rule four-tier comparison + three-valued proof state + approaching-threshold status,
 * replay archive reference, append-only manual review form & trail, and plot history lookup.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type {
  AgriPlotId,
  AgriRiskAssessmentDetail,
  AgriRiskAssessmentListItem,
  AgriRiskAssessmentListQuery,
  AgriRiskAssessmentListResult,
  AgriRiskReviewRequest,
  AgriRiskRuleResult,
  AgriRiskScanPlotSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { FarmingGuideTabParams, GrowthMonitorTabParams } from '../../definition.tsx'
import type { SceneKey } from '../../locales.ts'
import { levelLabelKey } from './DisasterTopBar.tsx'
import type { DisasterT } from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link PlotRiskInspector}. */
export interface PlotRiskInspectorProps {
  readonly t: DisasterT
  readonly plotId: string | null
  readonly summary: AgriRiskScanPlotSummary | undefined
  readonly assessments: readonly AgriRiskAssessmentListItem[]
  readonly initialAssessmentId?: string | null | undefined
  readonly getRiskAssessment?: ((assessmentId: string) => Promise<AgriRiskAssessmentDetail>) | undefined
  readonly listRiskAssessments?: ((query?: AgriRiskAssessmentListQuery) => Promise<AgriRiskAssessmentListResult>) | undefined
  readonly reviewRiskAssessment?: ((assessmentId: string, request: AgriRiskReviewRequest) => Promise<AgriRiskAssessmentDetail>) | undefined
  readonly onReviewed?: ((updated: AgriRiskAssessmentDetail) => void) | undefined
  readonly openGrowth?: ((params?: GrowthMonitorTabParams) => void) | undefined
  readonly openFarming?: ((params?: FarmingGuideTabParams) => void) | undefined
}

type InspectorTab = 'current' | 'history'
type ReviewDecision = 'confirmed' | 'overridden' | 'rejected'

const OVERRIDE_LEVELS = ['critical', 'high', 'moderate', 'low', 'none'] as const

const TIER_SORT: Readonly<Record<string, number>> = {
  exceeded: 4,
  met: 3,
  approaching: 2,
  insufficient_data: 1,
  not_met: 0,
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

function proofLabelKey(proof: string): SceneKey {
  switch (proof) {
    case 'proven_triggered': return 'disaster.proof.provenTriggered'
    case 'proven_not_triggered': return 'disaster.proof.provenNotTriggered'
    default: return 'disaster.proof.insufficient'
  }
}

function reviewLabelKey(status: string): SceneKey {
  switch (status) {
    case 'confirmed': return 'disaster.review.confirmed'
    case 'overridden': return 'disaster.review.overridden'
    case 'rejected': return 'disaster.review.rejected'
    default: return 'disaster.review.unreviewed'
  }
}

function landStatusLabelKey(status: string | null): SceneKey | null {
  switch (status) {
    case 'sown': return 'disaster.land.sown'
    case 'not_sown': return 'disaster.land.notSown'
    case 'sowing_unconfirmed': return 'disaster.land.sowingUnconfirmed'
    case 'harvested': return 'disaster.land.harvested'
    case 'fallow': return 'disaster.land.fallow'
    default: return null
  }
}

function badgeClass(level: string): string {
  if (level === 'critical') return css.badgeCritical ?? ''
  if (level === 'high') return css.badgeHigh ?? ''
  if (level === 'moderate') return css.badgeModerate ?? ''
  if (level === 'low') return css.badgeLow ?? ''
  if (level === 'none') return css.badgeNone ?? ''
  return ''
}

function formatRange(start: string | null, end: string | null): string {
  if (!start && !end) return '—'
  const fmt = (v: string | null) => (v ? v.replace('T', ' ').slice(5, 16) : '—')
  return `${fmt(start)} ~ ${fmt(end)}`
}

function formatJsonNote(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
    return entries.join(' · ')
  }
  return String(value)
}

function sortRules(rules: readonly AgriRiskRuleResult[]): readonly AgriRiskRuleResult[] {
  return [...rules].sort((a, b) => (TIER_SORT[b.matchTier] ?? 0) - (TIER_SORT[a.matchTier] ?? 0))
}

/**
 * Render the complete plot risk inspector with evidence comparison, review form, and history.
 * @param props - Selected plot context, active scan assessments, and detail/review/history loaders.
 * @returns Inspector body content for {@link MapWorkbenchShell}.
 */
export function PlotRiskInspector({
  t,
  plotId,
  summary,
  assessments,
  initialAssessmentId,
  getRiskAssessment,
  listRiskAssessments,
  reviewRiskAssessment,
  onReviewed,
  openGrowth,
  openFarming,
}: PlotRiskInspectorProps): ReactNode {
  const [tab, setTab] = useState<InspectorTab>('current')
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(
    initialAssessmentId ?? assessments[0]?.assessmentId ?? null,
  )
  const [detailCache, setDetailCache] = useState<Readonly<Record<string, AgriRiskAssessmentDetail>>>({})
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [historyItems, setHistoryItems] = useState<readonly AgriRiskAssessmentListItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyLoadedPlot, setHistoryLoadedPlot] = useState<string | null>(null)

  const [decision, setDecision] = useState<ReviewDecision>('confirmed')
  const [overrideLevel, setOverrideLevel] = useState<string>('moderate')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reviewNotice, setReviewNotice] = useState<string | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Reset selection when switching plot or deep-link assessment.
  useEffect(() => {
    setReviewNotice(null)
    setReviewError(null)
    if (initialAssessmentId) {
      setActiveAssessmentId(initialAssessmentId)
      return
    }
    setActiveAssessmentId(prev => {
      if (prev && assessments.some(a => a.assessmentId === prev)) return prev
      return assessments[0]?.assessmentId ?? null
    })
  }, [assessments, initialAssessmentId, plotId])

  useEffect(() => {
    setTab('current')
    setHistoryItems([])
    setHistoryLoadedPlot(null)
    setHistoryError(null)
  }, [plotId])

  const activeDetail = activeAssessmentId ? detailCache[activeAssessmentId] ?? null : null

  useEffect(() => {
    if (!activeAssessmentId || !getRiskAssessment || detailCache[activeAssessmentId]) return
    let cancelled = false
    setDetailLoading(true)
    setDetailError(null)
    void getRiskAssessment(activeAssessmentId).then(
      loaded => {
        if (!mountedRef.current || cancelled) return
        setDetailCache(prev => ({ ...prev, [activeAssessmentId]: loaded }))
        setDetailLoading(false)
      },
      err => {
        if (!mountedRef.current || cancelled) return
        setDetailError(err instanceof Error ? err.message : t('disaster.inspector.loadDetailError'))
        setDetailLoading(false)
      },
    )
    return () => { cancelled = true }
  }, [activeAssessmentId, detailCache, getRiskAssessment, t])

  const loadHistory = useCallback(async (targetPlotId: string) => {
    if (!listRiskAssessments) return
    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const res = await listRiskAssessments({ plotId: targetPlotId, limit: 20 })
      if (!mountedRef.current) return
      setHistoryItems(res.assessments)
      setHistoryLoadedPlot(targetPlotId)
    } catch (err) {
      if (mountedRef.current) {
        setHistoryError(err instanceof Error ? err.message : t('disaster.inspector.historyError'))
      }
    } finally {
      if (mountedRef.current) setHistoryLoading(false)
    }
  }, [listRiskAssessments, t])

  useEffect(() => {
    if (tab === 'history' && plotId && historyLoadedPlot !== plotId && listRiskAssessments) {
      void loadHistory(plotId)
    }
  }, [historyLoadedPlot, listRiskAssessments, loadHistory, plotId, tab])

  const sortedRules = useMemo(
    () => sortRules(activeDetail?.allRuleResults ?? []),
    [activeDetail?.allRuleResults],
  )

  const isViewingHistorical = Boolean(
    activeAssessmentId && !assessments.some(a => a.assessmentId === activeAssessmentId),
  )

  const handleSubmitReview = async (event: FormEvent) => {
    event.preventDefault()
    if (!activeAssessmentId || !reviewRiskAssessment) return
    if (decision === 'overridden' && !overrideLevel) {
      setReviewError(t('disaster.inspector.overrideRequired'))
      return
    }
    setSubmitting(true)
    setReviewError(null)
    setReviewNotice(null)
    try {
      const updated = await reviewRiskAssessment(activeAssessmentId, {
        reviewStatus: decision,
        ...(decision === 'overridden' ? { overrideLevel } : { overrideLevel: null }),
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      })
      if (!mountedRef.current) return
      setDetailCache(prev => ({ ...prev, [activeAssessmentId]: updated }))
      setComment('')
      setReviewNotice(t('disaster.inspector.reviewSaved'))
      onReviewed?.(updated)
    } catch (err) {
      if (mountedRef.current) {
        setReviewError(err instanceof Error ? err.message : t('disaster.inspector.reviewError'))
      }
    } finally {
      if (mountedRef.current) setSubmitting(false)
    }
  }

  const effectivePlotId = plotId ?? activeDetail?.plotId ?? null
  const snap = summary?.plotSnapshot ?? activeDetail?.plotSnapshot
  const landKey = landStatusLabelKey(summary?.landStatus ?? activeDetail?.landStatus ?? null)

  if (!effectivePlotId) {
    return (
      <div className={css.inspectorBody}>
        <div className={css.emptyState}>{t('disaster.inspector.empty')}</div>
      </div>
    )
  }

  return (
    <div className={css.inspectorBody}>
      <div className={css.metaGrid}>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.col.plot')}</div>
          <div className={css.metaValue}>{snap?.plotName ?? effectivePlotId}</div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.filter.town')}</div>
          <div className={css.metaValue}>
            {[snap?.town, snap?.village].filter(Boolean).join(' · ') || '—'}
          </div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.inspector.area')}</div>
          <div className={css.metaValue}>
            {snap?.areaMu === null || snap?.areaMu === undefined ? '—' : `${snap.areaMu} ${t('growth.mu')}`}
          </div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.filter.level')}</div>
          <div className={css.metaValue}>
            {summary
              ? t(levelLabelKey(summary.overallRiskLevel))
              : activeDetail
                ? t(levelLabelKey(activeDetail.overrideLevel ?? activeDetail.overallRiskLevel))
                : '—'}
          </div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.inspector.station')}</div>
          <div className={css.metaValue}>{snap?.primaryStationId ?? '—'}</div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.inspector.landStatus')}</div>
          <div className={css.metaValue}>{landKey ? t(landKey) : '—'}</div>
        </div>
      </div>

      <div className={css.group}>
        {openGrowth && (
          <button
            type="button"
            className={css.ghostBtn}
            onClick={() => openGrowth({ plotId: effectivePlotId as AgriPlotId })}
          >
            {t('disaster.action.openGrowth')}
          </button>
        )}
        {openFarming && (
          <button
            type="button"
            className={css.ghostBtn}
            onClick={() => openFarming({ plotId: effectivePlotId })}
          >
            {t('disaster.action.openFarming')}
          </button>
        )}
      </div>

      <div className={css.segmented} role="tablist" aria-label={t('disaster.inspector.tabsLabel')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'current'}
          className={tab === 'current' ? `${css.segBtn} ${css.segBtnActive}` : css.segBtn}
          onClick={() => setTab('current')}
        >
          {t('disaster.inspector.tabCurrent')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={tab === 'history' ? `${css.segBtn} ${css.segBtnActive}` : css.segBtn}
          onClick={() => setTab('history')}
        >
          {t('disaster.inspector.tabHistory')}
        </button>
      </div>

      {tab === 'current' ? (
        <div className={css.cardList}>
          {assessments.length === 0 ? (
            <div className={css.emptyState}>{t('disaster.inspector.noAssessments')}</div>
          ) : (
            assessments.map(a => {
              const selected = a.assessmentId === activeAssessmentId
              const effLevel = a.reviewStatus === 'overridden' && a.overrideLevel ? a.overrideLevel : a.overallRiskLevel
              return (
                <button
                  key={a.assessmentId}
                  type="button"
                  aria-pressed={selected}
                  className={selected ? `${css.selectableCard} ${css.selectableCardActive}` : css.selectableCard}
                  onClick={() => {
                    setActiveAssessmentId(a.assessmentId)
                    setReviewNotice(null)
                    setReviewError(null)
                  }}
                >
                  <div className={css.group}>
                    <span className={css.badge}>
                      {a.track === 'observation' ? t('disaster.track.observation') : t('disaster.track.forecast')}
                    </span>
                    {a.parentRole && (
                      <span className={css.badge}>{a.parentRole === 'female' ? t('growth.female') : t('growth.male')}</span>
                    )}
                    <span className={css.badge}>{a.growthStage ?? '—'}</span>
                    <span className={[css.badge, badgeClass(effLevel)].filter(Boolean).join(' ')}>
                      {t(levelLabelKey(effLevel))}
                    </span>
                    <span className={css.badge}>{t(reviewLabelKey(a.reviewStatus))}</span>
                  </div>
                  <div className={css.subText}>
                    {formatRange(a.stageWindowStart ?? a.windowStart, a.stageWindowEnd ?? a.windowEnd)}
                    {a.stageSource ? ` · ${a.stageSource}` : ''}
                  </div>
                  <div className={css.subText}>
                    {t('disaster.inspector.triggeredSummary', {
                      triggered: a.triggeredCount,
                      approaching: a.approachingCount,
                    })}
                  </div>
                </button>
              )
            })
          )}
        </div>
      ) : (
        <div className={css.cardList}>
          {listRiskAssessments && (
            <div className={css.group}>
              <button
                type="button"
                className={css.ghostBtn}
                disabled={historyLoading}
                onClick={() => { void loadHistory(effectivePlotId) }}
              >
                {t('disaster.inspector.historyRefresh')}
              </button>
            </div>
          )}
          {historyError && (
            <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{historyError}</div>
          )}
          {historyLoading ? (
            <div className={css.emptyState}>{t('disaster.inspector.historyLoading')}</div>
          ) : historyItems.length === 0 ? (
            <div className={css.emptyState}>{t('disaster.inspector.historyEmpty')}</div>
          ) : (
            historyItems.map(item => {
              const selected = item.assessmentId === activeAssessmentId
              const effLevel = item.reviewStatus === 'overridden' && item.overrideLevel
                ? item.overrideLevel
                : item.overallRiskLevel
              return (
                <button
                  key={item.assessmentId}
                  type="button"
                  aria-pressed={selected}
                  className={selected ? `${css.selectableCard} ${css.selectableCardActive}` : css.selectableCard}
                  onClick={() => {
                    setActiveAssessmentId(item.assessmentId)
                    setReviewNotice(null)
                    setReviewError(null)
                  }}
                >
                  <div className={css.group}>
                    <span className={css.badge}>
                      {item.track === 'observation' ? t('disaster.track.observation') : t('disaster.track.forecast')}
                    </span>
                    {item.parentRole && (
                      <span className={css.badge}>{item.parentRole === 'female' ? t('growth.female') : t('growth.male')}</span>
                    )}
                    <span className={[css.badge, badgeClass(effLevel)].filter(Boolean).join(' ')}>
                      {t(levelLabelKey(effLevel))}
                    </span>
                    <span className={css.badge}>{t(reviewLabelKey(item.reviewStatus))}</span>
                  </div>
                  <div className={css.subText}>
                    {item.createdAt.replace('T', ' ').slice(0, 16)} · {item.growthStage ?? '—'}
                    {item.scanId ? ` · ${item.scanId}` : ''}
                  </div>
                </button>
              )
            })
          )}
        </div>
      )}

      {isViewingHistorical && activeAssessmentId && (
        <div className={`${css.noticeBanner} ${css.infoBanner}`}>
          {t('disaster.inspector.viewingHistorical', { id: activeAssessmentId })}
        </div>
      )}

      {detailError && (
        <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{detailError}</div>
      )}

      {detailLoading && (
        <div className={css.emptyState}>{t('disaster.inspector.loadingDetail')}</div>
      )}

      {activeDetail && !detailLoading && (
        <>
          {activeDetail.parameterStatus === 'demonstration_unverified' && (
            <div className={css.noticeBanner}>{t('disaster.inspector.demoParamNotice')}</div>
          )}

          {activeDetail.missingElements.length > 0 && (
            <div className={css.noticeBanner}>
              {t('disaster.inspector.missingElements', { items: activeDetail.missingElements.join('、') })}
            </div>
          )}

          <section className={css.inspectorSection} aria-label={t('disaster.inspector.rulesHeading')}>
            <h3 className={css.sectionTitle}>{t('disaster.inspector.rulesHeading')}</h3>
            {sortedRules.length === 0 ? (
              <div className={css.emptyState}>{t('disaster.inspector.noRules')}</div>
            ) : (
              sortedRules.map(rule => (
                <div key={`${rule.ruleId}-${rule.ruleVersion}`} className={css.ruleCard}>
                  <div className={css.ruleTitle}>
                    {rule.hazardLabel} · {rule.ruleName} ({rule.ruleVersion})
                  </div>
                  <div className={css.group}>
                    <span className={[css.badge, badgeClass(rule.riskLevel)].filter(Boolean).join(' ')}>
                      {t(levelLabelKey(rule.riskLevel))} · {t(tierLabelKey(rule.matchTier))}
                    </span>
                    <span className={css.badge}>{t(proofLabelKey(rule.proofState))}</span>
                    {rule.approachingStatus === 'unconfigured' && (
                      <span className={css.badge}>{t('disaster.approachingUnconfigured')}</span>
                    )}
                  </div>
                  <div className={css.subText}>{rule.detail}</div>
                  <div className={css.subText}>
                    {rule.peakValue !== null && `${t('disaster.inspector.peak', { value: rule.peakValue })} · `}
                    {rule.matchedHours > 0 && `${t('disaster.inspector.durationHours', { hours: rule.matchedHours })} · `}
                    {rule.matchedDays > 0 && `${t('disaster.inspector.durationDays', { days: rule.matchedDays })} · `}
                    {formatRange(rule.matchedStart, rule.matchedEnd)}
                  </div>
                  {rule.sourceRef && (
                    <div className={css.subText}>
                      {t('disaster.inspector.sourceRef')}: {formatJsonNote(rule.sourceRef)}
                    </div>
                  )}
                  {rule.assumptionNotes.length > 0 && (
                    <div className={css.subText}>
                      {t('disaster.inspector.assumptions')}: {rule.assumptionNotes.map(formatJsonNote).join('；')}
                    </div>
                  )}
                  {rule.advisoryConditions.length > 0 && (
                    <div className={css.subText}>
                      {t('disaster.inspector.advisory')}: {rule.advisoryConditions.map(formatJsonNote).join('；')}
                    </div>
                  )}
                </div>
              ))
            )}
          </section>

          <section className={css.inspectorSection} aria-label={t('disaster.inspector.archiveHeading')}>
            <h3 className={css.sectionTitle}>{t('disaster.inspector.archiveHeading')}</h3>
            {activeDetail.inputRef.inputArchiveUri ? (
              <div className={css.monoLine}>
                {t('disaster.inspector.archiveUri')}: {activeDetail.inputRef.inputArchiveUri}
                {activeDetail.inputRef.inputSha256 ? ` (${activeDetail.inputRef.inputSha256.slice(0, 12)})` : ''}
              </div>
            ) : (
              <div className={css.subText}>{t('disaster.inspector.archiveNone')}</div>
            )}
          </section>

          {reviewRiskAssessment && (
            <section className={css.inspectorSection} aria-label={t('disaster.inspector.reviewHeading')}>
              <h3 className={css.sectionTitle}>{t('disaster.inspector.reviewHeading')}</h3>
              {reviewNotice && (
                <div className={`${css.noticeBanner} ${css.successBanner}`} role="status">{reviewNotice}</div>
              )}
              {reviewError && (
                <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{reviewError}</div>
              )}
              <form className={css.reviewForm} onSubmit={e => { void handleSubmitReview(e) }}>
                <label className={css.fieldCol}>
                  {t('disaster.inspector.reviewStatus')}
                  <select
                    className={css.select}
                    aria-label={t('disaster.inspector.reviewStatus')}
                    value={decision}
                    onChange={e => setDecision(e.target.value as ReviewDecision)}
                  >
                    <option value="confirmed">{t('disaster.review.confirmed')}</option>
                    <option value="overridden">{t('disaster.review.overridden')}</option>
                    <option value="rejected">{t('disaster.review.rejected')}</option>
                  </select>
                </label>

                {decision === 'overridden' && (
                  <label className={css.fieldCol}>
                    {t('disaster.inspector.overrideLevel')}
                    <select
                      className={css.select}
                      aria-label={t('disaster.inspector.overrideLevel')}
                      value={overrideLevel}
                      onChange={e => setOverrideLevel(e.target.value)}
                    >
                      {OVERRIDE_LEVELS.map(lvl => (
                        <option key={lvl} value={lvl}>{t(levelLabelKey(lvl))}</option>
                      ))}
                    </select>
                  </label>
                )}

                <label className={css.fieldCol}>
                  {t('disaster.inspector.reviewComment')}
                  <textarea
                    className={css.textarea}
                    aria-label={t('disaster.inspector.reviewComment')}
                    placeholder={t('disaster.inspector.reviewCommentPlaceholder')}
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                  />
                </label>

                <div>
                  <button type="submit" className={css.primaryBtn} disabled={submitting}>
                    {submitting ? t('disaster.inspector.submittingReview') : t('disaster.inspector.submitReview')}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className={css.inspectorSection} aria-label={t('disaster.inspector.reviewHistory')}>
            <h3 className={css.sectionTitle}>{t('disaster.inspector.reviewHistory')}</h3>
            {activeDetail.review.history.length === 0 ? (
              <div className={css.subText}>{t('disaster.inspector.noReviewHistory')}</div>
            ) : (
              activeDetail.review.history.map((entry, idx) => (
                <div key={`${entry.reviewedAt}-${idx}`} className={css.miniCard}>
                  <div className={css.group}>
                    <span className={css.badge}>{t(reviewLabelKey(entry.reviewStatus))}</span>
                    {entry.overrideLevel && (
                      <span className={[css.badge, badgeClass(entry.overrideLevel)].filter(Boolean).join(' ')}>
                        {t(levelLabelKey(entry.overrideLevel))}
                      </span>
                    )}
                    <span className={css.subText}>
                      {entry.reviewedBy} · {entry.reviewedAt.replace('T', ' ').slice(0, 16)}
                    </span>
                  </div>
                  {entry.comment && <div className={css.subText}>{entry.comment}</div>}
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  )
}
