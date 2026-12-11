/**
 * Chat toolview card for Phase-2 agrometeorological risk evaluations and
 * dual-style thematic map artifacts.
 *
 * Loads authenticated thematic map PNGs through the DSH Host proxy (never from
 * session-log base64), offers one-click PNG download, style switching, report
 * drafting handoff, and T3-04 source anchor verification, manual escalation,
 * and feedback recording.
 */
import { useEffect, useRef, useState } from 'react'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type {
  AgriKnowledgeAnchorResult,
  AgriQaFeedbackResult,
  AgriQaManualTicketResult,
  AgriThematicMapArtifact,
  AgriThematicMapImageResult,
  AgriRegionalMapSelection,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { isUiActionsMeta, type UiActionsMeta } from './ui-protocol.ts'
import css from './RiskMapToolCard.module.css'

/** Host RPC and session actions injected into RiskMapToolCard. */
export interface RiskMapToolCardInjected {
  readonly dispatchUiMeta: (meta: UiActionsMeta, callId?: string) => void
  readonly fetchThematicMapImage: (artifactId: string) => Promise<AgriThematicMapImageResult>
  readonly renderThematicMap: (
    style?: 'official_report' | 'enterprise_brief',
    assessmentId?: string,
    title?: string,
    element?: string,
    region?: AgriRegionalMapSelection,
    mapType?: string,
    plotId?: string,
    hours?: number,
  ) => Promise<AgriThematicMapArtifact>
  readonly fetchKnowledgeAnchor: (documentId: string, chunkId: string) => Promise<AgriKnowledgeAnchorResult>
  readonly submitQaFeedback: (
    taskId: string,
    rating: 'helpful' | 'inaccurate' | 'missing_evidence' | 'outdated',
    comment?: string,
  ) => Promise<AgriQaFeedbackResult>
  readonly createQaManualTicket: (
    query: string,
    riskCategory?: string,
    taskId?: string,
  ) => Promise<AgriQaManualTicketResult>
  readonly sendPrompt?: (text: string) => Promise<void>
}

type RiskMapToolCardProps = ToolCallViewProps & PropsLocale<'scene'> & InjectFace<RiskMapToolCardInjected>

interface MapMetaPayload {
  readonly artifactId: string
  readonly style: 'official_report' | 'enterprise_brief'
  readonly title: string
  readonly assessmentId?: string
  readonly element?: string
  readonly region?: AgriRegionalMapSelection
  readonly mapType?: string
  readonly plotId?: string
  readonly hours?: number
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function extractMapPayload(meta: UiActionsMeta | null): MapMetaPayload | null {
  if (meta === null) return null
  const ds = meta.datasets?.['map:artifact']
  if (typeof ds === 'object' && ds !== null) {
    const r = ds as Record<string, unknown>
    if (typeof r.artifact_id === 'string') {
      return {
        artifactId: r.artifact_id,
        style: r.style === 'enterprise_brief' ? 'enterprise_brief' : 'official_report',
        title: typeof r.title === 'string' ? r.title : r.artifact_id,
        ...(typeof r.assessment_id === 'string' ? { assessmentId: r.assessment_id } : {}),
        ...(typeof r.element === 'string' ? { element: r.element } : {}),
        ...(typeof r.map_type === 'string' ? { mapType: r.map_type } : {}),
        ...(typeof r.plot_id === 'string' ? { plotId: r.plot_id } : {}),
        ...(typeof r.hours === 'number' ? { hours: r.hours } : {}),
        ...(r.map_type === 'regional_risk' ? {
          region: { assessmentIds: stringList(r.assessment_ids), unassessedPlotIds: stringList(r.unassessed_plot_ids) },
        } : {}),
      }
    }
  }
  const mapAction = meta.ui_actions.find(item => item.type === 'map_artifact.render')
  if (mapAction !== undefined && typeof mapAction.payload.artifactId === 'string') {
    return {
      artifactId: mapAction.payload.artifactId,
      style: mapAction.payload.style === 'enterprise_brief' ? 'enterprise_brief' : 'official_report',
      title: typeof mapAction.payload.title === 'string' ? mapAction.payload.title : mapAction.payload.artifactId,
      ...(typeof mapAction.payload.assessmentId === 'string' ? { assessmentId: mapAction.payload.assessmentId } : {}),
      ...(typeof mapAction.payload.element === 'string' ? { element: mapAction.payload.element } : {}),
      ...(typeof mapAction.payload.mapType === 'string' ? { mapType: mapAction.payload.mapType } : {}),
      ...(typeof mapAction.payload.plotId === 'string' ? { plotId: mapAction.payload.plotId } : {}),
      ...(typeof mapAction.payload.hours === 'number' ? { hours: mapAction.payload.hours } : {}),
    }
  }
  return null
}

/**
 * Render one risk evaluation or thematic map tool card with interactive actions.
 * @param props - Tool call state, locale helper, and Host RPC actions.
 * @returns The interactive chat card.
 */
export function RiskMapToolCard(props: RiskMapToolCardProps) {
  return <RiskMapResultCard {...props} />
}

/** Render saved map metadata in execution rows and completed deliveries. */
export function RiskMapResultCard({
  block,
  callId,
  t,
  dispatchUiMeta,
  fetchThematicMapImage,
  renderThematicMap,
  fetchKnowledgeAnchor,
  submitQaFeedback,
  createQaManualTicket,
  sendPrompt,
  dispatchInitial = true,
}: Pick<RiskMapToolCardProps, 'block' | 'callId' | 't'> & RiskMapToolCardInjected & { dispatchInitial?: boolean }) {
  const settled = 'kind' in block
  const rawMeta = settled ? block.meta : undefined
  const actionsMeta = isUiActionsMeta(rawMeta) ? rawMeta : null
  const dispatchedCallId = useRef<string | null>(null)

  const initialMap = extractMapPayload(actionsMeta)
  const [activeMap, setActiveMap] = useState<MapMetaPayload | null>(initialMap)
  const [imageResult, setImageResult] = useState<AgriThematicMapImageResult | null>(null)
  const [imageState, setImageState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [switchingStyle, setSwitchingStyle] = useState(false)
  const [imageAttempt, setImageAttempt] = useState(0)

  // T3-04 trust loop states
  const [anchor, setAnchor] = useState<AgriKnowledgeAnchorResult | null>(null)
  const [anchorState, setAnchorState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [ticketReceipt, setTicketReceipt] = useState<string | null>(null)
  const [feedbackSaved, setFeedbackSaved] = useState(false)

  useEffect(() => {
    if (initialMap !== null && activeMap === null) {
      setActiveMap(initialMap)
    }
  }, [activeMap, initialMap])

  useEffect(() => {
    if (!dispatchInitial || actionsMeta === null || dispatchedCallId.current === callId) return
    dispatchedCallId.current = callId
    dispatchUiMeta(actionsMeta, callId)
  }, [actionsMeta, callId, dispatchUiMeta, dispatchInitial])

  useEffect(() => {
    if (activeMap === null) return
    let cancelled = false
    setImageState('loading')
    void fetchThematicMapImage(activeMap.artifactId).then(
      (res) => {
        if (cancelled) return
        setImageResult(res)
        setImageState('idle')
      },
      () => {
        if (!cancelled) setImageState('error')
      },
    )
    return () => { cancelled = true }
  }, [activeMap, fetchThematicMapImage, imageAttempt])

  const displayedImage = imageResult?.artifactId === activeMap?.artifactId ? imageResult : null

  const state = !settled ? 'ongoing' : (block as { isError?: boolean }).isError ? 'error' : 'done'
  const riskDs = actionsMeta?.datasets?.['risk:evaluation'] as Record<string, unknown> | undefined
  const hasConflict = riskDs?.has_conflict === true
  const isMissingData = riskDs?.overall_status === 'pending_missing_data'
  const overallLevel = typeof riskDs?.overall_risk_level === 'string' ? riskDs.overall_risk_level : null
  const assessmentId = activeMap?.assessmentId ?? (typeof riskDs?.assessment_id === 'string' ? riskDs.assessment_id : undefined)
  const qaTaskId = assessmentId ?? callId
  const [draftState, setDraftState] = useState<'idle' | 'sending' | 'error'>('idle')

  const handleSwitchStyle = (): void => {
    if (activeMap === null || switchingStyle) return
    const nextStyle = activeMap.style === 'official_report' ? 'enterprise_brief' : 'official_report'
    setSwitchingStyle(true)
    void renderThematicMap(nextStyle, activeMap.assessmentId, activeMap.title, activeMap.element, activeMap.region, activeMap.mapType, activeMap.plotId, activeMap.hours).then(
      (rendered) => {
        setActiveMap({
          artifactId: rendered.artifactId,
          style: rendered.style,
          title: rendered.title,
          ...(rendered.assessmentId === null ? {} : { assessmentId: rendered.assessmentId }),
          ...(rendered.element === null ? {} : { element: rendered.element }),
          ...(rendered.region === undefined ? {} : { region: rendered.region }),
          mapType: rendered.mapType,
          ...(activeMap.plotId === undefined ? {} : { plotId: activeMap.plotId }),
          ...(activeMap.hours === undefined ? {} : { hours: activeMap.hours }),
        })
        setSwitchingStyle(false)
      },
      () => { setSwitchingStyle(false) },
    )
  }

  const draftPrompt = activeMap !== null
    ? t('card.draftWithMapPrompt', { artifactId: activeMap.artifactId })
    : assessmentId === undefined ? undefined : t('card.draftWithRiskPrompt', { assessmentId })
  const handleDraft = async (): Promise<void> => {
    if (sendPrompt === undefined || draftPrompt === undefined || draftState === 'sending') return
    setDraftState('sending')
    try {
      await sendPrompt(draftPrompt)
      setDraftState('idle')
    } catch (_sendFailed) {
      setDraftState('error')
    }
  }

  const handleVerifyAnchor = (docId: string, chunkId: string): void => {
    setAnchorState('loading')
    void fetchKnowledgeAnchor(docId, chunkId).then(
      (res) => {
        setAnchor(res)
        setAnchorState('idle')
      },
      () => { setAnchorState('error') },
    )
  }

  const handleEscalateManual = (): void => {
    const querySummary = actionsMeta?.message ?? activeMap?.title ?? t('card.riskTitle')
    void createQaManualTicket(querySummary, 'high_risk_agri_weather').then(
      (res) => { setTicketReceipt(res.receiptNo) },
      () => { /* keep button interactive on transient failure */ },
    )
  }

  const handleFeedback = (rating: 'helpful' | 'inaccurate'): void => {
    void submitQaFeedback(qaTaskId, rating).then(
      () => { setFeedbackSaved(true) },
      () => { setFeedbackSaved(true) },
    )
  }

  const firstAnchorRef = Array.isArray(riskDs?.knowledge_anchors)
    ? (riskDs.knowledge_anchors[0] as { document_id?: string; chunk_id?: string } | undefined)
    : undefined

  return (
    <div className={css.card} data-state={state}>
      <div className={css.header}>
        <StateDot state={state === 'ongoing' ? 'ongoing' : state === 'error' ? 'error' : 'done'} />
        <span className={css.title}>{activeMap !== null ? t('card.mapTitle') : t('card.riskTitle')}</span>
        {overallLevel !== null ? (
          <span className={overallLevel === 'high' || overallLevel === 'critical' ? `${css.badge} ${css.badgeDanger}` : css.badge}>
            {overallLevel}
          </span>
        ) : null}
        {hasConflict ? <span className={`${css.badge} ${css.badgeWarn}`}>{t('card.conflictBadge')}</span> : null}
        {isMissingData ? <span className={`${css.badge} ${css.badgeWarn}`}>{t('card.missingDataBadge')}</span> : null}
      </div>

      {actionsMeta !== null && actionsMeta.message !== '' ? (
        <p className={css.summary}>{actionsMeta.message}</p>
      ) : null}

      {activeMap !== null ? (
        <div className={css.previewWrap}>
          {imageState === 'loading' ? <span>{t('card.loadingImage')}</span> : null}
          {imageState === 'error' ? <div role="alert">
            <span>{t('card.imageError')}</span>
            <button type="button" className={css.actionBtn} onClick={() => setImageAttempt(value => value + 1)}>{t('delivery.retry')}</button>
          </div> : null}
          {displayedImage !== null ? (
            <img className={css.previewImg} src={displayedImage.dataUrl} alt={activeMap.title} />
          ) : null}
          <div className={css.actions}>
            {displayedImage !== null ? (
              <a className={`${css.actionBtn} ${css.actionBtnPrimary}`} href={displayedImage.dataUrl} download={displayedImage.filename}>
                {t('card.downloadPng')}
              </a>
            ) : null}
            <button type="button" className={css.actionBtn} disabled={switchingStyle} onClick={handleSwitchStyle}>
              {activeMap.style === 'official_report' ? t('card.switchEnterprise') : t('card.switchOfficial')}
            </button>
          </div>
        </div>
      ) : null}

      {sendPrompt !== undefined && draftPrompt !== undefined ? (
        <div className={css.actions}>
          <button type="button" className={css.actionBtn} disabled={draftState === 'sending'} onClick={() => { void handleDraft() }}>
            {activeMap !== null ? t('card.draftWithMap') : t('card.draftWithRisk')}
          </button>
          {draftState === 'error' ? <span role="alert">{t('card.draftFailed')}</span> : null}
        </div>
      ) : null}

      {settled && state === 'done' ? (
        <div className={css.actions}>
          {firstAnchorRef?.document_id !== undefined && firstAnchorRef.chunk_id !== undefined ? (
            <button
              type="button"
              className={css.actionBtn}
              onClick={() => { handleVerifyAnchor(firstAnchorRef.document_id!, firstAnchorRef.chunk_id!) }}
            >
              {t('card.viewAnchor')}
            </button>
          ) : null}
          {ticketReceipt === null ? (
            <button type="button" className={css.actionBtn} onClick={handleEscalateManual}>
              {t('card.escalateManual')}
            </button>
          ) : (
            <span className={css.receiptNote}>{t('card.escalatedReceipt')}: {ticketReceipt}</span>
          )}
          {feedbackSaved ? (
            <span className={css.receiptNote}>{t('card.feedbackDone')}</span>
          ) : (
            <>
              <button type="button" className={css.actionBtn} onClick={() => { handleFeedback('helpful') }}>
                {t('card.feedbackHelpful')}
              </button>
              <button type="button" className={css.actionBtn} onClick={() => { handleFeedback('inaccurate') }}>
                {t('card.feedbackInaccurate')}
              </button>
            </>
          )}
        </div>
      ) : null}

      {anchorState === 'loading' ? <span>{t('card.anchorLoading')}</span> : null}
      {anchorState === 'error' ? <span>{t('card.anchorFailed')}</span> : null}
      {anchor !== null ? (
        <div className={css.anchorBox} role="dialog" aria-label={t('card.anchorTitle')}>
          <div className={css.anchorHeader}>
            <span>{anchor.documentTitle} ({anchor.documentVersion}) · {t('card.anchorVerified')}</span>
            <button type="button" className={css.actionBtn} onClick={() => { setAnchor(null) }}>×</button>
          </div>
          <pre className={css.anchorContent}>{anchor.content}</pre>
        </div>
      ) : null}
    </div>
  )
}
