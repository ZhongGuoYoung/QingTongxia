/** Native grid product alignment for station forecast charts and CSV downloads. */
import type { AgriGridPointSeriesResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { MetricKey } from '../../scene-store.ts'
import type { ForecastRow } from '../../weather/charts.tsx'

function roundOneDecimal(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null
  return Math.round(value * 10) / 10
}

/**
 * Align native product samples without removing missing timestamps.
 * @param series - Grid point series with nullable product values.
 * @param hours - Maximum span from the first native sample, in hours.
 * @returns Chronological chart rows with missing values preserved as null.
 */
export function gridSeriesToForecastRows(series: AgriGridPointSeriesResult, hours: number): ForecastRow[] {
  const entries = new Map<string, {
    time: string
    sortMs: number
    temperature: number | null
    humidity: number | null
    windSpeed: number | null
    precipitation: number | null
    soilMoisture: null
    missingMetrics: MetricKey[]
  }>()
  const precipProduct = hours > 96 && (series.series.pre_ots_12?.length ?? 0) > 0 ? 'pre_ots_12' : 'pre_ots'
  const mapping = [
    ['tem_ots', 'temperature'],
    ['rhu', 'humidity'],
    ['win', 'windSpeed'],
    [precipProduct, 'precipitation'],
  ] as const
  for (const [code, metric] of mapping) {
    for (const point of series.series[code] ?? []) {
      const ms = Date.parse(point.time)
      const key = Number.isFinite(ms) ? String(ms) : point.time
      let entry = entries.get(key)
      if (entry === undefined) {
        entry = {
          time: point.time,
          sortMs: Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY,
          temperature: null,
          humidity: null,
          windSpeed: null,
          precipitation: null,
          soilMoisture: null,
          missingMetrics: [],
        }
        entries.set(key, entry)
      }
      entry[metric] = roundOneDecimal(point.value)
      if (entry[metric] === null) entry.missingMetrics.push(metric)
    }
  }
  const sorted = [...entries.values()].sort((a, b) => a.sortMs - b.sortMs)
  const firstFinite = sorted.find(item => Number.isFinite(item.sortMs))?.sortMs
  const cutoff = firstFinite === undefined ? Number.POSITIVE_INFINITY : firstFinite + hours * 3_600_000
  return sorted
    .filter(item => !Number.isFinite(item.sortMs) || item.sortMs <= cutoff)
    .map(({ time, temperature, humidity, windSpeed, precipitation, soilMoisture, missingMetrics }) => ({
      time,
      temperature,
      humidity,
      windSpeed,
      precipitation,
      soilMoisture,
      status: 'ok' as const,
      ...(missingMetrics.length === 0 ? {} : { missingMetrics }),
    }))
}
