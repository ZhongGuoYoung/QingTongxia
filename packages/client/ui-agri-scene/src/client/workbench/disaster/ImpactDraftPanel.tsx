/**
 * Workspace B3: Template B disaster impact assessment draft panel enforcing D6:
 * sections 1–3 auto-drafted (read-only), sections 4–5 manual-only and preserved
 * across regenerations, section 6 forecast auto-draft with explicit review badge,
 * and draft-only submission into Service Products (never auto-published).
 * @module @deepseek-ai/dsh-client-ui-agri-scene/workbench/disaster/ImpactDraftPanel
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AgriDisasterEventDetail,
  AgriDisasterImpactSection,
  AgriDisasterSubmitProductResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { DisasterT } from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link ImpactDraftPanel}. */
export interface ImpactDraftPanelProps {
  readonly t: DisasterT
  readonly event: AgriDisasterEventDetail
  readonly onDraftImpact?: (() => Promise<AgriDisasterEventDetail>) | undefined
  readonly onSaveManualSections?: ((manual: {
    readonly yieldQualityImpact: string
    readonly recoveryMeasures: string
  }) => Promise<AgriDisasterEventDetail>) | undefined
  readonly onSubmitProduct?: (() => Promise<AgriDisasterSubmitProductResult>) | undefined
  readonly openProducts?: ((productId?: string) => void) | undefined
}

const AUTO_SECTION_CODES = new Set([
  'event_overview',
  'indicator_comparison',
  'stage_impact_analysis',
])

function readSectionBody(
  sections: readonly AgriDisasterImpactSection[],
  code: AgriDisasterImpactSection['sectionCode'],
): string {
  return sections.find(s => s.sectionCode === code)?.body ?? ''
}

function formatTs(value: string | null): string {
  if (!value) return '—'
  return value.replace('T', ' ').slice(0, 16)
}

/**
 * Render Workspace B3 Template B impact assessment drafting and submission controls.
 * @param props - Active disaster event detail and draft/save/submit RPC callbacks.
 * @returns The Template B draft panel section.
 */
export function ImpactDraftPanel({
  t,
  event,
  onDraftImpact,
  onSaveManualSections,
  onSubmitProduct,
  openProducts,
}: ImpactDraftPanelProps): ReactNode {
  const sections = event.impactDraftJson?.sections ?? []
  const serverSec4 = readSectionBody(sections, 'yield_quality_impact')
  const serverSec5 = readSectionBody(sections, 'recovery_measures')

  const [yieldQualityImpact, setYieldQualityImpact] = useState(serverSec4)
  const [recoveryMeasures, setRecoveryMeasures] = useState(serverSec5)
  const [drafting, setDrafting] = useState(false)
  const [savingManual, setSavingManual] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submittedProductId, setSubmittedProductId] = useState<string | null>(event.productId)

  const prevEventIdRef = useRef(event.eventId)

  useEffect(() => {
    if (prevEventIdRef.current !== event.eventId) {
      prevEventIdRef.current = event.eventId
      setYieldQualityImpact(serverSec4)
      setRecoveryMeasures(serverSec5)
      setSubmittedProductId(event.productId)
      setNotice(null)
      setError(null)
      return
    }
    setSubmittedProductId(event.productId)
    if (serverSec4) setYieldQualityImpact(prev => (prev.trim() === '' ? serverSec4 : prev))
    if (serverSec5) setRecoveryMeasures(prev => (prev.trim() === '' ? serverSec5 : prev))
  }, [event.eventId, event.productId, serverSec4, serverSec5])

  const autoSections = useMemo(
    () => sections
      .filter(s => AUTO_SECTION_CODES.has(s.sectionCode))
      .sort((a, b) => a.sectionNo - b.sectionNo),
    [sections],
  )

  const forecastSection = useMemo(
    () => sections.find(s => s.sectionCode === 'secondary_risk_outlook') ?? null,
    [sections],
  )

  const handleDraft = async (): Promise<void> => {
    if (!onDraftImpact) return
    setDrafting(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await onDraftImpact()
      const nextSections = updated.impactDraftJson?.sections ?? []
      const next4 = readSectionBody(nextSections, 'yield_quality_impact')
      const next5 = readSectionBody(nextSections, 'recovery_measures')
      if (next4) setYieldQualityImpact(next4)
      if (next5) setRecoveryMeasures(next5)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('disaster.draft.errorDraft'))
    } finally {
      setDrafting(false)
    }
  }

  const handleSaveManual = async (): Promise<void> => {
    if (!onSaveManualSections) return
    setSavingManual(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await onSaveManualSections({
        yieldQualityImpact,
        recoveryMeasures,
      })
      const nextSections = updated.impactDraftJson?.sections ?? []
      setYieldQualityImpact(readSectionBody(nextSections, 'yield_quality_impact') || yieldQualityImpact)
      setRecoveryMeasures(readSectionBody(nextSections, 'recovery_measures') || recoveryMeasures)
      setNotice(t('disaster.draft.manualSaved'))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('disaster.draft.errorDraft'))
    } finally {
      setSavingManual(false)
    }
  }

  const handleSubmit = async (): Promise<void> => {
    if (!onSubmitProduct) return
    if (!yieldQualityImpact.trim() || !recoveryMeasures.trim()) {
      setError(t('disaster.draft.manualRequiredError'))
      return
    }
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      const manualDirty = yieldQualityImpact !== serverSec4 || recoveryMeasures !== serverSec5
      if (manualDirty && onSaveManualSections) {
        await onSaveManualSections({ yieldQualityImpact, recoveryMeasures })
      }
      const res = await onSubmitProduct()
      setSubmittedProductId(res.product.productId)
      setNotice(t('disaster.draft.submitSuccess', { productId: res.product.productId }))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('disaster.draft.errorSubmit'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className={css.trackSection} aria-label={t('disaster.draft.sectionTitle')}>
      <div className={css.sectionHead}>
        <div>
          <h2 className={css.sectionTitle}>{t('disaster.draft.sectionTitle')}</h2>
          {event.impactDraftJson?.generatedAt && (
            <div className={css.subText}>
              {t('disaster.draft.generatedAt', { time: formatTs(event.impactDraftJson.generatedAt) })}
            </div>
          )}
        </div>
        {onDraftImpact && (
          <button
            type="button"
            className={css.primaryBtn}
            disabled={drafting}
            onClick={() => { void handleDraft() }}
          >
            {drafting
              ? t('disaster.draft.generating')
              : event.impactDraftJson
                ? t('disaster.draft.regenerateBtn')
                : t('disaster.draft.generateBtn')}
          </button>
        )}
      </div>

      {/* Block 1: Auto-drafted sections 1–3 (read-only) */}
      <div className={css.draftBlock} aria-label={t('disaster.draft.autoGroupTitle')}>
        <div className={css.sectionHead}>
          <span className={css.ruleTitle}>{t('disaster.draft.autoGroupTitle')}</span>
          <span className={css.badge}>{t('disaster.draft.originAuto')}</span>
        </div>
        <span className={css.subText}>{t('disaster.draft.autoGroupHint')}</span>
        {autoSections.length === 0 ? (
          <div className={css.subText}>{t('disaster.draft.autoEmpty')}</div>
        ) : (
          autoSections.map(sec => (
            <div key={sec.sectionCode} className={css.draftSectionCard}>
              <div className={css.ruleTitle}>{sec.sectionNo}. {sec.title}</div>
              <p className={css.draftBody}>{sec.body}</p>
            </div>
          ))
        )}
      </div>

      {/* Block 2: Manual assessment sections 4–5 */}
      <div className={`${css.draftBlock} ${css.draftBlockManual}`} aria-label={t('disaster.draft.manualGroupTitle')}>
        <div className={css.sectionHead}>
          <span className={css.ruleTitle}>{t('disaster.draft.manualGroupTitle')}</span>
          <span className={`${css.badge} ${css.badgeInfo}`}>{t('disaster.draft.originManual')}</span>
        </div>
        <div className={`${css.noticeBanner} ${css.infoBanner}`}>
          {t('disaster.draft.manualPreserveHint')}
        </div>

        <label className={css.fieldCol}>
          <span>{t('disaster.draft.section4Label')}</span>
          <textarea
            className={css.textarea}
            aria-label={t('disaster.draft.section4Label')}
            placeholder={t('disaster.draft.section4Placeholder')}
            value={yieldQualityImpact}
            onChange={e => {
              setYieldQualityImpact(e.target.value)
              setError(null)
            }}
          />
        </label>

        <label className={css.fieldCol}>
          <span>{t('disaster.draft.section5Label')}</span>
          <textarea
            className={css.textarea}
            aria-label={t('disaster.draft.section5Label')}
            placeholder={t('disaster.draft.section5Placeholder')}
            value={recoveryMeasures}
            onChange={e => {
              setRecoveryMeasures(e.target.value)
              setError(null)
            }}
          />
        </label>

        {onSaveManualSections && (
          <div className={css.group}>
            <button
              type="button"
              className={css.ghostBtn}
              disabled={savingManual}
              onClick={() => { void handleSaveManual() }}
            >
              {savingManual ? t('disaster.draft.savingManual') : t('disaster.draft.saveManualBtn')}
            </button>
          </div>
        )}
      </div>

      {/* Block 3: Forecast auto-draft section 6 with D6 review badge */}
      <div className={`${css.draftBlock} ${css.draftBlockForecast}`} aria-label={t('disaster.draft.forecastGroupTitle')}>
        <div className={css.sectionHead}>
          <span className={css.ruleTitle}>{t('disaster.draft.forecastGroupTitle')}</span>
          <div className={css.group}>
            <span className={css.badge}>{t('disaster.draft.originForecast')}</span>
            {(forecastSection === null || forecastSection.needsReview) && (
              <span className={`${css.badge} ${css.badgeModerate}`}>
                {t('disaster.draft.needsReviewBadge')}
              </span>
            )}
          </div>
        </div>
        {forecastSection === null ? (
          <div className={css.subText}>{t('disaster.draft.forecastEmpty')}</div>
        ) : (
          <div className={css.draftSectionCard}>
            <div className={css.ruleTitle}>{forecastSection.sectionNo}. {forecastSection.title}</div>
            <p className={css.draftBody}>{forecastSection.body}</p>
          </div>
        )}
      </div>

      {error && (
        <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">{error}</div>
      )}
      {notice && (
        <div className={`${css.noticeBanner} ${css.successBanner}`} role="status">{notice}</div>
      )}

      <div className={css.group}>
        {onSubmitProduct && (
          <button
            type="button"
            className={css.primaryBtn}
            disabled={submitting}
            onClick={() => { void handleSubmit() }}
          >
            {submitting ? t('disaster.draft.submitting') : t('disaster.draft.submitBtn')}
          </button>
        )}
        {submittedProductId && (
          <>
            <span className={`${css.badge} ${css.badgeInfo}`}>
              {t('disaster.events.productBadge', { id: submittedProductId })}
            </span>
            {openProducts && (
              <button
                type="button"
                className={css.ghostBtn}
                onClick={() => openProducts(submittedProductId)}
              >
                {t('disaster.draft.openProductBtn')}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
