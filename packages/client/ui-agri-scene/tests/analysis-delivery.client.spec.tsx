// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnalysisToolCard, readAnalysisResult } from '../src/client/AnalysisToolCard.tsx'
import type { EChartsOption } from 'echarts'
import type { AgriServiceProduct } from '@deepseek-ai/dsh-agri-dashboard/client'
import { ProductWorkbenchPage } from '../src/client/workbench/products/ProductWorkbenchPage.tsx'
import { ServiceProductToolCard } from '../src/client/ServiceProductToolCard.tsx'
import { zh } from '../src/client/locales.ts'
import * as csv from '../src/client/workbench/weather/csv-export.ts'

const useEchartsMock = vi.hoisted(() => vi.fn((_option: EChartsOption) => ({ current: null })))
vi.mock('../src/client/weather/use-echarts.ts', () => ({ useEcharts: useEchartsMock }))
const t = (key: keyof typeof zh) => zh[key]
const result = {
  title: '乡镇风险汇总', summary: '保留缺测', chart_kind: 'bar', x_key: 'town', y_keys: ['count'],
  columns: [{ key: 'town', label: '乡镇' }, { key: 'count', label: '地块数' }],
  rows: [{ town: '叶盛镇', count: 2, plot_id: 'P023' }, { town: '小坝镇', count: null }],
  source_notes: ['RISK-1 · 原始有效时间'],
}
function analysisProps(data: object, dispatchUiMeta = vi.fn()) {
  return {
    phase: 'result', callId: 'analysis-1', toolName: 'present_agri_analysis', t, dispatchUiMeta,
    block: { kind: 'tool-result', isError: false, content: [], meta: {
      type: 'ui_actions', message: '已交付', ui_actions: [],
      datasets: { 'analysis:result': data, 'analysis:plots': { features: [{ properties: { plot_id: 'P023' } }] } },
    } },
  } as Parameters<typeof AnalysisToolCard>[0]
}
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('analysis delivery', () => {
  it('exports all rows with missing cells and locates authorized plots', () => {
    const download = vi.spyOn(csv, 'triggerCsvDownload').mockImplementation(() => {})
    const dispatch = vi.fn()
    render(<AnalysisToolCard {...analysisProps(result, dispatch)} />)
    expect(screen.getByText('缺测')).toBeTruthy()
    fireEvent.click(screen.getByText('下载 CSV'))
    expect(download).toHaveBeenCalledWith('乡镇风险汇总.csv', '\uFEFF乡镇,地块数\r\n叶盛镇,2\r\n小坝镇,\r\n')
    fireEvent.click(screen.getByText('定位'))
    expect(dispatch.mock.calls.at(-1)?.[0].ui_actions).toContainEqual({ type: 'scene.fly_to', payload: { plotId: 'P023', height: 4500 } })
  })

  it('retains native timestamps for row-to-timeline navigation', () => {
    const dispatch = vi.fn()
    const time = '2026-12-01T08:00:00+08:00'
    const data = { ...result, chart_kind: 'line', x_key: 'time', time_key: 'time', data_kind: 'observation',
      columns: [{ key: 'time', label: '时间' }, { key: 'count', label: '气温℃' }], rows: [{ time, count: null }] }
    render(<AnalysisToolCard {...analysisProps(data, dispatch)} />)
    fireEvent.click(screen.getByText('定位'))
    expect(dispatch.mock.calls.at(-1)?.[0].ui_actions).toContainEqual({
      type: 'scene.set_timeline', payload: { validTime: time, slots: [time], mode: 'observation' },
    })
  })

  it('rejects malformed persisted data and keeps empty results exportable', () => {
    expect(readAnalysisResult({ ...result, y_keys: ['unknown'] })).toBeNull()
    expect(readAnalysisResult({ ...result, rows: [{ count: { raw: 1 } }] })).toBeNull()
    render(<AnalysisToolCard {...analysisProps({ ...result, rows: [] })} />)
    expect(screen.getByText('没有匹配记录')).toBeTruthy()
    expect(screen.getByText('下载 CSV')).toBeTruthy()
  })

  it('paginates the visible table while preserving every export row', () => {
    render(<AnalysisToolCard {...analysisProps({ ...result, rows: Array.from({ length: 21 }, (_, i) => ({ town: '乡镇-' + i, count: i })) })} />)
    expect(screen.queryByText('乡镇-20')).toBeNull()
    fireEvent.click(screen.getByText('下一页'))
    expect(screen.getByText('乡镇-20')).toBeTruthy()
  })
})

describe('service product delivery', () => {
  it('previews saved draft sections and retries failed authenticated exports', async () => {
    const exportProduct = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({
      dataUrl: 'data:application/pdf;base64,JVBERg==', filename: '专报.pdf', format: 'pdf', productId: 'PRD-1',
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const openServiceProduct = vi.fn()
    const props = {
      openServiceProduct, phase: 'result', callId: 'product-1', toolName: 'generate_service_product_draft', t, exportServiceProduct: exportProduct,
      block: { kind: 'tool-result', isError: false, content: [], meta: { type: 'ui_actions', message: '', ui_actions: [],
        datasets: { 'product:draft': { product_id: 'PRD-1', title: '农业气象专报', status: 'draft', current_version_no: 1,
          current_version: { edited_content: { sections: [{ section_code: 'risk', title: '风险分析', body: '土壤水分缺测' }] } } } },
      } },
    } as Parameters<typeof ServiceProductToolCard>[0]
    render(<ServiceProductToolCard {...props} />)
    expect(screen.getByText('土壤水分缺测')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '打开产品审核台' }))
    expect(openServiceProduct).toHaveBeenCalledWith('PRD-1')
    fireEvent.click(screen.getByText('下载当前 PDF'))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByText('下载当前 PDF'))
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
    expect(exportProduct).toHaveBeenNthCalledWith(2, 'PRD-1', 'pdf')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

it('opens the exact draft outside the list and reads its saved risk evidence as paragraphs', async () => {
  const product: AgriServiceProduct = {
    productId: 'PRD-LINKED', title: '小坝镇制种玉米气象专报', status: 'draft',
    templateId: 'TPL-AGRI-REPORT', productType: 'agri_weather_report', audience: 'meteorology',
    createdBy: 'operator', approvedBy: null, approvedAt: null, publishedAt: null, voidReason: null,
    reviewLogs: [], publishJobs: [],
    assessmentId: 'RISK-1', currentVersionNo: 1, lockVersion: 1, contentSha256: 'hash', mapArtifactIds: [],
    currentVersion: {
      versionId: 'PRV-1', versionNo: 1, diff: [], knowledgeCitations: [], aiSections: [],
      contentSha256: 'hash', isFrozen: false, editorId: 'operator', createdAt: null,
      editedSections: [{ section_code: 'risk', title: '风险分析', body: '请核对降水实况。' }],
      factSnapshot: { risk_assessment: {
        assessment_id: 'RISK-1', plot_id: 'P011', overall_risk_level: 'high',
        missing_elements: ['precipitation_mm'], has_conflict: true,
        triggered_rules: [{ rule_id: 'RULE-HEAT', rule_name: '抽雄吐丝期持续高温', rule_version: 'v2.0', risk_level: 'high' }],
      } },
    },
  }
  const getServiceProduct = vi.fn().mockResolvedValue(product)
  const props = {
    t: (key: keyof typeof zh, params?: Record<string, unknown>) => zh[key].replace(/\{(\w+)\}/g, (_, key: string) => String(params?.[key])),
    useProductSelection: (select: (id: string) => unknown) => select('PRD-LINKED'),
    selectProduct: vi.fn(), listServiceProducts: vi.fn().mockResolvedValue([]), getServiceProduct,
    updateServiceProduct: vi.fn(), transitionServiceProduct: vi.fn(), exportServiceProduct: vi.fn(),
    fetchThematicMapImage: vi.fn(), fetchKnowledgeAnchor: vi.fn(),
  } as Parameters<typeof ProductWorkbenchPage>[0]

  render(<ProductWorkbenchPage {...props} />)
  await screen.findByText('评估 RISK-1 的结论为高风险。')
  expect(getServiceProduct).toHaveBeenCalledWith('PRD-LINKED')
  expect(screen.getByText('规则结果存在冲突，需要人工核对。')).toBeTruthy()
  expect(screen.getByText('资料缺测项为 降水量。')).toBeTruthy()
  expect(screen.getByText('抽雄吐丝期持续高温')).toBeTruthy()
  const submit = screen.getByRole('button', { name: '提交审核' })
  expect(submit).toHaveProperty('disabled', false)
  fireEvent.change(screen.getByRole('textbox', { name: '风险分析' }), { target: { value: '补充地块实况。' } })
  expect(submit).toHaveProperty('disabled', true)
})

it('connects forecast line series across null slots while keeping observation gaps unlinked', () => {
  const rows = [
    { time: '2026-12-02T20:00:00+08:00', val: 1.7 },
    { time: '2026-12-02T21:00:00+08:00', val: null },
    { time: '2026-12-02T23:00:00+08:00', val: 2.1 },
  ]
  const baseChart = {
    title: '风速曲线',
    summary: '对比缺失点连线行为',
    chart_kind: 'line',
    x_key: 'time',
    time_key: 'time',
    y_keys: ['val'],
    columns: [{ key: 'time', label: '时间' }, { key: 'val', label: '风速(m/s)' }],
    rows,
    source_notes: [],
  }

  useEchartsMock.mockClear()
  render(<AnalysisToolCard {...analysisProps({ ...baseChart, data_kind: 'forecast' })} />)
  const forecastOption = useEchartsMock.mock.calls.at(-1)?.[0] as { series?: { connectNulls?: boolean }[] } | undefined
  expect(forecastOption?.series?.[0]?.connectNulls).toBe(true)

  cleanup()
  useEchartsMock.mockClear()
  render(<AnalysisToolCard {...analysisProps({ ...baseChart, data_kind: 'observation' })} />)
  const observationOption = useEchartsMock.mock.calls.at(-1)?.[0] as { series?: { connectNulls?: boolean }[] } | undefined
  expect(observationOption?.series?.[0]?.connectNulls).toBe(false)
})
