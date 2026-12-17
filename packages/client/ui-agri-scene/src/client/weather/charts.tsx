/** Pure chart and metric-card views for the agricultural scene panel. */
import type { BarSeriesOption, EChartsOption, LineSeriesOption } from 'echarts'
import type { ReactNode } from 'react'
import { useEcharts } from './use-echarts.ts'
import { formatLocalHour } from '../contract/format.ts'
import type { ChartThreshold, HourlyRow, MetricKey, ObservationRow, ObservationSeries, ReportingWorkspaceStation } from '../scene-store.ts'
import {
  DEMO_THRESHOLDS,
  formatMetricValue,
  METRIC_UNITS,
  normalizeMetricDisplayValue,
  summarizeDemoRisks,
} from './demo-presentation.ts'
import css from './WeatherPanel.module.css'

/** Localized metric label map supplied by the panel. */
export type MetricLabels = Readonly<Record<MetricKey, string>>

const SERIES_COLOR: Readonly<Record<MetricKey, string>> = {
  temperature: '#ff7a66', humidity: '#22d3ee', windSpeed: '#ffb830',
  precipitation: '#38bdf8', soilMoisture: '#10e5a1',
}

const SERIES_GLOW: Readonly<Record<MetricKey, string>> = {
  temperature: 'rgba(255, 122, 102, 0.32)',
  humidity: 'rgba(34, 211, 238, 0.28)',
  windSpeed: 'rgba(255, 184, 48, 0.28)',
  precipitation: 'rgba(56, 189, 248, 0.28)',
  soilMoisture: 'rgba(16, 229, 161, 0.28)',
}

const SERIES_AREA_TOP: Readonly<Record<MetricKey, string>> = {
  temperature: 'rgba(255, 122, 102, 0.26)',
  humidity: 'rgba(34, 211, 238, 0.22)',
  windSpeed: 'rgba(255, 184, 48, 0.22)',
  precipitation: 'rgba(56, 189, 248, 0.22)',
  soilMoisture: 'rgba(16, 229, 161, 0.22)',
}

const SERIES_AREA_MID: Readonly<Record<MetricKey, string>> = {
  temperature: 'rgba(255, 122, 102, 0.06)',
  humidity: 'rgba(34, 211, 238, 0.05)',
  windSpeed: 'rgba(255, 184, 48, 0.05)',
  precipitation: 'rgba(56, 189, 248, 0.05)',
  soilMoisture: 'rgba(16, 229, 161, 0.05)',
}

const SERIES_AREA_ZERO = 'rgba(0, 0, 0, 0)'

const MONO_FONT_FAMILY = "'SF Mono', 'JetBrains Mono', Consolas, Menlo, monospace"
const TOOLTIP_EXTRA_CSS = [
  'border-radius:10px;',
  ['box-shadow:0', '10px', '28px', 'rgba(2,10,24,0.38);'].join(' '),
  'backdrop-filter:blur(14px);',
].join('')

/** Optional display flags for time-axis charts. */
export interface ChartDisplayOptions {
  /** Active map timeline ISO timestamp rendered as a live vertical cursor line. */
  readonly activeTime?: string | null
  /** Omit the redundant ECharts bottom slider bar when an outer timeline/window selector owns navigation. */
  readonly hideSlider?: boolean
}

/** Resolved dark/light ECharts color tokens derived from the active document theme. */
export interface ChartTheme {
  readonly isDark: boolean
  readonly canvasBg: string
  readonly labelPrimary: string
  readonly labelSecondary: string
  readonly splitLine: string
  readonly axisLine: string
  readonly tooltipBg: string
  readonly tooltipBorder: string
  readonly accent: string
  readonly pointBorder: string
  readonly zeroLine: string
}

/**
 * Read active dark or light theme tokens for ECharts rendering.
 * @returns Resolved canvas, typography, gridline, and accent colors.
 */
export function readChartTheme(): ChartTheme {
  const dark = typeof document === 'undefined'
    ? true
    : document.body.hasAttribute('data-ds-dark-theme')
      || document.documentElement.hasAttribute('data-ds-dark-theme')
      || !document.body.classList.contains('light')
  const computed = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof window.getComputedStyle === 'function'
    ? window.getComputedStyle(document.body)
    : null
  const token = (name: string, fallback: string): string => {
    const raw = computed?.getPropertyValue(name).trim()
    return raw !== undefined && raw !== '' ? raw : fallback
  }
  return dark
    ? {
        isDark: true,
        canvasBg: '#0a1c3a',
        labelPrimary: token('--dsw-alias-label-primary', '#edf5ff'),
        labelSecondary: token('--dsw-alias-label-secondary', '#a9c5e8'),
        splitLine: 'rgba(125, 211, 252, 0.12)',
        axisLine: 'rgba(125, 211, 252, 0.24)',
        tooltipBg: 'rgba(8, 23, 49, 0.94)',
        tooltipBorder: 'rgba(56, 189, 248, 0.34)',
        accent: token('--dsw-alias-brand-primary', '#00d4ff'),
        pointBorder: '#0a1c3a',
        zeroLine: 'rgba(56, 189, 248, 0.48)',
      }
    : {
        isDark: false,
        canvasBg: '#ffffff',
        labelPrimary: token('--dsw-alias-label-primary', '#0c1e38'),
        labelSecondary: token('--dsw-alias-label-secondary', '#3b5678'),
        splitLine: 'rgba(12, 30, 56, 0.09)',
        axisLine: 'rgba(12, 30, 56, 0.20)',
        tooltipBg: 'rgba(255, 255, 255, 0.96)',
        tooltipBorder: 'rgba(12, 30, 56, 0.14)',
        accent: token('--dsw-alias-brand-primary', '#0d5bd9'),
        pointBorder: '#ffffff',
        zeroLine: 'rgba(13, 91, 217, 0.42)',
      }
}

function formatTimeAxisTick(value: number): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  if (hours === 0 && minutes === 0) {
    return `{day|${mm}/${dd}}`
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function buildTimeAxis(theme: ChartTheme, axisMin?: number, axisMax?: number) {
  return {
    type: 'time' as const,
    ...(axisMin === undefined ? {} : { min: axisMin }),
    ...(axisMax === undefined ? {} : { max: axisMax }),
    axisTick: { show: false },
    axisLine: { lineStyle: { color: theme.axisLine } },
    axisLabel: {
      color: theme.labelSecondary,
      fontSize: 12,
      margin: 10,
      fontFamily: MONO_FONT_FAMILY,
      formatter: formatTimeAxisTick,
      rich: {
        day: {
          color: theme.labelPrimary,
          fontSize: 12,
          fontWeight: 500,
          fontFamily: MONO_FONT_FAMILY,
        },
      },
    },
    splitLine: { show: false },
  }
}

/**
 * Build a glass-styled ECharts axis tooltip matched to the active theme.
 * @param theme - Resolved theme colors from {@link readChartTheme}.
 * @returns An ECharts tooltip configuration object.
 */
export function buildChartTooltip(theme: ChartTheme) {
  return {
    trigger: 'axis' as const,
    axisPointer: {
      type: 'line' as const,
      lineStyle: { color: theme.accent, width: 1.2, type: 'dashed' as const },
    },
    backgroundColor: theme.tooltipBg,
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    padding: [9, 12],
    textStyle: {
      color: theme.labelPrimary,
      fontSize: 12.5,
      fontFamily: MONO_FONT_FAMILY,
    },
    extraCssText: TOOLTIP_EXTRA_CSS,
  }
}

function areaGradient(metric: MetricKey) {
  return {
    color: {
      type: 'linear' as const,
      x: 0,
      y: 0,
      x2: 0,
      y2: 1,
      colorStops: [
        { offset: 0, color: SERIES_AREA_TOP[metric] },
        { offset: 0.65, color: SERIES_AREA_MID[metric] },
        { offset: 1, color: SERIES_AREA_ZERO },
      ],
    },
  }
}

function precipBarGradient() {
  return {
    type: 'linear' as const,
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: '#38bdf8' },
      { offset: 1, color: 'rgba(37, 139, 255, 0.32)' },
    ],
  }
}

function shouldShowFreezingLine(points: readonly (readonly [string, number | null])[]): boolean {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const [, value] of points) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    if (value < min) min = value
    if (value > max) max = value
  }
  return Number.isFinite(min) && min <= 4 && max >= -25
}

function isTimeInRange(targetIso: string | null | undefined, minMs: number | undefined, maxMs: number | undefined): boolean {
  if (!targetIso || minMs === undefined || maxMs === undefined) return false
  const ms = Date.parse(targetIso)
  return Number.isFinite(ms) && ms >= minMs && ms <= maxMs
}

function buildSharedUnitAxes(metrics: readonly MetricKey[], labels: MetricLabels, theme: ChartTheme) {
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
    const isPrecipitation = unit === 'mm'
    const isTemperature = unit === '℃'
    return {
      type: 'value' as const,
      position: index === 0 ? ('left' as const) : ('right' as const),
      show: index < 2,
      splitNumber: 4,
      name: single !== undefined ? `${labels[single]} (${unit})` : unit,
      nameGap: 14,
      nameTextStyle: {
        color: single !== undefined ? SERIES_COLOR[single] : theme.labelSecondary,
        fontSize: 12,
        fontWeight: 500,
        align: index === 0 ? ('left' as const) : ('right' as const),
        padding: index === 0 ? [0, 0, 0, -34] : [0, -34, 0, 0],
      },
      ...(isPrecipitation
        ? {
            min: 0,
            max: (extent: { readonly max: number }) => Math.max(5, Math.ceil((Number.isFinite(extent.max) ? extent.max : 0) * 2.2)),
          }
        : isTemperature
          ? {
              scale: true,
              min: (extent: { readonly min: number }) => Math.floor((Number.isFinite(extent.min) ? extent.min : 0) - 1),
              max: (extent: { readonly max: number }) => Math.ceil((Number.isFinite(extent.max) ? extent.max : 0) + 1),
            }
          : {}),
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: {
        color: theme.labelSecondary,
        fontSize: 12,
        fontFamily: MONO_FONT_FAMILY,
      },
      splitLine: index === 0
        ? { lineStyle: { color: theme.splitLine, type: 'dashed' as const } }
        : { show: false },
    }
  })
  return {
    yAxis,
    hasRightAxis: unitOrder.length >= 2,
    unitIndexOf: (metric: MetricKey) => unitOrder.indexOf(METRIC_UNITS[metric]),
  }
}

function windSpeedTooltipFormatter(value: unknown): string {
  const numeric = Array.isArray(value) ? value[1] : value
  if (typeof numeric === 'number' && Number.isFinite(numeric)) {
    return formatMetricValue('windSpeed', numeric)
  }
  return numeric === null || numeric === undefined ? '—' : String(numeric)
}

function observationPoints(rows: readonly ObservationRow[], metric: MetricKey): [string, number | null][] {
  const points: [string, number | null][] = []
  let previous: number | undefined
  for (const row of rows) {
    const current = Date.parse(row.time)
    if (!Number.isFinite(current)) continue
    if (previous !== undefined && current - previous > 3_600_000) points.push([new Date(previous + 3_600_000).toISOString(), null])
    const value = row[metric]
    const normalized = row.quality === 'normal' && typeof value === 'number' && Number.isFinite(value)
      ? normalizeMetricDisplayValue(metric, value)
      : null
    points.push([row.time, normalized])
    previous = current
  }
  return points
}

/**
 * Build a single-grid observation time chart supporting one or multiple selected metrics
 * on shared time and unit-grouped value axes with a compact top legend.
 * @param rows - Service observation rows.
 * @param metric - One metric or an ordered list of selected metrics.
 * @param labels - Localized metric names.
 * @param options - Optional timeline cursor and slider display controls.
 * @returns An ECharts option breaking lines on missing or non-normal quality samples.
 */
export function observationOption(
  rows: readonly ObservationRow[],
  metric: MetricKey | readonly MetricKey[],
  labels: MetricLabels,
  options?: ChartDisplayOptions,
): EChartsOption {
  const theme = readChartTheme()
  const activeMetrics: readonly MetricKey[] = Array.isArray(metric)
    ? (metric.length > 0 ? metric : ['temperature'])
    : [metric]
  const { yAxis, hasRightAxis, unitIndexOf } = buildSharedUnitAxes(activeMetrics, labels, theme)
  const hasZoom = rows.length > 24
  const showSlider = hasZoom && options?.hideSlider !== true
  const validTimes = rows.map(row => Date.parse(row.time)).filter(Number.isFinite)
  const axisMin = validTimes.length > 0 ? Math.min(...validTimes) : undefined
  const axisMax = validTimes.length > 0 ? Math.max(...validTimes) : undefined
  const showCursorLine = isTimeInRange(options?.activeTime, axisMin, axisMax)
  const series: (LineSeriesOption | BarSeriesOption)[] = activeMetrics.map((item, seriesIndex) => {
    const points = observationPoints(rows, item)
    const yAxisIndex = unitIndexOf(item)
    const seriesName = `${labels[item]} (${METRIC_UNITS[item]})`
    const markLineData: NonNullable<NonNullable<LineSeriesOption['markLine']>['data']> = []
    if (item === 'temperature' && shouldShowFreezingLine(points)) {
      markLineData.push({
        name: '0℃',
        yAxis: 0,
        lineStyle: { color: theme.zeroLine, type: 'dashed', width: 1 },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: '0℃',
          color: theme.labelSecondary,
          fontSize: 11,
          fontFamily: MONO_FONT_FAMILY,
        },
      })
    }
    if (seriesIndex === 0 && showCursorLine && options?.activeTime) {
      markLineData.push({
        xAxis: options.activeTime,
        lineStyle: { color: theme.accent, type: 'solid', width: 1.4 },
        label: { show: false },
      })
    }
    const markLine: LineSeriesOption['markLine'] = markLineData.length === 0
      ? undefined
      : { silent: true, symbol: 'none', data: markLineData }

    if (item === 'precipitation') {
      return {
        type: 'bar',
        name: seriesName,
        xAxisIndex: 0,
        yAxisIndex,
        barMaxWidth: 12,
        itemStyle: {
          color: precipBarGradient(),
          opacity: activeMetrics.length > 1 ? 0.65 : 0.88,
          borderRadius: [4, 4, 0, 0],
        },
        data: points,
        ...(markLine === undefined ? {} : { markLine }),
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
      if (minimum !== undefined && maximum !== undefined && minimum.value !== maximum.value) {
        markPoint = {
          symbol: 'circle',
          symbolSize: 9,
          itemStyle: {
            color: SERIES_COLOR[item],
            borderColor: theme.pointBorder,
            borderWidth: 2,
          },
          label: {
            show: true,
            color: theme.labelPrimary,
            fontSize: 12,
            fontWeight: 500,
            fontFamily: MONO_FONT_FAMILY,
            formatter: '{c}',
          },
          data: [
            {
              name: formatLocalHour(maximum.row.time),
              coord: [maximum.row.time, maximum.value],
              value: maximum.value,
              label: { position: 'top', distance: 7 },
            },
            {
              name: formatLocalHour(minimum.row.time),
              coord: [minimum.row.time, minimum.value],
              value: minimum.value,
              label: { position: 'bottom', distance: 7 },
            },
          ],
        }
      }
    }
    return {
      type: 'line',
      name: seriesName,
      xAxisIndex: 0,
      yAxisIndex,
      smooth: 0.35,
      connectNulls: false,
      showSymbol: points.length <= 2,
      symbol: 'circle',
      symbolSize: 7,
      itemStyle: { color: SERIES_COLOR[item], borderColor: theme.pointBorder, borderWidth: 2 },
      lineStyle: {
        color: SERIES_COLOR[item],
        width: seriesIndex === 0 ? 2.6 : 2.1,
        shadowBlur: theme.isDark ? 10 : 0,
        shadowOffsetY: 3,
        shadowColor: SERIES_GLOW[item],
      },
      ...(seriesIndex === 0 && activeMetrics.length <= 2 ? { areaStyle: areaGradient(item) } : {}),
      ...(item === 'windSpeed' ? { tooltip: { valueFormatter: windSpeedTooltipFormatter } } : {}),
      data: points,
      ...(markPoint === undefined ? {} : { markPoint }),
      ...(markLine === undefined ? {} : { markLine }),
      emphasis: { focus: 'series', scale: true },
    }
  })
  return {
    animationDuration: 260,
    color: activeMetrics.map(item => SERIES_COLOR[item]),
    tooltip: buildChartTooltip(theme),
    legend: {
      type: 'scroll',
      top: 0,
      left: 'center',
      itemWidth: 12,
      itemHeight: 7,
      itemGap: 18,
      textStyle: { color: theme.labelSecondary, fontSize: 12 },
    },
    grid: { left: 54, right: hasRightAxis ? 56 : 24, top: 48, bottom: showSlider ? 52 : 30 },
    xAxis: buildTimeAxis(theme),
    yAxis,
    ...(hasZoom
      ? {
          dataZoom: showSlider
            ? [
                { type: 'inside', xAxisIndex: [0], filterMode: 'none' },
                { type: 'slider', xAxisIndex: [0], height: 14, bottom: 4, brushSelect: false, showDetail: false },
              ]
            : [{ type: 'inside', xAxisIndex: [0], filterMode: 'none' }],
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
 * @param props.activeTime - Active timeline timestamp rendered as a vertical cursor.
 * @param props.hideSlider - Omit the bottom ECharts slider when an outer timeline owns navigation.
 * @returns The rendered ECharts container.
 */
export function ObservationChart({ rows, metric, metrics, labels, activeTime, hideSlider }: {
  rows: readonly ObservationRow[]
  metric?: MetricKey
  metrics?: readonly MetricKey[]
  labels: MetricLabels
  activeTime?: string | null
  hideSlider?: boolean
}): ReactNode {
  const active: readonly MetricKey[] = metrics !== undefined && metrics.length > 0 ? metrics : [metric ?? 'temperature']
  const ref = useEcharts(observationOption(rows, active, labels, {
    ...(activeTime === undefined ? {} : { activeTime }),
    ...(hideSlider === undefined ? {} : { hideSlider }),
  }))
  return <div ref={ref} className={css.chart} style={{ minHeight: 220 }} />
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
  const theme = readChartTheme()
  const activeMetrics: readonly MetricKey[] = metrics.length > 0 ? metrics : ['temperature']
  const { yAxis, hasRightAxis, unitIndexOf } = buildSharedUnitAxes(activeMetrics, labels, theme)
  const multiDay = spansMultipleDays(rows)
  const hasZoom = rows.length > 24
  const categories = rows.map(row => hourLabel(row.time, multiDay))
  const series: (LineSeriesOption | BarSeriesOption)[] = activeMetrics.map((metric) => {
    const shared = {
      name: `${labels[metric]} (${METRIC_UNITS[metric]})`,
      xAxisIndex: 0,
      yAxisIndex: unitIndexOf(metric),
      ...(metric === 'windSpeed' ? { tooltip: { valueFormatter: windSpeedTooltipFormatter } } : {}),
      data: rows.map(row => normalizeMetricDisplayValue(metric, row[metric])),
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
    animationDuration: 300,
    color: activeMetrics.map(metric => SERIES_COLOR[metric]),
    tooltip: buildChartTooltip(theme),
    ...(activeMetrics.length > 1
      ? {
          legend: {
            type: 'scroll' as const,
            top: 0,
            left: 'center',
            itemWidth: 12,
            itemHeight: 7,
            itemGap: 18,
            textStyle: { color: theme.labelSecondary, fontSize: 12 },
          },
        }
      : {}),
    grid: {
      left: 54,
      right: hasRightAxis ? 56 : 20,
      top: activeMetrics.length > 1 ? 48 : 38,
      bottom: hasZoom ? 48 : 28,
    },
    xAxis: {
      type: 'category',
      boundaryGap: activeMetrics.includes('precipitation'),
      data: categories,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: theme.axisLine } },
      axisLabel: { color: theme.labelSecondary, fontSize: 12 },
      splitLine: { show: false },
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
  /** Missing native samples; absent elements at other products' times are not listed. */
  readonly missingMetrics?: readonly MetricKey[]
}

/**
 * Build aligned multi-day forecast series in a single shared coordinate grid using a
 * real time axis and unit-grouped value axes. Non-ok rows and explicitly missing
 * native samples break lines; absent coarser-product slots preserve native cadence.
 * @param rows - Forecast samples in ascending timestamp order.
 * @param metrics - Visible weather elements.
 * @param labels - Localized metric names.
 * @param thresholds - Optional service-supplied threshold lines.
 * @param options - Optional timeline cursor and slider display controls.
 * @returns A single-grid forecast option with a top legend and unit-grouped value axes.
 */
export function forecastTimeseriesOption(
  rows: readonly ForecastRow[],
  metrics: readonly MetricKey[],
  labels: MetricLabels,
  thresholds?: readonly ChartThreshold[],
  options?: ChartDisplayOptions,
): EChartsOption {
  const theme = readChartTheme()
  const activeMetrics: readonly MetricKey[] = metrics.length > 0 ? metrics : ['temperature']
  const { yAxis, hasRightAxis, unitIndexOf } = buildSharedUnitAxes(activeMetrics, labels, theme)
  const hasZoom = rows.length > 24
  const showSlider = hasZoom && options?.hideSlider !== true
  const validTimes = rows.map(row => Date.parse(row.time)).filter(Number.isFinite)
  const axisMin = validTimes.length > 0 ? Math.min(...validTimes) : undefined
  const axisMax = validTimes.length > 0 ? Math.max(...validTimes) : undefined
  const showCursorLine = isTimeInRange(options?.activeTime, axisMin, axisMax)
  const series: (LineSeriesOption | BarSeriesOption)[] = activeMetrics.map((metric, seriesIndex) => {
    const points: [string, number | null][] = []
    for (const row of rows) {
      if ((row.status !== undefined && row.status !== 'ok') || row.missingMetrics?.includes(metric)) {
        points.push([row.time, null])
        continue
      }
      const value = row[metric]
      if (typeof value === 'number' && Number.isFinite(value)) {
        points.push([row.time, normalizeMetricDisplayValue(metric, value)])
      }
    }
    const metricThresholds = (thresholds ?? []).filter(item => item.metric === metric)
    const markLineData: NonNullable<NonNullable<LineSeriesOption['markLine']>['data']> = metricThresholds.map(item => ({
      name: `${item.operator}${item.value}${METRIC_UNITS[metric]}`,
      yAxis: item.value,
      lineStyle: { color: item.level === 'danger' ? '#ff5a6e' : '#ffb830', type: 'dashed', width: 1 },
    }))
    if (metric === 'temperature' && shouldShowFreezingLine(points) && !metricThresholds.some(item => item.value === 0)) {
      markLineData.push({
        name: '0℃',
        yAxis: 0,
        lineStyle: { color: theme.zeroLine, type: 'dashed', width: 1 },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: '0℃',
          color: theme.labelSecondary,
          fontSize: 11,
          fontFamily: MONO_FONT_FAMILY,
        },
      })
    }
    if (seriesIndex === 0 && showCursorLine && options?.activeTime) {
      markLineData.push({
        xAxis: options.activeTime,
        lineStyle: { color: theme.accent, type: 'solid', width: 1.4 },
        label: { show: false },
      })
    }
    const markLine: LineSeriesOption['markLine'] = markLineData.length === 0 ? undefined : {
      silent: true,
      symbol: 'none',
      lineStyle: { type: 'dashed', width: 1 },
      data: markLineData,
    }
    const yAxisIndex = unitIndexOf(metric)
    if (metric === 'precipitation') {
      return {
        name: `${labels[metric]} (${METRIC_UNITS[metric]})`,
        type: 'bar',
        xAxisIndex: 0,
        yAxisIndex,
        barMaxWidth: 12,
        itemStyle: {
          color: precipBarGradient(),
          opacity: activeMetrics.length > 1 ? 0.65 : 0.88,
          borderRadius: [4, 4, 0, 0],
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
      smooth: 0.35,
      connectNulls: false,
      showSymbol: points.length <= 2,
      symbol: 'circle',
      symbolSize: 7,
      itemStyle: { color: SERIES_COLOR[metric], borderColor: theme.pointBorder, borderWidth: 2 },
      lineStyle: {
        color: SERIES_COLOR[metric],
        width: seriesIndex === 0 ? 2.6 : 2.1,
        shadowBlur: theme.isDark ? 10 : 0,
        shadowOffsetY: 3,
        shadowColor: SERIES_GLOW[metric],
      },
      ...(seriesIndex === 0 && activeMetrics.length <= 2 ? { areaStyle: areaGradient(metric) } : {}),
      ...(metric === 'windSpeed' ? { tooltip: { valueFormatter: windSpeedTooltipFormatter } } : {}),
      data: points,
      ...(markLine === undefined ? {} : { markLine }),
      emphasis: { focus: 'series', scale: true },
    }
  })
  return {
    animationDuration: 260,
    color: activeMetrics.map(metric => SERIES_COLOR[metric]),
    tooltip: buildChartTooltip(theme),
    legend: {
      type: 'scroll',
      top: 0,
      left: 'center',
      itemWidth: 12,
      itemHeight: 7,
      itemGap: 18,
      textStyle: { color: theme.labelSecondary, fontSize: 12 },
    },
    grid: { left: 54, right: hasRightAxis ? 56 : 24, top: 48, bottom: showSlider ? 52 : 30 },
    xAxis: buildTimeAxis(theme, axisMin, axisMax),
    yAxis,
    ...(hasZoom
      ? {
          dataZoom: showSlider
            ? [
                { type: 'inside', xAxisIndex: [0], filterMode: 'none' },
                { type: 'slider', xAxisIndex: [0], height: 14, bottom: 4, brushSelect: false, showDetail: false },
              ]
            : [{ type: 'inside', xAxisIndex: [0], filterMode: 'none' }],
        }
      : {}),
    series,
  }
}

/** Render multi-day forecast metrics on a shared time axis with compact legend and null line breaks. */
export function ForecastTimeseriesChart({ rows, metrics, labels, thresholds, activeTime, hideSlider }: {
  rows: readonly ForecastRow[]
  metrics: readonly MetricKey[]
  labels: MetricLabels
  thresholds?: readonly ChartThreshold[]
  activeTime?: string | null
  hideSlider?: boolean
}): ReactNode {
  const option = forecastTimeseriesOption(rows, metrics, labels, thresholds, {
    ...(activeTime === undefined ? {} : { activeTime }),
    ...(hideSlider === undefined ? {} : { hideSlider }),
  })
  const ref = useEcharts(option)
  return <div ref={ref} className={css.chart} style={{ minHeight: 220 }} />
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
      ...(metric === 'windSpeed' ? { tooltip: { valueFormatter: windSpeedTooltipFormatter } } : {}),
      data: stations.map(station => normalizeMetricDisplayValue(metric, station.latest[metric])),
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
            {formatMetricValue(key, station.latest[key])}<span className={css.cardUnit}>{METRIC_UNITS[key]}</span>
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
