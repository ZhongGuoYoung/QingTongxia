/**
 * Time formatting for every surface that shows an observation stamp.
 *
 * The wire carries ISO-8601 in UTC, while the series generator and the chart
 * axis both work in the browser's local hours. Rendering the raw wire string
 * beside a locally-labelled axis put one reading at two different o'clock on
 * the same screen, so every stamp the user reads goes through here.
 *
 * This lives in `contract/` because the panel and the weather domain both need
 * it, and this package's layering lets sibling domains share only through here.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/contract/format
 */

/** Pad a number to two digits. */
function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * Format an ISO-8601 timestamp as a local `YYYY-MM-DD HH:mm` stamp.
 *
 * Minutes are kept rather than rounded away: the demo's readings land on the
 * hour, but a real feed will not, and a formatter that hides the difference
 * would quietly misreport when a reading was taken.
 *
 * @param iso - wire timestamp, treated as untrusted input.
 * @returns the local stamp, or the input unchanged when it does not parse.
 */
export function formatLocalHour(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  const date = `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`
  return `${date} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`
}
