/** Bottom-docked weather presentation for data already held by the scene store. */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  IconChevronDownOutlineRegular,
  IconChevronUpOutlineRegular,
  IconCloseOutlineRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { SceneStore, HourlyRow, MetricKey, ReportingWorkspaceStation, StationStatus } from '../scene-store.ts'
import { formatLocalHour } from '../contract/format.ts'
import {
  AbnormalStationTable,
  StationComparisonChart,
  WeatherMetricCards,
  WeatherTimeseriesChart,
  type AbnormalFlagRow,
  type MetricLabels,
} from './charts.tsx'
import { DEMO_RULE_VERSION, METRIC_UNITS, summarizeDemoRisks } from './demo-presentation.ts'
import { ReportDraftPanel } from './ReportDraftPanel.tsx'
import type { SceneKey } from '../locales.ts'
import css from './WeatherPanel.module.css'

const TOGGLES: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']

const STATUS_KEY: Readonly<Record<StationStatus, SceneKey>> = {
  normal: 'status.normal', warning: 'status.warning', danger: 'status.danger', offline: 'status.offline',
}

/** Controller injected by the panel host. */
export interface WeatherPanelInjected {
  controller: SceneStore
}

type WeatherPanelProps = PropsLocale<'scene'> & WeatherPanelInjected

/** Check the card dataset before reading nested latest fields. */
function isReportingWorkspaceStation(value: unknown): value is ReportingWorkspaceStation {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { latest?: unknown; stationId?: unknown }
  return typeof record.stationId === 'string' && typeof record.latest === 'object' && record.latest !== null
}

/** Render the docked weather panel from store state. */
export function WeatherPanel({ controller, t }: WeatherPanelProps): ReactNode {
  const [snapshot, setSnapshot] = useState(controller.state.getSnapshot())

  useEffect(() => controller.state.subscribe(() => {
    setSnapshot(controller.state.getSnapshot())
  }), [controller])

  if (snapshot.activePanel === null || snapshot.activeChart === null) return null

  const labels: MetricLabels = {
    temperature: t('metric.temperature'), humidity: t('metric.humidity'), windSpeed: t('metric.windSpeed'),
    precipitation: t('metric.precipitation'), soilMoisture: t('metric.soilMoisture'),
  }
  const chart = snapshot.activeChart
  const dataset = snapshot.datasets[chart.datasetRef]
  const station = chart.stationId === undefined ? undefined : snapshot.stations[chart.stationId]
  const noData = <div className={css.empty}>{t('panel.noData')}</div>
  const readingless = station?.status === 'offline'
    ? <div className={css.empty}>{t('panel.offline')}</div>
    : noData
  const rows = chart.kind === 'weather_timeseries' && Array.isArray(dataset)
    ? dataset as HourlyRow[]
    : []
  const risks = summarizeDemoRisks(rows, chart.thresholds)
  const overallStatus: StationStatus = risks.some(risk => risk.level === 'danger')
    ? 'danger'
    : risks.length > 0 ? 'warning' : station?.status ?? 'normal'

  let body: ReactNode = null
  switch (chart.kind) {
    case 'weather_timeseries':
      body = rows.length > 0
        ? <WeatherTimeseriesChart
          rows={rows}
          metrics={chart.metrics}
          labels={labels}
          {...(chart.thresholds === undefined ? {} : { thresholds: chart.thresholds })}
        />
        : readingless
      break
    case 'weather_metric_cards':
      body = isReportingWorkspaceStation(dataset) && station?.status !== 'offline'
        ? <WeatherMetricCards station={dataset} labels={labels} />
        : readingless
      break
    case 'station_comparison': {
      const stations = Array.isArray(dataset) ? dataset as ReportingWorkspaceStation[] : []
      const metric = chart.metrics[0] ?? 'temperature'
      body = stations.length > 0
        ? <StationComparisonChart stations={stations} metric={metric} labels={labels} />
        : noData
      break
    }
    case 'abnormal_table': {
      const flags = Array.isArray(dataset) ? dataset as AbnormalFlagRow[] : []
      body = flags.length === 0 ? noData : (
        <AbnormalStationTable flags={flags} headers={{
          station: t('table.station'), type: t('table.type'), current: t('table.current'),
          threshold: t('table.threshold'), time: t('table.time'),
        }} />
      )
      break
    }
  }

  const firstRow = rows[0]
  const lastRow = rows[rows.length - 1]
  const range = firstRow === undefined || lastRow === undefined
    ? null
    : `${formatLocalHour(firstRow.time)} – ${formatLocalHour(lastRow.time)}`

  return (
    <section className={snapshot.chartExpanded ? `${css.dock} ${css.expanded}` : css.dock} aria-label={t('panel.weatherTitle')}>
      <header className={css.header}>
        <div className={css.headingGroup}>
          <span className={css.title}>{t('panel.weatherTitle')}</span>
          <span className={css.simulatedBadge}>{t('panel.simulatedData')}</span>
          <span className={css.ruleVersion}>{t('panel.ruleVersion')}: {chart.ruleVersion ?? DEMO_RULE_VERSION}</span>
        </div>
        <span className={css.spacer} />
        <Tooltip label={t('panel.expand')} side="bottom">
          <button type="button" className={css.iconButton} onClick={() => { controller.toggleExpand() }} aria-label={t('panel.expand')}>
            {snapshot.chartExpanded ? <IconChevronDownOutlineRegular /> : <IconChevronUpOutlineRegular />}
          </button>
        </Tooltip>
        <Tooltip label={t('panel.close')} side="bottom">
          <button type="button" className={css.iconButton} onClick={() => { controller.closePanel() }} aria-label={t('panel.close')}>
            <IconCloseOutlineRegular />
          </button>
        </Tooltip>
      </header>

      {station === undefined ? null : (
        <div className={css.stationSummary}>
          <div className={css.stationIdentity}>
            <div className={css.stationName}>{station.stationName}</div>
            <div className={css.stationId}>{station.stationId}</div>
          </div>
          <span className={`${css.statusBadge} ${css[`status_${overallStatus}`]}`}>{t(STATUS_KEY[overallStatus])}</span>
          <div className={css.summaryItem}>
            <span>{t('panel.observedAt')}</span>
            <strong>{station.observedAt === null ? '—' : formatLocalHour(station.observedAt)}</strong>
          </div>
          {range === null ? null : (
            <div className={css.summaryItem}>
              <span>{t('panel.observationRange')}</span><strong>{range}</strong>
            </div>
          )}
        </div>
      )}

      {chart.kind === 'weather_timeseries' ? (
        <div className={css.toolbar}>
          <span className={css.toolbarLabel}>{t('panel.visibleMetrics')}</span>
          <span className={css.toggles}>
            {TOGGLES.map(metric => (
              <button key={metric} type="button"
                className={snapshot.selectedMetrics.includes(metric) ? `${css.toggle} ${css.toggleOn}` : css.toggle}
                aria-pressed={snapshot.selectedMetrics.includes(metric)}
                onClick={() => { controller.toggleMetric(metric) }}>
                <i className={`${css.metricDot} ${css[`metric_${metric}`]}`} aria-hidden="true" />
                {labels[metric]}
              </button>
            ))}
          </span>
        </div>
      ) : null}

      <div className={css.content}>
        <div className={css.body}>{body}</div>
        {chart.kind === 'weather_timeseries' && rows.length > 0 ? (
          <aside className={css.riskPanel} aria-label={t('panel.riskSummary')}>
            <div className={css.riskHeader}>
              <span>{t('panel.riskSummary')}</span>
              <span className={`${css.statusBadge} ${css[`status_${overallStatus}`]}`}>{t(STATUS_KEY[overallStatus])}</span>
            </div>
            {risks.length === 0 ? <div className={css.noRisk}>{t('panel.noRisk')}</div> : risks.map(risk => (
              <div key={risk.metric} className={css.riskCard}>
                <div className={css.riskMetric}>{labels[risk.metric]}</div>
                <div className={css.riskValue}>{risk.value}<span>{METRIC_UNITS[risk.metric]}</span></div>
                <div className={css.riskDetail}>{t(risk.operator === '≥' ? 'panel.maximum' : 'panel.minimum')}</div>
                <div className={css.riskDetail}>{t('panel.threshold')} {risk.operator}{risk.threshold}{METRIC_UNITS[risk.metric]}</div>
                <div className={css.riskDetail}>{t('panel.triggeredAt')} {formatLocalHour(risk.time)}</div>
              </div>
            ))}
            <div className={css.disclaimer}>{t('panel.demoDisclaimer')}</div>
          </aside>
        ) : null}
      </div>

      {chart.note === undefined ? null : (
        <div className={css.note}><span className={css.noteLabel}>{t('panel.noteLabel')}</span>{chart.note}</div>
      )}
      {snapshot.activeReport === null ? null : (
        <ReportDraftPanel value={snapshot.datasets[snapshot.activeReport.datasetRef]} t={t} />
      )}
    </section>
  )
}
