/**
 * Workspace B2: plot-by-plot disaster verification form with area-cap checks,
 * frozen evidence summary, event status control, and per-plot revision trail.
 * @module @deepseek-ai/dsh-client-ui-agri-scene/workbench/disaster/EventVerifyView
 */
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AgriDisasterEventDetail,
  AgriDisasterEventPlotItem,
  AgriDisasterEventPlotUpsertRequest,
  AgriDisasterEventStatus,
  AgriDisasterPlotSeverity,
  AgriDisasterPlotVerificationStatus,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { SceneKey } from '../../locales.ts'
import type { LedgerPlotOption } from './EventLedgerView.tsx'
import type { DisasterT } from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link EventVerifyView}. */
export interface EventVerifyViewProps {
  readonly t: DisasterT
  readonly event: AgriDisasterEventDetail
  readonly availablePlots: readonly LedgerPlotOption[]
  readonly onUpdateStatus?: ((status: AgriDisasterEventStatus) => Promise<void>) | undefined
  readonly onUpsertPlot?: ((plotId: string, request: AgriDisasterEventPlotUpsertRequest) => Promise<void>) | undefined
  readonly onDeletePlot?: ((plotId: string) => Promise<void>) | undefined
}

interface PlotDraftState {
  readonly verificationStatus: AgriDisasterPlotVerificationStatus
  readonly affectedAreaText: string
  readonly severity: '' | AgriDisasterPlotSeverity
  readonly fieldNotes: string
}

const EVENT_STATUS_OPTIONS: readonly AgriDisasterEventStatus[] = [
  'pending_verification',
  'verifying',
  'verified',
  'assessed',
  'closed',
  'dismissed',
]

function statusLabelKey(status: AgriDisasterEventStatus): SceneKey {
  switch (status) {
    case 'pending_verification': return 'disaster.eventStatus.pending_verification'
    case 'verifying': return 'disaster.eventStatus.verifying'
    case 'verified': return 'disaster.eventStatus.verified'
    case 'assessed': return 'disaster.eventStatus.assessed'
    case 'closed': return 'disaster.eventStatus.closed'
    case 'dismissed': return 'disaster.eventStatus.dismissed'
  }
}

function makeDraftFromPlot(plot: AgriDisasterEventPlotItem): PlotDraftState {
  return {
    verificationStatus: plot.verificationStatus,
    affectedAreaText: plot.affectedAreaMu === null ? '' : String(plot.affectedAreaMu),
    severity: plot.severity ?? '',
    fieldNotes: plot.fieldNotes ?? '',
  }
}

function formatTs(value: string | null): string {
  if (!value) return '—'
  return value.replace('T', ' ').slice(0, 16)
}

function formatRevisionEntry(entry: Readonly<Record<string, JsonValue>>): string {
  const afterRaw = entry.after
  const after = typeof afterRaw === 'object' && afterRaw !== null && !Array.isArray(afterRaw)
    ? afterRaw as Readonly<Record<string, JsonValue>>
    : undefined
  const actor = entry.revised_by ?? entry.verified_by ?? entry.actor ?? entry.updated_by
  const at = entry.revised_at ?? entry.verified_at ?? entry.updated_at ?? entry.at ?? entry.timestamp
  const action = entry.action
  const status = after?.verification_status ?? entry.verification_status ?? entry.status
  const area = after?.affected_area_mu ?? entry.affected_area_mu
  const severity = after?.severity ?? entry.severity
  const notes = after?.field_notes ?? entry.field_notes
  const parts: string[] = []
  if (typeof at === 'string') parts.push(formatTs(at))
  if (typeof actor === 'string') parts.push(actor)
  if (typeof action === 'string') parts.push(action)
  if (typeof status === 'string') parts.push(status)
  if (typeof area === 'number') parts.push(`${area} mu`)
  if (typeof severity === 'string') parts.push(severity)
  if (typeof notes === 'string' && notes.trim()) parts.push(notes.trim())
  return parts.length > 0 ? parts.join(' · ') : JSON.stringify(entry)
}

/**
 * Render Workspace B2 plot-by-plot disaster verification controls and frozen evidence.
 * @param props - Selected disaster event detail, plot catalog options, and mutation handlers.
 * @returns Event verification section node.
 */
export function EventVerifyView({
  t,
  event,
  availablePlots,
  onUpdateStatus,
  onUpsertPlot,
  onDeletePlot,
}: EventVerifyViewProps): ReactNode {
  const [statusValue, setStatusValue] = useState<AgriDisasterEventStatus>(event.status)
  const [savingStatus, setSavingStatus] = useState(false)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [addPlotId, setAddPlotId] = useState('')
  const [addingPlot, setAddingPlot] = useState(false)

  const [drafts, setDrafts] = useState<Record<string, PlotDraftState>>(() =>
    Object.fromEntries(event.plots.map(p => [p.plotId, makeDraftFromPlot(p)])),
  )
  const [plotErrors, setPlotErrors] = useState<Record<string, string | null>>({})
  const [plotSavedMap, setPlotSavedMap] = useState<Record<string, string | null>>({})
  const [savingPlotId, setSavingPlotId] = useState<string | null>(null)

  useEffect(() => {
    setStatusValue(event.status)
    setDrafts(Object.fromEntries(event.plots.map(p => [p.plotId, makeDraftFromPlot(p)])))
    setPlotErrors({})
  }, [event])

  const linkedPlotIds = useMemo(() => new Set(event.plots.map(p => p.plotId)), [event.plots])
  const addablePlots = useMemo(
    () => availablePlots.filter(p => !linkedPlotIds.has(p.plotId)),
    [availablePlots, linkedPlotIds],
  )

  const liveSummary = useMemo(() => {
    let confirmedPlots = 0
    let confirmedArea = 0
    for (const plot of event.plots) {
      const draft = drafts[plot.plotId] ?? makeDraftFromPlot(plot)
      if (draft.verificationStatus === 'confirmed_affected') {
        confirmedPlots += 1
        const parsed = draft.affectedAreaText.trim() === '' ? 0 : Number(draft.affectedAreaText)
        if (Number.isFinite(parsed) && parsed > 0) confirmedArea += parsed
      }
    }
    return {
      confirmedPlots,
      confirmedArea: Math.round(confirmedArea * 100) / 100,
    }
  }, [drafts, event.plots])

  const evidenceEntries = useMemo(() => Object.entries(event.evidenceSnapshot), [event.evidenceSnapshot])

  const handleStatusSave = async (): Promise<void> => {
    if (!onUpdateStatus) return
    setSavingStatus(true)
    setStatusError(null)
    setStatusBanner(null)
    try {
      await onUpdateStatus(statusValue)
      setStatusBanner(t('disaster.verify.statusUpdated'))
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : t('disaster.verify.errorSave'))
    } finally {
      setSavingStatus(false)
    }
  }

  const handleAddPlot = async (): Promise<void> => {
    if (!onUpsertPlot || !addPlotId) return
    setAddingPlot(true)
    setStatusError(null)
    try {
      await onUpsertPlot(addPlotId, { verificationStatus: 'pending' })
      setAddPlotId('')
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : t('disaster.verify.errorSave'))
    } finally {
      setAddingPlot(false)
    }
  }

  const updatePlotDraft = (plotId: string, patch: Partial<PlotDraftState>): void => {
    setDrafts(prev => {
      const base = prev[plotId] ?? { verificationStatus: 'pending', affectedAreaText: '', severity: '', fieldNotes: '' }
      return { ...prev, [plotId]: { ...base, ...patch } }
    })
    setPlotErrors(prev => ({ ...prev, [plotId]: null }))
    setPlotSavedMap(prev => ({ ...prev, [plotId]: null }))
  }

  const handleSavePlot = async (plot: AgriDisasterEventPlotItem): Promise<void> => {
    if (!onUpsertPlot) return
    const draft = drafts[plot.plotId] ?? makeDraftFromPlot(plot)
    const rawArea = draft.affectedAreaText.trim()
    let areaValue: number | null = null
    if (draft.verificationStatus === 'not_affected') {
      areaValue = rawArea === '' ? 0 : Number(rawArea)
    } else if (rawArea !== '') {
      areaValue = Number(rawArea)
    }

    if (areaValue !== null) {
      if (!Number.isFinite(areaValue) || areaValue < 0) {
        setPlotErrors(prev => ({ ...prev, [plot.plotId]: t('disaster.verify.areaNegativeError') }))
        return
      }
      const maxArea = plot.plotSnapshot.areaMu
      if (maxArea !== null && maxArea > 0 && areaValue > maxArea) {
        setPlotErrors(prev => ({
          ...prev,
          [plot.plotId]: t('disaster.verify.areaExceedsError', { max: String(maxArea) }),
        }))
        return
      }
    }

    setSavingPlotId(plot.plotId)
    setPlotErrors(prev => ({ ...prev, [plot.plotId]: null }))
    setPlotSavedMap(prev => ({ ...prev, [plot.plotId]: null }))
    try {
      await onUpsertPlot(plot.plotId, {
        verificationStatus: draft.verificationStatus,
        affectedAreaMu: areaValue,
        severity: draft.verificationStatus === 'confirmed_affected' && draft.severity !== '' ? draft.severity : null,
        parentRole: plot.parentRole,
        stageCode: plot.stageCode,
        stageName: plot.stageName,
        fieldNotes: draft.fieldNotes.trim() || null,
      })
      setPlotSavedMap(prev => ({ ...prev, [plot.plotId]: t('disaster.verify.plotSaved') }))
    } catch (err) {
      setPlotErrors(prev => ({
        ...prev,
        [plot.plotId]: err instanceof Error ? err.message : t('disaster.verify.errorSave'),
      }))
    } finally {
      setSavingPlotId(null)
    }
  }

  const handleDeletePlot = async (plotId: string): Promise<void> => {
    if (!onDeletePlot) return
    setSavingPlotId(plotId)
    setStatusError(null)
    try {
      await onDeletePlot(plotId)
      setStatusBanner(t('disaster.verify.plotRemoved'))
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : t('disaster.verify.errorSave'))
    } finally {
      setSavingPlotId(null)
    }
  }

  return (
    <section className={css.trackSection} aria-label={t('disaster.verify.sectionTitle')}>
      <div className={css.sectionHead}>
        <div>
          <h2 className={css.sectionTitle}>{event.title}</h2>
          <div className={css.subText}>
            {event.eventId}
            {event.scanId ? ` · ${event.scanId}` : ''}
            {event.warningId ? ` · ${event.warningId}` : ''}
          </div>
        </div>
        {onUpdateStatus && (
          <div className={css.group}>
            <label className={css.filterLabel}>
              <span>{t('disaster.verify.statusLabel')}</span>
              <select
                className={css.select}
                aria-label={t('disaster.verify.statusLabel')}
                value={statusValue}
                onChange={e => setStatusValue(e.target.value as AgriDisasterEventStatus)}
              >
                {EVENT_STATUS_OPTIONS.map(st => (
                  <option key={st} value={st}>{t(statusLabelKey(st))}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={css.ghostBtn}
              disabled={savingStatus || statusValue === event.status}
              onClick={() => { void handleStatusSave() }}
            >
              {t('disaster.verify.updateStatus')}
            </button>
          </div>
        )}
      </div>

      {statusBanner && (
        <div className={`${css.noticeBanner} ${css.successBanner}`} role="status">{statusBanner}</div>
      )}
      {statusError && (
        <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{statusError}</div>
      )}

      <div className={css.summaryStrip}>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.verify.summaryConfirmedPlots')}</div>
          <div className={css.metaValue}>
            {t('disaster.verify.plotCountUnit', { count: String(liveSummary.confirmedPlots) })}
            {' / '}
            {t('disaster.verify.plotCountUnit', { count: String(event.plots.length) })}
          </div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.verify.summaryConfirmedArea')}</div>
          <div className={css.metaValue}>
            {t('disaster.verify.muUnit', { value: String(liveSummary.confirmedArea) })}
          </div>
        </div>
        <div className={css.metaCell}>
          <div className={css.metaLabel}>{t('disaster.verify.summaryTotalArea')}</div>
          <div className={css.metaValue}>
            {t('disaster.verify.muUnit', { value: String(event.totalPlotAreaMu) })}
          </div>
        </div>
      </div>

      <div className={css.fieldCol}>
        <span className={css.ruleTitle}>{t('disaster.verify.evidenceTitle')}</span>
        {evidenceEntries.length === 0 ? (
          <div className={css.subText}>{t('disaster.verify.evidenceEmpty')}</div>
        ) : (
          <pre className={css.evidencePre}>
            {evidenceEntries.map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n')}
          </pre>
        )}
      </div>

      {onUpsertPlot && addablePlots.length > 0 && (
        <div className={css.group}>
          <label className={css.filterLabel}>
            <span>{t('disaster.verify.addPlotLabel')}</span>
            <select
              className={css.select}
              aria-label={t('disaster.verify.addPlotLabel')}
              value={addPlotId}
              onChange={e => setAddPlotId(e.target.value)}
            >
              <option value="">{t('disaster.verify.addPlotPlaceholder')}</option>
              {addablePlots.map(p => (
                <option key={p.plotId} value={p.plotId}>{p.plotName} ({p.plotId})</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={css.ghostBtn}
            disabled={!addPlotId || addingPlot}
            onClick={() => { void handleAddPlot() }}
          >
            {t('disaster.verify.addPlotBtn')}
          </button>
        </div>
      )}

      {event.plots.length === 0 ? (
        <div className={css.emptyState}>{t('disaster.verify.emptyPlots')}</div>
      ) : (
        <div className={css.cardList}>
          {event.plots.map(plot => {
            const draft = drafts[plot.plotId] ?? makeDraftFromPlot(plot)
            const maxArea = plot.plotSnapshot.areaMu
            const plotName = plot.plotSnapshot.plotName ?? plot.plotId
            const busy = savingPlotId === plot.plotId
            const plotErr = plotErrors[plot.plotId]
            const plotSaved = plotSavedMap[plot.plotId]
            return (
              <div key={plot.plotId} className={css.plotVerifyCard}>
                <div className={css.sectionHead}>
                  <div>
                    <div className={css.ruleTitle}>{plotName} ({plot.plotId})</div>
                    <div className={css.subText}>
                      {plot.plotSnapshot.town ?? '—'}
                      {plot.stageName ?? plot.stageCode ? ` · ${plot.stageName ?? plot.stageCode}` : ''}
                      {maxArea !== null ? ` · ${t('disaster.verify.areaCapHint', { max: String(maxArea) })}` : ''}
                    </div>
                  </div>
                  <div className={css.subText}>
                    {plot.verifiedBy
                      ? t('disaster.verify.verifiedMeta', { user: plot.verifiedBy, time: formatTs(plot.verifiedAt) })
                      : t('disaster.verify.unverifiedMeta')}
                  </div>
                </div>

                <div className={css.verifyFormGrid}>
                  <label className={css.fieldCol}>
                    <span>{t('disaster.verify.fieldStatus')}</span>
                    <select
                      className={css.select}
                      aria-label={`${t('disaster.verify.fieldStatus')} ${plot.plotId}`}
                      value={draft.verificationStatus}
                      onChange={e => updatePlotDraft(plot.plotId, {
                        verificationStatus: e.target.value as AgriDisasterPlotVerificationStatus,
                      })}
                    >
                      <option value="pending">{t('disaster.verifyStatus.pending')}</option>
                      <option value="confirmed_affected">{t('disaster.verifyStatus.confirmed_affected')}</option>
                      <option value="not_affected">{t('disaster.verifyStatus.not_affected')}</option>
                    </select>
                  </label>

                  <label className={css.fieldCol}>
                    <span>{t('disaster.verify.fieldArea')}</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max={maxArea !== null && maxArea > 0 ? maxArea : undefined}
                      className={css.input}
                      aria-label={`${t('disaster.verify.fieldArea')} ${plot.plotId}`}
                      value={draft.affectedAreaText}
                      onChange={e => updatePlotDraft(plot.plotId, { affectedAreaText: e.target.value })}
                    />
                  </label>

                  <label className={css.fieldCol}>
                    <span>{t('disaster.verify.fieldSeverity')}</span>
                    <select
                      className={css.select}
                      aria-label={`${t('disaster.verify.fieldSeverity')} ${plot.plotId}`}
                      value={draft.severity}
                      disabled={draft.verificationStatus !== 'confirmed_affected'}
                      onChange={e => updatePlotDraft(plot.plotId, {
                        severity: e.target.value as '' | AgriDisasterPlotSeverity,
                      })}
                    >
                      <option value="">{t('disaster.severity.none')}</option>
                      <option value="light">{t('disaster.severity.light')}</option>
                      <option value="moderate">{t('disaster.severity.moderate')}</option>
                      <option value="severe">{t('disaster.severity.severe')}</option>
                    </select>
                  </label>
                </div>

                <label className={css.fieldCol}>
                  <span>{t('disaster.verify.fieldNotes')}</span>
                  <textarea
                    className={css.textarea}
                    aria-label={`${t('disaster.verify.fieldNotes')} ${plot.plotId}`}
                    placeholder={t('disaster.verify.fieldNotesPlaceholder')}
                    value={draft.fieldNotes}
                    onChange={e => updatePlotDraft(plot.plotId, { fieldNotes: e.target.value })}
                  />
                </label>

                {plotErr && (
                  <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{plotErr}</div>
                )}
                {plotSaved && (
                  <div className={`${css.noticeBanner} ${css.successBanner}`} role="status">{plotSaved}</div>
                )}

                <div className={css.group}>
                  {onUpsertPlot && (
                    <button
                      type="button"
                      className={css.primaryBtn}
                      disabled={busy}
                      onClick={() => { void handleSavePlot(plot) }}
                    >
                      {busy ? t('disaster.verify.savingPlot') : t('disaster.verify.savePlot')}
                    </button>
                  )}
                  {onDeletePlot && (
                    <button
                      type="button"
                      className={css.dangerBtn}
                      disabled={busy}
                      onClick={() => { void handleDeletePlot(plot.plotId) }}
                    >
                      {t('disaster.verify.removePlot')}
                    </button>
                  )}
                </div>

                {plot.revisionHistory.length > 0 && (
                  <div className={css.revisionList}>
                    <span className={css.subText}>
                      {t('disaster.verify.revisionTrail', { count: String(plot.revisionHistory.length) })}
                    </span>
                    {plot.revisionHistory.map((rev, idx) => (
                      <div key={`${plot.plotId}-rev-${idx}`} className={css.monoLine}>
                        {formatRevisionEntry(rev)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
