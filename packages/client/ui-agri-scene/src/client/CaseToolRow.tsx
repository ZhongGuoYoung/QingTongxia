/** Replayable historical-case results in the conversation. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import { isUiActionsMeta } from './ui-protocol.ts'
import css from './CaseToolRow.module.css'

type Props = ToolCallViewProps & PropsLocale<'scene'>
type RecordValue = Record<string, unknown>

function record(value: unknown): RecordValue | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as RecordValue : null
}

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

function values(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function classification(value: unknown, t: Props['t']): string {
  switch (value) {
    case 'tasseling_silking': return t('case.stagePollination')
    case 'seedling': return t('case.stageSeedling')
    case 'filling': return t('case.stageFilling')
    case 'maturity': return t('case.stageMaturity')
    case 'heat_stress': return t('case.hazardHeat')
    case 'low_temperature': return t('case.hazardCold')
    case 'wind_rain_lodging': return t('case.hazardWindRain')
    default: return text(value) || t('case.unknown')
  }
}

function savedData(meta: unknown, key: string): RecordValue | null {
  if (!isUiActionsMeta(meta)) return null
  const dataset = record(meta.datasets?.[key])
  if (dataset !== null) return dataset
  const start = meta.message.lastIndexOf('\n')
  if (start < 0) return null
  try {
    return record(JSON.parse(meta.message.slice(start + 1)))
  } catch {
    return null
  }
}

function Evidence({ entries }: { entries: unknown }) {
  if (!Array.isArray(entries)) return null
  return <div>{entries.map(item => {
    const row = record(item)
    if (row === null || typeof row.chunk_id !== 'string') return null
    const locator = record(row.locator)
    return <section className={css.evidence} key={row.chunk_id}>
      <div>{text(row.section)} · {text(row.document_id)} · {text(row.version)} · {text(locator?.anchor)}</div>
      <p>{text(row.text)}</p>
    </section>
  })}</div>
}

/** Render a case result solely from the recorded Tool result. */
export function CaseToolRow({ phase, block, toolName, t }: Props) {
  if (phase !== 'result') return <div className={css.status}>{t('case.loading')}</div>
  if (block.isError) return <div className={css.status} role="alert">{block.content.map(item => item.type === 'text' ? item.text : '').join(' ') || t('case.failed')}</div>
  const key = toolName === 'search_agri_cases' ? 'case:search' : toolName === 'get_agri_case' ? 'case:detail' : 'case:source'
  const data = savedData(block.meta, key)
  if (data === null) return <div className={css.status}>{t('case.unavailable')}</div>
  if (key === 'case:search') {
    if (!Array.isArray(data.results)) return <div className={css.status}>{t('case.unavailable')}</div>
    const rows = data.results
    if (rows.some(item => { const row = record(item); return row === null || typeof row.case_id !== 'string' || row.is_mock !== true || row.is_authoritative !== false })) return <div className={css.status}>{t('case.unavailable')}</div>
    return <div className={css.list}>
      <div>{t('case.searchTitle')} · {t('case.mock')}</div>
      {rows.length === 0 ? <p>{t('case.empty')}</p> : rows.map(item => {
        const row = record(item)
        if (row === null || typeof row.case_id !== 'string' || row.is_mock !== true || row.is_authoritative !== false) return null
        return <article className={css.card} key={row.case_id}>
          <div className={css.title}>{text(row.title)}</div>
          <div>{row.case_id} · {text(row.region)} · {text(row.year)} · {text(row.version)}</div>
          <div>{t('case.classification')}：{classification(row.growth_stage, t)} · {classification(row.disaster_type, t)}</div>
          <div>{t('case.matches')}：{values(row.matched_filters).join('、') || t('case.noFilters')}</div>
          <div>{t('case.missing')}：{values(row.missing_fields).join('、') || t('case.noneRecorded')}</div>
          <details><summary>{t('case.viewEvidence')}</summary><Evidence entries={row.evidence} /></details>
        </article>
      })}
    </div>
  }
  if (data.is_mock !== true || data.is_authoritative !== false) return <div className={css.status}>{t('case.unavailable')}</div>
  if (key === 'case:source') return <div className={css.card}>
    <div className={css.title}>{t('case.source')} · {t('case.mock')}</div>
    <div>{text(data.filename)} · {text(data.version)}</div>
    <Evidence entries={data.sections} />
    <details><summary>{t('case.fullText')}</summary><pre>{text(data.content)}</pre></details>
  </div>
  const context = record(data.context)
  const parents = record(context?.parent_stages)
  const actions = record(data.actions)
  const outcome = record(data.outcome)
  const impact = record(data.impact)
  const event = record(data.event)
  const weather = record(data.weather)
  const metrics = record(weather?.metrics)
  const weatherRows = [
    ['maximum_temperature_c', 'case.maximum', '°C'], ['minimum_temperature_c', 'case.minimum', '°C'],
    ['event_duration_hours', 'case.duration', 'h'], ['soil_water_pct', 'case.soil', '%'],
    ['maximum_wind_speed_ms', 'case.wind', 'm/s'], ['precipitation_total_mm', 'case.rain', 'mm'],
  ] as const
  return <div className={css.card}>
    <div className={css.title}>{text(data.title)} · {t('case.mock')}</div>
    <div>{text(data.case_id)} · {text(data.version)}</div>
    <div>{t('case.period')}：{text(event?.start_time)} — {text(event?.end_time)}</div>
    <div>{t('case.weather')}：{weatherRows.filter(([key]) => metrics !== null && Object.hasOwn(metrics, key)).map(([key, label, unit]) => `${t(label)} ${text(metrics?.[key]) || t('case.unknown')} ${unit}`).join(' · ') || t('case.unknown')}</div>
    <div>{t('case.parents')}：{text(parents?.male_parent) || t('case.unknown')} / {text(parents?.female_parent) || t('case.unknown')}</div>
    <div>{t('case.impact')}：{text(impact?.text) || t('case.unknown')}</div>
    <div>{t('case.recommended')}：{values(actions?.recommended).join('；') || t('case.unknown')}</div>
    <div>{t('case.executed')}：{values(actions?.executed).join('；') || t('case.unknown')}</div>
    <div>{t('case.outcome')}：{text(outcome?.text) || t('case.unknown')}</div>
    <div>{t('case.limitations')}：{values(data.limitations).join('；') || t('case.noneRecorded')}</div>
  </div>
}
