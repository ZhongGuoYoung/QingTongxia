/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as Leaflet from 'leaflet'
import type {
  AgriCatalogData,
  AgriComparisonQueryResult,
  AgriForecastQueryResult,
  AgriGridPointSeriesResult,
  AgriGrowthTopicResult,
  AgriObservationQueryResult,
  AgriRiskRuleItem,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { SceneStore } from '../src/client/scene-store.ts'
import { buildCsv } from '../src/client/workbench/csv-export.ts'
import { AgriWorkbenchPage, type AgriWorkbenchInjected, type AgriWorkbenchPageProps } from '../src/client/workbench/AgriWorkbenchPage.tsx'
import { forecastRuleThresholds } from '../src/client/workbench/weather/WeatherWorkbenchView.tsx'
import { loadLeaflet } from './leaflet-fixture.ts'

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
  it('loads catalog and observations directly without invoking chat, omits status capsule and filters, and pulls up chart sheet on demand', async () => {
    const deps = makeDeps()
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('叶盛镇制种玉米气象站 (S003)')).toBeTruthy()
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    // Status capsule, simulated-data pill, and station status filters were removed.
    expect(screen.queryByText('1 / 2')).toBeNull()
    expect(screen.queryByText(zh['panel.simulatedData'])).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterAll'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterOnline'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterAlert'] })).toBeNull()
    expect(screen.queryByRole('button', { name: zh['workbench.filterOffline'] })).toBeNull()
    expect(screen.getByRole('tablist')).toBeTruthy()

    // Pull up the bottom sheet to inspect the observation line chart.
    expect(screen.queryByText('trace-obs-s003')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))

    await waitFor(() => {
      expect(screen.getByText('trace-obs-s003')).toBeTruthy()
    })
    expect(screen.queryByText('24 / 24')).toBeNull()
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
    expect(screen.queryByText('trace-obs-s003')).toBeNull()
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

    // User manually switches to P024 via the search dropdown, then re-opens P023 (new revision).
    fireEvent.focus(screen.getByLabelText(zh['workbench.searchPlots']))
    fireEvent.click(screen.getByRole('option', { name: /广武镇示范田24号/ }))
    await waitFor(() => {
      expect(fetchPlotForecast).toHaveBeenCalledWith('P024', 72, 'grid_forecast')
    })
    rerender(
      <AgriWorkbenchPage
        {...runtime}
        t={t as AgriWorkbenchPageProps['t']}
        usePlotSelection={selector => selector({ plotId: 'P023', revision: 2 })}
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

    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['workbench.pullUpDetails']) }))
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
    fireEvent.click(screen.getByRole('tab', { name: '预报趋势' }))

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

  it('groups plots by town and shows growth-stage chips from the growth topic', async () => {
    const groupedCatalog: AgriCatalogData = {
      ...CATALOG,
      plots: [
        CATALOG.plots[0]!,
        { ...CATALOG.plots[0]!, plotId: 'P024', plotName: '广武镇示范田24号', town: '广武镇', village: '广武村' },
      ],
    }
    const fetchGrowthTopic = vi.fn(async (): Promise<AgriGrowthTopicResult> => ({
      queryDate: '2026-12-02',
      plotCount: 2,
      items: [
        {
          plotId: 'P023',
          plotName: '叶盛镇示范田23号',
          town: '叶盛镇',
          variety: '演示品种A',
          enterpriseName: '青铜峡示范种业二公司',
          sowingDate: '2026-04-25',
          sowingRatio: '1:4',
          parentLines: {},
          currentStage: { stage_code: 'tasseling_silking', stage_name: '抽雄吐丝期', start_date: '2026-07-05', end_date: '2026-07-25' },
          stageCount: 5,
        },
        {
          plotId: 'P024',
          plotName: '广武镇示范田24号',
          town: '广武镇',
          variety: null,
          enterpriseName: null,
          sowingDate: null,
          sowingRatio: null,
          parentLines: {},
          currentStage: null,
          stageCount: 0,
        },
      ],
      recentRevisions: [],
    }))
    const deps = makeDeps({ fetchCatalog: vi.fn(async () => groupedCatalog), fetchGrowthTopic })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: '预报趋势' }))
    fireEvent.focus(screen.getByLabelText(zh['workbench.searchPlots']))

    await waitFor(() => {
      expect(screen.getByText('叶盛镇')).toBeTruthy()
    })
    expect(screen.getByText('广武镇')).toBeTruthy()
    expect(fetchGrowthTopic).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.getAllByText(/抽雄吐丝期/).length).toBe(2)
    })
    expect(screen.getByText('暂无生育期记录')).toBeTruthy()
  })

  it('omits growth-stage chips when the growth topic seam is unavailable', async () => {
    const deps = makeDeps()
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: '预报趋势' }))
    fireEvent.focus(screen.getByLabelText(zh['workbench.searchPlots']))

    await waitFor(() => {
      expect(screen.getAllByText(/抽雄吐丝期/).length).toBe(1)
    })
    expect(screen.queryByText('暂无生育期记录')).toBeNull()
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
    fireEvent.click(screen.getByRole('tab', { name: '预报趋势' }))

    await waitFor(() => {
      expect(screen.getByText(zh['workbench.forecastThresholdNote'])).toBeTruthy()
    })
    expect(listRiskRules).toHaveBeenCalled()
  })

  it('collapses official warnings into a summary strip that expands on demand', async () => {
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
    const deps = makeDeps({ fetchWeatherWarnings })
    const { container } = renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getAllByText('大风红色预警').length).toBeGreaterThan(0)
    })
    const details = container.querySelector('details')
    expect(details?.open).toBe(false)
    expect(screen.getByText(zh['workbench.warningsTitle'])).toBeTruthy()

    fireEvent.click(screen.getByText(zh['workbench.warningsTitle']))
    expect(details?.open).toBe(true)
  })

  it('opens the bottom pull-up chart sheet when picking a station from floating search', async () => {
    const deps = makeDeps()
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    const searchInput = screen.getByLabelText(zh['workbench.searchStations'])
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'S003' } })
    fireEvent.click(screen.getByRole('option', { name: /叶盛镇制种玉米气象站/ }))

    await waitFor(() => {
      expect(screen.getByText('trace-obs-s003')).toBeTruthy()
      expect(screen.getByRole('button', { name: zh['workbench.collapseDetails'] })).toBeTruthy()
    })
    expect(screen.queryByText('24 / 24')).toBeNull()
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
        tem_ots: [{ time: '2026-07-18T11:00:00+08:00', value: 33.4 }],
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
    const deps = makeDeps({
      fetchCatalog: vi.fn(async () => plotCatalog),
      fetchGridPointSeries,
    })
    renderWorkbench(deps)

    await waitFor(() => {
      expect(screen.getByText('36.2 ℃')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('tab', { name: '预报趋势' }))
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
    // Neighboring plot card must NOT overwrite the clicked station card.
    expect(screen.queryByText('叶盛镇示范田23号', { selector: 'div' })).toBeNull()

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
