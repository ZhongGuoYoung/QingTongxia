/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as Leaflet from 'leaflet'
import * as echarts from 'echarts'
import * as chartHooks from '../src/client/weather/use-echarts.ts'
import type {
  AgriCatalogData,
  AgriClimateQuery,
  AgriClimateResult,
  AgriComparisonQueryResult,
  AgriForecastQueryResult,
  AgriGridPointSeriesResult,
  AgriObservationQueryResult,
  AgriRiskRuleItem,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { SceneStore } from '../src/client/scene-store.ts'
import { buildCsv } from '../src/client/workbench/csv-export.ts'
import { AgriWorkbenchPage, type AgriWorkbenchInjected, type AgriWorkbenchPageProps } from '../src/client/workbench/AgriWorkbenchPage.tsx'
import { WeatherWorkbenchView, forecastRuleThresholds } from '../src/client/workbench/weather/WeatherWorkbenchView.tsx'
import { gridSeriesToForecastRows } from '../src/client/workbench/weather/grid-series.ts'
import { forecastTimeseriesOption } from '../src/client/weather/charts.tsx'
import * as climateCsv from '../src/client/workbench/weather/csv-export.ts'
import { loadLeaflet } from './leaflet-fixture.ts'

vi.mock('echarts', async importOriginal => ({ ...await importOriginal<typeof import('echarts')>() }))

vi.mock('../src/client/weather/use-echarts.ts', () => ({
  useEcharts: () => ({ current: null }),
}))

const t = (key: SceneKey, params?: Readonly<Record<string, string | number>>): string => {
  let out: string = zh[key]
  if (params !== undefined) {
    for (const [name, value] of Object.entries(params)) {
      out = out.replaceAll(`{${name}}`, String(value))
    }
  }
  return out
}

const CATALOG: AgriCatalogData = {
  sourceKind: 'mock',
  datasetVersion: '1.2.0',
  traceId: 'trace-catalog',
  plots: [
    {
      plotId: 'P023',
      plotName: '叶盛镇示范田23号',
      town: '叶盛镇',
      village: '龙门村',
      areaMu: 126.5,
      cropType: '制种玉米',
      variety: '演示品种A',
      primaryStationId: 'S003',
      enterpriseName: '青铜峡示范种业二公司',
      sowingDate: '2026-04-25',
      expectedHarvestDate: '2026-09-25',
      dataSource: 'mock',
    },
  ],
  stations: [
    {
      stationId: 'S003',
      stationName: '叶盛镇制种玉米气象站',
      longitude: 106.0432,
      latitude: 37.9341,
      snapshotTime: '2026-07-18T08:00:00+08:00',
      deviceStatus: 'online',
      status: 'danger',
      observedAt: '2026-07-18T08:00:00+08:00',
      latest: { temperature: 36.2, humidity: 38, windSpeed: 2.1, precipitation: 0, soilMoisture: 19.5 },
    },
    {
      stationId: 'S009',
      stationName: '甘城子制种玉米气象站',
      longitude: 105.8421,
      latitude: 37.8924,
      snapshotTime: '2026-07-18T08:00:00+08:00',
      deviceStatus: 'offline',
      status: 'offline',
      observedAt: null,
      latest: null,
    },
  ],
}

const OBSERVATIONS: AgriObservationQueryResult = {
  stationId: 'S003',
  startTime: '2026-07-17T08:00:00+08:00',
  endTime: '2026-07-18T08:00:00+08:00',
  rows: [
    { time: '2026-07-18T07:00:00+08:00', quality: 'normal', temperature: 31.5, humidity: 42, windSpeed: 1.8, precipitation: 0, soilMoisture: 20.1 },
    { time: '2026-07-18T08:00:00+08:00', quality: 'normal', temperature: 36.2, humidity: 38, windSpeed: 2.1, precipitation: 0, soilMoisture: 19.5 },
  ],
  statistics: {
    stationId: 'S003',
    startTime: '2026-07-17T08:00:00+08:00',
    endTime: '2026-07-18T08:00:00+08:00',
    expectedCount: 24,
    observedCount: 24,
    validCount: 24,
    complete: true,
    metrics: {
      temperature_c: {
        minimum: 22.1,
        minimumTime: '2026-07-18T05:00:00+08:00',
        maximum: 36.2,
        maximumTime: '2026-07-18T08:00:00+08:00',
      },
    },
    precipitationSumMm: 0,
  },
  sourceKind: 'mock',
  datasetVersion: '1.2.0',
  traceId: 'trace-obs-s003',
}

const FORECAST: AgriForecastQueryResult = {
  plotId: 'P023',
  stationId: 'S003',
  forecastRunId: 'FC-S003-2026071808',
  issueTime: '2026-07-18T08:00:00+08:00',
  validFrom: '2026-07-18T09:00:00+08:00',
  validTo: '2026-07-21T08:00:00+08:00',
  hours: 72,
  growthStage: {
    growthRecordId: 'GP-P023-2026-05',
    plotId: 'P023',
    stageCode: 'tasseling_silking',
    stageName: '抽雄吐丝期',
    startDate: '2026-07-05',
    endDate: '2026-07-25',
    effectiveDate: '2026-07-18',
  },
  rows: [
    { time: '2026-07-18T14:00:00+08:00', leadHours: 6, temperature: 37.2, humidity: 36, windSpeed: 2.4, precipitation: 0, soilMoisture: 19, status: 'ok' },
    { time: '2026-07-19T14:00:00+08:00', leadHours: 30, temperature: null, humidity: 40, windSpeed: 2.0, precipitation: 0, soilMoisture: 19, status: 'missing' },
  ],
  sourceKind: 'mock',
  datasetVersion: '1.2.0',
  traceId: 'trace-fc-p023',
}

type TestWorkbenchDeps = Omit<AgriWorkbenchInjected, 'hooks'>

function makeDeps(overrides: Partial<TestWorkbenchDeps> = {}): TestWorkbenchDeps {
  return {
    fetchCatalog: vi.fn(async () => CATALOG),
    fetchClimateAvailability: vi.fn(async (stationId: string) => ({
      stationId, sourceKind: 'mock' as const, start: '2017-01-01', end: '2026-12-14', traceId: 'archive',
    })),
    fetchStationObservations: vi.fn(async () => OBSERVATIONS),
    fetchStationComparison: vi.fn(async (): Promise<AgriComparisonQueryResult> => ({
      startTime: OBSERVATIONS.startTime!,
      endTime: OBSERVATIONS.endTime!,
      series: [{ stationId: 'S003', rows: OBSERVATIONS.rows }],
      sourceKind: 'mock',
      datasetVersion: '1.2.0',
      traceId: 'trace-cmp',
    })),
    fetchPlotForecast: vi.fn(async () => FORECAST),
    ...overrides,
  }
}

function renderWorkbench(
  deps: TestWorkbenchDeps,
  plotSelection: { readonly plotId: string; readonly revision: number } | null = null,
) {
  const runtime = {} as Omit<AgriWorkbenchPageProps, keyof TestWorkbenchDeps | 't' | 'usePlotSelection'>
  const usePlotSelection: AgriWorkbenchPageProps['usePlotSelection'] = selector => selector(plotSelection)
  return render(
    <AgriWorkbenchPage
      {...runtime}
      t={t as AgriWorkbenchPageProps['t']}
      usePlotSelection={usePlotSelection}
      {...deps}
    />,
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('AgriWorkbenchPage', () => {
  it('compares a single station, supports prior-year custom range, chart/table switch, top CSV export, and reportFocus', async () => {
    const fetchClimateComparison = vi.fn<NonNullable<TestWorkbenchDeps['fetchClimateComparison']>>(async query => ({
      sourceKind: 'mock' as const,
      baselineStationId: query.stationId,
      baselineVersion: 'demo-v1',
      baselinePeriod: '2017–2025',
      traceId: 'trace-climate',
      expectedDays: 1,
      missingDates: { current: [], normal: [], previous: query.comparisonYear === 2025 ? ['2025-01-01'] : [] },
      days: query.comparisonYear === 2025 ? [] : [{
        date: query.start,
        current: { heat: 21, rain: 4, hot: 0, cold: 0 },
        normal: { heat: 18, rain: 0, hot: 0, cold: 0 },
        previous: query.comparisonYear === null ? null : { heat: 19, rain: 2, hot: 0, cold: 0 },
      }],
    }))
    const reportFocus = vi.fn<NonNullable<TestWorkbenchDeps['reportFocus']>>()
    const deps = makeDeps({ fetchClimateComparison, reportFocus })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('tab', { name: '历史与常年对比' }))
    expect(await screen.findByText(zh['climate.note'])).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: '2017–2025 模拟均值' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: zh['climate.other'] }).children).toHaveLength(9)
    expect(fetchClimateComparison).toHaveBeenCalledWith(expect.objectContaining({
      stationId: 'S003', normal: true, comparisonYear: null,
    }))
    expect(deps.fetchStationComparison).not.toHaveBeenCalled()
    const lastFocus = reportFocus.mock.lastCall?.[0]
    expect(lastFocus?.module).toBe('weather')
    expect(lastFocus?.subTab).toBe('comparison')
    expect(lastFocus?.target?.kind).toBe('station')
    expect(lastFocus?.target?.id).toBe('S003')
    expect(lastFocus?.target?.timeWindow?.startTime).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(lastFocus?.target?.timeWindow?.endTime).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    // Top-right CSV button is enabled when comparison data is complete.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(false)
    })

    // Switch metric card and toggle to table view to inspect comparison details.
    fireEvent.click(screen.getByRole('button', { name: /累计降水/ }))
    expect(screen.queryByRole('cell', { name: '+4 mm' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: zh['climate.viewTable'] }))
    expect(screen.getByRole('cell', { name: '+4 mm' })).toBeTruthy()

    // Incomplete reference disables top-right CSV export and lists missing dates.
    fireEvent.click(screen.getByRole('checkbox', { name: zh['climate.other'] }))
    expect((await screen.findByRole('alert')).textContent).toContain('2025-01-01')
    expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(true)

    // Custom prior-year range is allowed and automatically keeps comparisonYear < endYear.
    fireEvent.change(screen.getByLabelText(zh['climate.period']), { target: { value: 'custom' } })
    fireEvent.change(screen.getByLabelText(zh['workbench.customStart']), { target: { value: '2025-04-01' } })
    fireEvent.change(screen.getByLabelText(zh['workbench.customEnd']), { target: { value: '2025-10-31' } })
    await waitFor(() => {
      expect(fetchClimateComparison).toHaveBeenLastCalledWith({
        stationId: 'S003',
        start: '2025-04-01',
        end: '2025-10-31',
        normal: true,
        comparisonYear: 2024,
      })
      expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(false)
    })
  })

  it('supports monthly grouping in climate details and attaches selected plot growth stage to AI interpretation prompt', async () => {
    const fetchClimateComparison = vi.fn<NonNullable<TestWorkbenchDeps['fetchClimateComparison']>>(async query => ({
      sourceKind: 'real' as const,
      baselineStationId: query.stationId,
      baselineVersion: '1991-2020-v1',
      baselinePeriod: '1991–2020',
      traceId: 'trace-climate-real',
      expectedDays: 3,
      missingDates: { current: [], normal: [], previous: [] },
      days: [
        { date: '2025-07-05', current: { heat: 24, rain: 2, hot: 1, cold: 0 }, normal: { heat: 20, rain: 4, hot: 0, cold: 0 }, previous: null },
        { date: '2025-07-20', current: { heat: 26, rain: 3, hot: 1, cold: 0 }, normal: { heat: 21, rain: 6, hot: 0, cold: 0 }, previous: null },
        { date: '2025-08-03', current: { heat: 25, rain: 5, hot: 0, cold: 0 }, normal: { heat: 22, rain: 5, hot: 0, cold: 0 }, previous: null },
      ],
    }))
    const sendPrompt = vi.fn<(text: string) => Promise<void>>(async () => undefined)
    const deps = makeDeps({ fetchClimateComparison, sendPrompt })
    renderWorkbench(deps, { plotId: 'P023', revision: 1 })

    await waitFor(() => {
      expect(deps.fetchPlotForecast).toHaveBeenCalledWith('P023', 72, 'grid_forecast')
    })
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeComparison'] }))
    expect(await screen.findByRole('checkbox', { name: '1991–2020 常年' })).toBeTruthy()

    // Monthly grouping merges July days into one row and keeps August separate.
    fireEvent.click(screen.getByRole('button', { name: zh['climate.viewTable'] }))
    fireEvent.click(screen.getByRole('button', { name: zh['climate.monthly'] }))
    expect(screen.getByRole('cell', { name: '2025-07-05 – 07-20' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: '2025-08-03' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: '50' })).toBeTruthy()

    // AI interpretation includes selected plot, variety, growth stage, and crop-impact guidance.
    fireEvent.click(screen.getByRole('button', { name: zh['climate.ai'] }))
    await waitFor(() => {
      expect(sendPrompt).toHaveBeenCalledTimes(1)
    })
    const sent = sendPrompt.mock.calls[0]?.[0] ?? ''
    expect(sent).toContain(zh['climate.interpretPlot'])
    expect(sent).toContain('叶盛镇示范田23号 (P023)')
    expect(sent).toContain('演示品种A')
    expect(sent).toContain('抽雄吐丝期')
  })

  it('loads catalog and observations directly, omits search box and stats cards, and pulls up chart sheet on demand', async () => {
    const deps = makeDeps()
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('叶盛镇制种玉米气象站 (S003)')).toBeTruthy()
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    // Floating search box, status capsule, simulated-data pill, and station status filters are omitted.
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByLabelText(zh['workbench.searchStations'])).toBeNull()
    expect(screen.queryByLabelText(zh['workbench.searchPlots'])).toBeNull()
    expect(screen.queryByText('1 / 2')).toBeNull()
    expect(screen.queryByText(zh['panel.simulatedData'])).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterAll'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterOnline'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterAlert'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterOffline'] })).toBeNull()
    expect(screen.getByRole('tablist')).toBeTruthy()

    // Pull up the bottom sheet to inspect the unified station overview and observation line chart without leaked trace IDs.
    expect(screen.queryByText('2026-07-17 08:00 – 2026-07-18 08:00')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))

    await waitFor(() => {
      expect(screen.getByText('2026-07-17 08:00 – 2026-07-18 08:00')).toBeTruthy()
    })
    expect(screen.queryByText('trace-obs-s003')).toBeNull()
    expect(screen.queryByText('24 / 24')).toBeNull()
    expect(screen.queryByText(zh['workbench.highTemperature'])).toBeNull()
    // Multi-select metric chips are available in the observation bottom sheet.
    const tempChip = screen.getByRole('button', { name: zh['metric.temperature'] })
    const windChip = screen.getByRole('button', { name: zh['metric.windSpeed'] })
    expect(tempChip.getAttribute('aria-pressed')).toBe('true')
    expect(windChip.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(windChip)
    expect(tempChip.getAttribute('aria-pressed')).toBe('true')
    expect(windChip.getAttribute('aria-pressed')).toBe('true')

    expect(deps.fetchCatalog).toHaveBeenCalledTimes(1)
    expect(deps.fetchStationObservations).toHaveBeenCalledWith('S003', 24)

    // Only observations, forecast, and comparison tabs are shown (no risk assessment sub-tab).
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
      zh['workbench.modeObservations'],
      zh['workbench.modeForecast'],
      zh['workbench.modeComparison'],
    ])
    expect(screen.queryByRole('tab', { name: '风险研判' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: zh['workbench.collapseDetails'] }))
    expect(screen.queryByText('2026-07-17 08:00 – 2026-07-18 08:00')).toBeNull()
  })

  it('opens plot forecast and supports plot re-selection when plotSelection changes', async () => {
    const multiPlotCatalog: AgriCatalogData = {
      ...CATALOG,
      plots: [
        ...CATALOG.plots,
        {
          ...CATALOG.plots[0]!,
          plotId: 'P024',
          plotName: '广武镇示范田24号',
        },
      ],
    }
    const fetchPlotForecast = vi.fn(async (plotId: string) => ({ ...FORECAST, plotId }))
    const deps = makeDeps({
      fetchCatalog: vi.fn(async () => multiPlotCatalog),
      fetchPlotForecast,
    })
    const runtime = {} as Omit<AgriWorkbenchPageProps, keyof TestWorkbenchDeps | 't' | 'usePlotSelection'>
    const { rerender } = render(
      <AgriWorkbenchPage
        {...runtime}
        t={t as AgriWorkbenchPageProps['t']}
        usePlotSelection={selector => selector({ plotId: 'P023', revision: 1 })}
        {...deps}
      />,
    )

    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenCalledWith('P023', 72, 'grid_forecast')
    })
    expect(screen.getByRole('tab', { name: zh['workbench.modeForecast'] }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(false)

    // Switch to P024 via plotSelection, then back to P023 (new revision).
    rerender(
      <AgriWorkbenchPage
        {...runtime}
        t={t as AgriWorkbenchPageProps['t']}
        usePlotSelection={selector => selector({ plotId: 'P024', revision: 2 })}
        {...deps}
      />,
    )
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenLastCalledWith('P024', 72, 'grid_forecast')
    })
    rerender(
      <AgriWorkbenchPage
        {...runtime}
        t={t as AgriWorkbenchPageProps['t']}
        usePlotSelection={selector => selector({ plotId: 'P023', revision: 3 })}
        {...deps}
      />,
    )
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenLastCalledWith('P023', 72, 'grid_forecast')
    })
  })

  it('shows an in-place retry state when catalog fetch fails', async () => {
    const fetchCatalog = vi.fn<AgriWorkbenchInjected['fetchCatalog']>()
      .mockRejectedValueOnce(new Error('connection refused'))
      .mockResolvedValueOnce(CATALOG)
    const deps = makeDeps({ fetchCatalog })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
  })

  it('renders official weather warnings and staleness badge, and queries custom observation range', async () => {
    const fetchStationObservations = vi.fn<AgriWorkbenchInjected['fetchStationObservations']>(async () => ({
      ...OBSERVATIONS,
      freshness: {
        latestTime: '2026-07-18T08:00:00+08:00',
        delayMinutes: 95,
        isStale: true,
        freshnessLevel: 'delayed',
      },
    }))
    const fetchWeatherWarnings = vi.fn(async () => ({
      warnings: [
        {
          warningId: 'WARN-QTX-HEAT-01',
          areaCode: '640381',
          areaName: '青铜峡市',
          hazardType: '高温',
          severity: 'orange',
          headline: '青铜峡市发布高温橙色预警',
          content: '预计午后最高气温升至37℃以上。',
          issuedAt: '2026-07-18T09:00:00+08:00',
          expiresAt: '2026-07-19T09:00:00+08:00',
          sourceKind: 'cma_official',
          isMock: false,
          status: 'active',
        },
      ],
      traceId: 'trace-warn',
    }))
    const deps = makeDeps({ fetchStationObservations, fetchWeatherWarnings })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getAllByText('青铜峡市发布高温橙色预警').length).toBeGreaterThan(0)
    })
    expect(screen.getAllByText('官方预警').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: new RegExp(zh['workbench.warningsShort']) })).toBeNull()

    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
    await waitFor(() => {
      expect(screen.getByText('数据延迟')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: '自定义时段' }))
    fireEvent.change(screen.getByLabelText('开始'), { target: { value: '2026-07-17T08:00' } })
    fireEvent.change(screen.getByLabelText('结束'), { target: { value: '2026-07-18T08:00' } })
    fireEvent.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith(
        'S003',
        24,
        '2026-07-17T08:00:00+08:00',
        '2026-07-18T08:00:00+08:00',
      )
    })
  })

  it('switches forecast source between local grid and scenario mock, and confirms pending plot station', async () => {
    const pendingCatalog: AgriCatalogData = {
      ...CATALOG,
      plots: [{ ...CATALOG.plots[0]!, stationRelationStatus: 'pending' }],
    }
    const fetchPlotForecast = vi.fn<AgriWorkbenchInjected['fetchPlotForecast']>(async (_plotId, _hours, sourcePreference) => ({
      ...FORECAST,
      sourceKind: sourcePreference === 'mock' ? 'mock' : 'real',
      stepHours: sourcePreference === 'mock' ? 1 : 3,
      extractionMethod: sourcePreference === 'mock' ? null : 'nearest_grid_point',
    }))
    const updatePlotStationRelation = vi.fn<NonNullable<AgriWorkbenchInjected['updatePlotStationRelation']>>(
      async () => ({ ...CATALOG.plots[0]!, stationRelationStatus: 'confirmed' }),
    )
    const deps = makeDeps({
      fetchCatalog: vi.fn(async () => pendingCatalog),
      fetchPlotForecast,
      updatePlotStationRelation,
    })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeForecast'] }))

    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenCalledWith('P023', 72, 'grid_forecast')
    })
    expect(screen.getByText('步长: 3小时')).toBeTruthy()
    expect(screen.getAllByText('代表站待确认').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: '确认代表站' }))
    await waitFor(() => {
      expect(updatePlotStationRelation).toHaveBeenCalledWith('P023', 'S003', 'confirmed')
      expect(screen.getAllByText('代表站已确认').length).toBeGreaterThan(0)
    })

    fireEvent.click(screen.getByRole('button', { name: '演示场景预报' }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenCalledWith('P023', 72, 'mock')
    })
  })

  it('supports 7-day and 10-day forecast windows and keeps mock source clamped to 72h', async () => {
    const fetchPlotForecast = vi.fn<AgriWorkbenchInjected['fetchPlotForecast']>(async (_plotId, hours, sourcePreference) => ({
      ...FORECAST,
      hours: hours ?? 72,
      sourceKind: sourcePreference === 'mock' ? 'mock' : 'real',
    }))
    const deps = makeDeps({ fetchPlotForecast })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeForecast'] }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenCalledWith('P023', 72, 'grid_forecast')
    })

    fireEvent.click(screen.getByRole('button', { name: zh['workbench.forecast7d'] }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenLastCalledWith('P023', 168, 'grid_forecast')
    })

    fireEvent.click(screen.getByRole('button', { name: zh['workbench.forecast10d'] }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenLastCalledWith('P023', 240, 'grid_forecast')
    })

    // Switching to mock clamps forecast horizon back to 72h; picking 7d switches back to grid_forecast.
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.forecastSourceMock'] }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenLastCalledWith('P023', 72, 'mock')
    })
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.forecast7d'] }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenLastCalledWith('P023', 168, 'grid_forecast')
    })
  })

  it('loads applicable rule thresholds as reference lines in forecast mode', async () => {
    const heatRule: AgriRiskRuleItem = {
      ruleId: 'RULE-HT-REF',
      version: 'v2.0',
      ruleName: '抽雄吐丝期高温参考',
      hazard: 'heat_stress',
      hazardLabel: '高温',
      riskLevel: 'high',
      enabled: true,
      parameterStatus: 'demonstration_unverified',
      applicableStages: ['tasseling_silking'],
      conditions: { type: 'window_max', field: 'temperature_c', operator: '>=', value: 35 },
    }
    const listRiskRules = vi.fn(async () => [heatRule])
    const deps = makeDeps({ listRiskRules })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeForecast'] }))

    await waitFor(() => {
      expect(screen.getByText(zh['workbench.forecastThresholdNote'])).toBeTruthy()
    })
    expect(listRiskRules).toHaveBeenCalled()
  })

  it('renders official warnings sorted by severity inside the Today\'s Live sidebar with AI analysis handoff', async () => {
    const fetchWeatherWarnings = vi.fn(async () => ({
      warnings: [
        {
          warningId: 'W-ORANGE',
          areaCode: '640381',
          areaName: '青铜峡市',
          hazardType: '高温',
          severity: 'orange',
          headline: '高温橙色预警',
          content: '午后最高气温37℃以上。',
          issuedAt: '2026-07-18T09:00:00+08:00',
          expiresAt: null,
          sourceKind: 'cma_official',
          isMock: false,
          status: 'active',
        },
        {
          warningId: 'W-RED',
          areaCode: '640381',
          areaName: '青铜峡市',
          hazardType: '大风',
          severity: 'red',
          headline: '大风红色预警',
          content: '阵风可达10级。',
          issuedAt: '2026-07-18T10:00:00+08:00',
          expiresAt: null,
          sourceKind: 'cma_official',
          isMock: false,
          status: 'active',
        },
      ],
      traceId: 'trace-warn-compact',
    }))
    const sendPrompt = vi.fn<NonNullable<TestWorkbenchDeps['sendPrompt']>>(async () => {})
    const deps = makeDeps({ fetchWeatherWarnings, sendPrompt })
    renderWorkbench(deps)

    const sidebar = await screen.findByRole('complementary', { name: zh['workbench.monitorTitle'] })
    await waitFor(() => {
      expect(sidebar.textContent).toContain('大风红色预警')
    })

    const cards = sidebar.querySelectorAll('article')
    expect(cards.length).toBe(2)
    expect(cards[0]?.textContent).toContain('大风红色预警')
    expect(cards[1]?.textContent).toContain('高温橙色预警')

    const aiButtons = screen.getAllByRole('button', { name: zh['workbench.warningAnalyze'] })
    fireEvent.click(aiButtons[0]!)
    await waitFor(() => {
      expect(sendPrompt).toHaveBeenCalledTimes(1)
    })
    expect(sendPrompt.mock.calls[0]?.[0]).toContain('大风红色预警')
    expect(sendPrompt.mock.calls[0]?.[0]).toContain('阵风可达10级。')
  })

  it('keeps clicked station focused instead of neighboring plots when clicking a station marker in forecast mode', async () => {
    const leaflet = loadLeaflet()
    let mapInstance!: Leaflet.Map
    const origMap = leaflet.map
    vi.spyOn(leaflet, 'map').mockImplementation((container, options) => {
      mapInstance = origMap(container, { ...options, zoomAnimation: false, fadeAnimation: false })
      return mapInstance
    })
    vi.stubGlobal('L', leaflet)
    vi.stubGlobal('ResizeObserver', class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    })

    const fetchGridPointSeries = vi.fn(async (): Promise<AgriGridPointSeriesResult> => ({
      lon: 106.0432,
      lat: 37.9341,
      gridLon: 106.04,
      gridLat: 37.93,
      issueTime: '2026-07-18T08:00:00+08:00',
      productRuns: {},
      missingProducts: [],
      rows: [],
      series: {
        tem_ots: [{ time: '2026-07-18T11:00:00+08:00', value: null }],
        rhu: [{ time: '2026-07-18T11:00:00+08:00', value: 45 }],
        win: [{ time: '2026-07-18T11:00:00+08:00', value: 2.3 }],
        pre_ots: [{ time: '2026-07-18T11:00:00+08:00', value: 0 }],
      },
    }))

    const plotCatalog: AgriCatalogData = {
      ...CATALOG,
      plotsGeoJson: {
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          properties: { plot_id: 'P023', plot_name: '叶盛镇示范田23号', primary_station_id: 'S003' },
          geometry: {
            type: 'Polygon',
            coordinates: [[[106.0, 37.88], [106.01, 37.88], [106.01, 37.89], [106.0, 37.89], [106.0, 37.88]]],
          },
        }],
      } as never,
    }
    const sendPrompt = vi.fn<(text: string) => Promise<void>>(async () => undefined)
    const deps = makeDeps({
      fetchCatalog: vi.fn(async () => plotCatalog),
      fetchGridPointSeries,
      sendPrompt,
    })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeForecast'] }))
    await waitFor(() => {
      expect(deps.fetchPlotForecast).toHaveBeenCalled()
    })
    // Before clicking any plot, no unsolicited plot card should appear on top-left.
    expect(screen.queryByText('叶盛镇示范田23号', { selector: 'div' })).toBeNull()

    const markers: Leaflet.CircleMarker[] = []
    mapInstance.eachLayer((layer) => {
      if (layer instanceof leaflet.CircleMarker) markers.push(layer)
    })
    expect(markers.length).toBeGreaterThan(0)
    await act(async () => { markers[0]?.fire('click') })

    await waitFor(() => {
      expect(fetchGridPointSeries).toHaveBeenCalledWith(106.0432, 37.9341)
      expect(screen.getAllByText('叶盛镇制种玉米气象站 (S003)').length).toBeGreaterThan(0)
    })
    expect(document.querySelector('button[class*="primaryReadingCard"]')?.textContent).toBe('气温—℃')
    // Neighboring plot card must NOT overwrite the clicked station card.
    expect(screen.queryByText('叶盛镇示范田23号', { selector: 'div' })).toBeNull()

    // Deep analysis follows the selected forecast window and the active metrics.
    fireEvent.click(await screen.findByRole('button', { name: zh['panel.analyze'] }))
    await waitFor(() => {
      expect(sendPrompt).toHaveBeenCalledTimes(1)
    })
    expect(sendPrompt.mock.calls[0]?.[0]).toContain('未来 72 小时')
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.forecast24h'] }))
    await waitFor(() => {
      expect(fetchGridPointSeries).toHaveBeenCalledTimes(2)
    })
    fireEvent.click(screen.getByRole('button', { name: zh['panel.analyze'] }))
    await waitFor(() => {
      expect(sendPrompt).toHaveBeenCalledTimes(2)
    })
    expect(sendPrompt.mock.calls[1]?.[0]).toContain('未来 24 小时')

    // Top-right Layers popover omits the duplicate official warnings switch on the workbench.
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    expect(screen.queryByLabelText(zh['layer.warnings'])).toBeNull()

    // Compact docked map timeline footer renders like the sidebar map view.
    const timelineRegion = screen.getByRole('region', { name: zh['timeline.label'] })
    expect(timelineRegion.className).toContain('timelineBarCompact')
  })

  it('reuses the session SceneStore without wiping AI-dispatched layers on mount', async () => {
    const controller = new SceneStore()
    controller.setRiskLayerVisible(true)
    controller.setPlotRisks({
      P023: {
        riskLevel: 'high',
        stageName: '抽雄吐丝期',
        detail: '高温热害高风险',
      },
    })
    try {
      renderWorkbench(makeDeps({ controller }))
      await waitFor(() => {
        expect(screen.getByRole('tab', { name: zh['workbench.modeObservations'] })).toBeTruthy()
      })
      expect(controller.state.getSnapshot().riskLayer.visible).toBe(true)
      expect(controller.state.getSnapshot().riskLayer.plotRisks.P023?.riskLevel).toBe('high')
    } finally {
      controller.dispose()
    }
  })
})

function makeReferenceRule(overrides: Partial<AgriRiskRuleItem> = {}): AgriRiskRuleItem {
  return {
    ruleId: 'RULE-REF',
    version: 'v1',
    ruleName: '参考规则',
    hazard: 'heat_stress',
    hazardLabel: '高温',
    riskLevel: 'high',
    enabled: true,
    parameterStatus: 'demonstration_unverified',
    applicableStages: ['tasseling_silking'],
    conditions: { type: 'window_max', field: 'temperature_c', operator: '>=', value: 35 },
    ...overrides,
  }
}

describe('forecastRuleThresholds', () => {
  it('keeps enabled rules applicable to the current stage and maps operators and levels', () => {
    const thresholds = forecastRuleThresholds([
      makeReferenceRule(),
      makeReferenceRule({
        ruleId: 'RULE-REF-MOD',
        riskLevel: 'moderate',
        conditions: { type: 'window_min', field: 'temperature_min_c', operator: '<=', value: 2 },
      }),
    ], 'tasseling_silking')
    expect(thresholds).toEqual([
      { metric: 'temperature', value: 35, operator: '≥', level: 'danger' },
      { metric: 'temperature', value: 2, operator: '<', level: 'warning' },
    ])
  })

  it('skips disabled, stage-mismatched, compound-DSL, non-numeric, and duplicate rules', () => {
    const thresholds = forecastRuleThresholds([
      makeReferenceRule({ ruleId: 'R-DISABLED', enabled: false }),
      makeReferenceRule({ ruleId: 'R-STAGE', applicableStages: ['seedling'] }),
      makeReferenceRule({
        ruleId: 'R-COMPOUND',
        conditions: {
          type: 'all_of',
          clauses: [{ type: 'window_max', field: 'temperature_c', operator: '>=', value: 35 }],
        },
      }),
      makeReferenceRule({ ruleId: 'R-NONNUM', conditions: { type: 'window_max', field: 'temperature_c', operator: '>=', value: '35' } }),
      makeReferenceRule({ ruleId: 'R-DUP' }),
    ], 'tasseling_silking')
    expect(thresholds).toEqual([{ metric: 'temperature', value: 35, operator: '≥', level: 'danger' }])
  })

  it('keeps only universal rules when the growth stage is unknown', () => {
    const thresholds = forecastRuleThresholds([
      makeReferenceRule(),
      makeReferenceRule({ ruleId: 'R-UNIVERSAL', applicableStages: [] }),
    ], null)
    expect(thresholds).toEqual([{ metric: 'temperature', value: 35, operator: '≥', level: 'danger' }])
  })
})

describe('buildCsv', () => {
  it('writes UTF-8 BOM and keeps null values blank instead of coercing to zero', () => {
    const csv = buildCsv(['时间', '温度'], [['2026-07-21T14:00:00+08:00', null], ['2026-07-22T14:00:00+08:00', 37]])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('2026-07-21T14:00:00+08:00,\r\n')
    expect(csv).toContain('2026-07-22T14:00:00+08:00,37\r\n')
  })
})


describe('weather query integrity', () => {
  it('refreshes catalog, warnings and observations independently when the catalog fails', async () => {
    const fetchCatalog = vi.fn(async () => CATALOG)
      .mockResolvedValueOnce(CATALOG)
      .mockRejectedValueOnce(new Error('catalog unavailable'))
    const fetchWeatherWarnings = vi.fn(async () => ({ warnings: [], traceId: 'warnings' }))
    const deps = makeDeps({ fetchCatalog, fetchWeatherWarnings })
    renderWorkbench(deps)
    const refresh = await screen.findByRole('button', { name: zh['workbench.refresh'] })
    await waitFor(() => { expect(refresh.hasAttribute('disabled')).toBe(false) })
    const previousQueries = vi.mocked(deps.fetchStationObservations).mock.calls.length
    fireEvent.click(refresh)
    await waitFor(() => {
      expect(fetchCatalog).toHaveBeenCalledTimes(2)
      expect(fetchWeatherWarnings).toHaveBeenCalledTimes(2)
      expect(vi.mocked(deps.fetchStationObservations).mock.calls.length).toBeGreaterThan(previousQueries)
      expect(screen.getByRole('alert').textContent).toContain(zh['workbench.showingPrevious'])
    })
  })

  it.each(['normal', 'missing'] as const)('keeps unavailable %s readings empty instead of filling from latest', async (quality) => {
    const deps = makeDeps({ fetchStationObservations: vi.fn(async () => ({
      ...OBSERVATIONS,
      rows: [{ ...OBSERVATIONS.rows[1]!, quality, temperature: quality === 'normal' ? null : 99 }],
    })) })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
    await waitFor(() => { expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(false) })
    const card = document.querySelector('button[class*="primaryReadingCard"]')
    expect(card?.textContent).toBe('气温—℃')
  })

  it('queries historical observations for a station that is currently offline', async () => {
    const station = CATALOG.stations[1]!
    const deps = makeDeps({
      fetchCatalog: vi.fn(async () => ({ ...CATALOG, stations: [station] })),
      fetchStationObservations: vi.fn(async () => ({ ...OBSERVATIONS, stationId: station.stationId })),
    })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.windowCustom'] }))
    fireEvent.change(screen.getByLabelText(zh['workbench.customStart']), { target: { value: '2026-07-17T08:00' } })
    fireEvent.change(screen.getByLabelText(zh['workbench.customEnd']), { target: { value: '2026-07-18T08:00' } })
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.applyCustomRange'] }))
    await waitFor(() => {
      expect(deps.fetchStationObservations).toHaveBeenCalledWith('S009', 24, OBSERVATIONS.startTime, OBSERVATIONS.endTime)
      expect(document.querySelector('button[class*="primaryReadingCard"]')?.textContent).toBe('气温36.2℃')
    })
  })

  it('hides previous window data and disables export while a different window loads or fails', async () => {
    const pending = Promise.withResolvers<AgriObservationQueryResult>()
    const fetchStationObservations = vi.fn(async (_stationId: string, hours?: number) => {
      if (hours === 168) return pending.promise
      return OBSERVATIONS
    })
    const deps = makeDeps({ fetchStationObservations })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
    const csv = screen.getByRole('button', { name: zh['workbench.exportCsv'] })
    await waitFor(() => { expect(csv.hasAttribute('disabled')).toBe(false) })
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.window7d'] }))
    expect(csv.hasAttribute('disabled')).toBe(true)
    expect(screen.queryByText('2026-07-17 08:00 – 2026-07-18 08:00')).toBeNull()
    await act(async () => { pending.reject(new Error('window unavailable')) })
    expect(csv.hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('alert').textContent).not.toContain(zh['workbench.showingPrevious'])
  })

  it('retains same-query data after refresh failure and marks it as the previous result', async () => {
    const fetchStationObservations = vi.fn(async () => OBSERVATIONS)
    const deps = makeDeps({ fetchStationObservations })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
    const csv = screen.getByRole('button', { name: zh['workbench.exportCsv'] })
    await waitFor(() => { expect(csv.hasAttribute('disabled')).toBe(false) })
    fetchStationObservations.mockRejectedValue(new Error('observation unavailable'))
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.refresh'] }))
    await waitFor(() => { expect(screen.getByRole('alert').textContent).toContain(zh['workbench.showingPrevious']) })
    expect(screen.getByText('2026-07-17 08:00 – 2026-07-18 08:00')).toBeTruthy()
  })

  it('discards late responses after selecting another plot', async () => {
    const pending = Promise.withResolvers<AgriForecastQueryResult>()
    const deps = makeDeps({
      fetchCatalog: vi.fn(async () => ({ ...CATALOG, plots: [CATALOG.plots[0]!, { ...CATALOG.plots[0]!, plotId: 'P024' }] })),
      fetchPlotForecast: vi.fn(async (plotId: string) => {
        if (plotId === 'P023') return pending.promise
        return { ...FORECAST, plotId, issueTime: '2026-07-18T10:00:00+08:00' }
      }),
    })
    const props = { ...deps, t: t as AgriWorkbenchPageProps['t'], mode: 'forecast' as const, onModeChange: vi.fn() }
    const view = render(<WeatherWorkbenchView {...props} targetPlotId="P023" />)
    await waitFor(() => { expect(deps.fetchPlotForecast).toHaveBeenCalledWith('P023', 72, 'grid_forecast') })
    view.rerender(<WeatherWorkbenchView {...props} targetPlotId="P024" />)
    await waitFor(() => { expect(screen.getByText(/2026-07-18 10:00/)).toBeTruthy() })
    await act(async () => { pending.resolve(FORECAST) })
    expect(screen.getByText(/2026-07-18 10:00/)).toBeTruthy()
    expect(screen.queryByText(/2026-07-18 08:00/, { selector: '[class*="plotMetaList"] span' })).toBeNull()
  })

  it('distinguishes failed warnings from an empty list and allows retry', async () => {
    const fetchWeatherWarnings = vi.fn(async () => ({ warnings: [], traceId: 'warnings' }))
      .mockRejectedValueOnce(new Error('warnings unavailable'))
    renderWorkbench(makeDeps({ fetchWeatherWarnings }))
    const failure = await screen.findByRole('alert')
    expect(screen.queryByText(zh['workbench.monitorNoWarnings'])).toBeNull()
    expect(failure.textContent).toMatchInlineSnapshot('"气象预警更新失败重试"')
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.retry'] }))
    expect(await screen.findByText(zh['workbench.monitorNoWarnings'])).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('最近获取：')
  })


  it('retains the last warnings and receipt time when a later refresh fails', async () => {
    const fetchWeatherWarnings = vi.fn(async () => ({ warnings: [{
      warningId: 'review-warning', areaCode: '640381', areaName: '青铜峡市',
      hazardType: '高温', severity: 'orange', headline: '高温橙色预警', content: '高温防范',
      issuedAt: '2026-07-18T09:00:00+08:00', expiresAt: null,
      sourceKind: 'cma_official', isMock: false, status: 'active',
    }], traceId: 'warnings' }))
    renderWorkbench(makeDeps({ fetchWeatherWarnings }))
    expect(await screen.findByText('高温橙色预警')).toBeTruthy()
    const received = screen.getByRole('status').textContent
    fetchWeatherWarnings.mockRejectedValue(new Error('warnings unavailable'))
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.refresh'] }))
    await waitFor(() => { expect(screen.getByRole('alert').textContent).toContain(zh['workbench.warningsFailed']) })
    expect(screen.getByText('高温橙色预警')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain(received.replace(' · ', ''))
  })

  it('does not show the prior station when a refreshed catalog changes the selected station', async () => {
    const pending = Promise.withResolvers<AgriObservationQueryResult>()
    const station = { ...CATALOG.stations[0]!, stationId: 'S010', stationName: '新站' }
    const fetchCatalog = vi.fn(async () => CATALOG)
    const deps = makeDeps({ fetchCatalog, fetchStationObservations: vi.fn(async (id: string) => {
      if (id === station.stationId) return pending.promise
      return OBSERVATIONS
    }) })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
    const csv = screen.getByRole('button', { name: zh['workbench.exportCsv'] })
    await waitFor(() => { expect(csv.hasAttribute('disabled')).toBe(false) })
    fetchCatalog.mockResolvedValue({ ...CATALOG, stations: [station] })
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.refresh'] }))
    await waitFor(() => { expect(deps.fetchStationObservations).toHaveBeenCalledWith('S010', 24) })
    expect(csv.hasAttribute('disabled')).toBe(true)
    expect(screen.queryByText('2026-07-17 08:00 – 2026-07-18 08:00')).toBeNull()
    await act(async () => { pending.resolve({ ...OBSERVATIONS, stationId: 'S010' }) })
    await waitFor(() => { expect(csv.hasAttribute('disabled')).toBe(false) })
  })

  it('preserves missing native forecast timestamps in chart options and CSV', () => {
    const times = [11, 14, 17].map(hour => `2026-07-18T${hour}:00:00+08:00`)
    const series: AgriGridPointSeriesResult = {
      lon: 106, lat: 38, gridLon: 106, gridLat: 38,
      issueTime: '2026-07-18T08:00:00+08:00', productRuns: {}, missingProducts: [], rows: [],
      series: { tem_ots: times.map((time, index) => ({ time, value: index === 1 ? null : 30 + index })) },
    }
    const rows = gridSeriesToForecastRows(series, 24)
    expect(rows.map(row => [row.time, row.temperature])).toEqual([[times[0], 30], [times[1], null], [times[2], 32]])
    const labels = { temperature: '气温', humidity: '湿度', windSpeed: '风速', precipitation: '降水', soilMoisture: '土壤湿度' }
    const option = forecastTimeseriesOption(rows, ['temperature'], labels)
    expect(option.series).toMatchObject([{ connectNulls: false, data: [[times[0], 30], [times[1], null], [times[2], 32]] }])
    expect(buildCsv(['时间', '气温'], rows.map(row => [row.time, row.temperature]))).toContain(`${times[1]},\r\n`)
  })
})


describe('climate archive comparison', () => {
  function response(query: AgriClimateQuery): AgriClimateResult {
    return {
      sourceKind: 'mock', baselineStationId: 'S003', baselineVersion: 'demo-v1', baselinePeriod: '2017–2025',
      expectedDays: 1, missingDates: { current: [], normal: [], previous: [] }, traceId: 'climate-query',
      days: [{ date: query.start, current: { heat: 20, rain: 4, hot: 1, cold: 0 },
        normal: query.normal ? { heat: 18, rain: 2, hot: 0.5, cold: 0 } : null,
        previous: query.comparisonYear === null ? null : { heat: 19, rain: 1, hot: 0, cold: 0 } }],
    }
  }

  it('anchors presets to the latest archived complete day and exposes source and quality metadata', async () => {
    const fetchClimateComparison = vi.fn(async (query: AgriClimateQuery) => response(query))
    renderWorkbench(makeDeps({ fetchClimateComparison }))
    fireEvent.click(await screen.findByRole('tab', { name: zh['workbench.modeComparison'] }))
    await waitFor(() => {
      expect(fetchClimateComparison).toHaveBeenLastCalledWith({
        stationId: 'S003', start: '2026-01-01', end: '2026-12-14', normal: true, comparisonYear: null,
      })
    })
    expect(screen.getByText('2026：1/1 天，完整率 100%')).toBeTruthy()
    expect(screen.getByText(/逐日资料范围：2017-01-01—2026-12-14/)).toBeTruthy()
    expect(screen.getByText(zh['climate.definitions'])).toBeTruthy()
    expect(screen.getByText(zh['climate.precipitationDifference'])).toBeTruthy()
    expect(screen.getByText('请求编号：climate-query')).toBeTruthy()
    fireEvent.change(screen.getByLabelText(zh['climate.period']), { target: { value: 'recent' } })
    await waitFor(() => {
      expect(fetchClimateComparison).toHaveBeenLastCalledWith(expect.objectContaining({ start: '2026-12-05', end: '2026-12-14' }))
    })
  })

  it('uses the archive year for previous-year choices after a calendar-year rollover', async () => {
    const deps = makeDeps({
      fetchClimateAvailability: vi.fn(async (stationId: string) => ({
        stationId, sourceKind: 'mock' as const, start: '2017-01-01', end: '2025-12-31', traceId: 'archive',
      })),
      fetchClimateComparison: vi.fn(async (query: AgriClimateQuery) => response(query)),
    })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('tab', { name: zh['workbench.modeComparison'] }))
    await screen.findByText('2025：1/1 天，完整率 100%')
    fireEvent.click(screen.getByRole('checkbox', { name: zh['climate.other'] }))
    await waitFor(() => {
      expect(deps.fetchClimateComparison).toHaveBeenLastCalledWith(expect.objectContaining({
        start: '2025-01-01', end: '2025-12-31', comparisonYear: 2024,
      }))
    })
  })

  it.each(['empty', 'failure'] as const)('does not invent today as an archive date on %s', async (state) => {
    const deps = makeDeps({
      fetchClimateAvailability: vi.fn(async (stationId: string) => {
        if (state === 'failure') throw new Error('archive unavailable')
        return { stationId, sourceKind: 'real' as const, start: null, end: null, traceId: 'empty' }
      }),
      fetchClimateComparison: vi.fn(async (query: AgriClimateQuery) => response(query)),
    })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('tab', { name: zh['workbench.modeComparison'] }))
    await screen.findByText(zh[state === 'empty' ? 'climate.noArchive' : 'climate.availabilityFailed'])
    expect(deps.fetchClimateComparison).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(true)
  })

  it('keeps an explicit incoming station and interval and exports its source metadata and units', async () => {
    const download = vi.spyOn(climateCsv, 'triggerCsvDownload').mockImplementation(() => {})
    const deps = makeDeps({ fetchClimateComparison: vi.fn(async (query: AgriClimateQuery) => response(query)) })
    render(<WeatherWorkbenchView {...deps} t={t as AgriWorkbenchPageProps['t']} mode="comparison"
      onModeChange={vi.fn()} targetStationId="S003" targetStartDate="2026-07-01" targetEndDate="2026-07-01" />)
    const csvButton = await screen.findByRole('button', { name: zh['workbench.exportCsv'] })
    await waitFor(() => { expect(csvButton.hasAttribute('disabled')).toBe(false) })
    expect(deps.fetchClimateComparison).toHaveBeenLastCalledWith(expect.objectContaining({ start: '2026-07-01', end: '2026-07-01' }))
    fireEvent.click(screen.getByRole('button', { name: /累计降水/ }))
    fireEvent.click(csvButton)
    const csv = download.mock.calls[0]?.[1] ?? ''
    for (const value of ['S003', '2026-07-01', '2017–2025', 'demo-v1', '导出时间', '(mm)', '+100%', '完整率 100%']) {
      expect(csv).toContain(value)
    }
    expect(csv).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)
    expect(csv).toContain(zh['climate.detailExport'])
  })

  it.each([false, true])('exports an annotated PNG and releases its chart when export fails: %s', async (fail) => {
    vi.spyOn(chartHooks, 'useEcharts').mockReturnValue({ current: document.createElement('div') })
    vi.spyOn(echarts, 'getInstanceByDom').mockReturnValue({
      getWidth: () => 640, getHeight: () => 240,
    } as echarts.ECharts)
    const setOption = vi.fn<(option: unknown) => void>()
    const dispose = vi.fn<echarts.ECharts['dispose']>()
    const getDataURL = vi.fn<echarts.ECharts['getDataURL']>(() => {
      if (fail) throw new Error('image export unavailable')
      return 'data:image/png;base64,test'
    })
    const exportedChart: Partial<echarts.ECharts> = { setOption, dispose, getDataURL }
    vi.spyOn(echarts, 'init').mockReturnValue(exportedChart as echarts.ECharts)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const deps = makeDeps({ fetchClimateComparison: vi.fn(async (query: AgriClimateQuery) => response(query)) })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('tab', { name: zh['workbench.modeComparison'] }))
    fireEvent.click(await screen.findByRole('button', { name: zh['analysis.png'] }))
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(setOption.mock.calls)).toContain('S003')
    expect(JSON.stringify(setOption.mock.calls)).toContain('2017–2025')
    expect(JSON.stringify(setOption.mock.calls)).toContain('导出时间')
    if (fail) expect(screen.getByRole('alert').textContent).toContain(zh['climate.exportFailed'])
    else expect(click).toHaveBeenCalledTimes(1)
  })

  it('shows each selected series coverage and missing dates without publishing partial totals', async () => {
    const deps = makeDeps({ fetchClimateComparison: vi.fn(async (query: AgriClimateQuery) => ({
      ...response(query), expectedDays: 10, missingDates: { current: ['2026-01-01'], normal: [], previous: [] }, days: [],
    })) })
    renderWorkbench(deps)
    fireEvent.click(await screen.findByRole('tab', { name: zh['workbench.modeComparison'] }))
    expect(await screen.findByText('2026：9/10 天，完整率 90%')).toBeTruthy()
    expect(screen.getByText('2017–2025 模拟均值：10/10 天，完整率 100%')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('2026-01-01')
    expect(screen.queryByRole('button', { name: /累计降水/ })).toBeNull()
    expect(screen.getByRole('button', { name: zh['workbench.exportCsv'] }).hasAttribute('disabled')).toBe(true)
  })

  it('shows Today\'s Live right sidebar and toggle button only in observations mode, coexisting with the bottom chart', async () => {
    renderWorkbench(makeDeps())

    // Open by default in observations alongside the map.
    const sidebar = await screen.findByRole('complementary', { name: zh['workbench.monitorTitle'] })
    expect(sidebar.getAttribute('data-weather-monitor-sidebar')).not.toBeNull()
    expect(screen.getByRole('button', { name: zh['workbench.monitorTitle'] })).toBeTruthy()

    // Opening the bottom chart keeps Today's Live open alongside it.
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.mapDetails'] }))
    expect(screen.getByRole('complementary', { name: zh['workbench.monitorTitle'] })).toBeTruthy()

    // Switching to forecast hides both the sidebar and its top-bar toggle button.
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeForecast'] }))
    await waitFor(() => {
      expect(screen.queryByRole('complementary', { name: zh['workbench.monitorTitle'] })).toBeNull()
    })
    expect(screen.queryByRole('button', { name: zh['workbench.monitorTitle'] })).toBeNull()

    // Switching to comparison also keeps both hidden.
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeComparison'] }))
    expect(screen.queryByRole('complementary', { name: zh['workbench.monitorTitle'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.monitorTitle'] })).toBeNull()

    // Returning to observations restores both the sidebar and its toggle button.
    fireEvent.click(screen.getByRole('tab', { name: zh['workbench.modeObservations'] }))
    await waitFor(() => {
      expect(screen.getByRole('complementary', { name: zh['workbench.monitorTitle'] })).toBeTruthy()
    })

    // Manual close and top-bar reopen toggle cleanly in observations mode.
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.monitorClose'] }))
    expect(screen.queryByRole('complementary', { name: zh['workbench.monitorTitle'] })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.monitorTitle'] }))
    expect(screen.getByRole('complementary', { name: zh['workbench.monitorTitle'] })).toBeTruthy()
  })
})
