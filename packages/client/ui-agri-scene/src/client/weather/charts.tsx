/** Pure chart and metric-card views for the agricultural scene panel. */
import type { BarSeriesOption, EChartsOption, LineSeriesOption } from 'echarts'
import type { ReactNode } from 'react'
import { useEcharts } from './use-echarts.ts'
import { formatLocalHour } from '../contract/format.ts'
import type { ChartThreshold, HourlyRow, MetricKey, ObservationRow, ObservationSeries, ReportingWorkspaceStation } from '../scene-store.ts'
import { DEMO_THRESHOLDS, METRIC_UNITS, summarizeDemoRisks } from './demo-presentation.ts'
import css from './WeatherPanel.module.css'

/** Localized metric label map supplied by the panel. */
export type MetricLabels = Readonly<Record<MetricKey, string>>

const SERIES_COLOR: Readonly<Record<MetricKey, string>> = {
  temperature: '#ef6a5b', humidity: '#32a6b8', windSpeed: '#d99a24',
  precipitation: '#4b8ff7', soilMoisture: '#45a66b',
}

function observationPoints(rows: readonly ObservationRow[], metric: MetricKey): [string, number | null][] {
  const points: [string, number | null][] = []
  let previous: number | undefined
  for (const row of rows) {
    const current = Date.parse(row.time)
    if (!Number.isFinite(current)) continue
    if (previous !== undefined && current - previous > 3_600_000) points.push([new Date(previous + 3_600_000).toISOString(), null])
    const value = row[metric]
    points.push([row.time, row.quality === 'normal' && typeof value === 'number' && Number.isFinite(value) ? value : null])
    previous = current
  }
  return points
}

function buildSharedUnitAxes(metrics: readonly MetricKey[], labels: MetricLabels) {
  const unitOrder: string[] = []
  const metricsByUnit = new Map<string, MetricKey[]>()
  for (const metric of metrics) {
    const unit = METRIC_UNITS[metric]
    const group = metricsByUnit.get(unit)
    if (group === undefined) {
      metricsByUnit.set(unit, [metric])
      unitOrder.push(unit)
    } else {
      group.push(metric)
    }
  }
  const yAxis = unitOrder.map((unit, index) => {
    const group = metricsByUnit.get(unit) ?? []
    const single = group.length === 1 ? group[0] : undefined
    return {
      type: 'value' as const,
      position: index === 0 ? ('left' as const) : ('right' as const),
      show: index < 2,
      name: single !== undefined ? `${labels[single]} (${unit})` : unit,
      nameTextStyle: { color: single !== undefined ? SERIES_COLOR[single] : '#8a9099', fontSize: 10 },
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: '#8a9099', fontSize: 10 },
      splitLine: index === 0 ? { lineStyle: { color: 'rgba(128, 128, 128, 0.16)' } } : { show: false },
    }
  })
  return {
    yAxis,
    hasRightAxis: unitOrder.length >= 2,
    unitIndexOf: (metric: MetricKey) => unitOrder.indexOf(METRIC_UNITS[metric]),
  }
}

/**
 * Build a single-grid observation time chart supporting one or multiple selected metrics
 * on shared time and unit-grouped value axes with a compact top legend.
 * @param rows - Service observation rows.
 * @param metric - One metric or an ordered list of selected metrics.
 * @param labels - Localized metric names.
 * @returns An ECharts option breaking lines on missing or non-normal quality samples.
 */
export function observationOption(
  rows: readonly ObservationRow[],
  metric: MetricKey | readonly MetricKey[],
  labels: MetricLabels,
): EChartsOption {
  const activeMetrics: readonly MetricKey[] = Array.isArray(metric)
    ? (metric.length > 0 ? metric : ['temperature'])
    : [metric]
  const { yAxis, hasRightAxis, unitIndexOf } = buildSharedUnitAxes(activeMetrics, labels)
  const hasZoom = rows.length > 24
  const series: (LineSeriesOption | BarSeriesOption)[] = activeMetrics.map((item) => {
    const points = observationPoints(rows, item)
    const yAxisIndex = unitIndexOf(item)
    const seriesName = `${labels[item]} (${METRIC_UNITS[item]})`
    if (item === 'precipitation') {
      return {
        type: 'bar',
        name: seriesName,
        xAxisIndex: 0,
        yAxisIndex,
        barMaxWidth: 14,
        itemStyle: {
          color: SERIES_COLOR[item],
          opacity: activeMetrics.length > 1 ? 0.55 : 0.85,
          borderRadius: [3, 3, 0, 0],
        },
        data: points,
        emphasis: { focus: 'series' },
      }
    }
    let markPoint: LineSeriesOption['markPoint']
    if (activeMetrics.length === 1) {
      const valid = rows.flatMap((row) => {
        const value = row[item]
        return row.quality === 'normal' && typeof value === 'number' && Number.isFinite(value) ? [{ row, value }] : []
      })
      const minimum = valid.reduce<(typeof valid)[number] | undefined>((selected, entry) => selected === undefined || entry.value < selected.value ? entry : selected, undefined)
      const maximum = valid.reduce<(typeof valid)[number] | undefined>((selected, entry) => selected === undefined || entry.value > selected.value ? entry : selected, undefined)
      if (minimum !== undefined && maximum !== undefined) {
        markPoint = {
          data: [
            { name: formatLocalHour(minimum.row.time), coord: [minimum.row.time, minimum.value], value: minimum.value },
            { name: formatLocalHour(maximum.row.time), coord: [maximum.row.time, maximum.value], value: maximum.value },
          ],
        }
      }
    }
    return {
      type: 'line',
      name: seriesName,
      xAxisIndex: 0,
      yAxisIndex,
      connectNulls: false,
      showSymbol: points.length <= 36,
      symbolSize: 5,
      itemStyle: { color: SERIES_COLOR[item] },
      lineStyle: { color: SERIES_COLOR[item], width: item === 'temperature' ? 2.5 : 2 },
      data: points,
      ...(markPoint === undefined ? {} : { markPoint }),
      emphasis: { focus: 'series' },
    }
  })
  return {
    animationDuration: 300,
    color: activeMetrics.map(item => SERIES_COLOR[item]),
    tooltip: { trigger: 'axis', axisPointer: { type: 'line' } },
    legend: {
      type: 'scroll',
      top: 2,
      left: 'center',
      itemWidth: 12,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: '#8a9099', fontSize: 11 },
    },
    grid: { left: 56, right: hasRightAxis ? 56 : 20, top: 34, bottom: hasZoom ? 56 : 38 },
    xAxis: { type: 'time' },
    yAxis,
    ...(hasZoom
      ? {
          dataZoom: [
            { type: 'inside', xAxisIndex: [0], filterMode: 'none' },
            { type: 'slider', xAxisIndex: [0], height: 14, bottom: 4, brushSelect: false, showDetail: false },
          ],
        }
      : {}),
    series,
  }
}

/** Compare station observations on the same time and value axes. */
export function observationComparisonOption(stations: readonly ObservationSeries[], metric: MetricKey, labels: MetricLabels): EChartsOption {
  return {
    tooltip: { trigger: 'axis' },
    legend: { type: 'scroll', top: 0 },
    grid: { left: 64, right: 20, top: 48, bottom: 48 },
    xAxis: { type: 'time' },
    yAxis: { type: 'value', name: `${labels[metric]} (${METRIC_UNITS[metric]})` },
    series: stations.map(station => ({ type: 'line' as const, name: station.stationId, data: observationPoints(station.rows, metric), connectNulls: false })),
  }
}

function ObservationStationChart({ station, metric, labels }: { station: ObservationSeries; metric: MetricKey; labels: MetricLabels }): ReactNode {
  const ref = useEcharts(observationOption(station.rows, metric, labels))
  return <div className={css.splitChart}><strong>{station.stationId}</strong><div ref={ref} className={css.chart} /></div>
}

/** Render multiple stations on shared axes or as separate charts. */
export function ObservationComparisonChart({ stations, metric, labels, layout }: { stations: readonly ObservationSeries[]; metric: MetricKey; labels: MetricLabels; layout: 'overlay' | 'split' }): ReactNode {
  if (layout === 'split') {
    return <div className={css.splitCharts}>{stations.map(station => <ObservationStationChart key={station.stationId} station={station} metric={metric} labels={labels} />)}</div>
  }
  const ref = useEcharts(observationComparisonOption(stations, metric, labels))
  return <div ref={ref} className={css.chart} />
}

/**
 * Render service observations on a shared time axis for one or multiple metrics.
 * @param props.rows - Service observation rows.
 * @param props.metric - Single active metric when `metrics` is omitted.
 * @param props.metrics - Multi-selected weather metrics rendered together.
 * @param props.labels - Localized metric names.
 * @returns The rendered ECharts container.
 */
export function ObservationChart({ rows, metric, metrics, labels }: {
  rows: readonly ObservationRow[]
  metric?: MetricKey
  metrics?: readonly MetricKey[]
  labels: MetricLabels
}): ReactNode {
  const active: readonly MetricKey[] = metrics !== undefined && metrics.length > 0 ? metrics : [metric ?? 'temperature']
  const ref = useEcharts(observationOption(rows, active, labels))
  return <div ref={ref} className={css.chart} style={{ minHeight: 248 }} />
}

/** Format an ISO hour as a compact local-time label, including date when multi-day. */
function hourLabel(iso: string, includeDate = false): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  const hh = `${String(parsed.getHours()).padStart(2, '0')}:00`
  if (!includeDate) return hh
  const mm = String(parsed.getMonth() + 1).padStart(2, '0')
  const dd = String(parsed.getDate()).padStart(2, '0')
  return `${mm}-${dd} ${hh}`
}

function spansMultipleDays(rows: readonly { readonly time: string }[]): boolean {
  if (rows.length <= 1) return false
  const first = Date.parse(rows[0]!.time)
  const last = Date.parse(rows[rows.length - 1]!.time)
  return Number.isFinite(first) && Number.isFinite(last) && (last - first) > 24 * 3_600_000
}

/** Build threshold lines and the most severe risk point for one series. */
function riskMarks(
  metric: MetricKey,
  rows: readonly HourlyRow[],
  includeDate: boolean,
  supplied?: readonly ChartThreshold[],
): Pick<LineSeriesOption, 'markLine' | 'markPoint'> {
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
      data: [{ name: `${risk.operator}${risk.threshold}`, coord: [hourLabel(risk.time, includeDate), risk.value], value: risk.value }],
    },
  }
}

/**
 * Build a single-grid hourly weather chart with shared category time axis and unit-grouped value axes.
 * @param rows - Hourly observation samples in ascending time order.
 * @param metrics - Selected weather metrics to render in the shared coordinate grid.
 * @param labels - Localized metric names.
 * @param thresholds - Optional service-supplied threshold lines.
 * @returns An ECharts option placing all selected metrics in one coordinate system.
 */
export function weatherTimeseriesOption(
  rows: readonly HourlyRow[],
  metrics: readonly MetricKey[],
  labels: MetricLabels,
  thresholds?: readonly ChartThreshold[],
): EChartsOption {
  const activeMetrics: readonly MetricKey[] = metrics.length > 0 ? metrics : ['temperature']
  const { yAxis, hasRightAxis, unitIndexOf } = buildSharedUnitAxes(activeMetrics, labels)
  const multiDay = spansMultipleDays(rows)
  const hasZoom = rows.length > 24
  const categories = rows.map(row => hourLabel(row.time, multiDay))
  const series: (LineSeriesOption | BarSeriesOption)[] = activeMetrics.map((metric) => {
    const shared = {
      name: `${labels[metric]} (${METRIC_UNITS[metric]})`,
      xAxisIndex: 0,
      yAxisIndex: unitIndexOf(metric),
      data: rows.map(row => row[metric]),
      ...riskMarks(metric, rows, multiDay, thresholds),
    }
    if (metric === 'precipitation') {
      return {
        ...shared,
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: {
          color: SERIES_COLOR[metric],
          opacity: activeMetrics.length > 1 ? 0.55 : 0.85,
          borderRadius: [3, 3, 0, 0],
        },
        emphasis: { focus: 'series' },
      }
    }
    return {
      ...shared,
      type: 'line',
      smooth: true,
      showSymbol: rows.length <= 2,
      symbolSize: 6,
      itemStyle: { color: SERIES_COLOR[metric] },
      lineStyle: { color: SERIES_COLOR[metric], width: metric === 'temperature' ? 2.5 : 2 },
      ...(metric === 'temperature' && activeMetrics.length === 1
        ? { areaStyle: { color: 'rgba(239, 106, 91, 0.10)' } }
        : {}),
      emphasis: { focus: 'series' },
    }
  })
  return {
    animationDuration: 350,
    color: activeMetrics.map(metric => SERIES_COLOR[metric]),
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line' },
      backgroundColor: 'rgba(22, 27, 34, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f5f7fa', fontSize: 11 },
      extraCssText: 'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.22);',
    },
    ...(activeMetrics.length > 1
      ? {
          legend: {
            type: 'scroll' as const,
            top: 2,
            left: 'center',
            itemWidth: 12,
            itemHeight: 8,
            itemGap: 14,
            textStyle: { color: '#8a9099', fontSize: 11 },
          },
        }
      : {}),
    grid: {
      left: 48,
      right: hasRightAxis ? 48 : 16,
      top: activeMetrics.length > 1 ? 30 : 26,
      bottom: hasZoom ? 44 : 24,
    },
    xAxis: {
      type: 'category',
      boundaryGap: activeMetrics.includes('precipitation'),
      data: categories,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: 'rgba(128, 128, 128, 0.30)' } },
      axisLabel: { color: '#8a9099', fontSize: 10 },
      splitLine: { show: true, lineStyle: { color: 'rgba(128, 128, 128, 0.10)' } },
    },
    yAxis,
    ...(hasZoom
      ? {
          dataZoom: [
            { type: 'inside', xAxisIndex: [0], filterMode: 'none' },
            { type: 'slider', xAxisIndex: [0], height: 14, bottom: 4, brushSelect: false, showDetail: false },
          ],
        }
      : {}),
    series,
  }
}

/** One forecast point that may carry missing (`null`) element values or non-ok status. */
export interface ForecastRow {
  readonly time: string
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
  readonly status?: 'ok' | 'missing' | 'suspect'
}

/**
 * Build aligned multi-day forecast series in a single shared coordinate grid using a
 * real time axis and unit-grouped value axes so missing (`null` / non-ok) samples
 * break lines while multiple elements share a compact legend.
 * @param rows - Forecast samples in ascending timestamp order.
 * @param metrics - Visible weather elements.
 * @param labels - Localized metric names.
 * @param thresholds - Optional service-supplied threshold lines.
 * @returns A single-grid forecast option with a top legend and unit-grouped value axes.
 */
export function forecastTimeseriesOption(
  rows: readonly ForecastRow[],
  metrics: readonly MetricKey[],
  labels: MetricLabels,
  thresholds?: readonly ChartThreshold[],
): EChartsOption {
  const activeMetrics: readonly MetricKey[] = metrics.length > 0 ? metrics : ['temperature']
  const { yAxis, hasRightAxis, unitIndexOf } = buildSharedUnitAxes(activeMetrics, labels)
  const hasZoom = rows.length > 24
  const validTimes = rows.map(row => Date.parse(row.time)).filter(Number.isFinite)
  const axisMin = validTimes.length > 0 ? Math.min(...validTimes) : undefined
  const axisMax = validTimes.length > 0 ? Math.max(...validTimes) : undefined
  const series: (LineSeriesOption | BarSeriesOption)[] = activeMetrics.map((metric) => {
    const points: [string, number | null][] = []
    for (const row of rows) {
      if (row.status !== undefined && row.status !== 'ok') {
        points.push([row.time, null])
        continue
      }
      const value = row[metric]
      if (typeof value === 'number' && Number.isFinite(value)) {
        points.push([row.time, value])
      } else if (row.status === 'ok') {
        points.push([row.time, null])
      }
    }
    const metricThresholds = (thresholds ?? []).filter(item => item.metric === metric)
    const markLine: LineSeriesOption['markLine'] = metricThresholds.length === 0 ? undefined : {
      silent: true,
      symbol: 'none',
      lineStyle: { type: 'dashed', width: 1 },
      data: metricThresholds.map(item => ({
        name: `${item.operator}${item.value}${METRIC_UNITS[metric]}`,
        yAxis: item.value,
        lineStyle: { color: item.level === 'danger' ? '#dc4c45' : '#d99a24' },
      })),
    }
    const yAxisIndex = unitIndexOf(metric)
    if (metric === 'precipitation') {
      return {
        name: `${labels[metric]} (${METRIC_UNITS[metric]})`,
        type: 'bar',
        xAxisIndex: 0,
        yAxisIndex,
        barMaxWidth: 14,
        itemStyle: {
          color: SERIES_COLOR[metric],
          opacity: activeMetrics.length > 1 ? 0.55 : 0.85,
          borderRadius: [3, 3, 0, 0],
        },
        data: points,
        ...(markLine === undefined ? {} : { markLine }),
        emphasis: { focus: 'series' },
      }
    }
    return {
      name: `${labels[metric]} (${METRIC_UNITS[metric]})`,
      type: 'line',
      xAxisIndex: 0,
      yAxisIndex,
      connectNulls: false,
      showSymbol: points.length <= 36,
      symbolSize: 5,
      itemStyle: { color: SERIES_COLOR[metric] },
      lineStyle: { color: SERIES_COLOR[metric], width: metric === 'temperature' ? 2.5 : 2 },
      data: points,
      ...(markLine === undefined ? {} : { markLine }),
      emphasis: { focus: 'series' },
    }
  })
  return {
    animationDuration: 300,
    color: activeMetrics.map(metric => SERIES_COLOR[metric]),
    tooltip: { trigger: 'axis', axisPointer: { type: 'line' } },
    legend: {
      type: 'scroll',
      top: 2,
      left: 'center',
      itemWidth: 12,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: '#8a9099', fontSize: 11 },
    },
    grid: { left: 56, right: hasRightAxis ? 56 : 20, top: 34, bottom: hasZoom ? 56 : 38 },
    xAxis: {
      type: 'time',
      ...(axisMin === undefined ? {} : { min: axisMin }),
      ...(axisMax === undefined ? {} : { max: axisMax }),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: 'rgba(128, 128, 128, 0.30)' } },
      axisLabel: { color: '#8a9099', fontSize: 10 },
      splitLine: { show: true, lineStyle: { color: 'rgba(128, 128, 128, 0.10)' } },
    },
    yAxis,
    ...(hasZoom
      ? {
          dataZoom: [
            { type: 'inside', xAxisIndex: [0], filterMode: 'none' },
            { type: 'slider', xAxisIndex: [0], height: 14, bottom: 4, brushSelect: false, showDetail: false },
          ],
        }
      : {}),
    series,
  }
}

/** Render multi-day forecast metrics on a shared time axis with compact legend and null line breaks. */
export function ForecastTimeseriesChart({ rows, metrics, labels, thresholds }: {
  rows: readonly ForecastRow[]
  metrics: readonly MetricKey[]
  labels: MetricLabels
  thresholds?: readonly ChartThreshold[]
}): ReactNode {
  const option = forecastTimeseriesOption(rows, metrics, labels, thresholds)
  const ref = useEcharts(option)
  return <div ref={ref} className={css.chart} style={{ minHeight: 120 }} />
}

/** Render weather metrics in a shared coordinate grid with precipitation columns. */
export function WeatherTimeseriesChart({ rows, metrics, labels, thresholds }: {
  rows: readonly HourlyRow[]
  metrics: readonly MetricKey[]
  labels: MetricLabels
  thresholds?: readonly ChartThreshold[]
}): ReactNode {
  const option = weatherTimeseriesOption(rows, metrics, labels, thresholds)
  const ref = useEcharts(option)
  return <div ref={ref} className={css.chart} style={{ minHeight: 120 }} />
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
