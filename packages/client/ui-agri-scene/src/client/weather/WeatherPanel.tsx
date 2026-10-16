/**
 * Bottom-docked weather panel. It is a pure reader of the workspace store: it
 * renders whatever chart the latest tool result asked for, exposes metric
 * toggles, and offers close / expand. It never talks to tools or Cesium
 * directly — user gestures go back into the store.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { SceneStore, HourlyRow, MetricKey, WorkspaceStation } from '../scene-store.ts'
import {
  AbnormalStationTable,
  StationComparisonChart,
  WeatherMetricCards,
  WeatherTimeseriesChart,
  type AbnormalFlagRow,
  type MetricLabels,
} from './charts.tsx'
import css from './WeatherPanel.module.css'

/** Metric keys shown as toggle chips. */
const TOGGLES: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']

/** Controller injected by the panel host. */
export interface WeatherPanelInjected {
  controller: SceneStore
}

type WeatherPanelProps = PropsLocale<'scene'> & WeatherPanelInjected

/** Check the card dataset before reading nested latest fields. */
function isWorkspaceStation(value: unknown): value is WorkspaceStation {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { latest?: unknown; stationId?: unknown }
  return typeof record.stationId === 'string'
    && typeof record.latest === 'object'
    && record.latest !== null
}

/**
 * Render the docked weather panel from store state.
 * @param props - controller and locale seat.
 * @returns the dock body, or null when the panel is closed.
 */
export function WeatherPanel({ controller, t }: WeatherPanelProps): ReactNode {
  const [snapshot, setSnapshot] = useState(controller.state.getSnapshot())

  useEffect(() => controller.state.subscribe(() => {
    setSnapshot(controller.state.getSnapshot())
  }), [controller])

  if (snapshot.activePanel === null || snapshot.activeChart === null) return null

  const labels: MetricLabels = {
    temperature: t('metric.temperature'),
    humidity: t('metric.humidity'),
    windSpeed: t('metric.windSpeed'),
    precipitation: t('metric.precipitation'),
    soilMoisture: t('metric.soilMoisture'),
  }
  const chart = snapshot.activeChart
  const dataset = snapshot.datasets[chart.datasetRef]
  const noData = <div className={css.empty}>{t('panel.noData')}</div>
  // An offline station ships no series at all, so an empty dataset for one is
  // not a missing render to retry — name the real reason instead.
  const station = chart.stationId === undefined ? undefined : snapshot.stations[chart.stationId]
  const readingless = station?.status === 'offline'
    ? <div className={css.empty}>{t('panel.offline')}</div>
    : noData

  let body: ReactNode = null
  switch (chart.kind) {
    case 'weather_timeseries': {
      const rows = Array.isArray(dataset) ? dataset as unknown as HourlyRow[] : []
      body = rows.length > 0
        ? <WeatherTimeseriesChart rows={rows} metrics={chart.metrics} labels={labels} />
        : readingless
      break
    }
    case 'weather_metric_cards': {
      body = isWorkspaceStation(dataset) && station?.status !== 'offline'
        ? <WeatherMetricCards station={dataset} labels={labels} />
        : readingless
      break
    }
    case 'station_comparison': {
      const stations = Array.isArray(dataset) ? dataset as unknown as WorkspaceStation[] : []
      const metric = chart.metrics[0] ?? 'temperature'
      body = stations.length > 0
        ? <StationComparisonChart stations={stations} metric={metric} labels={labels} />
        : noData
      break
    }
    case 'abnormal_table': {
      const flags = Array.isArray(dataset) ? dataset as unknown as AbnormalFlagRow[] : []
      body = flags.length === 0 ? noData : (
        <AbnormalStationTable
          flags={flags}
          headers={{
            station: t('table.station'),
            type: t('table.type'),
            current: t('table.current'),
            threshold: t('table.threshold'),
            time: t('table.time'),
          }}
        />
      )
      break
    }
  }

  return (
    <section className={snapshot.chartExpanded ? `${css.dock} ${css.expanded}` : css.dock} aria-label={t('panel.weatherTitle')}>
      <header className={css.header}>
        <span className={css.title}>{t('panel.weatherTitle')}</span>
        {chart.kind === 'weather_timeseries' ? (
          <span className={css.toggles}>
            {TOGGLES.map(metric => (
              <button
                key={metric}
                type="button"
                className={snapshot.selectedMetrics.includes(metric) ? `${css.toggle} ${css.toggleOn}` : css.toggle}
                onClick={() => { controller.toggleMetric(metric) }}
              >
                {labels[metric]}
              </button>
            ))}
          </span>
        ) : null}
        <span className={css.spacer} />
        <button type="button" className={css.iconButton} onClick={() => { controller.toggleExpand() }} aria-label={t('panel.expand')}>
          {snapshot.chartExpanded ? '▾' : '▴'}
        </button>
        <button type="button" className={css.iconButton} onClick={() => { controller.closePanel() }} aria-label={t('panel.close')}>
          ✕
        </button>
      </header>
      <div className={css.body}>{body}</div>
      {chart.note === undefined ? null : (
        <div className={css.note}>
          <span className={css.noteLabel}>{t('panel.noteLabel')}</span>
          {chart.note}
        </div>
      )}
    </section>
  )
}
