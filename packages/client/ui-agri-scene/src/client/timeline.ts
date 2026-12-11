/** Native weather timestamps used by the map's observation and forecast segments. */

/**
 * Include the current hour even when no observation has arrived, keeping a manually selected past hour.
 * @param times - Available observation timestamps.
 * @param nowMs - Current wall-clock time in milliseconds.
 * @param selectedTime - Optional historical selection to retain across element changes.
 * @returns Unique chronological timestamps ending at the current hour.
 */
export function observationTimelineSlots(times: readonly string[], nowMs: number, selectedTime?: string): string[] {
  const hourMs = Math.floor(nowMs / 3_600_000) * 3_600_000
  const byMs = new Map<number, string>()
  for (const time of [...times, ...(selectedTime === undefined ? [] : [selectedTime])]) {
    const ms = Date.parse(time)
    if (ms <= hourMs) byMs.set(ms, time)
  }
  if (!byMs.has(hourMs)) byMs.set(hourMs, new Date(hourMs).toISOString())
  return [...byMs.entries()].sort(([a], [b]) => a - b).map(([, time]) => time)
}

/**
 * Select the first available forecast strictly after the current time.
 * @param times - Native forecast valid times in chronological order.
 * @param nowMs - Current wall-clock time in milliseconds.
 * @returns Index of the next forecast, or -1 when no future time is available.
 */
export function nextForecastTimeIndex(times: readonly string[], nowMs: number): number {
  return times.findIndex(time => Date.parse(time) > nowMs)
}
