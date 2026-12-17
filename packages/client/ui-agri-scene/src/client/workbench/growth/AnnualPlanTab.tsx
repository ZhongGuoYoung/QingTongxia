/** Module 6 annual service-plan checklist and growth calendar configuration tab. */
import { useState, type ReactNode } from 'react'
import type { AnnualPlanItem } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { CalendarEditor } from './CalendarEditor.tsx'
import { colors, today, useMonitor, type MonitorActions } from './monitor.ts'
import css from './Growth.module.css'

const indicators = ['heat', 'minimum', 'mean', 'cold', 'rain', 'five_day_rain', 'wind', 'humidity', 'wet', 'dry'] as const

/**
 * Render the 8-stage annual seed-corn service checklist and calendar rules editor.
 * @param props - Authenticated monitor actions and locale helper.
 * @returns Structured annual plan management section.
 */
export function AnnualPlanTab(props: MonitorActions & { t: SceneT }): ReactNode {
  const { t } = props
  const monitor = useMonitor(props, today(), t)
  const { data, error, notice, busy } = monitor
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<AnnualPlanItem[]>([])

  const plan = data?.annual_plan ?? []
  const rows = editing ? draft : plan

  const startEdit = (): void => {
    setDraft(plan.map(item => ({
      ...item,
      core_risks: [...item.core_risks],
      required_products: [...item.required_products],
      target_users: [...item.target_users],
    })))
    setEditing(true)
  }

  const updateRow = (index: number, patch: Partial<AnnualPlanItem>): void => {
    setDraft(prev => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)))
  }

  const handleSave = async (): Promise<void> => {
    if (await monitor.save({ kind: 'annual_plan', items: draft })) setEditing(false)
  }

  return (
    <div className={css.annualTabWrap}>
      <section className={css.visualCard}>
        <header className={css.visualCardHead}>
          <div className={css.annualTabHeadText}>
            <h3 className={css.annualTabTitle}>{t('growth.annualPlanTitle')}</h3>
            <p className={css.annualTabSub}>{t('growth.annualPlanSubtitle')}</p>
          </div>
          <div className={css.townActions}>
            <button type="button" className={css.sheetToolBtn} disabled={busy} onClick={() => { monitor.reload() }}>
              {t('growth.refresh')}
            </button>
            {data?.permissions.configure && !editing && plan.length > 0 && (
              <button type="button" className={css.sheetToolBtn} disabled={busy} onClick={startEdit}>
                {t('growth.editPlan')}
              </button>
            )}
            {editing && (
              <>
                <button type="button" className={css.sheetToolBtn} disabled={busy} onClick={() => { setEditing(false) }}>
                  {t('growth.cancel')}
                </button>
                <button type="button" className={css.confirmSubmit} disabled={busy} onClick={() => { void handleSave() }}>
                  {t('growth.savePlan')}
                </button>
              </>
            )}
          </div>
        </header>

        {error && <p role="alert" className={css.annualError}>{error}</p>}
        {notice && <p role="status" className={css.annualNotice}>{notice}</p>}
        {!data && !error && <p className={css.emptyState}>{t('growth.loading')}</p>}

        {rows.length > 0 && (
          <div className={css.annualPlanList}>
            {rows.map((item, idx) => {
              const color = colors[item.stage_code] ?? '#949ca5'
              return (
                <article key={item.stage_code} className={css.annualPlanRow}>
                  <div className={css.annualPlanStageCol}>
                    <span className={css.annualGuideStage}>
                      <i className={css.kpiDot} style={{ background: color }} aria-hidden="true" />
                      <span>{item.stage_name}</span>
                    </span>
                    {item.leaf_stage && <span className={css.sourceMicro}>{item.leaf_stage}</span>}
                    {editing ? (
                      <div className={css.annualEditDates}>
                        <input
                          className={css.formControl}
                          aria-label={t('growth.normalPeriod')}
                          value={item.normal_window_label}
                          onChange={(e) => { updateRow(idx, { normal_window_label: e.target.value }) }}
                        />
                        <div className={css.annualDatePair}>
                          <input
                            className={css.formControl}
                            value={item.normal_start}
                            placeholder={t('growth.monthDayFormat')}
                            onChange={(e) => { updateRow(idx, { normal_start: e.target.value }) }}
                          />
                          <input
                            className={css.formControl}
                            value={item.normal_end}
                            placeholder={t('growth.monthDayFormat')}
                            onChange={(e) => { updateRow(idx, { normal_end: e.target.value }) }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className={css.metaChip}>
                        {item.normal_window_label} ({item.normal_start}～{item.normal_end})
                      </span>
                    )}
                  </div>

                  <div className={css.annualPlanBodyCol}>
                    {item.limits && (
                      <div>
                        <span className={css.formFieldLabel}>{t('growth.wxLimits')}</span>
                        <div className={css.weatherGrid}>
                          {indicators.map(key => {
                            const value = item.limits?.[key]
                            if (value === undefined) return null
                            return (
                              <label className={css.formField} key={key}>
                                <span>{t(`growth.limit_${key}`)}</span>
                                {editing ? (
                                  <input type="number" step="any" className={css.formControl} value={value ?? ''}
                                    onChange={event => {
                                      const input = event.currentTarget
                                      const limit = input.value === '' ? null : input.valueAsNumber
                                      updateRow(idx, { limits: { ...item.limits, [key]: limit } })
                                    }}
                                  />
                                ) : <strong>{value ?? '—'}</strong>}
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    )}
                    <div className={css.annualRiskTags}>
                      {item.core_risks.map(risk => <span key={risk} className={css.annualRiskTag}>{risk}</span>)}
                      {item.target_users.map(user => <span key={user} className={css.metaChip}>{user}</span>)}
                    </div>
                    {editing ? (
                      <div className={css.annualEditFields}>
                        <label className={css.formField}>
                          <span className={css.formFieldLabel}>{t('growth.thresholdSummary')}</span>
                          <input
                            className={css.formControl}
                            value={item.threshold_summary}
                            onChange={(e) => { updateRow(idx, { threshold_summary: e.target.value }) }}
                          />
                        </label>
                        <label className={css.formField}>
                          <span className={css.formFieldLabel}>{t('growth.serviceFocus')}</span>
                          <input
                            className={css.formControl}
                            value={item.service_focus}
                            onChange={(e) => { updateRow(idx, { service_focus: e.target.value }) }}
                          />
                        </label>
                      </div>
                    ) : (
                      <>
                        {item.threshold_summary && (
                          <div className={css.annualGuideRow}>
                            <span className={css.annualGuideKey}>{t('growth.thresholdSummary')}</span>
                            <span className={css.annualGuideVal}>{item.threshold_summary}</span>
                          </div>
                        )}
                        {item.service_focus && (
                          <div className={css.annualGuideRow}>
                            <span className={css.annualGuideKey}>{t('growth.serviceFocus')}</span>
                            <span className={css.annualGuideVal}>{item.service_focus}</span>
                          </div>
                        )}
                        {item.required_products.length > 0 && (
                          <div className={css.annualGuideRow}>
                            <span className={css.annualGuideKey}>{t('growth.requiredMaterials')}</span>
                            <span className={css.annualGuideVal}>{item.required_products.join(' · ')}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <CalendarEditor {...props} />
    </div>
  )
}
