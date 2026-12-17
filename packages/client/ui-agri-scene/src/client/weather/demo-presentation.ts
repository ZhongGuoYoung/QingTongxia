/** Presentation metadata for the fixed weather demonstration. */
import type { ChartThreshold, HourlyRow, MetricKey } from '../scene-store.ts'

/** Rule version shown beside all simulated weather results. */
export const DEMO_RULE_VERSION = 'demo-rules-1'

/** Unit suffix per weather metric. */
export const METRIC_UNITS: Readonly<Record<MetricKey, string>> = {
  temperature: '℃',
  humidity: '%',
  windSpeed: 'm/s',
  precipitation: 'mm',
  soilMoisture: '%',
}

/**
 * Round a finite wind speed sample to one decimal place for numeric chart data and exports.
 * Other metrics pass through unchanged.
 * @param metric - Weather metric key.
 * @param value - Raw numeric reading, or null.
 * @returns Rounded value for `windSpeed`, or original value for other metrics.
 */
export function normalizeMetricDisplayValue(metric: MetricKey, value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null
  if (metric !== 'windSpeed') return value
  const rounded = Math.round(value * 10) / 10
  return rounded === 0 ? 0 : rounded
}

/**
 * Format a weather metric reading for UI text display (`windSpeed` always keeps one decimal place).
 * @param metric - Weather metric key.
 * @param value - Raw numeric reading, or null/undefined.
 * @returns Formatted reading string, or `'—'` when absent.
 */
export function formatMetricValue(metric: MetricKey, value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (metric === 'windSpeed') {
    const rounded = Math.round(value * 10) / 10
    return (rounded === 0 ? 0 : rounded).toFixed(1)
  }
  return String(value)
}

/** One threshold supplied by the fixed demonstration rules. */
export interface DemoThreshold {
  readonly value: number
  readonly operator: '≥' | '<'
  readonly level: 'warning' | 'danger'
}

/** Thresholds used by the existing simulated-data demonstration. */
export const DEMO_THRESHOLDS: Readonly<Partial<Record<MetricKey, readonly DemoThreshold[]>>> = {
  temperature: [
    { value: 30, operator: '≥', level: 'warning' },
    { value: 35, operator: '≥', level: 'danger' },
  ],
  windSpeed: [
    { value: 6, operator: '≥', level: 'warning' },
    { value: 10, operator: '≥', level: 'danger' },
  ],
  soilMoisture: [{ value: 25, operator: '<', level: 'warning' }],
}

/** A threshold breach derived from a displayed hourly series. */
export interface DemoRiskPoint {
  readonly metric: MetricKey
  readonly level: 'warning' | 'danger'
  readonly value: number
  readonly threshold: number
  readonly operator: '≥' | '<'
  readonly time: string
}

/**
 * Return the most severe displayed breach for each metric.
 * @param rows - Hourly values currently displayed.
 * @param supplied - Optional thresholds supplied with the result.
 * @returns At most one threshold breach per evaluated metric.
 */
export function summarizeDemoRisks(rows: readonly HourlyRow[], supplied?: readonly ChartThreshold[]): readonly DemoRiskPoint[] {
  const risks: DemoRiskPoint[] = []
  const metrics = supplied === undefined
    ? Object.keys(DEMO_THRESHOLDS) as MetricKey[]
    : [...new Set(supplied.map(threshold => threshold.metric))]
  for (const metric of metrics) {
    const thresholds = supplied === undefined
      ? DEMO_THRESHOLDS[metric]
      : supplied.filter(threshold => threshold.metric === metric)
    if (thresholds === undefined || rows.length === 0) continue
    const validRows = rows.flatMap((row) => {
      const value = row[metric]
      return value === null ? [] : [{ time: row.time, value }]
    })
    if (validRows.length === 0) continue
    const ordered = [...thresholds].sort((left, right) => {
      if (left.level !== right.level) return left.level === 'danger' ? -1 : 1
      return right.value - left.value
    })
    const threshold = ordered.find(candidate => validRows.some(row => candidate.operator === '≥'
      ? row.value >= candidate.value
      : row.value < candidate.value))
    if (threshold === undefined) continue
    const candidates = validRows.filter(row => threshold.operator === '≥'
      ? row.value >= threshold.value
      : row.value < threshold.value)
    const point = candidates.reduce((selected, row) => {
      if (threshold.operator === '≥') return row.value > selected.value ? row : selected
      return row.value < selected.value ? row : selected
    })
    risks.push({
      metric,
      level: threshold.level,
      value: point.value,
      threshold: threshold.value,
      operator: threshold.operator,
      time: point.time,
    })
  }
  return risks
}
