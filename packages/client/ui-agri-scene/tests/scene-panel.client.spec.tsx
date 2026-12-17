/** @vitest-environment jsdom */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Leaflet from 'leaflet'
import type { AgriRiskEvaluationResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { ScenePanel, type ScenePanelInjected } from '../src/client/ScenePanel.tsx'
import { leafletGlobal } from '../src/client/leaflet.ts'
import { SceneStore, type WorkspaceStation } from '../src/client/scene-store.ts'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { zh } from '../src/client/locales.ts'
import { loadLeaflet } from './leaflet-fixture.ts'

vi.mock('../src/client/weather/WeatherPanel.tsx', () => ({
  WeatherPanel: ({ activeStation }: { readonly activeStation?: WorkspaceStation | null }) => {
    if (activeStation == null) return null
    return (
      <div data-testid="weather-panel-sheet">
        <span>{activeStation.stationName}</span>
        {activeStation.latest?.temperature !== null && activeStation.latest?.temperature !== undefined
          ? <strong>{activeStation.latest.temperature}</strong>
          : null}
      </div>
    )
  },
}))
const t = makeTranslate(zh)
const useTabInfo = (): never => { throw new Error('Scene panel does not read tab metadata') }
const runtime = { useTabInfo } as PropsRuntime<'sidebar.right.pane.tab'>

function renderScene(props: ScenePanelInjected) {
  return render(<ScenePanel {...runtime} t={t} {...props} />)
}
const STATION: WorkspaceStation = {
  stationId: 'S003', stationName: '叶盛镇气象站', longitude: 106.0432, latitude: 37.8812,
  status: 'warning', observedAt: '2026-07-18T08:00:00+08:00',
  latest: { temperature: 31, humidity: 40, windSpeed: 3, precipitation: 0, soilMoisture: 24 },
}
const PARCELS = { type: 'FeatureCollection', features: [{
  type: 'Feature', properties: { plot_id: 'P023', plot_name: '叶盛镇示范田23号', primary_station_id: 'S003' },
  geometry: { type: 'Polygon', coordinates: [[[106, 37.88], [106.01, 37.88], [106.01, 37.89], [106, 37.88]]] },
}] }
let leaflet: typeof Leaflet
let map: Leaflet.Map
let disconnect: ReturnType<typeof vi.fn>
const stores: SceneStore[] = []
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-07-18T08:00:00+08:00'))
  leaflet = loadLeaflet()
  const factory = leaflet.map
  vi.spyOn(leaflet, 'map').mockImplementation((container, options) => {
    map = factory(container, { ...options, zoomAnimation: false, fadeAnimation: false })
    return map
  })
  disconnect = vi.fn()
  vi.stubGlobal('L', leaflet)
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = disconnect
  })
})
afterEach(() => {
  cleanup()
  for (const store of stores.splice(0)) store.dispose()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function store(): SceneStore {
  const controller = new SceneStore()
  stores.push(controller)
  controller.dispatch({ type: 'ui_actions', message: 'ready', datasets: { parcels: PARCELS }, ui_actions: [
    { type: 'scene.render_stations', payload: { stations: [STATION] } },
    { type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'parcels' } },
  ] })
  return controller
}
function stationMarkers(): Leaflet.CircleMarker[] {
  const result: Leaflet.CircleMarker[] = []
  map.eachLayer((layer) => { if (layer instanceof leaflet.CircleMarker) result.push(layer) })
  return result
}
function polygons(): Leaflet.Polygon[] {
  const result: Leaflet.Polygon[] = []
  map.eachLayer((layer) => { if (layer instanceof leaflet.Polygon) result.push(layer) })
  return result
}

describe('local Leaflet scene panel', () => {
  it('ships local scripts, styles, image assets, and license without a CDN loader', () => {
    const publicRoot = resolve(import.meta.dirname, '../../../../apps/web/public/leaflet')
    const html = readFileSync(resolve(publicRoot, '../../index.html'), 'utf8')
    expect(html).toContain('src="./leaflet/leaflet.js"')
    expect(html).toContain('href="./leaflet/leaflet.css"')
    expect(html.toLowerCase()).not.toContain('cesium')
    expect(leaflet.version).toBe('1.9.4')
    for (const file of ['leaflet.css', 'leaflet.js.map', 'images/layers.png', 'images/layers-2x.png', 'images/marker-icon.png', 'images/marker-icon-2x.png', 'images/marker-shadow.png', 'LICENSE']) {
      expect(readFileSync(resolve(publicRoot, file)).byteLength).toBeGreaterThan(0)
    }
  })

  it('renders stations and plots, preserves station selection, and replaces only base tiles', async () => {
    const controller = store()
    renderScene({ controller })
    expect(screen.getByRole('region', { name: '地图' }).getAttribute('aria-label')).toMatchInlineSnapshot('"地图"')
    expect(leafletGlobal()).toBe(leaflet)
    expect(stationMarkers()).toHaveLength(1)
    expect(stationMarkers()[0]?.getLatLng()).toMatchObject({ lat: STATION.latitude, lng: STATION.longitude })
    expect(polygons()).toHaveLength(1)
    await act(async () => { stationMarkers()[0]?.fire('click') })
    expect(screen.getByText(STATION.stationName)).toBeTruthy()
    expect(controller.state.getSnapshot().highlightIds).toEqual(['S003'])
    const marker = stationMarkers()[0]
    const polygon = polygons()[0]
    const legend = screen.getByRole('region', { name: zh['panel.stationLegend'] })
    expect(within(legend).getByText(zh['legend.stations'])).toBeTruthy()
    expect(within(legend).getByText(zh['status.normal'])).toBeTruthy()
    expect(within(legend).getByText(zh['status.no_data'])).toBeTruthy()
    expect(within(legend).queryByText(zh['status.warning'])).toBeNull()
    expect(within(legend).queryByText(zh['status.danger'])).toBeNull()
    expect(within(legend).queryByText(zh['status.offline'])).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    expect(screen.getByRole('button', { name: zh['metric.soilMoisture'] })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: zh['metric.humidity'] }))
    expect(controller.state.getSnapshot().selectedMetrics).toEqual(['humidity'])
    fireEvent.click(screen.getByRole('radio', { name: zh['baseMap.street'] }))
    const tiles: Leaflet.TileLayer[] = []
    map.eachLayer((layer) => { if (layer instanceof leaflet.TileLayer) tiles.push(layer) })
    expect(tiles).toHaveLength(1)
    expect(tiles[0]?.getTileUrl(Object.assign(leaflet.point(1, 2), { z: 3 }))).toContain('tile.openstreetmap.org')
    expect(stationMarkers()[0]).toBe(marker)
    expect(polygons()[0]).toBe(polygon)
  })

  it('shows an observation failure without turning the latest reading into a one-point history', async () => {
    const controller = store()
    const fetchStationObservations = vi.fn(async () => { throw new Error('observation service unavailable') })
    renderScene({ controller, fetchStationObservations })

    await act(async () => { stationMarkers()[0]?.fire('click') })
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(zh['panel.obsLoadFailed'])
      const chart = controller.state.getSnapshot().activeChart
      expect(chart?.kind).toBe('weather_timeseries')
      expect(controller.state.getSnapshot().datasets[chart?.datasetRef ?? '']).toEqual([])
    })
  })

  it('dismisses a station card when a conversation action clears its highlight', async () => {
    const controller = store()
    renderScene({ controller })
    await act(async () => { stationMarkers()[0]?.fire('click') })
    expect(screen.getByText(STATION.stationName)).toBeTruthy()
    act(() => {
      controller.dispatch({ type: 'ui_actions', message: 'clear highlight', ui_actions: [
        { type: 'scene.highlight', payload: { objectType: 'station', objectIds: [] } },
      ] })
    })
    expect(screen.queryByText(STATION.stationName)).toBeNull()
  })

  it('selects plots by polygon and search, and converts navigation to Leaflet coordinates', async () => {
    const controller = store()
    renderScene({ controller })
    await act(async () => { polygons()[0]?.fire('click') })
    expect(controller.state.getSnapshot().selectedPlotId).toBe('P023')
    expect(screen.getByText('叶盛镇示范田23号', { selector: 'div' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: zh['panel.close'] }))
    fireEvent.change(screen.getByLabelText(zh['plot.search']), { target: { value: 'P023' } })
    const fly = vi.spyOn(map, 'flyTo')
    fireEvent.click(screen.getByRole('button', { name: '叶盛镇示范田23号 (P023)' }))
    await waitFor(() => {
      expect(fly).toHaveBeenCalledWith([expect.closeTo(37.885, 5), expect.closeTo(106.005, 5)], expect.any(Number), { duration: 1.5 })
    })
    act(() => { controller.dispatch({ type: 'ui_actions', message: 'focus', ui_actions: [{ type: 'scene.fly_to', payload: { stationId: 'S003', height: 3500 } }] }) })
    expect(fly).toHaveBeenLastCalledWith([STATION.latitude, STATION.longitude], expect.any(Number), { duration: 1.5 })
  })

  it('restores layers when reopened and releases the map, observer, and old click handlers', () => {
    const controller = store()
    const first = renderScene({ controller })
    const select = vi.spyOn(controller, 'selectStation')
    const oldMarker = stationMarkers()[0]!
    const oldMap = map
    const removed = vi.spyOn(map, 'remove')
    first.unmount()
    expect(removed).toHaveBeenCalledOnce()
    expect(disconnect).toHaveBeenCalledOnce()
    oldMarker.fire('click')
    expect(select).not.toHaveBeenCalled()
    renderScene({ controller })
    expect(map).not.toBe(oldMap)
    expect(stationMarkers()).toHaveLength(1)
    expect(polygons()).toHaveLength(1)
    act(() => { controller.dispatch({ type: 'ui_actions', message: 'clear', ui_actions: [{ type: 'scene.clear', payload: {} }] }) })
    expect(stationMarkers()).toHaveLength(0)
    expect(polygons()).toHaveLength(0)
  })

  it('reports an unavailable map when the local library is absent', () => {
    vi.stubGlobal('L', undefined)
    renderScene({ controller: store() })
    expect(screen.getByText(zh['panel.leafletMissing'])).toBeTruthy()
    expect(screen.queryByLabelText(zh['baseMap.label'])).toBeNull()
    expect(leafletGlobal()).toBeNull()
    vi.stubGlobal('L', { map: () => {} })
    expect(leafletGlobal()).toBeNull()
  })

  it('hydrates default parcels and warnings, colors risk polygons, and hides grid overlay on observation slots', async () => {
    const controller = new SceneStore()
    stores.push(controller)
    const fetchCatalog = vi.fn(async () => ({
      plots: [{
        plotId: 'P023', plotName: '叶盛镇示范田23号', town: '叶盛镇', village: '示范村',
        areaMu: 120, cropType: '制种玉米', variety: '先玉335', primaryStationId: 'S003',
        enterpriseName: null, sowingDate: null, expectedHarvestDate: null, dataSource: 'mock',
      }],
      stations: [{
        stationId: STATION.stationId, stationName: STATION.stationName,
        longitude: STATION.longitude, latitude: STATION.latitude,
        snapshotTime: STATION.observedAt, deviceStatus: 'online',
        status: STATION.status, observedAt: STATION.observedAt, latest: STATION.latest,
      }],
      plotsGeoJson: PARCELS as never,
      sourceKind: 'mock' as const,
      datasetVersion: '1.0',
      traceId: 'trace-1',
    }))
    const fetchWeatherWarnings = vi.fn(async () => ({
      warnings: [{
        warningId: 'W-1', hazardType: 'heat_stress', severity: 'orange', areaCode: '640381',
        areaName: '青铜峡市', issuedAt: '2026-07-18T08:00:00+08:00', expiresAt: null,
        status: 'active', headline: '高温橙色预警', content: '最高气温将超过37℃',
        sourceKind: 'official', isMock: false,
      }],
      traceId: 'trace-w',
    }))
    const listForecastGrids = vi.fn(async () => [{
      gridId: 'G-1', forecastRunId: 'R-1', productCode: 'tem', issueTime: '2026-07-18T08:00:00+08:00',
      validTimes: ['2026-07-18T08:00:00+08:00', '2026-07-18T11:00:00+08:00'],
      validTimeCount: 2, stepHours: 3,
    }])
    const fetchGridOverlay = vi.fn(async () => ({
      gridId: 'G-1', productCode: 'tem', validTime: '2026-07-18T08:00:00+08:00',
      timeIndex: 0, style: 'default', cached: true, crs: 'EPSG:3857',
      bbox: [[37.7, 105.7], [38.2, 106.2]] as [[number, number], [number, number]],
      overlayUrl: 'data:image/png;base64,AAAA', expiresAt: '2026-07-18T09:00:00+08:00',
      legend: { label: '2m 气温', unit: '℃' },
    }))
    const fetchStationObservations = vi.fn(async () => ({
      stationId: 'S003', startTime: '2026-07-11T08:00:00+08:00', endTime: '2026-07-18T08:00:00+08:00',
      rows: [
        {
          time: '2026-07-18T07:00:00+08:00', quality: 'normal',
          temperature: 29, humidity: 44, windSpeed: 2, precipitation: 0, soilMoisture: 24,
        },
        {
          time: '2026-07-18T08:00:00+08:00', quality: 'normal',
          temperature: 31, humidity: 40, windSpeed: 3, precipitation: 0, soilMoisture: 24,
        },
      ],
      statistics: {
        stationId: 'S003', startTime: null, endTime: null, expectedCount: 168, observedCount: 2,
        validCount: 2, complete: false, metrics: {}, precipitationSumMm: 0,
      },
      sourceKind: 'mock' as const, datasetVersion: '1.0', traceId: 'trace-obs',
    }))

    const fetchGridPointSeries = vi.fn(async () => ({
      rows: [],
      lon: STATION.longitude,
      lat: STATION.latitude,
      gridLon: 106.05,
      gridLat: 37.9,
      forecastRunId: 'R-1',
      issueTime: '2026-07-18T08:00:00+08:00',
      series: {
        tem_ots: [
          { time: '2026-07-18T08:00:00+08:00', value: 33.5 },
          { time: '2026-07-18T11:00:00+08:00', value: 36.2 },
        ],
        rhu: [
          { time: '2026-07-18T08:00:00+08:00', value: 35 },
          { time: '2026-07-18T11:00:00+08:00', value: 28 },
        ],
        win: [
          { time: '2026-07-18T08:00:00+08:00', value: 4.1 },
          { time: '2026-07-18T11:00:00+08:00', value: 5.3 },
        ],
        pre_ots: [
          { time: '2026-07-18T08:00:00+08:00', value: 0 },
          { time: '2026-07-18T11:00:00+08:00', value: 1.2 },
        ],
      },
      productRuns: {},
      missingProducts: [],
    }))

    renderScene({
      controller,
      fetchCatalog,
      fetchWeatherWarnings,
      listForecastGrids,
      fetchGridOverlay,
      fetchGridPointSeries,
      fetchStationObservations,
    })

    await waitFor(() => { expect(polygons()).toHaveLength(1) })
    expect(controller.state.getSnapshot().manualViewOverride).toBe(false)

    // Toggle warnings via situation pill and verify real warning content renders.
    fireEvent.click(screen.getByRole('button', { name: /生效预警 1/ }))
    expect(screen.getByText('高温橙色预警')).toBeTruthy()

    // Risk layer action colors the polygon and flies to its centroid without opening an empty chart dock.
    const fly = vi.spyOn(map, 'flyTo')
    act(() => {
      controller.dispatch({
        type: 'ui_actions',
        message: 'risk ready',
        ui_actions: [
          { type: 'scene.render_risk_layer', payload: { visible: true, selectedPlotId: 'P023', plotRisks: { P023: { riskLevel: 'high', detail: '高温' } } } },
          { type: 'scene.fly_to', payload: { plotId: 'P023', height: 4500 } },
          { type: 'panel.open', payload: { panel: 'scene' } },
        ],
      })
    })
    await waitFor(() => {
      expect(polygons()[0]?.options).toMatchObject({ fillColor: '#ef4444', color: '#ffaa00' })
    })
    expect(fly).toHaveBeenCalledWith([expect.closeTo(37.885, 5), expect.closeTo(106.005, 5)], expect.any(Number), { duration: 1.5 })
    expect(controller.state.getSnapshot().activePanel).toBeNull()

    // The current observation hour and the archived forecast times are separate segments.
    await waitFor(() => {
      const tl = controller.state.getSnapshot().timeline
      expect(tl.pivotIndex).toBe(2)
      expect(tl.activeIndex).toBe(1)
      expect(tl.mode).toBe('observation')
      expect(tl.slots.slice(tl.pivotIndex)).toEqual([
        '2026-07-18T08:00:00+08:00', '2026-07-18T11:00:00+08:00',
      ])
    })
    expect(controller.state.getSnapshot().gridOverlay.visible).toBe(false)
    expect(fetchGridOverlay).not.toHaveBeenCalled()

    // Clicking a station in observation mode opens its past-24h observation chart and card.
    await act(async () => { stationMarkers()[0]?.fire('click') })
    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith('S003', 24)
      expect(controller.state.getSnapshot().activeChart?.kind).toBe('weather_timeseries')
      expect(controller.state.getSnapshot().activeChart?.stationId).toBe('S003')
    })
    expect((stationMarkers()[0]?.getTooltip()?.getContent() as HTMLElement | undefined)?.textContent).toContain('31℃')

    // Scrubbing the observation timeline to 07:00 updates both station marker tooltip and station info card.
    act(() => { controller.setTimelineIndex(0) })
    await waitFor(() => {
      expect((stationMarkers()[0]?.getTooltip()?.getContent() as HTMLElement | undefined)?.textContent).toContain('29℃')
      expect(screen.getByText('29')).toBeTruthy()
    })

    // Switching the bottom timeline master switch to Forecast opens the grid overlay, loads station forecast values, and switches the chart to forecast.
    fireEvent.click(screen.getByRole('button', { name: zh['timeline.forecast'] }))
    await waitFor(() => {
      expect(controller.state.getSnapshot().gridOverlay.visible).toBe(true)
      expect(controller.state.getSnapshot().timeline.mode).toBe('forecast')
      expect(fetchGridOverlay).toHaveBeenCalledTimes(1)
      expect(fetchGridPointSeries).toHaveBeenCalledWith(STATION.longitude, STATION.latitude)
      expect(controller.state.getSnapshot().activeChart?.kind).toBe('grid_forecast')
      expect((stationMarkers()[0]?.getTooltip()?.getContent() as HTMLElement | undefined)?.textContent).toContain('36.2℃')
    })

    // Manual scrubbing can inspect an earlier forecast after the default future selection.
    act(() => { controller.setTimelineIndex(2) })
    await waitFor(() => {
      expect((stationMarkers()[0]?.getTooltip()?.getContent() as HTMLElement | undefined)?.textContent).toContain('33.5℃')
      expect(screen.getByText('33.5')).toBeTruthy()
    })

    // Switching back to Observation hides the forecast grid and switches the chart back to 24h observation.
    fireEvent.click(screen.getByRole('button', { name: zh['timeline.observation'] }))
    await waitFor(() => {
      expect(controller.state.getSnapshot().gridOverlay.visible).toBe(false)
      expect(controller.state.getSnapshot().timeline.mode).toBe('observation')
      expect(controller.state.getSnapshot().activeChart?.kind).toBe('weather_timeseries')
      expect((stationMarkers()[0]?.getTooltip()?.getContent() as HTMLElement | undefined)?.textContent).toContain('31℃')
    })

    // Closing the chart dock reveals a reopen button in the status bar that restores the chart.
    act(() => { controller.closePanel() })
    expect(controller.state.getSnapshot().activePanel).toBeNull()
    const reopenBtn = screen.getByRole('button', { name: zh['panel.reopenChart'] })
    fireEvent.click(reopenBtn)
    expect(controller.state.getSnapshot().activePanel).toBe('weather_chart')
    expect(controller.state.getSnapshot().chartExpanded).toBe(false)
  })

  it('keeps a missing current observation hour until the user scrubs and selects the next native forecast time', async () => {
    vi.setSystemTime(new Date('2026-12-01T14:23:00+08:00'))
    const controller = store()
    const previous = '2026-12-01T13:00:00+08:00'
    const futureTimes = ['2026-12-01T14:00:00+08:00', '2026-12-01T17:00:00+08:00', '2026-12-01T20:00:00+08:00']
    const listForecastGrids = vi.fn(async (product: string = 'tem_ots') => {
      const validTimes = product.endsWith('_obs')
        ? [previous]
        : product === 'temmax_ots'
          ? ['2026-12-01T12:00:00+08:00', '2026-12-01T20:00:00+08:00']
          : futureTimes
      return [{ gridId: product, forecastRunId: 'RUN', productCode: product,
        issueTime: '2026-11-30T08:00:00+08:00', validTimes, validTimeCount: validTimes.length, stepHours: 3 }]
    })
    const fetchGridSlice = vi.fn(async (gridId: string, validTime?: string, timeIndex = 0) => ({
      gridId, forecastRunId: 'RUN', productCode: gridId, issueTime: '2026-11-30T08:00:00+08:00',
      validTime: validTime ?? previous, timeIndex, totalTimes: 3,
      startLon: 105, startLat: 37.5, lonStep: 0.05, latStep: 0.05, lonCount: 2, latCount: 2,
      lons: [105, 105.05], lats: [37.5, 37.55], valueKind: 'scalar', values: [[1, 2], [3, 4]],
    }))
    renderScene({ controller, listForecastGrids, fetchGridSlice })
    await waitFor(() => {
      const timeline = controller.state.getSnapshot().timeline
      expect(Date.parse(timeline.slots[timeline.activeIndex]!)).toBe(Date.parse('2026-12-01T14:00:00+08:00'))
    })
    expect((stationMarkers()[0]?.getTooltip()?.getContent() as HTMLElement | undefined)?.textContent).not.toContain('31℃')
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    fireEvent.click(screen.getByLabelText(zh['layer.observationGrid']))
    await waitFor(() => { expect(screen.getByRole('alert').textContent).toContain(zh['grid.observationUnavailable']) })
    expect(fetchGridSlice).not.toHaveBeenCalled()
    expect({ mode: controller.state.getSnapshot().timeline.mode, message: screen.getByRole('alert').textContent }).toMatchInlineSnapshot(`
      {
        "message": "该时刻暂无实况网格或加载失败",
        "mode": "observation",
      }
    `)
    fireEvent.change(screen.getByRole('slider', { name: zh['timeline.label'] }), { target: { value: '0' } })
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('tem_obs', previous, 0) })
    await waitFor(() => { expect(screen.queryByRole('alert')).toBeNull() })
    fireEvent.click(screen.getByRole('button', { name: zh['timeline.forecast'] }))
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('tem_ots', futureTimes[1], 1) })
    const timeline = controller.state.getSnapshot().timeline
    expect(timeline.slots[timeline.activeIndex]).toBe(futureTimes[1])
    fireEvent.click(screen.getByRole('button', { name: zh['layer.gridTemMax'] }))
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('temmax_ots', futureTimes[2], 1) })
    fireEvent.click(screen.getByRole('button', { name: zh['timeline.observation'] }))
    await waitFor(() => {
      const current = controller.state.getSnapshot().timeline
      expect(Date.parse(current.slots[current.activeIndex]!)).toBe(Date.parse('2026-12-01T14:00:00+08:00'))
    })
  })

  it('reports no future forecast without loading an older time', async () => {
    vi.setSystemTime(new Date('2026-12-01T14:00:00+08:00'))
    const controller = store()
    const listForecastGrids = vi.fn(async (product: string = 'tem_ots') => product.endsWith('_obs') ? [] : [{
      gridId: 'old', forecastRunId: 'old', productCode: product,
      issueTime: '2026-11-30T08:00:00+08:00', validTimes: ['2026-12-01T14:00:00+08:00'], validTimeCount: 1, stepHours: 1,
    }])
    const fetchGridSlice = vi.fn(async () => { throw new Error('Expired forecast must not load') })
    renderScene({ controller, listForecastGrids, fetchGridSlice })
    await waitFor(() => { expect(screen.getByRole('button', { name: zh['timeline.forecast'] })).toBeTruthy() })
    fireEvent.click(screen.getByRole('button', { name: zh['timeline.forecast'] }))
    expect(screen.getByRole('alert').textContent).toContain(zh['grid.forecastUnavailable'])
    expect(fetchGridSlice).not.toHaveBeenCalled()
    expect(controller.state.getSnapshot().timeline.mode).toBe('observation')
  })

  it('renders hourly observation grids at their exact times and keeps the observation mode when toggled', async () => {
    vi.setSystemTime(new Date('2026-11-30T17:00:00+08:00'))
    const controller = new SceneStore()
    const times = ['2026-11-30T15:00:00+08:00', '2026-11-30T17:00:00+08:00']
    const listForecastGrids = vi.fn(async (productCode = 'tem_ots') => {
      const sourceTimes = productCode.endsWith('_obs') ? times : ['2026-12-01T08:00:00+08:00']
      return sourceTimes.map((time, index) => ({
        gridId: `${productCode}-${index}`, forecastRunId: 'R', productCode,
        issueTime: time, validTimes: [time], validTimeCount: 1, stepHours: 1,
      }))
    })
    const fetchGridSlice = vi.fn(async (gridId: string, validTime?: string) => ({
      gridId, forecastRunId: 'R', productCode: 'tem_obs',
      issueTime: validTime ?? times[0] ?? '', validTime: validTime ?? times[0] ?? '',
      timeIndex: 0, totalTimes: 1, startLon: 105, startLat: 37.5,
      lonStep: 0.05, latStep: 0.05, lonCount: 2, latCount: 2,
      lons: [105, 105.05], lats: [37.5, 37.55], valueKind: 'scalar', values: [[1, 2], [3, 4]],
    }))
    renderScene({ controller, listForecastGrids, fetchGridSlice })
    await waitFor(() => { expect(controller.state.getSnapshot().timeline.mode).toBe('observation') })
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    fireEvent.click(screen.getByLabelText(zh['layer.observationGrid']))
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('tem_obs-1', times[1], 0) })
    expect(controller.state.getSnapshot().timeline.slots.slice(0, 2)).toEqual(times)
    expect(controller.state.getSnapshot().timeline.mode).toBe('observation')
    act(() => { controller.setTimelineIndex(0) })
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('tem_obs-0', times[0], 0) })
    fireEvent.click(screen.getByLabelText(zh['layer.observationGrid']))
    expect(controller.state.getSnapshot().gridOverlay.visible).toBe(false)
    expect(controller.state.getSnapshot().timeline.mode).toBe('observation')
  })

  it('loads GRIB JSON grid slices, renders interactive legend bar, and fetches wind U/V slices', async () => {
    const controller = new SceneStore()
    const listForecastGrids = vi.fn(async (productCode?: string) => {
      if (productCode?.endsWith('_obs')) return []
      const code = productCode ?? 'tem'
      return [{
        gridId: `GRID-${code.toUpperCase()}-20261113080000`,
        forecastRunId: 'RUN-1',
        productCode: code,
        issueTime: '2026-11-13T08:00:00+08:00',
        validTimes: ['2026-11-13T08:00:00+08:00', '2026-11-13T11:00:00+08:00'],
        validTimeCount: 2,
        stepHours: 3,
      }]
    })
    const fetchGridSlice = vi.fn(async (gridId: string) => ({
      gridId,
      forecastRunId: 'RUN-1',
      productCode: gridId.includes('WIN') ? 'win' : 'tem',
      issueTime: '2026-11-13T08:00:00+08:00',
      validTime: '2026-11-13T08:00:00+08:00',
      timeIndex: 0,
      totalTimes: 2,
      startLon: 105.0,
      lonStep: 0.05,
      lonCount: 2,
      startLat: 37.5,
      latStep: 0.05,
      latCount: 2,
      lons: [105.0, 105.05],
      lats: [37.5, 37.55],
      valueKind: 'scalar',
      values: [[11.2, 12.4], [10.8, 11.9]],
      ...(gridId.includes('WIN') ? { u: [[1.2, 1.5], [0.8, 1.1]], v: [[-0.5, -0.7], [-0.4, -0.6]] } : {}),
    }))

    renderScene({ controller, listForecastGrids, fetchGridSlice })

    await waitFor(() => { expect(controller.state.getSnapshot().timeline.slots.length).toBeGreaterThan(0) })

    fireEvent.click(screen.getByRole('button', { name: zh['timeline.forecast'] }))
    // Inspect the forecast grid and wind controls.
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('GRID-TEM_OTS-20261113080000', '2026-11-13T08:00:00+08:00', 0) })
    // Must not double-fetch after validTime updates on the grid store state.
    expect(fetchGridSlice).toHaveBeenCalledTimes(1)

    // Discrete legend bar renders and swatch click shows the reset filter button.
    const legendRegion = screen.getByRole('region', { name: zh['layer.gridTem'] })
    const firstSwatch = legendRegion.querySelector('button')
    if (firstSwatch === null) throw new Error('expected legend swatch button')
    fireEvent.click(firstSwatch)
    expect(screen.getByRole('button', { name: zh['grid.resetFilter'] })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: zh['grid.resetFilter'] }))
    expect(screen.queryByRole('button', { name: zh['grid.resetFilter'] })).toBeNull()

    // Toggle grid values and wind field layer.
    fireEvent.click(screen.getByLabelText(zh['layer.gridValues']))
    expect(controller.state.getSnapshot().gridOverlay.showValues).toBe(true)
    fireEvent.click(screen.getByLabelText(zh['layer.windField']))
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('GRID-WIN-20261113080000', '2026-11-13T08:00:00+08:00', 0) })
  })

  it('does not pop up a station card when closing a plot card, preserves polygons on station click, and exposes zoom and layer toggles', async () => {
    const controller = new SceneStore({
      selectPlot: async (plotId, stationId) => {
        controller.syncDashboard({
          revision: 1,
          updatedAt: 10,
          selectedPlotId: plotId as never,
          stationIds: [stationId as never],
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
        return true
      },
      selectStation: async (stationId) => {
        controller.syncDashboard({
          revision: 2,
          updatedAt: 20,
          stationIds: [stationId as never],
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
        return true
      },
      setMetrics: async () => true,
    })
    stores.push(controller)
    controller.dispatch({
      type: 'ui_actions',
      message: 'ready',
      datasets: { parcels: PARCELS },
      ui_actions: [
        { type: 'scene.render_stations', payload: { stations: [STATION] } },
        { type: 'scene.render_geojson', payload: { layerId: 'parcels', datasetRef: 'parcels' } },
      ],
    })
    const fetchStationObservations = vi.fn(async () => ({
      stationId: 'S003',
      startTime: '2026-07-17T08:00:00+08:00',
      endTime: '2026-07-18T08:00:00+08:00',
      rows: [{
        time: '2026-07-18T08:00:00+08:00',
        quality: 'normal',
        temperature: 31,
        humidity: 40,
        windSpeed: 3,
        precipitation: 0,
        soilMoisture: 24,
      }],
      statistics: {
        stationId: 'S003', startTime: null, endTime: null, expectedCount: 24, observedCount: 1,
        validCount: 1, complete: false, metrics: {}, precipitationSumMm: 0,
      },
      sourceKind: 'mock' as const,
      datasetVersion: '1.0',
      traceId: 'trace-obs-2',
    }))

    renderScene({ controller, fetchStationObservations })

    // Selecting a plot highlights its primary station; closing the plot card must NOT open the station card.
    await act(async () => { polygons()[0]?.fire('click') })
    expect(screen.getByText('叶盛镇示范田23号', { selector: 'div' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: zh['panel.close'] }))
    expect(screen.queryByText('叶盛镇示范田23号', { selector: 'div' })).toBeNull()
    expect(screen.queryByText(STATION.stationName)).toBeNull()

    // Clicking a station clears the plot selection highlight; subsequent chart dataset writes must NOT recreate polygons.
    await act(async () => { stationMarkers()[0]?.fire('click') })
    await waitFor(() => { expect(controller.state.getSnapshot().activeChart?.stationId).toBe('S003') })
    const stablePolygon = polygons()[0]
    act(() => {
      controller.openGridPointChart('106.00°E, 37.90°N', [{
        time: '2026-11-13T11:00:00+08:00',
        temperature: 8.5,
        humidity: 51.4,
        windSpeed: 1.4,
        precipitation: 0,
        soilMoisture: null,
      }])
    })
    expect(polygons()[0]).toBe(stablePolygon)

    // Zoom and reset view controls drive Leaflet directly.
    const zoomIn = vi.spyOn(map, 'zoomIn')
    const zoomOut = vi.spyOn(map, 'zoomOut')
    const fly = vi.spyOn(map, 'flyTo')
    fireEvent.click(screen.getByRole('button', { name: zh['map.zoomIn'] }))
    fireEvent.click(screen.getByRole('button', { name: zh['map.zoomOut'] }))
    fireEvent.click(screen.getByRole('button', { name: zh['map.resetView'] }))
    expect(zoomIn).toHaveBeenCalledOnce()
    expect(zoomOut).toHaveBeenCalledOnce()
    expect(fly).toHaveBeenCalledOnce()

    // Layers popover toggles stations and parcels cleanly.
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    fireEvent.click(screen.getByLabelText(zh['layer.stations']))
    expect(stationMarkers()).toHaveLength(0)
    fireEvent.click(screen.getByLabelText(zh['layer.stations']))
    expect(stationMarkers()).toHaveLength(1)
    fireEvent.click(screen.getByLabelText(zh['layer.parcels']))
    expect(polygons()).toHaveLength(0)
  })

  it('surfaces grid fetch failures in a dismissible alert banner', async () => {
    const controller = new SceneStore()
    stores.push(controller)
    const listForecastGrids = vi.fn(async () => [{
      gridId: 'GRID-TEM-ERR',
      forecastRunId: 'RUN-ERR',
      productCode: 'tem',
      issueTime: '2026-11-13T08:00:00+08:00',
      validTimes: ['2026-11-13T08:00:00+08:00'],
      validTimeCount: 1,
      stepHours: 3,
    }])
    const fetchGridSlice = vi.fn(async () => { throw new Error('network error') })

    renderScene({ controller, listForecastGrids, fetchGridSlice })
    await waitFor(() => { expect(controller.state.getSnapshot().timeline.slots.length).toBeGreaterThan(0) })

    fireEvent.click(screen.getByRole('button', { name: zh['timeline.forecast'] }))
    await waitFor(() => { expect(screen.getByRole('alert').textContent).toContain(zh['grid.loadFailed']) })
    fireEvent.click(screen.getByRole('alert').querySelector('button')!)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('opens the weather chart via the bottom expand button even when the session has no live agent', async () => {
    const controller = new SceneStore({
      selectPlot: async () => false,
      selectStation: async () => false,
      setMetrics: async () => false,
    })
    stores.push(controller)
    const offlineStation: WorkspaceStation = {
      stationId: 'S009',
      stationName: '甘城子气象站',
      longitude: 105.84,
      latitude: 37.89,
      status: 'offline',
      observedAt: null,
      latest: null,
    }
    controller.hydrateDefaultCatalog([offlineStation, STATION], PARCELS)
    const fetchStationObservations = vi.fn(async () => ({
      stationId: 'S003',
      startTime: '2026-07-17T08:00:00+08:00',
      endTime: '2026-07-18T08:00:00+08:00',
      rows: [{
        time: '2026-07-18T08:00:00+08:00',
        quality: 'normal',
        temperature: 31,
        humidity: 40,
        windSpeed: 3,
        precipitation: 0,
        soilMoisture: 24,
      }],
      statistics: {
        stationId: 'S003', startTime: null, endTime: null, expectedCount: 24, observedCount: 1,
        validCount: 1, complete: false, metrics: {}, precipitationSumMm: 0,
      },
      sourceKind: 'mock' as const,
      datasetVersion: '1.0',
      traceId: 'trace-obs-offline-fallback',
    }))

    renderScene({ controller, fetchStationObservations })

    // Select the offline station first, then click the bottom "展开气象图表" bar.
    await act(async () => { stationMarkers()[0]?.fire('click') })
    fireEvent.click(screen.getByRole('button', { name: zh['panel.reopenChart'] }))

    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith('S003', 24)
      expect(controller.state.getSnapshot().activePanel).toBe('weather_chart')
      expect(controller.state.getSnapshot().activeChart?.stationId).toBe('S003')
    })

    // Metric toggle also falls back cleanly when durable bridge rejects.
    await expect(controller.toggleMetric('humidity')).resolves.toBe(true)
    expect(controller.state.getSnapshot().activeChart?.metrics).toContain('humidity')
  })

  it('adapts the map timeline to each grid element native step cadence (1h tem_ots vs 12h temmax_ots) and keeps default precip on pre_ots', async () => {
    const controller = new SceneStore()
    stores.push(controller)
    const temOtsTimes = [
      '2026-11-16T08:00:00+08:00',
      '2026-11-16T09:00:00+08:00',
      '2026-11-16T10:00:00+08:00',
      '2026-11-16T11:00:00+08:00',
    ]
    const temMaxOtsTimes = [
      '2026-11-17T08:00:00+08:00',
      '2026-11-17T20:00:00+08:00',
      '2026-11-18T08:00:00+08:00',
    ]
    const listForecastGrids = vi.fn(async (productCode?: string) => {
      if (productCode === 'temmax_ots') {
        return [{
          gridId: 'GRID-TEMMAX_OTS-20261116080000',
          forecastRunId: 'RUN-OTS',
          productCode: 'temmax_ots',
          issueTime: '2026-11-16T08:00:00+08:00',
          validTimes: temMaxOtsTimes,
          validTimeCount: temMaxOtsTimes.length,
          stepHours: 12,
        }]
      }
      return [{
        gridId: 'GRID-TEM_OTS-20261116080000',
        forecastRunId: 'RUN-OTS',
        productCode: 'tem_ots',
        issueTime: '2026-11-16T08:00:00+08:00',
        validTimes: temOtsTimes,
        validTimeCount: temOtsTimes.length,
        stepHours: 1,
      }]
    })
    const fetchGridSlice = vi.fn(async (gridId: string, validTime?: string, timeIndex?: number) => ({
      gridId,
      forecastRunId: 'RUN-OTS',
      productCode: gridId.includes('TEMMAX_OTS') ? 'temmax_ots' : 'tem_ots',
      issueTime: '2026-11-16T08:00:00+08:00',
      validTime: validTime ?? temOtsTimes[0]!,
      timeIndex: timeIndex ?? 0,
      totalTimes: gridId.includes('TEMMAX_OTS') ? temMaxOtsTimes.length : temOtsTimes.length,
      startLon: 105.0,
      lonStep: 0.05,
      lonCount: 2,
      startLat: 37.5,
      latStep: 0.05,
      latCount: 2,
      lons: [105.0, 105.05],
      lats: [37.5, 37.55],
      valueKind: 'scalar',
      values: [[8.2, 9.1], [7.8, 8.9]],
    }))

    renderScene({ controller, listForecastGrids, fetchGridSlice })

    await waitFor(() => {
      const timeline = controller.state.getSnapshot().timeline
      expect(timeline.slots.slice(timeline.pivotIndex)).toEqual(temOtsTimes)
    })

    fireEvent.click(screen.getByRole('button', { name: zh['timeline.forecast'] }))
    // Default Layers popover uses pre_ots for precipitation (pre_ots_12 is omitted from default map rendering).
    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    expect(screen.queryByRole('button', { name: zh['layer.gridPre12'] })).toBeNull()
    await waitFor(() => { expect(fetchGridSlice).toHaveBeenCalledWith('GRID-TEM_OTS-20261116080000', temOtsTimes[0], 0) })

    // Switch grid overlay to 12h OTS max temperature and verify timeline switches to 12h slots.
    fireEvent.click(screen.getByRole('button', { name: zh['layer.gridTemMax'] }))
    await waitFor(() => {
      const timeline = controller.state.getSnapshot().timeline
      expect(timeline.slots.slice(timeline.pivotIndex)).toEqual(temMaxOtsTimes)
      expect(fetchGridSlice).toHaveBeenCalledWith('GRID-TEMMAX_OTS-20261116080000', temMaxOtsTimes[0], 0)
    })
  })

  it('auto-evaluates plot risks and colors polygons when disaster risk layer is toggled on', async () => {
    const controller = new SceneStore()
    controller.hydrateDefaultCatalog([], {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { plot_id: 'P023', plot_name: '叶盛镇示范田23号', primary_station_id: 'S003' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[106.0, 37.88], [106.01, 37.88], [106.01, 37.89], [106.0, 37.89], [106.0, 37.88]]],
        },
      }],
    })
    const evaluateRisk = vi.fn(async (plotId: string): Promise<AgriRiskEvaluationResult> => ({
      assessmentId: 'RISK-TEST-1',
      plotId,
      stationId: 'S003',
      growthRecordId: null,
      growthStage: 'pollination',
      forecastRunId: 'FC-GRID-20261113080000',
      windowStart: '2026-11-13T08:00:00+08:00',
      windowEnd: '2026-11-16T08:00:00+08:00',
      windowHours: 72,
      overallStatus: 'evaluated',
      overallRiskLevel: 'moderate',
      hasConflict: false,
      conflictDetails: [],
      triggeredRules: [{
        ruleId: 'RULE-HEAT-MOD',
        ruleVersion: '1',
        ruleName: '抽雄吐丝期持续高温中风险',
        hazard: 'heat_stress',
        hazardLabel: '高温热害',
        riskLevel: 'moderate',
        matchedStart: null,
        matchedEnd: null,
        matchedHours: 12,
        matchedDays: 1,
        peakValue: 37,
        peakTime: null,
        detail: '持续高温',
        parameterStatus: 'demonstration_unverified',
        recommendationCodes: [],
      }],
      missingElements: [],
      metricsSummary: {},
      parameterStatus: 'demonstration_unverified',
      traceId: 'trace-1',
      evidence: [],
    }))

    renderScene({ controller, evaluateRisk })

    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    fireEvent.click(screen.getByLabelText(zh['layer.risk']))

    await waitFor(() => {
      expect(evaluateRisk).toHaveBeenCalledWith('P023', 72)
      expect(controller.state.getSnapshot().riskLayer.plotRisks.P023).toEqual({
        riskLevel: 'moderate',
        stageName: 'pollination',
        detail: '抽雄吐丝期持续高温中风险',
      })
    })
    const legend = screen.getByRole('region', { name: zh['panel.stationLegend'] })
    expect(within(legend).getByText(zh['legend.stations'])).toBeTruthy()
    expect(within(legend).getByText(zh['legend.plots'])).toBeTruthy()
    expect(within(legend).getByText(zh['layer.riskHigh'])).toBeTruthy()

    const resetBtn = screen.getByRole('button', { name: zh['map.resetView'] })
    expect(resetBtn.textContent).toBe('')
    expect(resetBtn.querySelector('svg')).toBeTruthy()
  })

  it('always displays Wuzhong City boundary, fits Wuzhong extent on load, and toggles Ningxia boundary on demand', async () => {
    const wuzhongGeo = {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { name: '吴忠市' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[105.6, 36.6], [107.6, 36.6], [107.6, 38.2], [105.6, 38.2], [105.6, 36.6]]],
        },
      }],
    }
    const ningxiaGeo = {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { name: '宁夏回族自治区' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[104.3, 35.2], [107.7, 35.2], [107.7, 39.4], [104.3, 39.4], [104.3, 35.2]]],
        },
      }],
    }
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const payload = url.includes('wuzhong.json') ? wuzhongGeo : ningxiaGeo
      return new Response(JSON.stringify(payload), { status: 200 })
    })

    const geoJsonSpy = vi.spyOn(leaflet, 'geoJSON')
    const controller = new SceneStore()
    renderScene({ controller })
    const fitBoundsSpy = vi.spyOn(map, 'fitBounds')

    await waitFor(() => {
      expect(geoJsonSpy).toHaveBeenCalledTimes(1)
    })
    expect(geoJsonSpy.mock.calls[0]?.[0]).toEqual(wuzhongGeo)
    expect(fitBoundsSpy).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: new RegExp(zh['layer.button']) }))
    const wuzhongSwitch = screen.getByRole('switch', { name: zh['layer.wuzhongBoundary'] })
    expect(wuzhongSwitch.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(wuzhongSwitch)
    expect(wuzhongSwitch.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(wuzhongSwitch)
    expect(wuzhongSwitch.getAttribute('aria-checked')).toBe('true')

    const ningxiaSwitch = screen.getByRole('switch', { name: zh['layer.ningxiaBoundary'] })
    expect(ningxiaSwitch.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(ningxiaSwitch)
    await waitFor(() => {
      expect(geoJsonSpy.mock.calls.at(-1)?.[0]).toEqual(ningxiaGeo)
    })
    expect(ningxiaSwitch.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(ningxiaSwitch)
    expect(ningxiaSwitch.getAttribute('aria-checked')).toBe('false')
    fetchSpy.mockRestore()
  })
})
