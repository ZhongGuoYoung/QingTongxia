/** Bottom-docked compact weather presentation for data already held by the scene store. */
import { useEffect, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import {
  IconChevronDownOutlineRegular,
  IconChevronUpOutlineRegular,
  IconCloseOutlineRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {
  SceneStore,
  GridForecastRow,
  HourlyRow,
  MetricKey,
  ObservationRow,
  ObservationSeries,
  ReportingWorkspaceStation,
  StationStatus,
  WorkspaceStation,
} from '../scene-store.ts'
import { formatLocalHour } from '../contract/format.ts'
import {
  AbnormalStationTable,
  ForecastTimeseriesChart,
  ObservationChart,
  ObservationComparisonChart,
  StationComparisonChart,
  WeatherMetricCards,
  WeatherTimeseriesChart,
  type AbnormalFlagRow,
  type MetricLabels,
} from './charts.tsx'
import { formatMetricValue, METRIC_UNITS, summarizeDemoRisks } from './demo-presentation.ts'
import { ReportDraftPanel } from './ReportDraftPanel.tsx'
import type { SceneKey } from '../locales.ts'
import css from './WeatherPanel.module.css'

const TOGGLES: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']
const GRID_TOGGLES: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation']

const STATUS_KEY: Readonly<Record<StationStatus, SceneKey>> = {
  normal: 'status.normal', warning: 'status.warning', danger: 'status.danger', offline: 'status.offline', no_data: 'status.no_data',
}

/** Controller injected by the panel host. */
export interface WeatherPanelInjected {
  controller: SceneStore
}

/** Optional presentation and action props when embedded as a sidebar pop-up sheet. */
export interface WeatherPanelSheetProps {
  readonly variant?: 'default' | 'sheet'
  readonly activeStation?: WorkspaceStation | null
  readonly isForecastMode?: boolean
  readonly onAnalyze?: ((station: WorkspaceStation) => void) | undefined
  readonly analysisState?: 'idle' | 'pending' | 'failed'
  readonly onResizeStart?: ((event: ReactPointerEvent<HTMLDivElement>) => void) | undefined
}

type WeatherPanelProps = PropsLocale<'scene'> & WeatherPanelInjected & WeatherPanelSheetProps

/** Check the card dataset before reading nested latest fields. */
function isReportingWorkspaceStation(value: unknown): value is ReportingWorkspaceStation {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { latest?: unknown; stationId?: unknown }
  return typeof record.stationId === 'string' && typeof record.latest === 'object' && record.latest !== null
}

/** Render the compact docked weather panel from store state. */
export function WeatherPanel({
  controller,
  t,
  variant = 'default',
  activeStation,
  isForecastMode = false,
  onAnalyze,
  analysisState = 'idle',
  onResizeStart,
}: WeatherPanelProps): ReactNode {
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
  const displayStation = activeStation !== undefined && activeStation !== null && activeStation.stationId === chart.stationId
    ? activeStation
    : station
  const noData = <div className={css.empty}>{t('panel.noData')}</div>
  const readingless = displayStation?.status === 'offline'
    ? <div className={css.empty}>{t('panel.offline')}</div>
    : noData
  const rows = chart.kind === 'weather_timeseries' && Array.isArray(dataset)
    ? dataset as HourlyRow[]
    : []
  const gridForecastRows = chart.kind === 'grid_forecast' && Array.isArray(dataset)
    ? dataset as GridForecastRow[]
    : []
  const risks = summarizeDemoRisks(rows, chart.thresholds)
  const currentStatus: StationStatus | undefined = displayStation?.status

  let body: ReactNode = null
  switch (chart.kind) {
    case 'observation_comparison': {
      const stations = Array.isArray(dataset) ? dataset as ObservationSeries[] : []
      const metric = chart.metrics[0]
      body = stations.some(item => item.rows.length > 0) && metric !== undefined
        ? <ObservationComparisonChart stations={stations} metric={metric} labels={labels} layout={chart.layout ?? 'overlay'} />
        : noData
      break
    }
    case 'observation_timeseries': {
      const observations = Array.isArray(dataset) ? dataset as ObservationRow[] : []
      const metric = chart.metrics[0]
      body = observations.length > 0 && metric !== undefined
        ? <ObservationChart rows={observations} metric={metric} labels={labels} />
        : noData
      break
    }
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
    case 'grid_forecast':
      body = gridForecastRows.length > 0
        ? <ForecastTimeseriesChart
          rows={gridForecastRows}
          metrics={chart.metrics}
          labels={labels}
          {...(chart.thresholds === undefined ? {} : { thresholds: chart.thresholds })}
        />
        : noData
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

  const firstRow = rows[0] ?? gridForecastRows[0]
  const lastRow = rows[rows.length - 1] ?? gridForecastRows[gridForecastRows.length - 1]
  const compactRange = firstRow !== undefined && lastRow !== undefined
    ? `${formatLocalHour(firstRow.time)} – ${formatLocalHour(lastRow.time)}`
    : chart.startTime !== undefined && chart.endTime !== undefined
      ? `${formatLocalHour(chart.startTime)} – ${formatLocalHour(chart.endTime)}`
      : null

  const headingTitle = displayStation !== undefined
    ? `${displayStation.stationName} (${displayStation.stationId})`
    : chart.stationId !== undefined
      ? `${t('panel.weatherTitle')} · ${chart.stationId}`
      : t('panel.weatherTitle')

  const toolbarMetrics = chart.kind === 'grid_forecast' ? GRID_TOGGLES : TOGGLES
  const activeMetrics = chart.kind === 'grid_forecast' ? chart.metrics : snapshot.selectedMetrics
  const showToolbar = chart.kind === 'weather_timeseries' || chart.kind === 'grid_forecast'
  const isSheet = variant === 'sheet'
  const liveStation = isSheet
    && displayStation !== undefined
    && displayStation.latest !== null
    && (chart.kind === 'weather_timeseries' || chart.kind === 'grid_forecast' || chart.kind === 'observation_timeseries')
    ? displayStation
    : null
  const canAnalyze = isSheet
    && onAnalyze !== undefined
    && displayStation !== undefined
    && displayStation.latest !== null
  const expandLabel = snapshot.chartExpanded ? t('panel.collapse') : t('panel.expandChart')
  const dockClass = isSheet
    ? snapshot.chartExpanded ? `${css.dock} ${css.sheetDock} ${css.expanded}` : `${css.dock} ${css.sheetDock}`
    : snapshot.chartExpanded ? `${css.dock} ${css.expanded}` : css.dock

  return (
    <section className={dockClass} aria-label={t('panel.weatherTitle')}>
      {isSheet && onResizeStart !== undefined ? (
        <div
          className={css.resizeHandle}
          onPointerDown={onResizeStart}
          role="separator"
          aria-orientation="horizontal"
          aria-label={t('panel.expand')}
        >
          <span className={css.resizePill} aria-hidden="true" />
        </div>
      ) : null}
      <header className={css.header}>
        <div className={css.headingGroup}>
          <span className={css.title}>{headingTitle}</span>
          {chart.kind === 'grid_forecast' ? (
            <span className={`${css.statusBadge} ${css.status_normal}`}>{t('panel.fcstBadge')}</span>
          ) : chart.kind === 'weather_timeseries' || chart.kind === 'observation_timeseries' ? (
            <span className={`${css.statusBadge} ${css.status_normal}`}>{t('panel.obsBadge')}</span>
          ) : null}
          {currentStatus === undefined ? null : (
            <span className={`${css.statusBadge} ${css[`status_${currentStatus}`]}`}>{t(STATUS_KEY[currentStatus])}</span>
          )}
          {!showToolbar && compactRange !== null ? <span className={css.rangeText}>{compactRange}</span> : null}
        </div>
        <span className={css.spacer} />
        {canAnalyze ? (
          <button
            type="button"
            className={css.analyzeBtn}
            disabled={analysisState === 'pending'}
            onClick={() => { onAnalyze(displayStation) }}
          >
            {analysisState === 'pending' ? t('panel.analyzing') : t('panel.analyze')}
          </button>
        ) : null}
        <Tooltip label={expandLabel} side="bottom">
          <button type="button" className={css.iconButton} onClick={() => { controller.toggleExpand() }} aria-label={expandLabel}>
            {snapshot.chartExpanded ? <IconChevronDownOutlineRegular /> : <IconChevronUpOutlineRegular />}
          </button>
        </Tooltip>
        <Tooltip label={t('panel.close')} side="bottom">
          <button type="button" className={css.iconButton} onClick={() => { controller.closePanel() }} aria-label={t('panel.close')}>
            <IconCloseOutlineRegular />
          </button>
        </Tooltip>
      </header>

      {isSheet && analysisState === 'failed' ? (
        <div className={css.analyzeError}>{t('panel.analyzeFailed')}</div>
      ) : null}

      {liveStation !== null ? (
        <div className={css.liveStrip}>
          <span className={css.liveTime}>
            {isForecastMode ? t('timeline.forecast') : t('timeline.observation')} · {formatLocalHour(liveStation.observedAt)}
          </span>
          <div className={css.liveItems}>
            {TOGGLES.map((metric) => {
              const value = liveStation.latest[metric]
              return (
                <span key={metric} className={css.liveItem}>
                  <span className={css.liveItemLabel}>{labels[metric]}</span>
                  <strong className={css.liveItemValue}>{formatMetricValue(metric, value)}<small>{METRIC_UNITS[metric]}</small></strong>
                </span>
              )
            })}
          </div>
        </div>
      ) : null}

      {showToolbar ? (
        <div className={css.toolbar}>
          <span className={css.toggles}>
            {toolbarMetrics.map(metric => (
              <button key={metric} type="button"
                className={activeMetrics.includes(metric) ? `${css.toggle} ${css.toggleOn}` : css.toggle}
                aria-pressed={activeMetrics.includes(metric)}
                onClick={() => { void controller.toggleMetric(metric) }}>
                <i className={`${css.metricDot} ${css[`metric_${metric}`]}`} aria-hidden="true" />
                {labels[metric]}
              </button>
            ))}
          </span>
          {compactRange === null ? null : <span className={css.rangeText}>{compactRange}</span>}
        </div>
      ) : null}

      <div className={css.content}>
        <div className={css.body}>{body}</div>
        {chart.kind === 'weather_timeseries' && risks.length > 0 ? (
          <aside className={css.riskStrip} aria-label={t('panel.riskSummary')}>
            <span className={css.riskPrefix}>{t('panel.riskPeak24h')}</span>
            {risks.map(risk => (
              <span key={risk.metric} className={risk.level === 'danger' ? `${css.riskChip} ${css.riskChipDanger}` : css.riskChip}>
                <strong>{labels[risk.metric]} {formatMetricValue(risk.metric, risk.value)}{METRIC_UNITS[risk.metric]}</strong>
                <span>{risk.operator}{risk.threshold}{METRIC_UNITS[risk.metric]} · {formatLocalHour(risk.time)}</span>
              </span>
            ))}
          </aside>
        ) : null}
      </div>

      {snapshot.activeReport === null ? null : (
        <ReportDraftPanel value={snapshot.datasets[snapshot.activeReport.datasetRef]} t={t} />
      )}
    </section>
  )
}
