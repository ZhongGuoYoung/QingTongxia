/**
 * Reusable weather chart components. Each takes plain props (rows/stations/flags
 * plus localized metric labels) and renders through the useEcharts hook; nothing
 * reads a global store. Units live in the metric label map passed by the panel.
 */
import type { EChartsOption } from 'echarts'
import type { ReactNode } from 'react'
import { useEcharts } from './use-echarts.ts'
import { formatLocalHour } from '../contract/format.ts'
import type { HourlyRow, MetricKey, WorkspaceStation } from '../scene-store.ts'
import css from './WeatherPanel.module.css'

/** Localized metric label map supplied by the panel. */
export type MetricLabels = Readonly<Record<MetricKey, string>>

/** Unit suffix per metric. */
const UNITS: Record<MetricKey, string> = {
  temperature: '℃',
  humidity: '%',
  windSpeed: 'm/s',
  precipitation: 'mm',
  soilMoisture: '%',
}

/** Format an ISO hour as HH:00. */
function hourLabel(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return `${String(parsed.getHours()).padStart(2, '0')}:00`
}

/** Metrics drawn on the left Y axis; precipitation uses the right axis. */
const LEFT_AXIS: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'soilMoisture']

/**
 * Timeseries: temperature line + precipitation bars on a dual Y axis, with any
 * additional selected metric added as a left-axis line.
 */
export function WeatherTimeseriesChart({ rows, metrics, labels }: {
  rows: readonly HourlyRow[]
  metrics: readonly MetricKey[]
  labels: MetricLabels
}): ReactNode {
  const categories = rows.map(row => hourLabel(row.time))
  const series = metrics.map(metric => ({
    name: labels[metric],
    type: metric === 'precipitation' ? ('bar' as const) : ('line' as const),
    yAxisIndex: metric === 'precipitation' ? 1 : 0,
    smooth: true,
    data: rows.map(row => row[metric]),
  }))
  const option: EChartsOption = {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 48, right: 48, top: 32, bottom: 24 },
    xAxis: { type: 'category', data: categories },
    yAxis: [
      { type: 'value', name: LEFT_AXIS.some(metric => metrics.includes(metric)) ? '℃ / m/s / %' : '' },
      { type: 'value', name: 'mm', splitLine: { show: false } },
    ],
    series,
  }
  const ref = useEcharts(option)
  return <div ref={ref} className={css.chart} />
}

/**
 * Multi-station comparison bars for one metric.
 */
export function StationComparisonChart({ stations, metric, labels }: {
  stations: readonly WorkspaceStation[]
  metric: MetricKey
  labels: MetricLabels
}): ReactNode {
  const option: EChartsOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 16, top: 24, bottom: 48 },
    xAxis: { type: 'category', data: stations.map(station => station.stationId), axisLabel: { interval: 0 } },
    yAxis: { type: 'value', name: `${labels[metric]} (${UNITS[metric]})` },
    series: [{
      name: labels[metric],
      type: 'bar',
      data: stations.map(station => station.latest[metric]),
    }],
  }
  const ref = useEcharts(option)
  return <div ref={ref} className={css.chart} />
}

/** One abnormal flag row shape as delivered by the tool. */
export interface AbnormalFlagRow {
  readonly stationId: string
  readonly stationName: string
  readonly label: string
  readonly current: number | null
  readonly threshold: number | null
  readonly time: string
}

/**
 * Current-observation metric cards: five cards reading the station's latest.
 */
export function WeatherMetricCards({ station, labels }: {
  station: WorkspaceStation
  labels: MetricLabels
}): ReactNode {
  const keys: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']
  return (
    <div className={css.cards}>
      {keys.map(key => (
        <div key={key} className={css.card}>
          <div className={css.cardLabel}>{labels[key]}</div>
          <div className={css.cardValue}>
            {station.latest[key]}<span className={css.cardUnit}>{UNITS[key]}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Abnormal station table: name, breach type, current value, threshold, time.
 */
export function AbnormalStationTable({ flags, headers }: {
  flags: readonly AbnormalFlagRow[]
  headers: Record<'station' | 'type' | 'current' | 'threshold' | 'time', string>
}): ReactNode {
  return (
    <table className={css.table}>
      <thead>
        <tr>
          <th>{headers.station}</th>
          <th>{headers.type}</th>
          <th>{headers.current}</th>
          <th>{headers.threshold}</th>
          <th>{headers.time}</th>
        </tr>
      </thead>
      <tbody>
        {flags.map(flag => (
          <tr key={`${flag.stationId}-${flag.label}`}>
            <td>{flag.stationName}</td>
            <td>{flag.label}</td>
            <td>{flag.current === null ? '—' : String(flag.current)}</td>
            <td>{flag.threshold === null ? '—' : String(flag.threshold)}</td>
            <td>{formatLocalHour(flag.time)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
