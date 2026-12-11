/** Readable view of the risk evidence saved with a product version. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { AgriServiceProduct } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { SceneKey } from '../../locales.ts'
import css from './ProductWorkbenchPage.module.css'

type Translate = PropsLocale<'scene'>['t']

const riskLabels = new Map<string, SceneKey>([
  ['critical', 'products.riskCritical'],
  ['high', 'workbench.riskLevelHigh'],
  ['moderate', 'workbench.riskLevelModerate'],
  ['low', 'workbench.riskLevelLow'],
  ['none', 'products.riskNone'],
  ['pending_missing_data', 'card.missingDataBadge'],
])

const factLabels = new Map<string, SceneKey>([
  ['temperature_c', 'metric.temperature'],
  ['precipitation_mm', 'metric.precipitation'],
  ['wind_speed_ms', 'metric.windSpeed'],
  ['relative_humidity_pct', 'metric.humidity'],
  ['soil_moisture_pct', 'metric.soilMoisture'],
  ['tasseling_silking', 'case.stagePollination'],
  ['seedling', 'case.stageSeedling'],
  ['grain_filling', 'case.stageFilling'],
  ['filling', 'case.stageFilling'],
  ['maturity', 'case.stageMaturity'],
])

function factLabel(value: string, t: Translate): string {
  const key = factLabels.get(value)
  return key === undefined ? value : t(key)
}

function record(value: JsonValue | undefined): Record<string, JsonValue> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined
}

function records(value: JsonValue | undefined): Record<string, JsonValue>[] {
  return Array.isArray(value) ? value.map(record).filter(item => item !== undefined) : []
}

function text(value: JsonValue | undefined): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

function riskLabel(value: JsonValue | undefined, t: Translate): string {
  const name = text(value)
  const key = name === undefined ? undefined : riskLabels.get(name)
  return key === undefined ? (name ?? t('products.unknown')) : t(key)
}

function AssessmentFact({ assessment, t }: { assessment: Record<string, JsonValue>; t: Translate }) {
  const missing = Array.isArray(assessment.missing_elements) ? assessment.missing_elements.map(value => factLabel(String(value), t)).join('、') : ''
  const review = record(assessment.review)
  const reviewStatus = review?.review_status
  const rules = records(assessment.triggered_rules)
  const plot = text(assessment.plot_name) ?? text(assessment.plot_id) ?? t('products.unknown')
  const id = text(assessment.assessment_id) ?? t('products.unknown')
  const outcome = riskLabel(assessment.overall_risk_level, t)
  const start = text(assessment.window_start)?.replace('T', ' ')
  const end = text(assessment.window_end)?.replace('T', ' ')
  return <article className={css.factCard}>
    <h4>{plot}</h4>
    <p>{t('products.factOutcome', { id, outcome })}</p>
    {start !== undefined && end !== undefined ? <p>{t('products.factWindow', { start, end })}</p> : null}
    {typeof assessment.growth_stage === 'string' ? <p>{t('products.factStage', { stage: factLabel(assessment.growth_stage, t) })}</p> : null}
    {typeof assessment.forecast_run_id === 'string' ? <p>{t('products.factRun', { run: assessment.forecast_run_id })}</p> : null}
    {missing !== '' ? <p className={css.factNotice}>{t('products.factMissing', { fields: missing })}</p> : null}
    {assessment.has_conflict === true ? <p className={css.factNotice}>{t('products.factConflict')}</p> : null}
    {assessment.parameter_status === 'demonstration_unverified' ? <p className={css.factNotice}>{t('products.factDemo')}</p> : null}
    {reviewStatus === 'confirmed' || reviewStatus === 'overridden' || reviewStatus === 'rejected' ? (
      <p>{t(reviewStatus === 'confirmed' ? 'products.riskConfirmed' : reviewStatus === 'overridden' ? 'products.riskOverridden' : 'products.riskRejected',
        { level: riskLabel(review?.override_level, t) })}
        {typeof review?.comment === 'string' && review.comment !== '' ? <> {review.comment}</> : null}</p>
    ) : null}
    {rules.length > 0 ? <ul className={css.ruleList}>
      {rules.map((rule, index) => <li key={text(rule.rule_id) ?? index}>
        <strong>{text(rule.rule_name) ?? text(rule.hazard_label) ?? text(rule.rule_id)}</strong>
        <p>{[text(rule.rule_version), riskLabel(rule.risk_level, t), text(rule.detail)?.replace(/^\w+/, field => factLabel(field, t))]
          .filter(Boolean).join(' · ')}</p>
      </li>)}
    </ul> : null}
  </article>
}

/**
 * Present the source assessment and coverage captured at draft creation.
 * @param props - Product version and localized labels.
 * @returns A readable rendering of the stored business facts.
 */
export function ProductFacts({ product, t }: { product: AgriServiceProduct } & PropsLocale<'scene'>) {
  const snapshot = product.currentVersion?.factSnapshot
  const single = record(snapshot?.risk_assessment)
  const assessments = single === undefined ? records(snapshot?.risk_assessments) : [single]
  const unassessed = Array.isArray(snapshot?.unassessed_plot_ids) ? snapshot.unassessed_plot_ids.join('、') : ''
  const plot = text(snapshot?.plot_id)
  const maximum = snapshot?.max_temperature_c
  return <>
    {assessments.length === 0 && unassessed === '' ? <div className={css.factCard}>
      {product.assessmentId !== null ? <p>{t('products.factUnavailable', { id: product.assessmentId })}</p> : null}
      {plot !== undefined ? <p>{t('products.factPlot', { plot })}</p> : null}
      {typeof maximum === 'number' ? <p>{t('products.factMaxTemp', { value: maximum })}</p> : null}
      {product.assessmentId === null && plot === undefined && maximum === undefined ? <p>{t('products.noFacts')}</p> : null}
    </div> : null}
    {assessments.map((assessment, index) => <AssessmentFact key={text(assessment.assessment_id) ?? index} assessment={assessment} t={t} />)}
    {unassessed !== '' ? <p className={css.factNotice}>{t('products.factUnassessed', { plots: unassessed })}</p> : null}
  </>
}
