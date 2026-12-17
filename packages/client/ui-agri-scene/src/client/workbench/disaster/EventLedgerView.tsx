/**
 * Workspace B1: disaster event ledger with status/hazard filters and manual registration.
 * @module @deepseek-ai/dsh-client-ui-agri-scene/workbench/disaster/EventLedgerView
 */
import { useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AgriDisasterEventCreateRequest,
  AgriDisasterEventStatus,
  AgriDisasterEventSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import { DISASTER_HAZARD_CODES, type DisasterT } from './types.ts'
import css from './Disaster.module.css'

/** Minimal plot option offered when creating a manual disaster event. */
export interface LedgerPlotOption {
  readonly plotId: string
  readonly plotName: string
  readonly town: string
}

/** Props for {@link EventLedgerView}. */
export interface EventLedgerViewProps {
  readonly t: DisasterT
  readonly events: readonly AgriDisasterEventSummary[]
  readonly selectedEventId: string | null
  readonly statusFilter: '' | AgriDisasterEventStatus
  readonly hazardFilter: string
  readonly loading: boolean
  readonly error: string | null
  readonly availablePlots: readonly LedgerPlotOption[]
  readonly onStatusFilterChange: (status: '' | AgriDisasterEventStatus) => void
  readonly onHazardFilterChange: (hazard: string) => void
  readonly onSelectEvent: (eventId: string) => void
  readonly onRefresh: () => void
  readonly onCreateManualEvent?: ((request: AgriDisasterEventCreateRequest) => Promise<void>) | undefined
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

function statusBadgeClass(status: AgriDisasterEventStatus): string {
  if (status === 'pending_verification') return css.badgeModerate ?? ''
  if (status === 'verifying') return css.badgeInfo ?? ''
  if (status === 'verified' || status === 'assessed' || status === 'closed') return css.badgeCompleted ?? ''
  return ''
}

function sourceLabelKey(sourceType: AgriDisasterEventSummary['sourceType']): SceneKey {
  switch (sourceType) {
    case 'scan': return 'disaster.eventSource.scan'
    case 'warning': return 'disaster.eventSource.warning'
    case 'manual': return 'disaster.eventSource.manual'
  }
}

function hazardLabel(t: DisasterT, hazard: string): string {
  switch (hazard) {
    case 'heat_stress': return t('disaster.hazard.heat_stress')
    case 'low_temperature': return t('disaster.hazard.low_temperature')
    case 'early_frost': return t('disaster.hazard.early_frost')
    case 'continuous_rain': return t('disaster.hazard.continuous_rain')
    case 'heavy_rain': return t('disaster.hazard.heavy_rain')
    case 'high_wind': return t('disaster.hazard.high_wind')
    case 'wind_rain_lodging': return t('disaster.hazard.wind_rain_lodging')
    case 'drought': return t('disaster.hazard.drought')
    default: return hazard
  }
}

/**
 * Render the Workspace B1 disaster event ledger with filters, event cards, and manual creation form.
 * @param props - Filtered events, active selection, filter handlers, and creation callback.
 * @returns The event ledger sidebar section.
 */
export function EventLedgerView({
  t,
  events,
  selectedEventId,
  statusFilter,
  hazardFilter,
  loading,
  error,
  availablePlots,
  onStatusFilterChange,
  onHazardFilterChange,
  onSelectEvent,
  onRefresh,
  onCreateManualEvent,
}: EventLedgerViewProps): ReactNode {
  const [creatingOpen, setCreatingOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [hazard, setHazard] = useState<string>(DISASTER_HAZARD_CODES[0] ?? 'heat_stress')
  const [summaryNote, setSummaryNote] = useState('')
  const [selectedPlotIds, setSelectedPlotIds] = useState<readonly string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const togglePlot = (plotId: string): void => {
    setSelectedPlotIds(prev => (prev.includes(plotId) ? prev.filter(id => id !== plotId) : [...prev, plotId]))
  }

  const handleSubmit = async (): Promise<void> => {
    if (!onCreateManualEvent) return
    const trimmed = title.trim()
    if (!trimmed) {
      setFormError(t('disaster.events.titleRequired'))
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      await onCreateManualEvent({
        title: trimmed,
        hazard,
        sourceType: 'manual',
        ...(summaryNote.trim() ? { summaryNote: summaryNote.trim() } : {}),
        ...(selectedPlotIds.length > 0 ? { plotIds: selectedPlotIds } : {}),
      })
      setTitle('')
      setSummaryNote('')
      setSelectedPlotIds([])
      setCreatingOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('disaster.events.errorCreate'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className={css.eventsLedger} aria-label={t('disaster.events.ledgerTitle')}>
      <div className={css.sectionHead}>
        <div className={css.group}>
          <h2 className={css.sectionTitle}>{t('disaster.events.ledgerTitle')}</h2>
          <span className={css.badge}>{events.length}</span>
        </div>
        <div className={css.group}>
          <button type="button" className={css.ghostBtn} onClick={onRefresh} disabled={loading}>
            {t('disaster.events.refresh')}
          </button>
          {onCreateManualEvent && (
            <button
              type="button"
              className={css.primaryBtn}
              onClick={() => {
                setCreatingOpen(prev => !prev)
                setFormError(null)
              }}
            >
              {creatingOpen ? t('disaster.events.cancelNew') : t('disaster.events.newManual')}
            </button>
          )}
        </div>
      </div>

      <div className={css.group}>
        <label className={css.filterLabel}>
          <span>{t('disaster.events.filterStatus')}</span>
          <select
            className={css.select}
            aria-label={t('disaster.events.filterStatus')}
            value={statusFilter}
            onChange={e => onStatusFilterChange(e.target.value as '' | AgriDisasterEventStatus)}
          >
            <option value="">{t('disaster.filter.allOption')}</option>
            {EVENT_STATUS_OPTIONS.map(st => (
              <option key={st} value={st}>{t(statusLabelKey(st))}</option>
            ))}
          </select>
        </label>

        <label className={css.filterLabel}>
          <span>{t('disaster.events.filterHazard')}</span>
          <select
            className={css.select}
            aria-label={t('disaster.events.filterHazard')}
            value={hazardFilter}
            onChange={e => onHazardFilterChange(e.target.value)}
          >
            <option value="">{t('disaster.filter.allOption')}</option>
            {DISASTER_HAZARD_CODES.map(code => (
              <option key={code} value={code}>{hazardLabel(t, code)}</option>
            ))}
          </select>
        </label>
      </div>

      {creatingOpen && (
        <div className={css.ruleCard}>
          <label className={css.fieldCol}>
            <span>{t('disaster.events.fieldTitle')}</span>
            <input
              type="text"
              className={css.input}
              aria-label={t('disaster.events.fieldTitle')}
              placeholder={t('disaster.events.fieldTitlePlaceholder')}
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </label>
          <label className={css.fieldCol}>
            <span>{t('disaster.events.fieldHazard')}</span>
            <select
              className={css.select}
              aria-label={t('disaster.events.fieldHazard')}
              value={hazard}
              onChange={e => setHazard(e.target.value)}
            >
              {DISASTER_HAZARD_CODES.map(code => (
                <option key={code} value={code}>{hazardLabel(t, code)}</option>
              ))}
            </select>
          </label>
          <label className={css.fieldCol}>
            <span>{t('disaster.events.fieldNote')}</span>
            <textarea
              className={css.textarea}
              aria-label={t('disaster.events.fieldNote')}
              placeholder={t('disaster.events.fieldNotePlaceholder')}
              value={summaryNote}
              onChange={e => setSummaryNote(e.target.value)}
            />
          </label>
          {availablePlots.length > 0 && (
            <div className={css.fieldCol}>
              <span>{t('disaster.events.fieldPlots')}</span>
              <div className={css.plotCheckList}>
                {availablePlots.map(plot => (
                  <label key={plot.plotId} className={css.plotCheckItem}>
                    <input
                      type="checkbox"
                      checked={selectedPlotIds.includes(plot.plotId)}
                      onChange={() => togglePlot(plot.plotId)}
                    />
                    <span>{plot.plotName} ({plot.plotId})</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          {formError && (
            <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{formError}</div>
          )}
          <div className={css.group}>
            <button
              type="button"
              className={css.primaryBtn}
              disabled={submitting}
              onClick={() => { void handleSubmit() }}
            >
              {submitting ? t('disaster.events.creating') : t('disaster.events.createSubmit')}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{error}</div>
      )}

      {loading ? (
        <div className={css.emptyState}>{t('disaster.events.loadingList')}</div>
      ) : events.length === 0 ? (
        <div className={css.emptyState}>{t('disaster.events.emptyLedger')}</div>
      ) : (
        <div className={css.cardList}>
          {events.map(item => {
            const verifiedCount = item.confirmedPlotCount + item.notAffectedPlotCount
            const isSelected = item.eventId === selectedEventId
            return (
              <button
                key={item.eventId}
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                className={isSelected ? `${css.selectableCard} ${css.selectableCardActive}` : css.selectableCard}
                onClick={() => onSelectEvent(item.eventId)}
              >
                <div className={css.eventCardHead}>
                  <span className={css.eventCardTitle}>{item.title}</span>
                  <span className={[css.badge, statusBadgeClass(item.status)].filter(Boolean).join(' ')}>
                    {t(statusLabelKey(item.status))}
                  </span>
                </div>
                <div className={css.group}>
                  <span className={css.badge}>{hazardLabel(t, item.hazard)}</span>
                  <span className={css.badge}>{t(sourceLabelKey(item.sourceType))}</span>
                  {item.productId && (
                    <span className={`${css.badge} ${css.badgeInfo}`}>
                      {t('disaster.events.productBadge', { id: item.productId })}
                    </span>
                  )}
                </div>
                <div className={css.subText}>
                  {t('disaster.events.plotProgress', {
                    verified: String(verifiedCount),
                    total: String(item.totalPlotCount),
                  })}
                  {' · '}
                  {t('disaster.events.affectedAreaSummary', {
                    area: String(item.confirmedAffectedAreaMu),
                  })}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
