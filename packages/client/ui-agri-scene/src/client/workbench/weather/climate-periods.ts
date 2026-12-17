/** Calendar alignment and aggregation of complete service responses. */
import type { AgriClimateDay as Day, AgriClimateValues as Totals } from '@deepseek-ai/dsh-agri-dashboard/client'

/** Display order shared by the four indicator cards and AI summary. */
export const metrics = ['heat', 'rain', 'hot', 'cold'] as const
const dayMs = 86_400_000

/**
 * Compute today's calendar date in China, independent of the browser time zone.
 * @returns Current local ISO date (`YYYY-MM-DD`).
 */
export function localDay(): string {
  return new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10)
}

/**
 * Compute the first day of a trailing ten-day window ending on `end`.
 * @param end - Inclusive ISO date.
 * @returns First day of the trailing ten-day sample.
 */
export function tenDayStart(end: string): string {
  return new Date(Date.parse(end) - 9 * dayMs).toISOString().slice(0, 10)
}

/**
 * Compute inclusive calendar-day span minus one (matches backend `0 <= (end - start).days <= 365`).
 * @param start - Inclusive ISO start date (`YYYY-MM-DD`).
 * @param end - Inclusive ISO end date (`YYYY-MM-DD`).
 * @returns Difference in calendar days, or `NaN` for invalid dates.
 */
export function calendarDayDiff(start: string, end: string): number {
  const startMs = Date.parse(`${start}T00:00:00Z`)
  const endMs = Date.parse(`${end}T00:00:00Z`)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return Number.NaN
  return Math.round((endMs - startMs) / dayMs)
}

/**
 * Resolve the seed-corn growing season range (April 1 to October 31, clamped to today).
 * Before April 1, returns the previous completed growing season.
 * @param today - Current local date (`YYYY-MM-DD`).
 * @returns Inclusive `{ start, end }` ISO dates.
 */
export function growingSeasonRange(today: string): { readonly start: string; readonly end: string } {
  const year = Number(today.slice(0, 4))
  const seasonStart = `${year}-04-01`
  const seasonEnd = `${year}-10-31`
  if (today < seasonStart) {
    return { start: `${year - 1}-04-01`, end: `${year - 1}-10-31` }
  }
  return { start: seasonStart, end: today <= seasonEnd ? today : seasonEnd }
}

/**
 * Resolve concrete `{ start, end }` ISO dates for a climate period preset or custom range.
 * @param period - Preset id (`recent` | `month` | `season` | `year` | `custom`).
 * @param from - Custom start date.
 * @param to - Custom end date.
 * @param today - Latest complete archive date (`YYYY-MM-DD`), or empty while unavailable.
 * @returns Inclusive dates; presets stay empty until an archive date is known.
 */
export function resolveClimateRange(
  period: string,
  from: string,
  to: string,
  today: string,
): { readonly start: string; readonly end: string } {
  if (period !== 'custom' && today === '') return { start: '', end: '' }
  if (period === 'recent') return { start: tenDayStart(today), end: today }
  if (period === 'month') return { start: today.slice(0, 8) + '01', end: today }
  if (period === 'season') return growingSeasonRange(today)
  if (period === 'year') return { start: today.slice(0, 4) + '-01-01', end: today }
  return { start: from, end: to }
}

/**
 * Validate a climate comparison interval against backend constraints:
 * start year >= 1902, start <= end <= today, span <= 366 days, and not a single Feb 29.
 * @param start - Inclusive ISO start date.
 * @param end - Inclusive ISO end date.
 * @param today - Current local date (`YYYY-MM-DD`).
 * @returns True when the interval can be queried safely.
 */
export function isValidClimateRange(start: string, end: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return false
  const startYear = Number(start.slice(0, 4))
  if (!Number.isFinite(startYear) || startYear < 1902) return false
  if (start > end || end > today) return false
  const diff = calendarDayDiff(start, end)
  if (!Number.isFinite(diff) || diff < 0 || diff > 365) return false
  if (start === end && end.endsWith('-02-29')) return false
  return true
}

function empty(): Totals {
  return { heat: 0, rain: 0, hot: 0, cold: 0 }
}

/** Grouping granularity supported by {@link climateTotals}. */
export type ClimateTotalsGrouping = 'total' | 'ten' | 'month'

/**
 * Aggregate daily climate rows into one total row, ten-day periods, or calendar months.
 * @param days - Chronological samples, including partial first and last periods.
 * @param grouping - Aggregation granularity (`'total'`, `'ten'`, or `'month'`).
 * @returns Metric totals over the selection or each available period.
 */
export function climateTotals(days: readonly Day[], grouping: ClimateTotalsGrouping = 'total'): Day[] {
  const groups = new Map<string, Day>()
  for (const day of days) {
    const period = Math.min(2, Math.floor((Number(day.date.slice(8)) - 1) / 10))
    const key = grouping === 'ten'
      ? `${day.date.slice(0, 7)}-${period}`
      : grouping === 'month'
        ? day.date.slice(0, 7)
        : ''
    let row = groups.get(key)
    if (!row) {
      row = { date: day.date, normal: day.normal && empty(), current: empty(), previous: day.previous && empty() }
      groups.set(key, row)
    }
    if (day.date !== row.date) row.date = row.date.slice(0, 10) + ' – ' + day.date.slice(5)
    for (const source of ['normal', 'current', 'previous'] as const) {
      const sums = row[source]
      const contribution = day[source]
      if (sums && contribution) {
        for (const metric of metrics) sums[metric] += contribution[metric]
      }
    }
  }
  return [...groups.values()]
}
