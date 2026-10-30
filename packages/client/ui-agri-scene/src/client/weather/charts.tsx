/** Pure chart and metric-card views for the agricultural scene panel. */
import type { BarSeriesOption, EChartsOption, LineSeriesOption } from 'echarts'
import type { ReactNode } from 'react'
import { useEcharts } from './use-echarts.ts'
import { formatLocalHour } from '../contract/format.ts'
import type { ChartThreshold, HourlyRow, MetricKey, ReportingWorkspaceStation } from '../scene-store.ts'
import { DEMO_THRESHOLDS, METRIC_UNITS, summarizeDemoRisks } from './demo-presentation.ts'
import css from './WeatherPanel.module.css'

/** Localized metric label map supplied by the panel. */
export type MetricLabels = Readonly<Record<MetricKey, string>>

const SERIES_COLOR: Readonly<Record<MetricKey, string>> = {
  temperature: '#ef6a5b', humidity: '#32a6b8', windSpeed: '#d99a24',
  precipitation: '#4b8ff7', soilMoisture: '#45a66b',
}

const FACET_MIN_HEIGHT = 68
const CHART_VERTICAL_INSET = 48

/** Format an ISO hour as a compact local-time label. */
function hourLabel(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return `${String(parsed.getHours()).padStart(2, '0')}:00`
}

/** Build threshold lines and the most severe risk point for one series. */
function riskMarks(metric: MetricKey, rows: readonly HourlyRow[], supplied?: readonly ChartThreshold[]): Pick<LineSeriesOption, 'markLine' | 'markPoint'> {
  const thresholds = supplied === undefined ? DEMO_THRESHOLDS[metric] ?? [] : supplied.filter(threshold => threshold.metric === metric)
  const risk = summarizeDemoRisks(rows, supplied).find(point => point.metric === metric)
  const markLine: NonNullable<LineSeriesOption['markLine']> = {
    silent: true,
    symbol: 'none',
    lineStyle: { type: 'dashed', width: 1 },
    data: thresholds.map(threshold => ({
      name: `${threshold.operator}${threshold.value}${METRIC_UNITS[metric]}`,
      yAxis: threshold.value,
      lineStyle: { color: threshold.level === 'danger' ? '#dc4c45' : '#d99a24' },
    })),
  }
  if (risk === undefined) return { markLine }
  return {
    markLine,
    markPoint: {
      symbol: 'circle',
      symbolSize: 13,
      label: { show: false },
      itemStyle: {
        color: risk.level === 'danger' ? '#dc4c45' : '#d99a24',
        borderColor: '#fff',
        borderWidth: 2,
      },
      data: [{ name: `${risk.operator}${risk.threshold}`, coord: [hourLabel(risk.time), risk.value], value: risk.value }],
    },
  }
}

/** Build vertically aligned metric facets with one value scale per unit. */
export function weatherTimeseriesOption(
  rows: readonly HourlyRow[],
  metrics: readonly MetricKey[],
  labels: MetricLabels,
  thresholds?: readonly ChartThreshold[],
): EChartsOption {
  const facetSpan = 82 / metrics.length
  const facetHeight = Math.max(9, facetSpan - 4)
  const categories = rows.map(row => hourLabel(row.time))
  const lastMetric = metrics.length - 1
  const grid = metrics.map((_, index) => ({
    left: 64,
    right: 18,
    top: `${10 + index * facetSpan}%`,
    height: `${facetHeight}%`,
  }))
  const xAxis = metrics.map((metric, index) => ({
    type: 'category' as const,
    gridIndex: index,
    boundaryGap: metric === 'precipitation',
    data: categories,
    axisTick: { show: false },
    axisLine: { lineStyle: { color: 'rgba(128, 128, 128, 0.30)' } },
    axisLabel: { show: index === lastMetric, color: '#8a9099', fontSize: 10 },
    splitLine: { show: true, lineStyle: { color: 'rgba(128, 128, 128, 0.10)' } },
  }))
  const yAxis = metrics.map((metric, index) => ({
    type: 'value' as const,
    gridIndex: index,
    name: `${labels[metric]}\n${METRIC_UNITS[metric]}`,
    nameLocation: 'middle' as const,
    nameGap: 42,
    nameTextStyle: { color: SERIES_COLOR[metric], fontSize: 10, lineHeight: 14, align: 'center' as const },
    splitNumber: 2,
    axisTick: { show: false },
    axisLine: { show: false },
    axisLabel: { color: '#8a9099', fontSize: 9, margin: 5 },
    splitLine: { lineStyle: { color: 'rgba(128, 128, 128, 0.16)' } },
  }))
  const series: (LineSeriesOption | BarSeriesOption)[] = metrics.map((metric, index) => {
    const shared = {
      name: `${labels[metric]} (${METRIC_UNITS[metric]})`,
      xAxisIndex: index,
      yAxisIndex: index,
      data: rows.map(row => row[metric]),
      ...riskMarks(metric, rows, thresholds),
    }
    if (metric === 'precipitation') {
      return {
        ...shared,
        type: 'bar',
        barMaxWidth: 20,
        itemStyle: { color: SERIES_COLOR[metric], borderRadius: [3, 3, 0, 0] },
        emphasis: { focus: 'series' },
      }
    }
    return {
      ...shared,
      type: 'line',
      smooth: true,
      showSymbol: false,
      symbolSize: 6,
      itemStyle: { color: SERIES_COLOR[metric] },
      lineStyle: { color: SERIES_COLOR[metric], width: metric === 'temperature' ? 2.5 : 2 },
      ...(metric === 'temperature' ? { areaStyle: { color: 'rgba(239, 106, 91, 0.10)' } } : {}),
      emphasis: { focus: 'series' },
    }
  })
  return {
    animationDuration: 350,
    color: metrics.map(metric => SERIES_COLOR[metric]),
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line' },
      backgroundColor: 'rgba(22, 27, 34, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f5f7fa', fontSize: 11 },
      extraCssText: 'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.22);',
    },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    grid,
    xAxis,
    yAxis,
    series,
  }
}

/** Render weather metrics as aligned facets with precipitation columns. */
export function WeatherTimeseriesChart({ rows, metrics, labels, thresholds }: {
  rows: readonly HourlyRow[]
  metrics: readonly MetricKey[]
  labels: MetricLabels
  thresholds?: readonly ChartThreshold[]
}): ReactNode {
  const option = weatherTimeseriesOption(rows, metrics, labels, thresholds)
  const ref = useEcharts(option)
  return <div ref={ref} className={css.chart} style={{ minHeight: metrics.length * FACET_MIN_HEIGHT + CHART_VERTICAL_INSET }} />
}

/** Multi-station comparison bars for one metric. */
export function StationComparisonChart({ stations, metric, labels }: {
  stations: readonly ReportingWorkspaceStation[]
  metric: MetricKey
  labels: MetricLabels
}): ReactNode {
  const option: EChartsOption = {
    color: [SERIES_COLOR[metric]],
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 52, right: 20, top: 28, bottom: 44 },
    xAxis: { type: 'category', data: stations.map(station => station.stationId), axisLabel: { interval: 0 } },
    yAxis: { type: 'value', name: `${labels[metric]} (${METRIC_UNITS[metric]})` },
    series: [{
      name: labels[metric],
      type: 'bar',
      barMaxWidth: 28,
      itemStyle: { borderRadius: [4, 4, 0, 0] },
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

/** Current-observation cards for all five station metrics. */
export function WeatherMetricCards({ station, labels }: {
  station: ReportingWorkspaceStation
  labels: MetricLabels
}): ReactNode {
  const keys: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']
  return (
    <div className={css.cards}>
      {keys.map(key => (
        <div key={key} className={css.card}>
          <div className={css.cardLabel}>{labels[key]}</div>
          <div className={css.cardValue}>
            {station.latest[key]}<span className={css.cardUnit}>{METRIC_UNITS[key]}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Abnormal station table with current value, threshold, and trigger time. */
export function AbnormalStationTable({ flags, headers }: {
  flags: readonly AbnormalFlagRow[]
  headers: Record<'station' | 'type' | 'current' | 'threshold' | 'time', string>
}): ReactNode {
  return (
    <div className={css.tableScroll}>
      <table className={css.table}>
        <thead><tr>
          <th>{headers.station}</th><th>{headers.type}</th><th>{headers.current}</th>
          <th>{headers.threshold}</th><th>{headers.time}</th>
        </tr></thead>
        <tbody>
          {flags.map(flag => (
            <tr key={`${flag.stationId}-${flag.label}`}>
              <td>{flag.stationName}</td><td>{flag.label}</td>
              <td>{flag.current === null ? '—' : String(flag.current)}</td>
              <td>{flag.threshold === null ? '—' : String(flag.threshold)}</td>
              <td>{formatLocalHour(flag.time)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
