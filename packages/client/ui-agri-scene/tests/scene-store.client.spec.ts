import { describe, expect, it } from 'vitest'
import { SceneStore, type WorkspaceStation } from '../src/client/scene-store.ts'

const STATION: WorkspaceStation = {
  stationId: 'P023',
  stationName: 'P023农田气象站',
  longitude: 105.95,
  latitude: 37.88,
  status: 'warning',
  observedAt: '2026-09-21T08:00:00.000Z',
  latest: {
    temperature: 31.6,
    humidity: 42,
    windSpeed: 7.4,
    precipitation: 0,
    soilMoisture: 23.5,
  },
}

describe('SceneStore ui_actions folding', () => {
  it('closes the map for a conversation scene close without closing the chart dock', () => {
    let closes = 0
    const store = new SceneStore(undefined, () => { closes += 1 })
    store.dispatch({ type: 'ui_actions', message: 'chart', ui_actions: [
      { type: 'chart.render', payload: { chartType: 'weather_timeseries', datasetRef: 'weather:P023:24h' } },
    ] })
    const close = { type: 'ui_actions' as const, message: 'close', ui_actions: [
      { type: 'panel.close' as const, payload: { panel: 'scene' } },
    ] }
    store.dispatch(close, 'close-1')
    store.dispatch(close, 'close-1')
    expect(closes).toBe(1)
    expect(store.state.getSnapshot().activePanel).toBe('weather_chart')
    store.dispose()
  })
  it('keeps a cleared scene empty when the initial catalog request finishes later', () => {
    const store = new SceneStore()
    store.dispatch({ type: 'ui_actions', message: 'clear', ui_actions: [
      { type: 'scene.clear', payload: {} },
    ] })
    store.hydrateDefaultCatalog([STATION], { type: 'FeatureCollection', features: [] })
    expect(store.state.getSnapshot().stations).toEqual({})
    expect(store.state.getSnapshot().layers).toEqual({})
    store.dispose()
  })
  it('persists a selected plot with its primary station', async () => {
    const calls: unknown[][] = []
    const store = new SceneStore({
      selectPlot: async (...args) => { calls.push(args); return true },
      selectStation: async () => true,
      setMetrics: async () => true,
    })
    store.syncDashboard({
      revision: 3,
      updatedAt: 1,
      selectedPlotId: 'P023' as never,
      stationIds: ['S003' as never],
      metrics: ['temperature'],
      dataKind: 'observation',
      timeRange: { startTime: '2026-07-17T08:00:00+08:00', endTime: '2026-07-18T08:00:00+08:00', preset: '24h' },
      soilDepthCm: null,
      layout: 'overlay',
      refreshMode: 'manual',
      panelOpen: false,
      presentation: null,
      savedViews: {},
    })

    await expect(store.selectPlot('P035', 'S002')).resolves.toBe(true)
    expect(calls).toEqual([['P035', 'S002', 3]])
    expect(store.state.getSnapshot()).toMatchObject({ selectedPlotId: 'P023', dashboardUpdating: true })
    store.dispose()
  })
  it('retains an online station with no observations', () => {
    const store = new SceneStore()
    store.dispatch({ type: 'ui_actions', message: 'stations', ui_actions: [{
      type: 'scene.render_stations', payload: { stations: [{
        stationId: 'S001', stationName: 'Station', longitude: 106, latitude: 37,
        status: 'no_data', deviceStatus: 'online', observedAt: null, latest: null,
      }] },
    }] })
    expect(store.state.getSnapshot().stations.S001).toMatchObject({ status: 'no_data', deviceStatus: 'online', latest: null })
    store.dispose()
  })
  it('stores datasets, station catalog, highlight state, and chart state', () => {
    const store = new SceneStore()
    store.dispatch({
      type: 'ui_actions',
      message: 'render',
      datasets: {
        'catalog:stations': [STATION],
        'weather:P023:24h': [{ time: STATION.observedAt, temperature: 31.6 }],
      },
      ui_actions: [
        { type: 'scene.render_stations', payload: { stations: [STATION] } },
        { type: 'scene.highlight', payload: { objectType: 'station', objectIds: ['P023'] } },
        {
          type: 'chart.render',
          payload: {
            chartType: 'weather_timeseries',
            stationId: 'P023',
            metrics: ['temperature', 'bogus', 'windSpeed'],
            datasetRef: 'weather:P023:24h',
          },
        },
      ],
    })

    const snapshot = store.state.getSnapshot()
    expect(snapshot.stations.P023).toEqual(STATION)
    expect(snapshot.highlightIds).toEqual(['P023'])
    expect(snapshot.datasets['catalog:stations']).toEqual([STATION])
    expect(snapshot.activeChart).toEqual({
      kind: 'weather_timeseries',
      stationId: 'P023',
      metrics: ['temperature', 'windSpeed'],
      datasetRef: 'weather:P023:24h',
    })
    expect(snapshot.selectedMetrics).toEqual(['temperature', 'windSpeed'])

    store.dispose()
  })

  it('retains an offline station without manufacturing a current reading', () => {
    const store = new SceneStore()
    store.dispatch({
      type: 'ui_actions',
      message: 'offline',
      ui_actions: [{
        type: 'scene.render_stations',
        payload: {
          stations: [{
            stationId: 'P067',
            stationName: 'P067瞿靖气象站',
            longitude: 106,
            latitude: 37.82,
            status: 'offline',
            observedAt: null,
            latest: null,
          }],
        },
      }],
    })

    expect(store.state.getSnapshot().stations.P067).toEqual({
      stationId: 'P067',
      stationName: 'P067瞿靖气象站',
      longitude: 106,
      latitude: 37.82,
      status: 'offline',
      observedAt: null,
      latest: null,
    })
    store.dispose()
  })

  it('queues scene actions until Leaflet binds and clears station state', () => {
    const store = new SceneStore()
    store.dispatch({
      type: 'ui_actions',
      message: 'queued',
      ui_actions: [
        { type: 'scene.render_stations', payload: { stations: [STATION] } },
        { type: 'scene.fly_to', payload: { stationId: 'P023' } },
      ],
    })

    const forwarded: string[] = []
    const unbind = store.bindMap((action) => { forwarded.push(action.type) })
    expect(forwarded).toEqual(['scene.render_stations', 'scene.fly_to'])

    store.dispatch({
      type: 'ui_actions',
      message: 'clear',
      ui_actions: [{ type: 'scene.clear', payload: {} }],
    })
    expect(forwarded).toEqual(['scene.render_stations', 'scene.fly_to', 'scene.clear'])
    expect(store.state.getSnapshot().stations).toEqual({})
    expect(store.state.getSnapshot().highlightIds).toEqual([])

    unbind()
    store.dispose()
  })

  it('keeps chart metrics in sync when the user toggles a follow-up metric', () => {
    const store = new SceneStore()
    store.dispatch({
      type: 'ui_actions',
      message: 'chart',
      ui_actions: [{
        type: 'chart.render',
        payload: {
          chartType: 'weather_timeseries',
          stationId: 'P023',
          metrics: ['temperature', 'precipitation'],
          datasetRef: 'weather:P023:24h',
        },
      }],
    })

    store.toggleMetric('windSpeed')

    const snapshot = store.state.getSnapshot()
    expect(snapshot.selectedMetrics).toEqual(['temperature', 'precipitation', 'windSpeed'])
    expect(snapshot.activeChart?.metrics).toEqual(['temperature', 'precipitation', 'windSpeed'])

    store.dispose()
  })

  it('keeps the active chart and opens a traceable report dataset', () => {
    const store = new SceneStore()
    const report = { draft_id: 'DRAFT-P023-72H' }
    store.dispatch({
      type: 'ui_actions',
      message: 'forecast',
      datasets: { 'forecast:P023:72h': [], 'report:DRAFT-P023-72H': report },
      ui_actions: [
        { type: 'chart.render', payload: { chartType: 'weather_timeseries', stationId: 'S003', metrics: ['temperature'], datasetRef: 'forecast:P023:72h' } },
        { type: 'report.render', payload: { datasetRef: 'report:DRAFT-P023-72H' } },
      ],
    })

    const snapshot = store.state.getSnapshot()
    expect(snapshot.activeChart?.datasetRef).toBe('forecast:P023:72h')
    expect(snapshot.activeReport).toEqual({ datasetRef: 'report:DRAFT-P023-72H' })
    expect(snapshot.datasets['report:DRAFT-P023-72H']).toBe(report)
    expect(snapshot.activePanel).toBe('weather_chart')

    store.dispatch({
      type: 'ui_actions',
      message: 'next forecast',
      ui_actions: [{ type: 'chart.render', payload: { chartType: 'weather_timeseries', stationId: 'S003', metrics: ['temperature'], datasetRef: 'forecast:P023:new:72h' } }],
    })
    expect(store.state.getSnapshot().activeChart?.datasetRef).toBe('forecast:P023:new:72h')
    expect(store.state.getSnapshot().activeReport).toBeNull()
    store.dispose()
  })

  it('tracks GeoJSON layers and forwards render_geojson plus visibility', () => {
    const store = new SceneStore()
    const fc = { type: 'FeatureCollection', features: [] }
    const forwarded: string[] = []
    store.bindMap((action) => { forwarded.push(action.type) })
    store.dispatch({
      type: 'ui_actions',
      message: 'layers',
      datasets: { 'geojson:parcels': fc },
      ui_actions: [
        { type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'geojson:parcels', visible: true } },
        { type: 'scene.set_layer_visibility', payload: { layerId: 'parcels', visible: false } },
      ],
    })

    const snapshot = store.state.getSnapshot()
    expect(snapshot.layers.parcels).toEqual({ layerId: 'parcels', visible: false, datasetRef: 'geojson:parcels' })
    expect(snapshot.datasets['geojson:parcels']).toBe(fc)
    expect(forwarded).toEqual(['scene.render_geojson', 'scene.set_layer_visibility'])

    store.dispose()
  })

  it('drops malformed render actions and visibility for never-rendered layers', () => {
    const store = new SceneStore()
    const forwarded: string[] = []
    store.bindMap((action) => { forwarded.push(action.type) })
    store.dispatch({
      type: 'ui_actions',
      message: 'ghost',
      ui_actions: [
        { type: 'scene.set_layer_visibility', payload: { layerId: 'parcels', visible: false } },
        { type: 'scene.render_geojson', payload: { layerId: 'missing' } },
        { type: 'scene.render_geojson', payload: {} },
        { type: 'scene.set_layer_visibility', payload: {} },
      ],
    })

    const snapshot = store.state.getSnapshot()
    expect(snapshot.layers).toEqual({ missing: { layerId: 'missing', visible: true, datasetRef: '' } })
    expect(forwarded).toEqual(['scene.render_geojson'])

    store.dispose()
  })

  it('scene.clear wipes layer state alongside stations', () => {
    const store = new SceneStore()
    store.dispatch({
      type: 'ui_actions',
      message: 'render',
      ui_actions: [
        { type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'geojson:parcels' } },
      ],
    })
    expect(store.state.getSnapshot().layers.parcels).toBeDefined()

    store.dispatch({ type: 'ui_actions', message: 'clear', ui_actions: [{ type: 'scene.clear', payload: {} }] })
    expect(store.state.getSnapshot().layers).toEqual({})

    store.dispose()
  })
})

describe('SceneStore station selection from the map', () => {
  /** Catalog payload a click can rely on: stations plus their shipped series. */
  const CATALOG_ROWS = [{
    time: STATION.observedAt,
    temperature: 31.6,
    humidity: 42,
    windSpeed: 7.4,
    precipitation: 0,
    soilMoisture: 23.5,
  }]

  function renderCatalog(store: SceneStore): void {
    store.dispatch({
      type: 'ui_actions',
      message: 'catalog',
      datasets: { 'catalog:stations': [STATION], 'weather:P023:24h': CATALOG_ROWS },
      ui_actions: [{ type: 'scene.render_stations', payload: { stations: [STATION] } }],
    })
  }

  it('highlights the clicked station and draws its already-shipped series', () => {
    const store = new SceneStore()
    const forwarded: string[] = []
    store.bindMap((action) => { forwarded.push(action.type) })
    renderCatalog(store)
    forwarded.length = 0

    store.selectStation('P023')

    const snapshot = store.state.getSnapshot()
    expect(snapshot.highlightIds).toEqual(['P023'])
    expect(snapshot.activePanel).toBe('weather_chart')
    expect(snapshot.chartExpanded).toBe(false)
    expect(snapshot.activeChart).toEqual({
      kind: 'weather_timeseries',
      stationId: 'P023',
      metrics: ['temperature', 'precipitation'],
      datasetRef: 'weather:P023:24h',
    })
    expect(snapshot.datasets['weather:P023:24h']).toBe(CATALOG_ROWS)
    expect(forwarded).toEqual(['scene.highlight'])

    store.dispose()
  })

  it('follows the dock metric toggles and drops the previous analysis note', () => {
    const store = new SceneStore()
    store.bindMap(() => {})
    renderCatalog(store)
    store.dispatch({
      type: 'ui_actions',
      message: 'analyzed',
      ui_actions: [{
        type: 'chart.render',
        payload: {
          chartType: 'weather_timeseries',
          stationId: 'P023',
          metrics: ['temperature'],
          datasetRef: 'weather:P023:24h',
          annotation: '气温高于近24h均值，建议傍晚补灌。',
        },
      }],
    })
    expect(store.state.getSnapshot().activeChart?.note).toBe('气温高于近24h均值，建议傍晚补灌。')

    store.toggleMetric('windSpeed')
    store.selectStation('P023')

    const chart = store.state.getSnapshot().activeChart
    expect(chart?.metrics).toEqual(['temperature', 'windSpeed'])
    expect(chart?.note).toBeUndefined()

    store.dispose()
  })

  it('queues the click highlight until Leaflet binds, and ignores unknown stations', () => {
    const store = new SceneStore()
    renderCatalog(store)
    store.selectStation('P031')
    expect(store.state.getSnapshot().highlightIds).toEqual([])

    store.selectStation('P023')
    const forwarded: string[] = []
    store.bindMap((action) => { forwarded.push(action.type) })
    expect(forwarded).toEqual(['scene.render_stations', 'scene.highlight'])

    store.dispose()
  })

  it('keeps chart dock closed for panel.open(scene) and closes dock on chart.clear', () => {
    const store = new SceneStore()
    store.dispatch({
      type: 'ui_actions',
      message: 'risk evaluated',
      ui_actions: [{ type: 'panel.open', payload: { panel: 'scene' } }],
    })
    expect(store.state.getSnapshot()).toMatchObject({ isOpen: true, activePanel: null, chartExpanded: false })

    store.dispatch({
      type: 'ui_actions',
      message: 'chart',
      ui_actions: [{ type: 'chart.render', payload: { chartType: 'weather_timeseries', datasetRef: 'ds' } }],
    })
    expect(store.state.getSnapshot().activePanel).toBe('weather_chart')

    store.dispatch({
      type: 'ui_actions',
      message: 'clear chart',
      ui_actions: [{ type: 'chart.clear', payload: {} }],
    })
    expect(store.state.getSnapshot()).toMatchObject({ activeChart: null, activePanel: null, chartExpanded: false })
    store.dispose()
  })

  it('merges parcels when merge=true, deduplicates callIds, and avoids camera reset on metric rewrites', () => {
    const store = new SceneStore()
    const forwarded: string[] = []
    store.bindMap((action) => { forwarded.push(action.type) })

    const fcAll = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { plot_id: 'P001', plot_name: 'Plot 1' }, geometry: { type: 'Polygon', coordinates: [[[106, 37.8], [106.01, 37.8], [106.01, 37.81], [106, 37.8]]] } },
        { type: 'Feature', properties: { plot_id: 'P002', plot_name: 'Plot 2' }, geometry: { type: 'Polygon', coordinates: [[[106.02, 37.8], [106.03, 37.8], [106.03, 37.81], [106.02, 37.8]]] } },
      ],
    }
    const fcOne = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { plot_id: 'P002', plot_name: 'Plot 2 Updated' }, geometry: { type: 'Polygon', coordinates: [[[106.02, 37.8], [106.03, 37.8], [106.03, 37.81], [106.02, 37.8]]] } },
      ],
    }

    store.dispatch({
      type: 'ui_actions',
      message: 'overview',
      datasets: { 'catalog:plots': fcAll },
      ui_actions: [{ type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'catalog:plots' } }],
    }, 'call-1')
    store.dispatch({
      type: 'ui_actions',
      message: 'detail',
      datasets: { 'plot:P002': fcOne },
      ui_actions: [{ type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'plot:P002', merge: true, selectedPlotId: 'P002' } }],
    }, 'call-2')
    // Duplicate callId replay is ignored.
    store.dispatch({
      type: 'ui_actions',
      message: 'overview',
      datasets: { 'catalog:plots': fcAll },
      ui_actions: [{ type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'catalog:plots' } }],
    }, 'call-1')

    const snap = store.state.getSnapshot()
    expect(snap.selectedPlotId).toBe('P002')
    const merged = snap.datasets['plot:P002'] as { features: Array<{ properties: { plot_id: string; plot_name: string } }> }
    expect(merged.features).toHaveLength(2)
    expect(merged.features[1]?.properties.plot_name).toBe('Plot 2 Updated')

    // Metric rewrite on same presentation updates chart without re-forwarding scene actions.
    forwarded.length = 0
    const baseSnapshot = {
      revision: 1,
      updatedAt: 10,
      stationIds: ['P023' as never],
      metrics: ['temperature' as const],
      dataKind: 'observation' as const,
      timeRange: { startTime: '2026-07-17T08:00:00+08:00', endTime: '2026-07-18T08:00:00+08:00', preset: '24h' as const },
      soilDepthCm: null,
      layout: 'overlay' as const,
      refreshMode: 'manual' as const,
      panelOpen: true,
      presentation: {
        message: 'latest',
        actions: [
          { type: 'scene.render_stations', payload: { stations: [STATION] } },
          { type: 'chart.render', payload: { chartType: 'station_comparison', metrics: ['temperature'], datasetRef: 'ds' } },
        ],
        datasets: { ds: [STATION] },
      },
      savedViews: {},
    }
    store.syncDashboard(baseSnapshot as never)
    expect(forwarded).toEqual(['scene.render_stations'])

    // Follow-up metric rewrite on the same presentation does not re-forward scene.render_stations.
    forwarded.length = 0
    store.syncDashboard({
      ...baseSnapshot,
      revision: 2,
      metrics: ['humidity'],
      presentation: {
        ...baseSnapshot.presentation,
        actions: [
          { type: 'scene.render_stations', payload: { stations: [STATION] } },
          { type: 'chart.render', payload: { chartType: 'station_comparison', metrics: ['humidity'], datasetRef: 'ds' } },
        ],
      },
    } as never)
    expect(forwarded).toEqual([])
    expect(store.state.getSnapshot().activeChart?.metrics).toEqual(['humidity'])
    store.dispose()
  })

  it('preserves a locally opened station chart when toggling metrics via dashboard projection', () => {
    const store = new SceneStore()
    store.openLocalStationChart('P023', [{
      time: STATION.observedAt, temperature: 31.6, humidity: 42, windSpeed: 7.4, precipitation: 0, soilMoisture: 23.5,
    }])
    store.syncDashboard({
      revision: 1,
      updatedAt: 20,
      stationIds: ['P023' as never],
      metrics: ['temperature', 'windSpeed'],
      dataKind: 'observation',
      timeRange: { startTime: '2026-07-17T08:00:00+08:00', endTime: '2026-07-18T08:00:00+08:00', preset: '24h' },
      soilDepthCm: null,
      layout: 'overlay',
      refreshMode: 'manual',
      panelOpen: false,
      presentation: null,
      savedViews: {},
    })
    expect(store.state.getSnapshot().activePanel).toBe('weather_chart')
    expect(store.state.getSnapshot().activeChart?.metrics).toEqual(['temperature', 'windSpeed'])
    store.dispose()
  })

  it('preserves a grid_forecast chart on syncDashboard and toggles grid metrics locally without soilMoisture', async () => {
    const store = new SceneStore()
    store.openGridPointChart('106.00°E, 37.90°N', [{
      time: '2026-11-13T11:00:00+08:00',
      temperature: 8.5,
      humidity: 51.4,
      windSpeed: 1.4,
      precipitation: 0,
      soilMoisture: null,
    }])
    expect(store.state.getSnapshot().activeChart?.kind).toBe('grid_forecast')

    await expect(store.toggleMetric('soilMoisture')).resolves.toBe(false)
    await expect(store.toggleMetric('humidity')).resolves.toBe(true)
    expect(store.state.getSnapshot().activeChart?.metrics).toEqual(['temperature', 'windSpeed', 'precipitation'])

    store.syncDashboard({
      revision: 1,
      updatedAt: 25,
      stationIds: [],
      metrics: ['temperature'],
      dataKind: 'observation',
      timeRange: { startTime: '2026-07-17T08:00:00+08:00', endTime: '2026-07-18T08:00:00+08:00', preset: '24h' },
      soilDepthCm: null,
      layout: 'overlay',
      refreshMode: 'manual',
      panelOpen: false,
      presentation: null,
      savedViews: {},
    })
    expect(store.state.getSnapshot().activePanel).toBe('weather_chart')
    expect(store.state.getSnapshot().activeChart?.kind).toBe('grid_forecast')
    expect(store.state.getSnapshot().activeChart?.metrics).toEqual(['temperature', 'windSpeed', 'precipitation'])

    store.setStationsVisible(false)
    expect(store.state.getSnapshot().stationsVisible).toBe(false)
    store.dispose()
  })
})

it('replaces regional risk colors when a follow-up filters the assessed plots', () => {
  const store = new SceneStore()
  store.dispatch({ type: 'ui_actions', message: '', ui_actions: [
    { type: 'scene.render_risk_layer', payload: { plotRisks: { P011: { riskLevel: 'high' }, P023: { riskLevel: 'low' } } } },
  ] })
  store.dispatch({ type: 'ui_actions', message: '', ui_actions: [
    { type: 'scene.render_risk_layer', payload: { replace: true, plotRisks: { P011: { riskLevel: 'high' } } } },
  ] })
  expect(Object.keys(store.state.getSnapshot().riskLayer.plotRisks)).toEqual(['P011'])
  store.dispose()
})
