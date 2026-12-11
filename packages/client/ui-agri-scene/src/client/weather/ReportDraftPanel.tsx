/** Traceable agricultural-weather report draft rendered from tool metadata. */
import type { ReactNode } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import { formatLocalHour } from '../contract/format.ts'
import css from './WeatherPanel.module.css'

interface ReportSection {
  readonly sectionCode: string
  readonly title: string
  readonly body: string
}

interface ReportSource {
  readonly sourceType: string
  readonly sourceId: string
  readonly description: string
}

interface ReportDraft {
  readonly draftId: string
  readonly title: string
  readonly templateName: string
  readonly plotId: string
  readonly stationId: string
  readonly issueTime: string
  readonly forecastHours: number
  readonly sections: readonly ReportSection[]
  readonly sources: readonly ReportSource[]
  readonly disclaimer: string
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

/** Reject incomplete report datasets before they reach the presentation. */
export function narrowReportDraft(value: unknown): ReportDraft | null {
  const source = record(value)
  if (source === null || source.is_mock !== true || source.review_required !== true || source.review_status !== 'needs_human_review') return null
  const draftId = text(source.draft_id)
  const title = text(source.title)
  const templateName = text(source.template_name)
  const plotId = text(source.plot_id)
  const stationId = text(source.station_id)
  const issueTime = text(source.issue_time)
  const disclaimer = text(source.disclaimer)
  if (draftId === null || title === null || templateName === null || plotId === null || stationId === null || issueTime === null || disclaimer === null || typeof source.forecast_hours !== 'number') return null
  if (!Array.isArray(source.sections) || !Array.isArray(source.sources)) return null
  const sections: ReportSection[] = []
  for (const item of source.sections) {
    const section = record(item)
    if (section === null) return null
    const sectionCode = text(section.section_code)
    const sectionTitle = text(section.title)
    const body = text(section.body)
    if (sectionCode === null || sectionTitle === null || body === null) return null
    sections.push({ sectionCode, title: sectionTitle, body })
  }
  const sources: ReportSource[] = []
  for (const item of source.sources) {
    const entry = record(item)
    if (entry === null) return null
    const sourceType = text(entry.source_type)
    const sourceId = text(entry.source_id)
    const description = text(entry.description)
    if (sourceType === null || sourceId === null || description === null) return null
    sources.push({ sourceType, sourceId, description })
  }
  return { draftId, title, templateName, plotId, stationId, issueTime, forecastHours: source.forecast_hours, sections, sources, disclaimer }
}

/** Display the deterministic report draft without changing service-authored text. */
export function ReportDraftPanel({ value, t }: { value: unknown } & PropsLocale<'scene'>): ReactNode {
  const report = narrowReportDraft(value)
  if (report === null) return <div className={css.reportInvalid}>{t('panel.reportInvalid')}</div>
  return (
    <section className={css.reportDraft} aria-label={t('panel.reportTitle')}>
      <header className={css.reportHeader}>
        <div className={css.reportHeading}>
          <strong>{report.title}</strong>
          <span>{report.templateName} · {report.draftId}</span>
        </div>
        <div className={css.reportBadges}>
          <span className={css.simulatedBadge}>{t('panel.reportMock')}</span>
          <span className={css.reviewBadge}>{t('panel.reportReview')}</span>
        </div>
      </header>
      <div className={css.reportMeta}>
        <span>{report.plotId}</span><span>{report.stationId}</span>
        <span>{t('panel.reportIssuedAt')} {formatLocalHour(report.issueTime)}</span>
        <span>{t('panel.reportWindow')} {report.forecastHours}{t('workbench.riskHoursUnit')}</span>
      </div>
      <div className={css.reportBody}>
        {report.sections.map(section => (
          <article key={section.sectionCode} className={css.reportSection}>
            <h3>{section.title}</h3><p>{section.body}</p>
          </article>
        ))}
        <section className={css.reportSources}>
          <h3>{t('panel.reportSources')}</h3>
          <ul>{report.sources.map(source => <li key={`${source.sourceType}:${source.sourceId}`}><code>{source.sourceId}</code> · {source.description}</li>)}</ul>
        </section>
      </div>
      <footer className={css.reportDisclaimer}>{report.disclaimer}</footer>
    </section>
  )
}
