/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type * as Leaflet from 'leaflet'
import { readFileSync } from 'node:fs'
import { AgriStationId } from '@deepseek-ai/dsh-agri-dashboard/types'
import { readGrowthMonitor } from '@deepseek-ai/dsh-agri-dashboard/src/service-client.ts'
import { DisasterAssessPage } from '../src/client/workbench/disaster/DisasterAssessPage.tsx'
import type { AgriCatalogData, GrowthLine, GrowthMonitor, GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { AnnualPlanTab } from '../src/client/workbench/growth/AnnualPlanTab.tsx'
import { GrowthMonitorPage, type GrowthInjected } from '../src/client/workbench/growth/GrowthMonitorPage.tsx'
import type { SceneT } from '../src/client/workbench/knowledge/governance-types.ts'
import { label, shift } from '../src/client/workbench/growth/monitor.ts'
import { loadLeaflet } from './leaflet-fixture.ts'

const t = ((key: SceneKey, params?: Record<string, unknown>): string => zh[key].replace(/\{(\w+)\}/g, (match, name: string) => {
  if (params && name in params) return String(params[name])
  return match
})) as SceneT

function snapshot(day: string): GrowthMonitor {
  const line: GrowthLine = {
    current: { stage_code: 'jointing', stage_name: '拔节期', source: '日历预计', determination_method: 'calendar' },
    intervals: [], handled: false,
    upcoming: { code: 'tasseling_silking', start: shift(day, 4), end: shift(day, 14), observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
    window: { start: shift(day, 5), end: shift(day, 10), observed: false, start_observed: false, end_observed: false },
  }
  return {
    day, version: 7, stages: { jointing: '拔节期', tasseling_silking: '抽雄吐丝期' },
    annual_plan: [{
      stage_code: 'tasseling_silking',
      stage_name: '开花授粉期',
      leaf_stage: 'VT—R1',
      normal_start: '06-21',
      normal_end: '07-20',
      normal_window_label: '6月下旬—7月中旬',
      core_risks: ['高温', '大风、强降水导致茎折和授粉不良'],
      threshold_summary: '＞32℃时花粉活力明显衰减',
      service_focus: '高温干旱、大风、短时强降水。提供未来72小时去雄、授粉作业窗口。',
      required_products: ['开花授粉期专题服务'],
      target_users: ['制种主体'],
    }],
    rules: { kind: 'rules', durations: [5, 5, 21, 36, 20, 47, 15], minimum: null, silk: 6, pollen: 4, male_delay: 0, window: 7 },
    permissions: { write: true, configure: false, confirm: true },
    items_by_id: { P011: {
      plot_id: 'P011', plot_name: '示范田', town: '小坝镇', enterprise: '甲', variety: '乙', area_mu: 100,
      sowing: day, mock: true, land_status: null, female: line, male: line,
      diagnosis: { status: 'pending', overlap: 6, difference: 0, suggestion: null },
    } },
    reports: [{ town: '小坝镇', planned: 200, sown: 100, day, source: '农业局' }], history: [],
  }
}

function mount(catalogOverride?: Partial<AgriCatalogData>, monitor: (day: string) => GrowthMonitor = snapshot) {
  const actions: GrowthInjected = {
    fetchGrowthWeatherSeries: vi.fn(async () => { throw new Error('No weather fixture') }),
    fetchGrowthFloweringAnalysis: vi.fn(async query => ({ year: query.year, as_of_day: query.as_of_day, version: '7:test', items_by_id: {} })),
    reportFocus: vi.fn(), weather: vi.fn(), draft: vi.fn(), disaster: vi.fn(),
    fetchCatalog: async () => ({ plots: [], stations: [], sourceKind: 'mock', datasetVersion: null, traceId: 'test', ...catalogOverride }),
    fetchGrowthMonitor: vi.fn(async day => monitor(day)), saveGrowthMonitor: vi.fn(async () => 8),
  }
  render(<GrowthMonitorPage t={t} {...actions} />)
  return actions
}

function click(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }))
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('keeps town reports separate from area statistics and opens both lines from a reminder', async () => {
  const actions = mount()
  await screen.findByText('示范田')
  click('模拟季示例')
  await screen.findByText('示范田')
  click('乡镇态势')
  expect(screen.getAllByText('100.0%')).toHaveLength(2)
  expect(screen.getAllByText('50.0%').length).toBeGreaterThan(0)
  expect(screen.getByText('2026-07-01 · 农业局')).toBeTruthy()
  click('空间监测')
  click('转换提醒')
  expect(screen.getAllByText('标记处理').length).toBeGreaterThan(0)
  fireEvent.click(screen.getAllByRole('button', { name: '示范田' })[0]!)
  expect(actions.reportFocus).toHaveBeenCalledWith(expect.objectContaining({ target: expect.objectContaining({ id: 'P011', subKey: '2026-07-01' }) }))
  fireEvent.click(screen.getAllByRole('button', { name: '花期诊断' })[0]!)
  expect(screen.getByText('父本散粉')).toBeTruthy()
  expect(screen.getByText('母本吐丝')).toBeTruthy()
  expect(screen.getByText('6 天')).toBeTruthy()
  click(zh['growth.good'])
  fireEvent.change(screen.getByPlaceholderText('核定依据'), { target: { value: '现场复核' } })
  click('人工核定')
  await waitFor(() => expect(actions.saveGrowthMonitor).toHaveBeenCalledWith(7, {
    kind: 'decision', plot_id: 'P011', day: '2026-07-01', verdict: 'good', reason: '现场复核',
  }))
  await screen.findByText('已保存 · 版本 8')
})

it('submits a male proportion with its field source', async () => {
  const actions = mount()
  await screen.findByText('示范田')
  click('父本')
  click('示范田')
  click('发育记录')
  click('达到比例（%）')
  fireEvent.change(screen.getByPlaceholderText('达到比例（%）'), { target: { value: '43' } })
  fireEvent.change(screen.getByPlaceholderText('来源'), { target: { value: '田间' } })
  click('保存')
  await screen.findByText('已保存 · 版本 8')
  expect(actions.saveGrowthMonitor).toHaveBeenCalledWith(7, expect.objectContaining({ role: 'male', percent: 43, source: '田间' }))
})

it('renders growth polygons, basemap switcher, shared bottom sheet, and daily timeline through unified AgriMap', async () => {
  const leaflet = loadLeaflet()
  const mounted: { map: Leaflet.Map | null } = { map: null }
  const factory = leaflet.map
  vi.spyOn(leaflet, 'map').mockImplementation((container, options) => {
    mounted.map = factory(container, { ...options, zoomAnimation: false, fadeAnimation: false })
    return mounted.map
  })
  vi.stubGlobal('L', leaflet)
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  })

  const actions = mount({
    plotsGeoJson: {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { plot_id: 'P011', plot_name: '示范田' },
        geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [105.92, 37.9], [105.92, 37.92], [105.9, 37.9]]] },
      }],
    },
  })

  await screen.findByText('示范田')
  await waitFor(() => {
    const layers: Leaflet.Polygon[] = []
    mounted.map?.eachLayer((layer) => { if (layer instanceof leaflet.Polygon) layers.push(layer) })
    expect(layers).toHaveLength(1)
    expect(layers[0]?.options).toMatchObject({ fillColor: '#147a54', dashArray: '5 3' })
  })

  // Layers menu exposes basemap switching and parcels, omitting weather-only layers.
  click(zh['layer.button'])
  expect(screen.getByRole('radiogroup', { name: zh['baseMap.label'] })).toBeTruthy()
  expect(screen.getByRole('switch', { name: zh['layer.parcels'] })).toBeTruthy()
  expect(screen.queryByRole('switch', { name: zh['layer.stations'] })).toBeNull()
  expect(screen.queryByRole('switch', { name: zh['layer.grid'] })).toBeNull()

  // Map top-left query box is removed; search lives inside the filter popover.
  expect(screen.queryByPlaceholderText(zh['plot.search'])).toBeNull()

  // Desktop right inspector collapses cleanly and reopens when clicking a plot polygon.
  click(zh['growth.collapsePanel'])
  expect(screen.getByRole('button', { name: zh['growth.expandPanel'] })).toBeTruthy()

  // Clicking a plot polygon selects it and reopens the right inspector on summary.
  const primaryMap = mounted.map
  const polygons: Leaflet.Polygon[] = []
  primaryMap?.eachLayer((layer) => { if (layer instanceof leaflet.Polygon) polygons.push(layer) })
  await act(async () => { polygons[0]?.fire('click') })
  expect(actions.reportFocus).toHaveBeenCalledWith(expect.objectContaining({
    module: 'growth',
    subTab: 'summary',
    target: expect.objectContaining({ id: 'P011' }),
  }))

  // Hovering the active plot polygon updates stroke highlight in place without rebuilding layers.
  const livePolygons: Leaflet.Polygon[] = []
  primaryMap?.eachLayer((layer) => { if (layer instanceof leaflet.Polygon) livePolygons.push(layer) })
  await act(async () => { livePolygons[0]?.fire('mouseover') })
  expect(livePolygons.some(polygon => polygon.options.color === '#00d4ff')).toBe(true)
  await act(async () => { livePolygons[0]?.fire('mouseout') })
  expect(livePolygons[0]?.options.color).toBe('#ffffff')

  // Shared MapTimelineBar advances the selected day by one day.
  click('模拟季示例')
  await waitFor(() => {
    expect(actions.fetchGrowthMonitor).toHaveBeenCalledWith('2026-07-01', false)
  })
  click(zh['timeline.next'])
  await waitFor(() => {
    expect(actions.fetchGrowthMonitor).toHaveBeenCalledWith('2026-07-02', false)
  })
})

it('keeps land status, plot evidence and flowering decisions distinct', () => {
  for (const key of ['good', 'pending', 'risk', 'missing', 'fallow', 'harvested', 'not_sown', 'sowing_unconfirmed'] as const) {
    expect(label(t, key)).toBe(zh[`growth.${key}`])
  }
  expect(label(t, 'plot')).toBe(zh['growth.plotLevel'])
})

it('filters missing information and drafts dated statistics and reminders without sending', async () => {
  const actions = mount()
  await screen.findByText('示范田')
  fireEvent.click(screen.getByLabelText(zh['growth.incomplete']))
  expect(screen.queryByText('示范田')).toBeNull()
  fireEvent.click(screen.getByLabelText(zh['growth.incomplete']))
  click('乡镇态势')
  click(zh['growth.askTown'])
  expect(actions.draft).toHaveBeenCalledWith(expect.stringContaining('农业局'))
  click('空间监测')
  click('转换提醒')
  click(zh['growth.askTransition'])
  expect(actions.draft).toHaveBeenCalledWith(expect.stringContaining('P011'))
})

function stripSnapshot(day: string): GrowthMonitor {
  const line = (windowStart: number | null, windowEnd: number | null): GrowthLine => ({
    current: { stage_code: 'tasseling_silking', stage_name: '抽雄吐丝期', source: '日历预计', determination_method: 'calendar' },
    intervals: [
      { code: 'jointing', start: day, end: shift(day, 10), observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
      { code: 'tasseling_silking', start: shift(day, 11), end: shift(day, 20), observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
    ],
    handled: false, upcoming: null,
    window: windowStart === null || windowEnd === null ? null
      : { start: shift(day, windowStart), end: shift(day, windowEnd), observed: false, start_observed: false, end_observed: false },
  })
  const plot = (id: string, name: string, town: string, status: string, land: { land_status: string } | null): GrowthPlot => ({
    plot_id: id, plot_name: name, town, enterprise: '甲', variety: '乙', area_mu: 100,
    sowing: day, mock: true, land_status: land,
    female: line(status === 'missing' ? null : 5, status === 'missing' ? null : 10),
    male: line(status === 'missing' ? null : status === 'risk' ? 12 : 5, status === 'missing' ? null : status === 'risk' ? 17 : 10),
    diagnosis: {
      status,
      overlap: status === 'missing' ? null : status === 'risk' ? 0 : 6,
      difference: status === 'missing' ? null : status === 'risk' ? -7 : 0,
      suggestion: null,
    },
  })
  return {
    ...snapshot(day),
    items_by_id: {
      P023: plot('P023', '良好田', '小坝镇', 'good', null),
      P011: plot('P011', '风险田', '小坝镇', 'risk', null),
      P035: plot('P035', '缺观测田', '叶盛镇', 'missing', null),
      P042: plot('P042', '已收获田', '叶盛镇', 'missing', { land_status: 'harvested' }),
    },
  }
}

it('orders flowering strips by diagnosis, groups towns, and hides missing evidence by default', async () => {
  mount(undefined, stripSnapshot)
  await screen.findByText('风险田')
  // Top view switcher consolidates to 3 views; flowering lives as a right-panel tab in Spatial.
  const switcher = screen.getByRole('group', { name: zh['module.growthMonitor.pageTitle'] })
  expect(switcher.querySelectorAll('button')).toHaveLength(3)
  click(zh['growth.viewFlowering'])
  expect(screen.getByText('风险田')).toBeTruthy()
  expect(screen.getByText('良好田')).toBeTruthy()
  expect(screen.queryByText('缺观测田')).toBeNull()
  expect(screen.queryByText('已收获田')).toBeNull()
  const names = screen.getAllByRole('button').map(button => button.textContent)
  expect(names.indexOf('风险田')).toBeLessThan(names.indexOf('良好田'))
  expect(screen.getByText(/小坝镇 · 2/)).toBeTruthy()
  fireEvent.click(screen.getByLabelText(zh['growth.incomplete']))
  expect(screen.queryByText('风险田')).toBeNull()
  expect(screen.getByText('缺观测田')).toBeTruthy()
  expect(screen.getByText('已收获田')).toBeTruthy()
  expect(screen.getByText(/叶盛镇 · 2/)).toBeTruthy()
})

it('colors harvested land distinctly from in-field stages on the map', async () => {
  const leaflet = loadLeaflet()
  const mounted: { map: Leaflet.Map | null } = { map: null }
  const factory = leaflet.map
  vi.spyOn(leaflet, 'map').mockImplementation((container, options) => {
    mounted.map = factory(container, { ...options, zoomAnimation: false, fadeAnimation: false })
    return mounted.map
  })
  vi.stubGlobal('L', leaflet)
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  })
  mount({
    plotsGeoJson: {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { plot_id: 'P042', plot_name: '已收获田' },
        geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [105.92, 37.9], [105.92, 37.92], [105.9, 37.9]]] },
      }],
    },
  }, stripSnapshot)
  await screen.findByText('已收获田')
  await waitFor(() => {
    const layers: Leaflet.Polygon[] = []
    mounted.map?.eachLayer((layer) => { if (layer instanceof leaflet.Polygon) layers.push(layer) })
    expect(layers).toHaveLength(1)
    expect(layers[0]?.options.fillColor).toBe('#c2a878')
  })
})

it('filters via the HUD popover and flowering KPI cards and renders the dual-parent timeline', async () => {
  const actions = mount(undefined, stripSnapshot)
  await screen.findByText('风险田')

  // Filter popover narrows scope and shows removable active chip.
  click(zh['growth.filters'])
  fireEvent.change(screen.getByLabelText(zh['growth.town']), { target: { value: '小坝镇' } })
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog', { name: zh['growth.filters'] })).toBeNull()
  expect(screen.getByRole('button', { name: '移除筛选：小坝镇' })).toBeTruthy()
  expect(screen.queryByText('缺观测田')).toBeNull()

  // Flowering KPI cards toggle diagnosis filters interactively.
  click(zh['growth.viewFlowering'])
  expect(screen.getByText('风险田')).toBeTruthy()
  expect(screen.getByText('良好田')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['growth.risk']) }))
  expect(screen.getByText('风险田')).toBeTruthy()
  expect(screen.queryByText('良好田')).toBeNull()

  // Selecting a plot and viewing summary renders the dual-parent timeline with stage segments.
  click('风险田')
  click(zh['growth.summary'])
  expect(screen.getByText(/查看日/)).toBeTruthy()
  expect(screen.getAllByText('抽雄吐丝期').length).toBeGreaterThanOrEqual(2)

  // Data menu exposes template download without showing a raw file input.
  click(zh['growth.dataActions'])
  expect(screen.getByRole('menuitem', { name: zh['growth.template'] })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: zh['growth.import'] })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: zh['growth.template'] }))
  await waitFor(() => {
    expect(actions.fetchGrowthMonitor).toHaveBeenCalledWith(expect.any(String), true)
  })
})

it('filters via stage chips with read-only map legend, shows flowering overlap chips, and renders revision timeline', async () => {
  const leaflet = loadLeaflet()
  vi.stubGlobal('L', leaflet)
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  })
  mount(undefined, (day) => ({
    ...stripSnapshot(day),
    history: [{
      version: 3,
      kind: 'observation',
      plot_id: 'P011',
      day,
      role: 'female',
      mode: 'percent',
      stage: 'tasseling_silking',
      percent: 65,
      source: '田间巡查',
      note: '抽雄过半',
      actor: '张工',
      at: `${day} 09:00`,
    }],
  }))
  await screen.findByText('风险田')

  // Map legend is read-only; stage chip row is the single interactive stage filter.
  const legendRegion = screen.getByRole('region', { name: zh['growth.legend'] })
  expect(legendRegion.querySelectorAll('button')).toHaveLength(0)
  const stageFilterGroup = screen.getByRole('group', { name: zh['growth.stageDistTitle'] })
  const harvestedBtn = Array.from(stageFilterGroup.querySelectorAll('button')).find(btn => btn.textContent?.includes(zh['growth.harvested']))!
  fireEvent.click(harvestedBtn)
  expect(screen.getByText('已收获田')).toBeTruthy()
  expect(screen.queryByText('风险田')).toBeNull()
  fireEvent.click(harvestedBtn)
  expect(screen.getByText('风险田')).toBeTruthy()

  // Flowering matrix shows compact overlap & delta readout chips and a single concise outcome pill.
  click(zh['growth.viewFlowering'])
  expect(screen.getByText('重叠 0天 · -7天')).toBeTruthy()
  expect(screen.getByText('重叠 6天 · 0天')).toBeTruthy()
  expect(screen.getByText(new RegExp(zh['growth.flowerOutcomePending']))).toBeTruthy()

  // Records renders the structured vertical revision timeline and allows direct date picking & one-click correction.
  click('风险田')
  click('发育记录')
  expect(screen.getByText('65%')).toBeTruthy()
  expect(screen.getByText('田间巡查 · 抽雄过半')).toBeTruthy()
  expect(screen.getByText(/张工/)).toBeTruthy()
  const obsDateInput = screen.getByLabelText(zh['growth.obsDate'])
  fireEvent.change(obsDateInput, { target: { value: '2026-06-28' } })
  expect(obsDateInput.getAttribute('value')).toBe('2026-06-28')
  const correctButtons = screen.getAllByRole('button', { name: new RegExp(`^${zh['growth.adjust']}`) })
  fireEvent.click(correctButtons[0]!)
  expect(screen.getByText(zh['growth.editNotice'])).toBeTruthy()
  expect(screen.getByPlaceholderText(zh['growth.reason'])).toBeTruthy()
})

it('shows off-season center prompt, annual service guide, 8-stage stepper, and edits annual plan', async () => {
  const annualPlan = [{
    stage_code: 'booting',
    stage_name: '大喇叭口期',
    leaf_stage: 'V12—Vn（孕穗期）',
    normal_start: '06-11',
    normal_end: '06-25',
    normal_window_label: '6月中旬—下旬',
    core_risks: ['大风倒伏'],
    threshold_summary: '灌水后遇大风倒伏风险升高',
    service_focus: '大喇叭口后期去雄准备',
    required_products: ['去雄期天气预报专题'],
    target_users: ['气象部门', '制种主体'],
  }, {
    stage_code: 'tasseling_silking',
    stage_name: '抽雄吐丝期',
    leaf_stage: 'VT—R1（开花授粉期）',
    normal_start: '06-21',
    normal_end: '07-15',
    normal_window_label: '6月下旬—7月中旬',
    core_risks: ['高温热害'],
    threshold_summary: '>35℃花粉失活',
    service_focus: '72h去雄授粉窗口',
    required_products: ['开花授粉期专题服务'],
    target_users: ['气象部门', '制种主体'],
  }]
  const makeSnap = (day: string): GrowthMonitor => {
    const base = stripSnapshot(day)
    const isOff = day !== '2026-07-01'
    return {
      ...base,
      stages: { booting: '大喇叭口期', tasseling_silking: '抽雄吐丝期' },
      annual_plan: annualPlan,
      permissions: { write: true, confirm: true, configure: true },
      items_by_id: isOff
        ? { P042: base.items_by_id.P042! }
        : {
            P011: {
              ...base.items_by_id.P011!,
              female: { ...base.items_by_id.P011!.female, departure_days: -4 },
            },
          },
    }
  }

  const actions = mount(undefined, makeSnap)
  // On off-season today, the centered guidance card appears with the demo jump CTA.
  await screen.findByText(zh['growth.offSeasonTitle'])
  click(zh['growth.jumpDemoSeason'])
  await screen.findByText('风险田')
  expect(screen.getByText('高温热害')).toBeTruthy()
  expect(screen.getByText('早于方案参考期 4天')).toBeTruthy()

  // Selecting the plot shows the stepper, annual guide, and plain-language flowering card.
  click('风险田')
  expect(screen.getByText(/散粉与母本吐丝日期没有重叠/)).toBeTruthy()

  // AnnualPlanTab in module 6 renders and saves annual_plan updates.
  cleanup()
  const saveGrowthMonitor = vi.fn(async () => 9)
  render(<AnnualPlanTab t={t} fetchGrowthMonitor={async day => makeSnap(day)} saveGrowthMonitor={saveGrowthMonitor} />)
  await screen.findAllByText('大喇叭口期')
  click(zh['growth.editPlan'])
  click(zh['growth.savePlan'])
  await waitFor(() => {
    expect(saveGrowthMonitor).toHaveBeenCalledWith(7, expect.objectContaining({ kind: 'annual_plan' }))
  })
  expect(actions.fetchGrowthMonitor).toHaveBeenCalledWith('2026-07-01', false)
})

it('shows objective stage statistics and transition drafts without disaster assessments', async () => {
  const actions = mount(undefined, (day) => {
    const data = snapshot(day)
    const p = data.items_by_id.P011!
    p.weather_source = '模拟 · 53617'
    p.female = {
      ...p.female,
      actual: { state: 'risk', summary: '日均温 12℃' },
      forecast: { state: 'unknown', summary: '缺少预报' },
      draft: '甲 · 转期前核实田间进度',
      statistics: [{ code: 'jointing', start: shift(day, -3), end: day, observed: true, source_kind: 'onset_confirmed', start_observed: true, end_observed: false, is_reference: false, days: 4, covered: 3, heat: 66.5, rain: 0, hot: 1 }],
    }
    p.flower_weather = { start: day, end: shift(day, 2), actual: null, forecast: { state: 'risk', summary: '重叠时段高温 39℃' } }
    return data
  })
  await screen.findByText('示范田')
  click('乡镇态势')
  expect(screen.queryByText(/达阈值面积/)).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(zh['growth.townsTabWeather']) }))
  expect(screen.getAllByText('3/4').length).toBeGreaterThan(0)
  expect(screen.getAllByText('66.5').length).toBeGreaterThan(0)
  click('空间监测')
  click('转换提醒')
  // Core risks, service focus, and expected basis remain visible even when a draft exists.
  expect(screen.getAllByText(new RegExp(zh['growth.reminderBasisLabel'])).length).toBeGreaterThan(0)
  expect(screen.getAllByText(new RegExp(zh['growth.reminderFocusLabel'])).length).toBeGreaterThan(0)
  expect(screen.getAllByText(new RegExp(zh['growth.reminderRisksLabel'])).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByText('转期提醒草稿'))
  expect(screen.getByText('甲 · 转期前核实田间进度')).toBeTruthy()
  click(zh['growth.askTransition'])
  expect(actions.draft).toHaveBeenCalledWith(expect.stringContaining('转期前核实田间进度'))
  fireEvent.click(screen.getAllByRole('button', { name: '示范田' })[0]!)
  expect(screen.queryByText('实况 · 已达阈值')).toBeNull()
  expect(screen.queryByText('预报 · 待核实')).toBeNull()
  expect(screen.getAllByText('3/4').length).toBeGreaterThan(0)
  expect(screen.getAllByText('66.5').length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { name: '关联风险' })).toBeNull()
  expect(screen.queryByRole('button', { name: '阶段气象统计' })).toBeNull()
  click(zh['growth.weatherBoardShort'])
  expect(actions.weather).toHaveBeenCalledWith('P011')
  fireEvent.click(screen.getAllByRole('button', { name: '花期诊断' })[0]!)
  expect(screen.queryByText('重叠时段高温 39℃')).toBeNull()
  expect(actions.fetchGrowthFloweringAnalysis).not.toHaveBeenCalled()
})

it('uses task-adaptive right inspector on desktop, renders honest Gantt sources, and falls back to bottom sheet on mobile', async () => {
  const annualPlan = [
    {
      stage_code: 'jointing',
      stage_name: '拔节期',
      leaf_stage: 'V6—V12',
      normal_start: '06-01',
      normal_end: '06-25',
      normal_window_label: '6月上旬—下旬',
      core_risks: ['阶段低温'],
      threshold_summary: '日均温偏低',
      service_focus: '蹲苗控旺',
      required_products: ['拔节期专报'],
      target_users: ['制种主体'],
    },
    {
      stage_code: 'booting',
      stage_name: '大喇叭口期',
      leaf_stage: 'V12—Vn',
      normal_start: '06-11',
      normal_end: '06-30',
      normal_window_label: '6月中旬—下旬',
      core_risks: ['大风倒伏'],
      threshold_summary: '灌水后大风倒伏',
      service_focus: '去雄准备',
      required_products: ['去雄期专报'],
      target_users: ['制种主体'],
    },
  ]

  const ganttSnap = (day: string): GrowthMonitor => ({
    ...stripSnapshot(day),
    annual_plan: annualPlan,
    items_by_id: {
      P011: {
        ...stripSnapshot(day).items_by_id.P011!,
        female: {
          ...stripSnapshot(day).items_by_id.P011!.female,
          intervals: [
            { code: 'jointing', start: '2026-06-05', end: '2026-06-20', observed: true, source_kind: 'onset_confirmed', start_observed: true, end_observed: false, is_reference: false },
            { code: 'tasseling_silking', start: '2026-06-21', end: '2026-07-10', observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
          ],
        },
      },
    },
  })

  mount(undefined, ganttSnap)
  await screen.findByText('风险田')

  // Desktop spatial view starts with the resizable right inspector expanded.
  const separator = screen.getByRole('separator', { name: zh['growth.resizePanel'] })
  const initialWidth = Number(separator.getAttribute('aria-valuenow'))
  expect(initialWidth).toBeGreaterThanOrEqual(300)
  fireEvent.keyDown(separator, { key: 'ArrowRight' })
  expect(Number(separator.getAttribute('aria-valuenow'))).toBe(initialWidth - 24)
  fireEvent.keyDown(separator, { key: 'ArrowLeft' })
  expect(Number(separator.getAttribute('aria-valuenow'))).toBe(initialWidth)

  // Gantt view opens full-width (inspector collapsed) and shows overlapping June annual-plan reference windows honestly.
  click(zh['growth.viewGantt'])
  expect(screen.queryByRole('separator', { name: zh['growth.resizePanel'] })).toBeNull()
  expect(screen.getByLabelText(zh['growth.ganttSharedRefHint'])).toBeTruthy()
  expect(screen.getByTitle(zh['growth.sourceOnsetConfirmed'])).toBeTruthy()
  click(zh['growth.ganttSeason'])
  expect(screen.getByTitle(/拔节期 · 2026-06-05 ~ 2026-06-20 · 已确认开始·结束待定/)).toBeTruthy()

  // Clicking a plot in Gantt dynamically opens the right inspector panel.
  click('风险田')
  expect(screen.getByRole('separator', { name: zh['growth.resizePanel'] })).toBeTruthy()

  // Towns dashboard hides the right inspector completely.
  click(zh['growth.viewTowns'])
  expect(screen.queryByRole('separator', { name: zh['growth.resizePanel'] })).toBeNull()
  expect(screen.queryByRole('button', { name: zh['growth.expandPanel'] })).toBeNull()

  // Narrow/mobile viewport falls back cleanly to MapBottomSheet.
  cleanup()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('899px'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
  mount(undefined, ganttSnap)
  await screen.findByText('风险田')
  expect(screen.queryByRole('separator', { name: zh['growth.resizePanel'] })).toBeNull()
  click(zh['workbench.collapseDetails'])
  expect(screen.getByText(zh['workbench.pullUpDetails'])).toBeTruthy()
})

it('retains the exact filtered plot scope across views and allows clearing it', async () => {
  mount(undefined, stripSnapshot)
  await screen.findByText('风险田')
  // Top view switcher consolidates to 3 views; flowering lives as a right-panel tab in Spatial.
  const switcher = screen.getByRole('group', { name: zh['module.growthMonitor.pageTitle'] })
  expect(switcher.querySelectorAll('button')).toHaveLength(3)
  click(zh['growth.viewFlowering'])
  fireEvent.click(screen.getByLabelText(zh['growth.incomplete']))
  expect(screen.queryByText('风险田')).toBeNull()
  expect(screen.getByRole('button', { name: '移除筛选：资料待补' })).toBeTruthy()
  click(zh['growth.viewTowns'])
  expect(screen.getByText(/母本 · 2 块地/)).toBeTruthy()
  expect(screen.getByRole('button', { name: '移除筛选：已选地块范围 · 2' })).toBeTruthy()
  click('移除筛选：已选地块范围 · 2')
  expect(screen.queryByRole('button', { name: '移除筛选：资料待补' })).toBeNull()

  click(zh['growth.filters'])
  fireEvent.change(screen.getByLabelText(zh['growth.town']), { target: { value: '小坝镇' } })
  fireEvent.keyDown(document, { key: 'Escape' })
  click(zh['growth.viewGantt'])
  expect(screen.getByText('风险田')).toBeTruthy()
  expect(screen.queryByText('缺观测田')).toBeNull()
  expect(screen.getByRole('button', { name: '移除筛选：小坝镇' })).toBeTruthy()
})

it('combines the same town stage across field and archive evidence', async () => {
  mount(undefined, (day) => {
    const data = stripSnapshot(day)
    const plot = data.items_by_id.P011!
    return { ...data, items_by_id: {
      P011: plot,
      P023: { ...data.items_by_id.P023!, female: { ...plot.female, current: {
        ...plot.female.current!, determination_method: 'plot_archive',
      } } },
    } }
  })
  await screen.findByText('风险田')
  click(zh['growth.viewTowns'])
  const cityBar = screen.getAllByTitle('抽雄吐丝期 · 2块 · 200.0 亩 (100.0%)')
  expect(cityBar.length).toBeGreaterThan(0)
  expect(screen.queryByText('抽雄吐丝期 · 地块级')).toBeNull()
})

it('zooms from the recent window to the production season and full range without losing out-of-season records', async () => {
  mount(undefined, (day) => {
    const data = snapshot(day)
    const plot = data.items_by_id.P011!
    return { ...data, items_by_id: { P011: { ...plot, female: { ...plot.female, intervals: [
      { code: 'grain_filling', start: '2026-07-10', end: '2026-07-30', observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
      { code: 'maturity', start: '2026-11-01', end: '2026-12-31', observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
    ] } } } }
  })
  await screen.findByText('示范田')
  click('模拟季示例')
  await waitFor(() => {
    expect(screen.getByLabelText(zh['growth.date']).getAttribute('value')).toBe('2026-07-01')
  })
  click(zh['growth.viewGantt'])
  // Defaults to the rolling recent window (-10d ~ +15d) with weather track collapsed.
  expect(screen.getByRole('button', { name: zh['growth.ganttRecent'] }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByTitle('灌浆期 · 2026-07-10 ~ 2026-07-30 · 日历预计')).toBeTruthy()
  expect(screen.queryByText('grain_filling')).toBeNull()
  expect(screen.queryByTitle(/成熟期 · 2026-11-01/)).toBeNull()
  click(zh['growth.ganttSeason'])
  expect(screen.queryByTitle(/成熟期 · 2026-11-01/)).toBeNull()
  click(zh['growth.ganttAll'])
  expect(screen.getByTitle(/成熟期 · 2026-11-01/)).toBeTruthy()
  // Scrubbing or advancing the timeline keeps the selected '全部时段' mode instead of resetting to '近期'.
  click(zh['timeline.next'])
  await waitFor(() => {
    expect(screen.getByLabelText(zh['growth.date']).getAttribute('value')).toBe('2026-07-02')
  })
  expect(screen.getByRole('button', { name: zh['growth.ganttAll'] }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByTitle(/成熟期 · 2026-11-01/)).toBeTruthy()
})

it('keeps Gantt geometry on every interval, collapses weather track by default, and moves secondary controls behind their triggers', async () => {
  mount(undefined, stripSnapshot)
  await screen.findByText('风险田')
  click(zh['growth.demo'])
  click(zh['growth.viewGantt'])
  const [segment] = await screen.findAllByTitle(/拔节期 · 2026-07-01 ~ 2026-07-11/)
  expect(segment?.className).toContain('ganttSeg')
  expect(segment?.getAttribute('data-source')).toBe('calendar_estimated')
  expect(screen.queryByRole('menuitem', { name: zh['growth.exportPatrol'] })).toBeNull()
  expect(screen.queryByRole('button', { name: zh['growth.analysisSettings'] })).toBeNull()
  expect(screen.queryByRole('combobox', { name: zh['growth.weatherStation'] })).toBeNull()

  // Manually toggling weather track reveals the inline station selector (disabled when no stations exist).
  click(zh['growth.weatherToggle'])
  expect(screen.getByRole('combobox', { name: zh['growth.weatherStation'] }).hasAttribute('disabled')).toBe(true)

  click(zh['growth.dataActions'])
  expect(screen.getByRole('menuitem', { name: zh['growth.exportPatrol'] })).toBeTruthy()
  expect(screen.getByRole('menuitemcheckbox', { name: zh['growth.pinScope'] })).toBeTruthy()

  // Search input is tucked inside the filter popover; no duplicate module-level AI assistant pill is rendered.
  click(zh['growth.filters'])
  fireEvent.change(screen.getByLabelText(zh['growth.searchPlots']), { target: { value: '良好田' } })
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.getByRole('button', { name: '移除筛选：良好田' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: zh['growth.aiAssist'] })).toBeNull()
})

it('queries full-year weather bounds anchored to today and flags missing future forecasts visibly', async () => {
  const actions = mount(undefined, (day) => {
    const base = snapshot(day)
    const plot = base.items_by_id.P011!
    return {
      ...base,
      items_by_id: {
        P011: { ...plot, station_id: AgriStationId('53617') },
      },
    }
  })
  vi.mocked(actions.fetchGrowthWeatherSeries!).mockImplementation(async query => ({
    year: query.year,
    start_day: query.start_day,
    end_day: query.end_day,
    as_of_day: query.as_of_day,
    version: '7:wx',
    target_type: query.target_type,
    target_id: query.target_id,
    station_id: AgriStationId('53617'),
    station_name: '青铜峡',
    coverage_plot_ids: ['P011' as never],
    is_mock: true,
    forecast_scope: 'none',
    available_elements: ['tmean', 'tmax', 'tmin'],
    missing_elements: [],
    archive_unavailable_elements: [],
    series: [{
      source: 'station_daily_archive',
      source_id: AgriStationId('53617'),
      issued_at: null,
      points: [
        { day: '2026-12-10', tmean: -2, tmax: 3, tmin: -7, precipitation: 0, wind_max: null, humidity_min: null, soil_moisture_min: null, soil_moisture_max: null, active_accumulated_temp_10c: null, missing_elements: [], element_issued_at: {} },
        { day: '2026-12-14', tmean: -3, tmax: 2, tmin: -8, precipitation: 0, wind_max: null, humidity_min: null, soil_moisture_min: null, soil_moisture_max: null, active_accumulated_temp_10c: null, missing_elements: [], element_issued_at: {} },
      ],
    }],
    plot_details: {},
  }))
  await screen.findByText('示范田')
  // Historical date 2026-07-01 still requests observations up to today rather than truncating at 07-01.
  fireEvent.change(screen.getByLabelText(zh['growth.date']), { target: { value: '2026-07-01' } })
  await waitFor(() => {
    expect(actions.fetchGrowthMonitor).toHaveBeenCalledWith('2026-07-01', false)
  })
  click(zh['growth.viewGantt'])
  click(zh['growth.weatherToggle'])
  await waitFor(() => {
    expect(actions.fetchGrowthWeatherSeries).toHaveBeenCalledWith(expect.objectContaining({
      year: 2026,
      start_day: '2026-01-01',
      end_day: '2026-12-31',
      target_type: 'station',
      target_id: '53617',
    }))
    const call = vi.mocked(actions.fetchGrowthWeatherSeries!).mock.calls[0]?.[0]
    expect(call?.as_of_day).not.toBe('2026-07-01')
  })

  // On 2026-12-15 with no forecast points after as_of_day, the future region shows a clear notice.
  fireEvent.change(screen.getByLabelText(zh['growth.date']), { target: { value: '2026-12-15' } })
  await screen.findByText(zh['growth.noFutureForecast'])
})

it('renders 4-color flowering polygons on the left map paired with the right flowering matrix and single-plot drill-down', async () => {
  const leaflet = loadLeaflet()
  const mounted: { map: Leaflet.Map | null } = { map: null }
  const factory = leaflet.map
  vi.spyOn(leaflet, 'map').mockImplementation((container, options) => {
    mounted.map = factory(container, { ...options, zoomAnimation: false, fadeAnimation: false })
    return mounted.map
  })
  vi.stubGlobal('L', leaflet)
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  })

  mount({
    plotsGeoJson: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { plot_id: 'P011', plot_name: '风险田' },
          geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [105.92, 37.9], [105.92, 37.92], [105.9, 37.9]]] },
        },
        {
          type: 'Feature',
          properties: { plot_id: 'P023', plot_name: '良好田' },
          geometry: { type: 'Polygon', coordinates: [[[105.93, 37.9], [105.95, 37.9], [105.95, 37.92], [105.93, 37.9]]] },
        },
      ],
    },
  }, stripSnapshot)

  await screen.findByText('风险田')
  // Top view switcher consolidates to 3 views; flowering lives as a right-panel tab in Spatial.
  const switcher = screen.getByRole('group', { name: zh['module.growthMonitor.pageTitle'] })
  expect(switcher.querySelectorAll('button')).toHaveLength(3)
  click(zh['growth.viewFlowering'])

  // Left map stays mounted and recolors polygons by 4-color flowering diagnosis (risk orange-red, good green).
  await waitFor(() => {
    const layers: Leaflet.Polygon[] = []
    mounted.map?.eachLayer((layer) => { if (layer instanceof leaflet.Polygon) layers.push(layer) })
    const fillColors = layers.map(layer => layer.options.fillColor).sort()
    expect(fillColors).toEqual(['#199465', '#de5934'])
  })

  // Right inspector is open with the docked flowering matrix and map legend explains 4 colors (read-only).
  const flowerLegend = screen.getByRole('region', { name: zh['growth.legend'] })
  expect(flowerLegend.querySelectorAll('button')).toHaveLength(0)
  expect(flowerLegend.textContent).toContain(zh['growth.risk'])
  expect(screen.getByText('重叠 0天 · -7天')).toBeTruthy()
  expect(screen.getByText('重叠 6天 · 0天')).toBeTruthy()

  // Clicking a plot switches the right panel to single-plot flowering diagnosis, and Back restores the matrix.
  click('风险田')
  expect(screen.getByText('父本散粉')).toBeTruthy()
  expect(screen.getByRole('button', { name: zh['growth.back'] })).toBeTruthy()
  click(zh['growth.back'])
  expect(screen.getByText('重叠 6天 · 0天')).toBeTruthy()
})


it('renders a backend-generated monitor response through the real wire decoder', async () => {
  const wire = readFileSync('packages/client/ui-agri-scene/tests/fixtures/growth-progress-monitor.json', 'utf8')
  const fetch = vi.fn(async (url: string | URL | Request) => {
    if (String(url).startsWith('http://growth.test/')) return new Response(wire, { status: 200 })
    return new Response(null, { status: 404 })
  })
  vi.stubGlobal('fetch', fetch)
  const actions: GrowthInjected = {
    fetchGrowthMonitor: (day, template) => readGrowthMonitor('http://growth.test', 1000, day, template),
    saveGrowthMonitor: vi.fn(async () => 8),
    fetchCatalog: async () => ({ plots: [], stations: [], sourceKind: 'mock', datasetVersion: null, traceId: 'fixture' }),
    reportFocus: vi.fn(), weather: vi.fn(), disaster: vi.fn(),
    fetchGrowthFloweringAnalysis: vi.fn(async () => { throw new Error('Disaster assessment belongs to module 3') }),
  }
  render(<GrowthMonitorPage t={t} {...actions} />)
  fireEvent.change(screen.getByLabelText(zh['growth.date']), { target: { value: '2026-07-01' } })
  await screen.findByRole('button', { name: '模块二模拟联调田' })
  click('模块二模拟联调田')
  expect(screen.getByRole('region', { name: zh['growth.wxScope'] }).textContent).toContain('404.3')
  expect(screen.getByRole('region', { name: zh['growth.wxScope'] }).textContent).toMatchSnapshot()
  expect(screen.getByRole('region', { name: zh['growth.wxScope'] }).textContent).toContain('53617')
  click(zh['growth.flower'])
  expect(screen.getByText(/重叠相遇 5天/)).toBeTruthy()
  expect(actions.fetchGrowthFloweringAnalysis).not.toHaveBeenCalled()
  expect(screen.queryByText(zh['growth.dailyEvidence'])).toBeNull()
  click(zh['growth.back'])
  click(zh['growth.reminders'])
  fireEvent.click(screen.getAllByRole('button', { name: zh['growth.handle'] })[0]!)
  await waitFor(() => expect(actions.saveGrowthMonitor).toHaveBeenCalledWith(7, expect.objectContaining({
    kind: 'reminder', plot_id: 'SIM-PROGRESS-001', role: 'female', stage_code: 'filling', onset: '2026-07-05', handled: true,
  })))
  const monitorCalls = fetch.mock.calls.filter(([url]) => String(url).includes('/topics/growth/monitor'))
  expect(monitorCalls.length).toBeGreaterThan(0)
  expect(monitorCalls.every(([url]) => String(url).includes('with_statistics=true'))).toBe(true)
})

it('passes plot, flowering stage and overlap dates to the pending disaster module', async () => {
  const actions = mount()
  await screen.findByText('示范田')
  click(zh['growth.demo'])
  await screen.findByText('示范田')
  click('示范田')
  click(zh['growth.flower'])
  click(zh['growth.openDisaster'])
  expect(actions.disaster).toHaveBeenCalledWith({ plotId: 'P011', stageCode: 'tasseling_silking', startDay: '2026-07-06', endDay: '2026-07-11', simulated: true })
})

it('keeps progress visible when station daily records cannot be read', async () => {
  mount(undefined, day => {
    const data = snapshot(day)
    data.items_by_id.P011!.statistics_source = { kind: 'mock', station_id: AgriStationId('53617'), as_of_day: day, unavailable_reason: 'source_unavailable' }
    return data
  })
  await screen.findByText('示范田')
  click('示范田')
  expect(screen.getByText(new RegExp(zh['growth.statsUnavailable']))).toBeTruthy()
  expect(screen.getByText(/母本 · 拔节期/)).toBeTruthy()
})

it('retains growth handoff context inside the disaster monitoring workbench', () => {
  render(<DisasterAssessPage t={t} useTabInfo={() => ({
    tab: { navigation: { params: { plotId: 'P011', stageCode: 'tasseling_silking', startDay: '2026-07-01', endDay: '2026-07-05', simulated: true } } },
  } as never)} />)
  expect(screen.getByRole('heading', { level: 1, name: zh['module.disasterAssess.pageTitle'] })).toBeTruthy()
  expect(screen.getByRole('status').textContent).toContain('P011')
  expect(screen.getByRole('status').textContent).toContain('2026-07-05')
  expect(screen.getByRole('status').textContent).toContain(zh['growth.mock'])
})

it('packs overlapping plot intervals onto distinct non-overlapping lanes and highlights matching source legend on hover', async () => {
  mount(undefined, (day) => {
    const data = snapshot(day)
    const plot = data.items_by_id.P011!
    return {
      ...data,
      items_by_id: {
        P011: {
          ...plot,
          female: {
            ...plot.female,
            intervals: [
              { code: 'jointing', start: '2026-06-21', end: '2026-07-01', observed: false, source_kind: 'annual_plan_reference', start_observed: false, end_observed: false, is_reference: true },
              { code: 'booting', start: '2026-06-21', end: '2026-07-01', observed: false, source_kind: 'annual_plan_reference', start_observed: false, end_observed: false, is_reference: true },
              { code: 'tasseling_silking', start: '2026-06-21', end: '2026-07-10', observed: false, source_kind: 'calendar_estimated', start_observed: false, end_observed: false, is_reference: false },
            ],
          },
        },
      },
    }
  })
  await screen.findByText('示范田')
  click(zh['growth.demo'])
  await waitFor(() => {
    expect(screen.getByLabelText(zh['growth.date']).getAttribute('value')).toBe('2026-07-01')
  })
  click(zh['growth.viewGantt'])

  const seg1 = screen.getByTitle(/拔节期 · 2026-06-21 ~ 2026-07-01/)
  const seg2 = screen.getByTitle(/大喇叭口期 · 2026-06-21 ~ 2026-07-01/)
  const seg3 = screen.getByTitle(/抽雄吐丝期 · 2026-06-21 ~ 2026-07-10/)
  expect(new Set([seg1.style.top, seg2.style.top, seg3.style.top]).size).toBe(3)

  const planLegend = screen.getByText(zh['growth.sourceShortPlan']).closest('span[title]')!
  fireEvent.mouseEnter(planLegend)
  expect(seg1.getAttribute('data-dimmed')).toBeNull()
  expect(seg3.getAttribute('data-dimmed')).toBe('true')
  fireEvent.mouseLeave(planLegend)
  expect(seg3.getAttribute('data-dimmed')).toBeNull()
})

it('removes duplicate detail/weather controls, labels included plots scope, and drills down by town transition area', async () => {
  const actions: GrowthInjected = {
    fetchGrowthWeatherSeries: vi.fn(async () => { throw new Error('No weather fixture') }),
    fetchGrowthFloweringAnalysis: vi.fn(async () => ({ year: 2026, as_of_day: '2026-07-01', version: '7:test', items_by_id: {} })),
    reportFocus: vi.fn(),
    weather: vi.fn(),
    draft: vi.fn(),
    disaster: vi.fn(),
    fetchCatalog: async () => ({ plots: [], stations: [], sourceKind: 'mock', datasetVersion: null, traceId: 'test' }),
    fetchGrowthMonitor: vi.fn(async (day) => {
      const base = snapshot(day)
      const p1 = base.items_by_id.P011!
      const p2: GrowthPlot = {
        ...p1,
        plot_id: 'P012',
        plot_name: '非转期试验田',
        town: '瞿靖镇',
        area_mu: 60,
        female: { ...p1.female, upcoming: null, reminder: undefined },
        male: { ...p1.male, upcoming: null, reminder: undefined },
      }
      return { ...base, items_by_id: { P011: p1, P012: p2 } }
    }),
    saveGrowthMonitor: vi.fn(async () => 8),
  }

  render(<GrowthMonitorPage t={t} {...actions} />)
  await screen.findByText('示范田')

  // Open single plot summary and verify removed duplicate flower button
  click('示范田')
  expect(screen.queryByRole('button', { name: zh['growth.openFlowerDetail'] })).toBeNull()

  // Switch to Towns view: labels "已纳入地块态势" instead of "全市" and deduplicates transition area once per plot
  click(zh['growth.viewTowns'])
  expect(screen.getAllByText(zh['growth.includedPlotsScope']).length).toBeGreaterThan(0)
  expect(screen.queryByText('全市')).toBeNull()
  // Stage weather details sub-tab has no duplicate internal town/search controls
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(zh['growth.townsTabWeather']) }))
  expect(screen.queryByPlaceholderText(zh['growth.searchStagePlot'])).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: zh['growth.townsTabOverview'] }))

  // Drill down by clicking 小坝镇's transition area cell -> opens reminders filtered strictly to P011
  const imminentBtn = screen.getByRole('button', { name: `小坝镇 ${zh['growth.townImminentAreaCol']}` })
  expect(imminentBtn.textContent).toContain('100.0 亩')
  fireEvent.click(imminentBtn)
  expect(screen.getAllByText('示范田').length).toBeGreaterThan(0)
  expect(screen.queryByText('非转期试验田')).toBeNull()
})
