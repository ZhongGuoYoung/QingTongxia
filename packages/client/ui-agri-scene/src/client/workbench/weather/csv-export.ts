/**
 * RFC-4180 CSV encoder with UTF-8 BOM for Chinese spreadsheet compatibility.
 * Missing values remain empty cells so null readings are never exported as zero.
 */

function escapeCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

/**
 * Format a header row and data rows into a UTF-8 BOM CSV string.
 * @param headers - Column header labels.
 * @param rows - Row values aligned with `headers`.
 * @returns CSV document prefixed with UTF-8 BOM (`\uFEFF`).
 */
export function buildCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[],
): string {
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map(row => row.map(escapeCell).join(',')),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/**
 * Trigger a browser download for a generated CSV string.
 * @param filename - Suggested download file name.
 * @param content - UTF-8 CSV payload.
 */
export function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
