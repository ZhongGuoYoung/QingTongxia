/** Replayable analysis tables and charts delivered by agricultural tools. */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { EChartsOption } from 'echarts'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import { isUiActionsMeta, type UiActionsMeta } from './ui-protocol.ts'
import { useEcharts } from './weather/use-echarts.ts'
import { buildCsv, triggerCsvDownload } from './workbench/weather/csv-export.ts'
import css from './AnalysisToolCard.module.css'

type Cell = string | number | null

interface AnalysisResult {
  title: string
  summary: string
  columns: { key: string; label: string }[]
  rows: Record<string, Cell>[]
  chartKind: 'table' | 'bar' | 'line'
  xKey: string
  yKeys: string[]
  timeKey?: string
  dataKind: 'observation' | 'forecast'
  sources: string[]
}

/** Map actions supplied by the session's scene dispatcher. */
export interface AnalysisToolCardInjected {
  readonly dispatchUiMeta: (meta: UiActionsMeta, callId?: string) => void
}

type Props = ToolCallViewProps & PropsLocale<'scene'> & InjectFace<AnalysisToolCardInjected>

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null
}

/** Validate saved analysis fields before rendering or exporting them. */
export function readAnalysisResult(value: unknown): AnalysisResult | null {
  const data = record(value)
  if (data === null || typeof data.title !== 'string' || typeof data.summary !== 'string') return null
  if (!Array.isArray(data.columns) || data.columns.length === 0 || !Array.isArray(data.rows)) return null
  const columns: AnalysisResult['columns'] = []
  for (const item of data.columns) {
    const column = record(item)
    if (column === null || typeof column.key !== 'string' || typeof column.label !== 'string') return null
    columns.push({ key: column.key, label: column.label })
  }
  const rows: AnalysisResult['rows'] = []
  for (const item of data.rows) {
    const row = record(item)
    if (row === null) return null
    const cells: Record<string, Cell> = {}
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value))) return null
      cells[key] = value
    }
    rows.push(cells)
  }
  const yKeys = Array.isArray(data.y_keys) ? data.y_keys.filter((key): key is string => typeof key === 'string') : []
  const chartKind = data.chart_kind === 'bar' || data.chart_kind === 'line' ? data.chart_kind : 'table'
  const xKey = typeof data.x_key === 'string' ? data.x_key : ''
  const keys = new Set(columns.map(column => column.key))
  if (keys.size !== columns.length) return null
  if (chartKind !== 'table' && (!keys.has(xKey) || yKeys.length === 0 || yKeys.some(key => !keys.has(key)))) return null
  if (chartKind !== 'table' && rows.some(row => yKeys.some(key => row[key] !== null && typeof row[key] !== 'number'))) return null
  if (data.time_key !== undefined) {
    if (typeof data.time_key !== 'string' || !keys.has(data.time_key)) return null
    const timeKey = data.time_key
    if (rows.some(row => typeof row[timeKey] !== 'string' || !Number.isFinite(Date.parse(String(row[timeKey]))))) return null
  }
  if (chartKind === 'line' && (data.time_key === undefined || xKey !== data.time_key)) return null
  return {
    title: data.title, summary: data.summary, columns, rows, chartKind, xKey, yKeys,
    ...(typeof data.time_key === 'string' ? { timeKey: data.time_key } : {}),
    dataKind: data.data_kind === 'observation' ? 'observation' : 'forecast',
    sources: Array.isArray(data.source_notes) ? data.source_notes.filter((note): note is string => typeof note === 'string') : [],
  }
}

function AnalysisChart({ option, label }: { option: EChartsOption; label: string }) {
  const chartRef = useEcharts(option)
  return <div ref={chartRef} className={css.chart} aria-label={label} />
}

/** Render a tool result through the same view used by completed deliveries. */
export function AnalysisToolCard(props: Props) {
  return <AnalysisResultCard {...props} />
}

/** Render recorded result data independently of a tool execution disclosure. */
export function AnalysisResultCard({ block, callId, dispatchUiMeta, t, dispatchInitial = true }: Pick<Props, 'block' | 'callId' | 'dispatchUiMeta' | 't'> & { dispatchInitial?: boolean }) {
  const settled = 'kind' in block
  const raw = settled ? block.meta : undefined
  const meta = isUiActionsMeta(raw) ? raw : null
  const result = useMemo(() => readAnalysisResult(meta?.datasets?.['analysis:result']), [meta])
  const dispatched = useRef<string | null>(null)
  const [page, setPage] = useState(0)
  useEffect(() => {
    if (!dispatchInitial || meta === null || dispatched.current === callId) return
    dispatched.current = callId
    dispatchUiMeta(meta, callId)
  }, [meta, callId, dispatchUiMeta, dispatchInitial])
  const option = useMemo<EChartsOption | null>(() => {
    if (result === null || result.chartKind === 'table' || result.rows.length === 0) return null
    return {
      animation: false,
      tooltip: { trigger: 'axis', renderMode: 'richText' },
      legend: { top: 4, type: 'scroll' },
      toolbox: { right: 0, top: 28, feature: { saveAsImage: { type: 'png', name: result.title, title: t('analysis.png'), pixelRatio: 2 } } },
      grid: { left: 48, right: 32, top: 66, bottom: 65, containLabel: true },
      xAxis: result.chartKind === 'line'
        ? { type: 'time' }
        : { type: 'category', data: result.rows.map(row => String(row[result.xKey] ?? '')) },
      yAxis: { type: 'value' },
      dataZoom: [{ type: 'inside' }, { type: 'slider', bottom: 8, height: 18 }],
      series: result.yKeys.map(key => ({
        name: result.columns.find(column => column.key === key)?.label ?? key,
        type: result.chartKind === 'line' ? 'line' : 'bar',
        connectNulls: result.dataKind === 'forecast',
        data: result.rows.map(row => result.chartKind === 'line' ? [row[result.xKey], row[key]] : row[key]),
      })),
    }
  }, [result, t])
  if (!settled) return <div role="status">{t('analysis.loading')}</div>
  if ('isError' in block && block.isError) return <div role="alert">{t('analysis.unavailable')}</div>
  if (result === null) return <div role="status">{t('analysis.unavailable')}</div>

  const pageSize = 20
  const lastPage = Math.max(0, Math.ceil(result.rows.length / pageSize) - 1)
  const currentPage = Math.min(page, lastPage)
  const visibleRows = result.rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const plotData = record(meta?.datasets?.['analysis:plots'])
  const plotIds = new Set(Array.isArray(plotData?.features) ? plotData.features.flatMap(feature => {
    const properties = record(record(feature)?.properties)
    return typeof properties?.plot_id === 'string' ? [properties.plot_id] : []
  }) : [])
  const canLocate = (row: Record<string, Cell>): boolean =>
    (typeof row.plot_id === 'string' && plotIds.has(row.plot_id))
    || (result.timeKey !== undefined && typeof row[result.timeKey] === 'string')

  const locate = (row: Record<string, Cell>): void => {
    const actions: UiActionsMeta['ui_actions'][number][] = [{ type: 'panel.open', payload: { panel: 'scene' } }]
    if (typeof row.plot_id === 'string' && plotIds.has(row.plot_id)) {
      actions.push({ type: 'scene.highlight', payload: { objectIds: [row.plot_id] } })
      actions.push({ type: 'scene.fly_to', payload: { plotId: row.plot_id, height: 4500 } })
    }
    const time = result.timeKey === undefined ? undefined : row[result.timeKey]
    if (typeof time === 'string') {
      const slots = [...new Set(result.rows.flatMap(item => typeof item[result.timeKey ?? ''] === 'string' ? [String(item[result.timeKey ?? ''])] : []))]
        .sort((left, right) => Date.parse(left) - Date.parse(right))
      actions.push({ type: 'scene.set_timeline', payload: { validTime: time, slots, mode: result.dataKind } })
    }
    dispatchUiMeta({ type: 'ui_actions', message: '', ui_actions: actions })
  }

  return (
    <section className={css.card} aria-label={result.title}>
      <header className={css.header}>
        <strong>{result.title}</strong>
        <button type="button" onClick={() => triggerCsvDownload(result.title + '.csv', buildCsv(
          result.columns.map(column => column.label),
          result.rows.map(row => result.columns.map(column => row[column.key])),
        ))}>{t('analysis.csv')}</button>
      </header>
      <p className={css.summary}>{result.summary}</p>
      {option !== null ? <AnalysisChart option={option} label={t('analysis.chart')} /> : null}
      {result.rows.length === 0 ? <p>{t('analysis.empty')}</p> : (
        <div className={css.scroll} tabIndex={0} role="region" aria-label={t('analysis.table')}>
          <table>
            <thead><tr>{result.columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}<th scope="col">{t('analysis.map')}</th></tr></thead>
            <tbody>{visibleRows.map((row, index) => (
              <tr key={currentPage * pageSize + index}>
                {result.columns.map(column => <td key={column.key}>{row[column.key] ?? t('analysis.missing')}</td>)}
                <td>{canLocate(row) ? <button type="button" onClick={() => locate(row)}>{t('analysis.locate')}</button> : null}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {lastPage > 0 ? <nav className={css.pagination} aria-label={t('analysis.pages')}>
        <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{t('analysis.previous')}</button>
        <span>{currentPage + 1} / {lastPage + 1}</span>
        <button type="button" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>{t('analysis.next')}</button>
      </nav> : null}
      {result.sources.length > 0 ? <details><summary>{t('analysis.sources')}</summary><ul>{result.sources.map((source, index) => <li key={index}>{source}</li>)}</ul></details> : null}
    </section>
  )
}
