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

  it('queues scene actions until Cesium binds and clears station state', () => {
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
    const unbind = store.bindCesium((action) => { forwarded.push(action.type) })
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
    store.bindCesium((action) => { forwarded.push(action.type) })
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
    store.bindCesium((action) => { forwarded.push(action.type) })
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
    store.bindCesium((action) => { forwarded.push(action.type) })
    renderCatalog(store)
    forwarded.length = 0

    store.selectStation('P023')

    const snapshot = store.state.getSnapshot()
    expect(snapshot.highlightIds).toEqual(['P023'])
    expect(snapshot.activePanel).toBe('weather_chart')
    expect(snapshot.chartExpanded).toBe(true)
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
    store.bindCesium(() => {})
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

  it('queues the click highlight until Cesium binds, and ignores unknown stations', () => {
    const store = new SceneStore()
    renderCatalog(store)
    store.selectStation('P031')
    expect(store.state.getSnapshot().highlightIds).toEqual([])

    store.selectStation('P023')
    const forwarded: string[] = []
    store.bindCesium((action) => { forwarded.push(action.type) })
    expect(forwarded).toEqual(['scene.render_stations', 'scene.highlight'])

    store.dispose()
  })
})
