/**
 * Scene panel body: owns the Leaflet map, renders the weather-station layer,
 * flies the camera, highlights stations, shows click info windows, and docks
 * the ECharts panel below the map. State comes entirely from the injected
 * SceneStore; map lifecycle belongs to this component.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import type * as Leaflet from 'leaflet'
import {
  IconChevronUpOutlineRegular,
  IconCloseOutlineRegular,
  IconLayersOutlineRegular,
  IconPlusOutlineRegular,
  IconRefreshOutlineRegular,
  Switch,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { UiAction } from './ui-protocol.ts'
import {
  canonicalGridProductCode,
  SceneStore,
  type GridForecastRow,
  type GridProductCode,
  type HourlyRow,
  type MetricKey,
  type RiskLayerState,
  type WorkspaceState,
  type WorkspaceStation,
} from './scene-store.ts'
import type {
  AgriCatalogData,
  AgriForecastGridItem,
  AgriGridOverlayResult,
  AgriGridPointSeriesResult,
  AgriGridSliceResult,
  AgriObservationQueryResult,
  AgriRiskEvaluationResult,
  AgriWarningsResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { MapTimelineBar } from './MapTimelineBar.tsx'
import { nextForecastTimeIndex, observationTimelineSlots } from './timeline.ts'
import { WeatherPanel } from './weather/WeatherPanel.tsx'
import { formatMetricValue } from './weather/demo-presentation.ts'
import {
  applyLayerVisibility,
  applyParcelInteractionStyles,
  removeLayerEntities,
  renderGeoJsonLayer,
  type LayerRegistry,
  type PlotStyleResolver,
} from './layer-render.ts'
import { leafletGlobal } from './leaflet.ts'
import { featureSpecs, matchingPlotSpecs, polygonCentroid } from './layer-util.ts'
import { parseBoundaryGeoJson, type ParsedBoundary } from './grid/boundary-clip.ts'
import { gridColorScale, normalizeGridElement } from './grid/color-scales.ts'
import { GridCanvasRenderer } from './grid/grid-canvas.ts'
import { WindFieldCanvasRenderer } from './grid/wind-field-canvas.ts'
import { GridLegendBar } from './grid/GridLegendBar.tsx'
import { analysisPrompt } from './contract/analysis.ts'
import { formatLocalHour } from './contract/format.ts'
import type { SceneKey } from './locales.ts'
import css from './ScenePanel.module.css'

/** Controller injected by the plugin's slot registration. */
export interface AgriMapServices {
  controller: SceneStore
  /**
   * Hand a prompt to the current session, so the model runs the existing
   * weather tools against the station the user is looking at. Absent when the
   * host has no conversation service — the analyze button then hides.
   */
  sendPrompt?: (text: string) => Promise<void>
  /** Optional direct catalog loader for default live station and plot display on mount. */
  fetchCatalog?: () => Promise<AgriCatalogData>
  /** Optional observation-series loader invoked when clicking a station on the map. */
  fetchStationObservations?: (stationId: string, windowHours?: number) => Promise<AgriObservationQueryResult>
  /** Optional active official warnings loader for top situation bar and warnings overlay. */
  fetchWeatherWarnings?: () => Promise<AgriWarningsResult>
  /** Optional archived forecast grids loader for Leaflet overlay & timeline. */
  listForecastGrids?: ((productCode?: string) => Promise<AgriForecastGridItem[]>) | undefined
  /** Optional Leaflet EPSG:3857 grid overlay fetcher (fallback PNG overlay). */
  fetchGridOverlay?: ((gridId: string, validTime?: string, timeIndex?: number) => Promise<AgriGridOverlayResult>) | undefined
  /** Optional raw 2D GRIB-parsed JSON grid slice fetcher for Canvas cell & wind rendering. */
  fetchGridSlice?: ((gridId: string, validTime?: string, timeIndex?: number) => Promise<AgriGridSliceResult>) | undefined
  /** Optional clicked grid point multi-element forecast timeseries fetcher. */
  fetchGridPointSeries?: ((
    lon: number,
    lat: number,
    issueTime?: string,
  ) => Promise<AgriGridPointSeriesResult>) | undefined
  /** Optional 6-hazard risk evaluator invoked when the user enables the disaster risk layer. */
  evaluateRisk?: ((plotId: string, hours?: number) => Promise<AgriRiskEvaluationResult>) | undefined
}

/** Controls which optional sections and overlay switches appear in the Layers popover. */
export interface AgriMapLayerCapabilities {
  readonly baseMap?: boolean
  readonly metrics?: boolean
  readonly stations?: boolean
  readonly parcels?: boolean
  readonly grid?: boolean
  readonly windField?: boolean
  readonly risk?: boolean
  readonly warnings?: boolean
}

/** Floating town/region summary badge anchored at the centroid of its parcels on overview zoom. */
export interface MapClusterBadge {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly alert?: string
  readonly accentColor: string
  readonly plotIds: readonly string[]
}

/** Shared map inputs; each mounted map owns its Leaflet instance. */
export interface AgriMapProps extends Omit<AgriMapServices, 'controller'> {
  /** Optional shared session controller; when omitted, the map owns an isolated SceneStore. */
  readonly controller?: SceneStore | undefined
  readonly t: TranslateNS<'scene'>
  /** Initial timeline segment after slots load or the workbench mode changes. */
  readonly timelineMode?: 'observation' | 'forecast'
  /** Called synchronously after a scrub or segment-switch gesture. */
  readonly onTimelineModeChange?: (mode: 'observation' | 'forecast') => void
  /** Called whenever the active timeline timestamp changes. */
  readonly onActiveTimeChange?: (iso: string | null) => void
  /** Time window named in the station info card's analysis prompt; defaults to the past 24 hours. */
  readonly analysisWindow?: string
  /** Whether this map owns the weather chart dock. */
  readonly showChartDock?: boolean
  /** Optional workbench element overriding station label metrics. */
  readonly metric?: MetricKey
  /** Omitted shows all catalog stations; an empty array hides every station. */
  readonly visibleStationIds?: readonly string[]
  /** Optional comparison selection overriding local station highlights. */
  readonly highlightedStationIds?: readonly string[]
  /** Called synchronously before loading the clicked station. */
  readonly onStationSelect?: (stationId: string) => void
  /** Called after selecting a grid element in the Layers menu. */
  readonly onMetricChange?: (metric: MetricKey) => void
  /** Called synchronously before applying the clicked plot selection. */
  readonly onPlotSelect?: (plotId: string) => void
  /** Externally hovered plot identifier highlighted in place without rebuilding geometry. */
  readonly hoveredPlotId?: string | null
  /** Called on pointer hover/leave over an interactive parcel polygon. */
  readonly onPlotHover?: (plotId: string | null) => void
  /** Optional brushed/filtered plot subset kept at full emphasis while non-matching parcels dim. */
  readonly highlightedPlotIds?: readonly string[] | null
  /** Hide the built-in map timeline bar when an outer workbench shell renders the shared timeline footer. */
  readonly hideTimeline?: boolean
  /** Optional per-plot style and tooltip resolver for the `parcels` polygon layer. */
  readonly plotStyleResolver?: PlotStyleResolver
  /** Fit the initial camera bounds to loaded parcel polygons once, and reset to those bounds. */
  readonly fitParcelsOnLoad?: boolean
  /** Smoothly fit camera bounds to the given plot ids (empty array resets to all loaded parcels). */
  readonly focusPlotIds?: readonly string[]
  /** Optional frosted town/region summary markers rendered at overview zoom (< 14). */
  readonly clusterBadges?: readonly MapClusterBadge[]
  /** Called when the user clicks a town/region cluster badge on the map. */
  readonly onClusterSelect?: (clusterId: string) => void
  /** Optional feature flags controlling which weather sections and overlays appear in the Layers popover. */
  readonly layerCapabilities?: AgriMapLayerCapabilities
  /** Whether to show the built-in floating plot/station info cards on selection. */
  readonly showInfoCards?: boolean
  /** Optional replacement for the default top-left HUD content. */
  readonly topLeftOverlay?: ReactNode
  /** Optional centered floating HUD content (e.g. workbench mode switcher). */
  readonly topCenterOverlay?: ReactNode
  /** Optional extra action controls placed beside the Layers trigger at top-right. */
  readonly topRightActions?: ReactNode
  /** Raise bottom map controls above a collapsed bottom pull-up handle bar. */
  readonly bottomClearance?: boolean
  /** Whether to show the official warnings switch inside the Layers popover. */
  readonly showWarningsLayerToggle?: boolean
  /** Optional custom legend rendered in the map's bottom legend row. */
  readonly legendOverlay?: ReactNode
  /** Optional custom timeline component rendered in the map's timeline footer slot. */
  readonly timelineOverride?: ReactNode
  /** Optional workbench bottom sheet rendered inside the sidebar overlay above the compact timeline footer. */
  readonly bottomSheetOverlay?: ReactNode
  /** Hide the map legend row while an expanded workbench sheet claims the viewport. */
  readonly hideLegendRow?: boolean
  /** Layout variant: full-bleed workbench ('default') or docked chat sidebar ('sidebar'). */
  readonly variant?: 'default' | 'sidebar'
}

/** Status → point fill color. */
const STATUS_COLOR: Record<WorkspaceStation['status'], string> = {
  normal: '#2ecc71',
  warning: '#f1c40f',
  danger: '#e74c3c',
  offline: '#95a5a6',
  no_data: '#95a5a6',
}

/** Metric → locale key naming it in the analysis prompt. */
const METRIC_LABEL_KEY: Record<MetricKey, SceneKey> = {
  temperature: 'metric.temperature',
  humidity: 'metric.humidity',
  windSpeed: 'metric.windSpeed',
  precipitation: 'metric.precipitation',
  soilMoisture: 'metric.soilMoisture',
}

const METRIC_UNIT: Readonly<Record<MetricKey, string>> = {
  temperature: '℃',
  humidity: '%',
  windSpeed: 'm/s',
  precipitation: 'mm',
  soilMoisture: '%',
}

/** Where the analyze gesture currently stands, for the info window's button. */
type AnalysisState = 'idle' | 'pending' | 'failed'

/** Fixed station observation trailing window in hours shown in observation mode. */
const STATION_OBS_WINDOW_HOURS = 24

/** Cached 24h observation payload for one station used by both the map timeline and bottom chart. */
interface CachedStationObs {
  readonly rows: readonly HourlyRow[]
  readonly startTime?: string
  readonly endTime?: string
  readonly sourceKind?: string
}

/** Map a forecast grid product code to its corresponding weather metric key when present. */
function metricForGridProduct(product: GridProductCode): MetricKey | undefined {
  switch (product) {
    case 'tem_ots':
    case 'temmax_ots':
    case 'temmin_ots':
      return 'temperature'
    case 'rhu':
      return 'humidity'
    case 'win':
      return 'windSpeed'
    case 'pre_ots':
    case 'pre_ots_12':
      return 'precipitation'
    case 'vis':
      return undefined
  }
}

/** Round a finite numeric reading to one decimal place for compact map/card display. */
function roundMetricValue(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null
  return Math.round(value * 10) / 10
}

/** Merge multi-element grid point forecast series into sorted `GridForecastRow` entries. */
function buildGridForecastRows(
  series: AgriGridPointSeriesResult,
  activeProduct: GridProductCode,
): GridForecastRow[] {
  const tempKey: string = (activeProduct === 'temmax_ots' || activeProduct === 'temmin_ots')
    && (series.series[activeProduct]?.length ?? 0) > 0
    ? activeProduct
    : 'tem_ots'
  const precipKey: string = activeProduct === 'pre_ots_12' && (series.series.pre_ots_12?.length ?? 0) > 0
    ? 'pre_ots_12'
    : 'pre_ots'
  const chartProducts = [
    [tempKey, 'temperature'],
    ['rhu', 'humidity'],
    ['win', 'windSpeed'],
    [precipKey, 'precipitation'],
  ] as const
  const byTime = new Map<string, {
    time: string
    sortMs: number
    temperature: number | null
    humidity: number | null
    windSpeed: number | null
    precipitation: number | null
    soilMoisture: null
  }>()
  for (const [code, metric] of chartProducts) {
    for (const point of series.series[code] ?? []) {
      if (point.value === null || !Number.isFinite(point.value)) continue
      const ms = Date.parse(point.time)
      const key = Number.isFinite(ms) ? String(ms) : point.time
      let entry = byTime.get(key)
      if (entry === undefined) {
        entry = {
          time: point.time,
          sortMs: Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY,
          temperature: null,
          humidity: null,
          windSpeed: null,
          precipitation: null,
          soilMoisture: null,
        }
        byTime.set(key, entry)
      }
      entry[metric] = roundMetricValue(point.value)
    }
  }
  return [...byTime.values()]
    .sort((a, b) => a.sortMs - b.sortMs)
    .map(({ time, temperature, humidity, windSpeed, precipitation, soilMoisture }) => ({
      time,
      temperature,
      humidity,
      windSpeed,
      precipitation,
      soilMoisture,
    }))
}

/** Find a station's hourly observation row matching `targetIso`. */
function matchObservationAtSlot(rows: readonly HourlyRow[], targetIso: string): HourlyRow | undefined {
  const exact = rows.find(row => row.time === targetIso)
  if (exact !== undefined) return exact
  const targetMs = Date.parse(targetIso)
  if (!Number.isFinite(targetMs)) return undefined
  return rows.find(row => Date.parse(row.time) === targetMs)
}

/** Find one forecast element value at or nearest to `targetIso` within `maxDiffMs`. */
function matchSeriesValueAtSlot(
  points: readonly { readonly time: string; readonly value: number | null }[] | undefined,
  targetIso: string,
  maxDiffMs = 21_600_000,
): number | null {
  if (points === undefined || points.length === 0) return null
  const exact = points.find(point => point.time === targetIso)
  if (exact !== undefined) return roundMetricValue(exact.value)
  const targetMs = Date.parse(targetIso)
  if (!Number.isFinite(targetMs)) return null
  let bestVal: number | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (const point of points) {
    if (point.value === null || !Number.isFinite(point.value)) continue
    const ms = Date.parse(point.time)
    if (!Number.isFinite(ms)) continue
    const diff = Math.abs(ms - targetMs)
    if (diff < bestDiff && diff <= maxDiffMs) {
      bestDiff = diff
      bestVal = point.value
    }
  }
  return roundMetricValue(bestVal)
}

/** Merge unique sorted observation timestamps across all cached station series. */
function mergeObservationSlots(obsByStation: Readonly<Record<string, CachedStationObs>>): string[] {
  const byMs = new Map<number, string>()
  const unparsed = new Set<string>()
  for (const entry of Object.values(obsByStation)) {
    for (const row of entry.rows) {
      const ms = Date.parse(row.time)
      if (Number.isFinite(ms)) {
        if (!byMs.has(ms)) byMs.set(ms, row.time)
      } else {
        unparsed.add(row.time)
      }
    }
  }
  return [
    ...[...byMs.entries()].sort((a, b) => a[0] - b[0]).map(([, iso]) => iso),
    ...unparsed,
  ]
}

/** Default selectable forecast grid products shown in the Layers popover (precipitation uses pre_ots only; pre_ots_12 is reserved for >4d queries). */
const FORECAST_EXTRA_GRID_OPTIONS: readonly (readonly [GridProductCode, SceneKey])[] = [
  ['temmax_ots', 'layer.gridTemMax'],
  ['temmin_ots', 'layer.gridTemMin'],
  ['vis', 'layer.gridVis'],
]

const DISPLAY_METRIC_OPTIONS: readonly MetricKey[] = [
  'temperature',
  'humidity',
  'windSpeed',
  'precipitation',
  'soilMoisture',
]

const METRIC_TO_GRID_PRODUCT: Readonly<Partial<Record<MetricKey, GridProductCode>>> = {
  temperature: 'tem_ots',
  humidity: 'rhu',
  windSpeed: 'win',
  precipitation: 'pre_ots',
}

/** Initial regional view, shared by overview actions and untargeted navigation. */
const OVERVIEW = { longitude: 106.61, latitude: 37.42, height: 210_000 } as const

/** Base map imagery options, including the visible providers' attribution. */
interface BaseMapOption {
  readonly id: string
  readonly labelKey: 'baseMap.satellite' | 'baseMap.street' | 'baseMap.dark' | 'baseMap.terrain'
  readonly url: string
  readonly maximumLevel: number
  readonly attribution: string
}

/** Basemaps shared by weather and growth workspaces. */
export const BASE_MAPS: readonly BaseMapOption[] = [
  { id: 'satellite', labelKey: 'baseMap.satellite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maximumLevel: 19, attribution: 'Tiles &copy; Esri' },
  { id: 'street', labelKey: 'baseMap.street', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maximumLevel: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
  { id: 'dark', labelKey: 'baseMap.dark', url: 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', maximumLevel: 20, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>' },
  { id: 'terrain', labelKey: 'baseMap.terrain', url: 'https://a.tile.opentopomap.org/{z}/{x}/{y}.png', maximumLevel: 17, attribution: '&copy; OpenStreetMap contributors, SRTM | Map: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
]

/** Interpret a persisted camera height as the map's approximate vertical ground span. */
function flyTo(map: Leaflet.Map, longitude: number, latitude: number, height: number): void {
  const span = Number.isFinite(height) && height > 0 ? height : OVERVIEW.height
  const metersPerPixel = 156543.03392804097 * Math.cos(latitude * Math.PI / 180)
  const measuredHeight = map.getSize().y
  const viewportHeight = measuredHeight >= 32 ? measuredHeight : 480
  const zoom = Math.max(1, Math.min(20, Math.log2(metersPerPixel * viewportHeight / span)))
  map.flyTo([latitude, longitude], zoom, { duration: 1.5 })
}

/** Resolve one plot polygon center `[lon, lat]` from the parcels dataset, or null. */
function plotCenterFromState(state: WorkspaceState, plotId: string): [number, number] | null {
  const parcels = state.layers.parcels
  if (parcels === undefined) return null
  const match = featureSpecs('parcels', state.datasets[parcels.datasetRef])
    .find(spec => spec.properties?.plot_id === plotId)
  return match === undefined ? null : polygonCentroid(match.ring)
}

/** Reuse station markers, update their labels and styles, and remove stale stations. */
function reconcileStations(
  map: Leaflet.Map,
  leaflet: typeof Leaflet,
  stations: Readonly<Record<string, WorkspaceStation>>,
  visible: boolean,
  highlightIds: readonly string[],
  selectedMetrics: readonly MetricKey[],
  markers: Map<string, Leaflet.CircleMarker>,
  selectStation: (stationId: string) => void,
): void {
  if (!visible) {
    for (const marker of markers.values()) marker.off().unbindTooltip().remove()
    markers.clear()
    return
  }
  const highlighted = new Set(highlightIds)
  for (const station of Object.values(stations)) {
    const highlight = highlighted.has(station.stationId)
    const style = {
      radius: highlight ? 9.5 : 6.5,
      fillColor: STATUS_COLOR[station.status], fillOpacity: 1,
      color: highlight ? '#00d4ff' : '#081731', weight: highlight ? 3.5 : 2,
    }
    const metric = selectedMetrics[0]
    const value = metric === undefined || station.latest === null ? null : station.latest[metric]
    const label = document.createElement('span')
    label.textContent = metric === undefined || station.latest === null
      ? station.stationId
      : `${station.stationId}\n${value === null ? '—' : `${formatMetricValue(metric, value)}${METRIC_UNIT[metric]}`}`
    const existing = markers.get(station.stationId)
    const tooltipClass = highlight && css.stationLabelActive
      ? `${css.stationLabel} ${css.stationLabelActive}`
      : css.stationLabel
    if (existing === undefined) {
      const marker = leaflet.circleMarker([station.latitude, station.longitude], style).addTo(map)
      marker.bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -10], className: tooltipClass })
      marker.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (typeof leaflet.DomEvent?.stopPropagation === 'function' && event !== undefined) {
          leaflet.DomEvent.stopPropagation(event)
        }
        selectStation(station.stationId)
      })
      marker.on('keydown', (event: Leaflet.LeafletKeyboardEvent) => {
        if (event.originalEvent.key !== 'Enter' && event.originalEvent.key !== ' ') return
        event.originalEvent.preventDefault()
        event.originalEvent.stopPropagation()
        selectStation(station.stationId)
      })
      markers.set(station.stationId, marker)
    } else {
      existing.setLatLng([station.latitude, station.longitude]).setStyle(style).setRadius(style.radius)
      existing.setTooltipContent(label)
      const tooltipEl = existing.getTooltip()?.getElement()
      if (tooltipEl !== undefined && css.stationLabelActive !== undefined) {
        tooltipEl.classList.toggle(css.stationLabelActive, highlight)
      }
    }
    const element = markers.get(station.stationId)?.getElement()
    element?.setAttribute('tabindex', '0')
    element?.setAttribute('role', 'button')
    element?.setAttribute('aria-label', `${station.stationName} ${label.textContent}`)
    element?.setAttribute('aria-pressed', String(highlight))
  }
  for (const [id, marker] of markers) {
    if (stations[id] !== undefined) continue
    marker.off().unbindTooltip().remove()
    markers.delete(id)
  }
}

/**
 * Resolve the index in `validTimes` closest to `targetIso` so 1h, 3h, 6h, and 12h
 * grid elements stay chronologically aligned when switching products or overlaying wind.
 */
function nearestValidTimeIndex(
  validTimes: readonly string[],
  targetIso: string | undefined,
  fallbackIndex = 0,
): number {
  if (validTimes.length === 0) return 0
  if (targetIso !== undefined) {
    const exact = validTimes.indexOf(targetIso)
    if (exact >= 0) return exact
    const targetMs = Date.parse(targetIso)
    if (Number.isFinite(targetMs)) {
      let bestIndex = 0
      let bestDiff = Number.POSITIVE_INFINITY
      for (let i = 0; i < validTimes.length; i += 1) {
        const ms = Date.parse(validTimes[i] ?? '')
        if (!Number.isFinite(ms)) continue
        const diff = Math.abs(ms - targetMs)
        if (diff < bestDiff) {
          bestDiff = diff
          bestIndex = i
        }
      }
      if (Number.isFinite(bestDiff)) return bestIndex
    }
  }
  return Math.max(0, Math.min(validTimes.length - 1, Math.trunc(fallbackIndex)))
}

/** Check whether two ordered valid-time arrays are identical. */
function sameSlotSequence(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

/**
 * Render catalog objects, custom plot themes, weather grids, risk layers, and a shared timeline.
 * Owns an isolated {@link SceneStore} whenever no external session controller is supplied.
 * @param props - Map services, selection callbacks, optional plot/layer overrides, and HUD slots.
 * @returns A unified map with optional docked charts, bottom sheet, and timeline.
 */
export function AgriMap(props: AgriMapProps): ReactNode {
  const { controller: externalController } = props
  const [ownedController, setOwnedController] = useState<SceneStore | null>(null)
  useEffect(() => {
    if (externalController !== undefined) {
      setOwnedController(null)
      return
    }
    const instance = new SceneStore()
    setOwnedController(instance)
    return () => { instance.dispose() }
  }, [externalController])
  const activeController = externalController ?? ownedController
  if (activeController === null) return null
  return <AgriMapCanvas {...props} controller={activeController} />
}

interface AgriMapCanvasProps extends Omit<AgriMapProps, 'controller'> {
  readonly controller: SceneStore
}

function AgriMapCanvas({
  controller,
  t,
  sendPrompt,
  fetchCatalog,
  fetchStationObservations,
  fetchWeatherWarnings,
  listForecastGrids,
  fetchGridOverlay,
  fetchGridSlice,
  fetchGridPointSeries,
  evaluateRisk,
  timelineMode,
  onTimelineModeChange,
  onActiveTimeChange,
  analysisWindow,
  showChartDock = true,
  metric,
  visibleStationIds,
  highlightedStationIds,
  onStationSelect,
  onPlotSelect,
  hoveredPlotId = null,
  onPlotHover,
  highlightedPlotIds = null,
  hideTimeline = false,
  onMetricChange,
  plotStyleResolver,
  fitParcelsOnLoad = false,
  focusPlotIds,
  clusterBadges,
  onClusterSelect,
  layerCapabilities,
  showInfoCards = true,
  topLeftOverlay,
  topCenterOverlay,
  topRightActions,
  bottomClearance = false,
  showWarningsLayerToggle = true,
  legendOverlay,
  timelineOverride,
  bottomSheetOverlay,
  hideLegendRow = false,
  variant = 'default',
}: AgriMapCanvasProps): ReactNode {
  const capBaseMap = layerCapabilities?.baseMap !== false
  const capMetrics = layerCapabilities?.metrics !== false
  const capStations = layerCapabilities?.stations !== false
  const capParcels = layerCapabilities?.parcels !== false
  const capGrid = layerCapabilities?.grid !== false
  const capWind = layerCapabilities?.windField !== false
  const capRisk = layerCapabilities?.risk !== false
  const capWarnings = showWarningsLayerToggle && layerCapabilities?.warnings !== false
  const containerRef = useRef<HTMLDivElement>(null)
  const mapWrapperRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const sheetDragCleanupRef = useRef<(() => void) | null>(null)
  const layersWrapRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Leaflet.Map | null>(null)
  const leafletRef = useRef<typeof Leaflet | null>(null)
  const markersRef = useRef(new Map<string, Leaflet.CircleMarker>())
  const layersRef = useRef<LayerRegistry>(new Map())
  const renderedLayersRef = useRef(new Map<string, {
    readonly dataset: unknown
    readonly visible: boolean
    readonly selectedPlotId: string | null
    readonly riskLayer: RiskLayerState | null
    readonly plotStyleResolver: PlotStyleResolver | undefined
  }>())
  const plotStyleResolverRef = useRef(plotStyleResolver)
  plotStyleResolverRef.current = plotStyleResolver
  const onPlotHoverRef = useRef(onPlotHover)
  onPlotHoverRef.current = onPlotHover
  const highlightedPlotSet = useMemo<ReadonlySet<string> | null>(
    () => (highlightedPlotIds !== null && highlightedPlotIds.length > 0 ? new Set(highlightedPlotIds) : null),
    [highlightedPlotIds],
  )
  const hoveredPlotIdRef = useRef<string | null>(hoveredPlotId)
  hoveredPlotIdRef.current = hoveredPlotId
  const highlightedPlotSetRef = useRef<ReadonlySet<string> | null>(highlightedPlotSet)
  highlightedPlotSetRef.current = highlightedPlotSet
  const capStationsRef = useRef(capStations)
  capStationsRef.current = capStations
  const fitParcelsOnLoadRef = useRef(fitParcelsOnLoad)
  fitParcelsOnLoadRef.current = fitParcelsOnLoad
  const initialParcelsFitRef = useRef(false)
  const initialBoundaryFitRef = useRef(false)
  const parcelBoundsRef = useRef<Leaflet.LatLngBounds | null>(null)
  const wuzhongBoundsRef = useRef<Leaflet.LatLngBounds | null>(null)
  const imageOverlayRef = useRef<Leaflet.ImageOverlay | null>(null)
  const gridRendererRef = useRef<GridCanvasRenderer | null>(null)
  const windRendererRef = useRef<WindFieldCanvasRenderer | null>(null)
  const wuzhongBoundaryLayerRef = useRef<Leaflet.GeoJSON | null>(null)
  const ningxiaBoundaryLayerRef = useRef<Leaflet.GeoJSON | null>(null)
  const clickedCellRectRef = useRef<Leaflet.Rectangle | null>(null)
  const fetchGridPointSeriesRef = useRef(fetchGridPointSeries)
  fetchGridPointSeriesRef.current = fetchGridPointSeries
  const gridClickReqRef = useRef(0)
  const pendingFlyRef = useRef<{ readonly longitude: number; readonly latitude: number; readonly height: number } | null>(null)
  const pendingPlotFlyRef = useRef<{ readonly plotId: string; readonly height: number } | null>(null)
  const stationObsReqRef = useRef(0)
  const stationFcstReqRef = useRef(0)
  const loadedGridSliceRef = useRef<{ readonly gridId: string; readonly validTime: string } | null>(null)
  const stationFcstInFlightRef = useRef(new Set<string>())
  const lastGridPointClickRef = useRef<{ readonly label: string; readonly series: AgriGridPointSeriesResult } | null>(null)
  const [leafletAvailable] = useState(() => leafletGlobal() !== null)
  const [baseMap, setBaseMap] = useState<string>('satellite')
  const [wuzhongBoundaryVisible, setWuzhongBoundaryVisible] = useState(true)
  const [ningxiaBoundaryVisible, setNingxiaBoundaryVisible] = useState(false)
  const [layersMenuOpen, setLayersMenuOpen] = useState(false)
  const [stationObsMap, setStationObsMap] = useState<Readonly<Record<string, CachedStationObs>>>({})
  const stationObsMapRef = useRef(stationObsMap)
  stationObsMapRef.current = stationObsMap
  const [stationFcstMap, setStationFcstMap] = useState<Readonly<Record<string, AgriGridPointSeriesResult>>>({})
  const stationFcstMapRef = useRef(stationFcstMap)
  stationFcstMapRef.current = stationFcstMap
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null)
  const [dismissedStationId, setDismissedStationId] = useState<string | null>(null)
  const [localPlot, setLocalPlot] = useState<Readonly<Record<string, unknown>> | null>(null)
  const [dismissedPlotId, setDismissedPlotId] = useState<string | null>(null)
  const [plotSearch, setPlotSearch] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisState>('idle')
  const [mapError, setMapError] = useState<SceneKey | null>(null)
  const [snapshot, setSnapshot] = useState<WorkspaceState>(() => controller.state.getSnapshot())
  const [boundaries, setBoundaries] = useState<{
    readonly ningxia: ParsedBoundary | null
    readonly wuzhong: ParsedBoundary | null
  }>({ ningxia: null, wuzhong: null })
  const [observationGrids, setObservationGrids] = useState<readonly AgriForecastGridItem[]>([])
  const [gridSlice, setGridSlice] = useState<AgriGridSliceResult | null>(null)
  const [windSlice, setWindSlice] = useState<AgriGridSliceResult | null>(null)
  const [gridFilterRange, setGridFilterRange] = useState<readonly [number, number] | null>(null)
  const [sheetHeightPx, setSheetHeightPx] = useState<number | null>(null)

  const clearClickedCell = useCallback((): void => {
    if (clickedCellRectRef.current !== null) {
      clickedCellRectRef.current.remove()
      clickedCellRectRef.current = null
    }
  }, [])

  // Close Layers popover on outside click or Escape key.
  useEffect(() => {
    if (!layersMenuOpen) return
    const onPointerDown = (event: MouseEvent): void => {
      if (layersWrapRef.current !== null && !layersWrapRef.current.contains(event.target as Node)) {
        setLayersMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setLayersMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [layersMenuOpen])

  const safeFlyTo = (map: Leaflet.Map, longitude: number, latitude: number, height: number): void => {
    flyTo(map, longitude, latitude, height)
    if (map.getSize().y < 32) {
      pendingFlyRef.current = { longitude, latitude, height }
    } else {
      pendingFlyRef.current = null
    }
  }

  const selectPlot = (properties: Readonly<Record<string, unknown>>): void => {
    if (typeof properties.plot_id !== 'string') return
    onPlotSelect?.(properties.plot_id)
    if (typeof properties.primary_station_id !== 'string') return
    clearClickedCell()
    setAnalysis('idle')
    if (controller.state.getSnapshot().warningsVisible) controller.setWarningsVisible(false)
    void controller.selectPlot(properties.plot_id, properties.primary_station_id).then((accepted) => {
      if (!accepted) return
      setSelectedStationId(null)
      setDismissedPlotId(null)
      setLocalPlot(properties)
    })
  }

  const openStationForecastChart = useCallback((
    station: WorkspaceStation,
    productOverride?: GridProductCode,
  ): void => {
    if (fetchGridPointSeries === undefined) return
    const product = productOverride ?? canonicalGridProductCode(controller.state.getSnapshot().gridOverlay.productCode)
    const activeMetric = metricForGridProduct(product)
    const initialMetrics = activeMetric === undefined ? undefined : [activeMetric]
    const cached = stationFcstMapRef.current[station.stationId]
    if (cached !== undefined) {
      const rows = buildGridForecastRows(cached, product)
      controller.openGridPointChart(
        station.stationId,
        rows,
        cached.issueTime,
        rows[0]?.time,
        rows[rows.length - 1]?.time,
        initialMetrics,
      )
      return
    }
    setMapError(prev => (prev === 'grid.loadFailed' ? null : prev))
    const reqId = ++stationFcstReqRef.current
    void fetchGridPointSeries(station.longitude, station.latitude).then((series) => {
      setStationFcstMap(prev => ({ ...prev, [station.stationId]: series }))
      if (stationFcstReqRef.current !== reqId) return
      const rows = buildGridForecastRows(series, product)
      controller.openGridPointChart(
        station.stationId,
        rows,
        series.issueTime,
        rows[0]?.time,
        rows[rows.length - 1]?.time,
        initialMetrics,
      )
    }).catch(() => {
      if (stationFcstReqRef.current === reqId) setMapError('grid.loadFailed')
    })
  }, [controller, fetchGridPointSeries])

  const openStationObsChart = useCallback((station: WorkspaceStation): void => {
    const cached = stationObsMapRef.current[station.stationId]
    if (cached !== undefined) {
      controller.openLocalStationChart(
        station.stationId,
        cached.rows,
        cached.startTime,
        cached.endTime,
        cached.sourceKind,
      )
      return
    }
    if (fetchStationObservations === undefined || station.latest === null) {
      if (station.latest === null) return
      const existing = controller.state.getSnapshot().datasets[`weather:${station.stationId}:24h`]
      if (Array.isArray(existing) && existing.length > 1) {
        controller.openLocalStationChart(station.stationId, existing as HourlyRow[])
        return
      }
      controller.openLocalStationChart(station.stationId, [])
      return
    }
    setMapError(prev => (prev === 'panel.obsLoadFailed' ? null : prev))
    const reqId = ++stationObsReqRef.current
    void fetchStationObservations(station.stationId, STATION_OBS_WINDOW_HOURS).then((obs) => {
      const rows: HourlyRow[] = obs.rows
        .filter(row => row.quality === 'normal')
        .map(row => ({
          time: row.time,
          temperature: row.temperature,
          humidity: row.humidity,
          windSpeed: row.windSpeed,
          precipitation: row.precipitation,
          soilMoisture: row.soilMoisture,
        }))
      const entry: CachedStationObs = {
        rows,
        ...(obs.startTime === null ? {} : { startTime: obs.startTime }),
        ...(obs.endTime === null ? {} : { endTime: obs.endTime }),
        sourceKind: obs.sourceKind,
      }
      setStationObsMap(prev => ({ ...prev, [station.stationId]: entry }))
      if (stationObsReqRef.current !== reqId) return
      controller.openLocalStationChart(
        station.stationId,
        rows,
        entry.startTime,
        entry.endTime,
        entry.sourceKind,
      )
    }).catch(() => {
      if (stationObsReqRef.current !== reqId) return
      setMapError('panel.obsLoadFailed')
      const existing = controller.state.getSnapshot().datasets[`weather:${station.stationId}:24h`]
      if (Array.isArray(existing) && existing.length > 1) {
        controller.openLocalStationChart(station.stationId, existing as HourlyRow[])
        return
      }
      controller.openLocalStationChart(station.stationId, [])
    })
  }, [controller, fetchStationObservations])

  const selectStation = (stationId: string): void => {
    const current = controller.state.getSnapshot()
    const station = current.stations[stationId]
    if (station === undefined) return
    onStationSelect?.(stationId)
    const inForecastMode = current.timeline.slots.length > 0
      && current.timeline.activeIndex >= current.timeline.pivotIndex
    if (current.warningsVisible) controller.setWarningsVisible(false)
    clearClickedCell()
    setAnalysis('idle')
    setLocalPlot(null)
    setDismissedStationId(null)
    setSelectedStationId(stationId)
    if (bottomSheetOverlay !== undefined) {
      void controller.selectStation(stationId)
      return
    }
    if (inForecastMode && fetchGridPointSeries !== undefined) {
      void controller.selectStation(stationId).then((accepted) => {
        if (!accepted) return
        openStationForecastChart(station)
      })
      return
    }
    setMapError(prev => (prev === 'panel.obsLoadFailed' ? null : prev))
    const cached = stationObsMapRef.current[stationId]
    const reqId = ++stationObsReqRef.current
    const obsPromise: Promise<{ readonly ok: true; readonly entry: CachedStationObs | null } | { readonly ok: false }> =
      cached !== undefined
        ? Promise.resolve({ ok: true as const, entry: cached })
        : fetchStationObservations !== undefined && station.latest !== null
          ? fetchStationObservations(stationId, STATION_OBS_WINDOW_HOURS)
            .then((obs) => {
              const rows: HourlyRow[] = obs.rows
                .filter(row => row.quality === 'normal')
                .map(row => ({
                  time: row.time,
                  temperature: row.temperature,
                  humidity: row.humidity,
                  windSpeed: row.windSpeed,
                  precipitation: row.precipitation,
                  soilMoisture: row.soilMoisture,
                }))
              const entry: CachedStationObs = {
                rows,
                ...(obs.startTime === null ? {} : { startTime: obs.startTime }),
                ...(obs.endTime === null ? {} : { endTime: obs.endTime }),
                sourceKind: obs.sourceKind,
              }
              setStationObsMap(prev => ({ ...prev, [stationId]: entry }))
              return { ok: true as const, entry }
            })
            .catch(() => ({ ok: false as const }))
          : Promise.resolve({ ok: true as const, entry: null })
    void Promise.all([controller.selectStation(stationId), obsPromise]).then(([accepted, obsOutcome]) => {
      if (!accepted || stationObsReqRef.current !== reqId) return
      if (!obsOutcome.ok) setMapError('panel.obsLoadFailed')
      const entry = obsOutcome.ok ? obsOutcome.entry : null
      if (entry !== null) {
        controller.openLocalStationChart(
          stationId,
          entry.rows,
          entry.startTime,
          entry.endTime,
          entry.sourceKind,
        )
        return
      }
      if (station.latest === null) return
      const existing = controller.state.getSnapshot().datasets[`weather:${stationId}:24h`]
      if (Array.isArray(existing) && existing.length > 1) {
        controller.openLocalStationChart(stationId, existing as HourlyRow[])
        return
      }
      controller.openLocalStationChart(stationId, [])
    })
  }

  const selectPlotRef = useRef(selectPlot)
  selectPlotRef.current = selectPlot
  const selectStationRef = useRef(selectStation)
  selectStationRef.current = selectStation

  const handleTimelineScrub = useCallback((index: number): void => {
    controller.setTimelineIndex(index)
    onTimelineModeChange?.(controller.state.getSnapshot().timeline.mode)
  }, [controller, onTimelineModeChange])

  const handleTimelineTogglePlay = useCallback((playing: boolean): void => {
    controller.setTimelinePlaying(playing)
  }, [controller])

  const handleTimelineModeSwitch = useCallback((mode: 'observation' | 'forecast'): void => {
    onTimelineModeChange?.(mode)
    controller.setTimelinePlaying(false)
    const current = controller.state.getSnapshot()
    const { slots, pivotIndex } = current.timeline
    const activeChartStationId = current.activeChart?.stationId !== undefined
      && current.stations[current.activeChart.stationId] !== undefined
      ? current.activeChart.stationId
      : selectedStationId !== null && current.stations[selectedStationId] !== undefined
        ? selectedStationId
        : undefined
    if (mode === 'forecast') {
      const nextIndex = nextForecastTimeIndex(slots.slice(pivotIndex), Date.now())
      if (nextIndex < 0) {
        setMapError('grid.forecastUnavailable')
        return
      }
      setMapError(null)
      controller.setTimelineIndex(pivotIndex + nextIndex)
      controller.setGridOverlay({ visible: true })
      if (current.activePanel !== null && activeChartStationId !== undefined) {
        const station = current.stations[activeChartStationId]
        if (station !== undefined) openStationForecastChart(station)
      }
      return
    }
    const observationSlots = observationTimelineSlots(slots.slice(0, pivotIndex), Date.now())
    controller.setTimelineSlots(
      [...observationSlots, ...slots.slice(pivotIndex)], 'observation', observationSlots.length, observationSlots.length - 1,
    )
    setMapError(null)
    controller.setGridOverlay({ visible: false, windFieldVisible: false, overlayUrl: null, validTime: null })
    clearClickedCell()
    lastGridPointClickRef.current = null
    if (current.activePanel !== null) {
      if (activeChartStationId !== undefined) {
        const station = current.stations[activeChartStationId]
        if (station !== undefined) openStationObsChart(station)
      } else if (current.activeChart?.kind === 'grid_forecast') {
        controller.closePanel()
      }
    }
  }, [clearClickedCell, controller, onTimelineModeChange, openStationForecastChart, openStationObsChart, selectedStationId])

  // Auto-load default automatic stations, plot outlines, active warnings, 24h station observations, and timeline slots on mount.
  useEffect(() => {
    let cancelled = false
    setStationObsMap({})
    const catalogPromise: Promise<AgriCatalogData | null> =
      fetchCatalog !== undefined
        ? fetchCatalog()
          .then((catalog) => {
            if (cancelled) return null
            const mapped: WorkspaceStation[] = catalog.stations.map(st => (
              st.latest === null
                ? {
                    stationId: st.stationId,
                    stationName: st.stationName,
                    longitude: st.longitude,
                    latitude: st.latitude,
                    snapshotTime: st.snapshotTime,
                    ...(st.deviceStatus === null ? {} : { deviceStatus: st.deviceStatus }),
                    status: st.status === 'offline' ? 'offline' : 'no_data',
                    observedAt: null,
                    latest: null,
                  }
                : {
                    stationId: st.stationId,
                    stationName: st.stationName,
                    longitude: st.longitude,
                    latitude: st.latitude,
                    snapshotTime: st.snapshotTime,
                    ...(st.deviceStatus === null ? {} : { deviceStatus: st.deviceStatus }),
                    status: st.status === 'danger' ? 'danger' : st.status === 'warning' ? 'warning' : 'normal',
                    observedAt: st.observedAt ?? st.snapshotTime,
                    latest: {
                      temperature: st.latest.temperature,
                      humidity: st.latest.humidity,
                      windSpeed: st.latest.windSpeed,
                      precipitation: st.latest.precipitation,
                      soilMoisture: st.latest.soilMoisture,
                    },
                  }
            ))
            controller.hydrateDefaultCatalog(mapped, catalog.plotsGeoJson)
            return catalog
          })
          .catch(() => null)
        : Promise.resolve(null)

    if (fetchWeatherWarnings !== undefined) {
      void fetchWeatherWarnings().then((res) => {
        if (!cancelled) {
          controller.setWarnings(res.warnings.map(item => ({
            warningId: item.warningId,
            hazardType: item.hazardType,
            severity: item.severity,
            areaName: item.areaName,
            headline: item.headline,
            content: item.content,
            issuedAt: item.issuedAt,
            expiresAt: item.expiresAt,
            isMock: item.isMock,
          })))
        }
      }).catch(() => { /* ignore optional warning badge failure */ })
    }

    const obsSlotsPromise: Promise<string[]> =
      fetchCatalog !== undefined && fetchStationObservations !== undefined
        ? catalogPromise.then(async (catalog) => {
          if (cancelled || catalog === null) return []
          const reporting = catalog.stations.filter(s => s.latest !== null)
          if (reporting.length === 0) return []
          const settled = await Promise.allSettled(
            reporting.map(async (st) => {
              const obs = await fetchStationObservations(st.stationId, STATION_OBS_WINDOW_HOURS)
              const rows: HourlyRow[] = obs.rows
                .filter(row => row.quality === 'normal')
                .map(row => ({
                  time: row.time,
                  temperature: row.temperature,
                  humidity: row.humidity,
                  windSpeed: row.windSpeed,
                  precipitation: row.precipitation,
                  soilMoisture: row.soilMoisture,
                }))
              const entry: CachedStationObs = {
                rows,
                ...(obs.startTime === null ? {} : { startTime: obs.startTime }),
                ...(obs.endTime === null ? {} : { endTime: obs.endTime }),
                sourceKind: obs.sourceKind,
              }
              return [st.stationId, entry] as const
            }),
          )
          if (cancelled) return []
          const nextObs: Record<string, CachedStationObs> = {}
          for (const item of settled) {
            if (item.status === 'fulfilled') {
              const [stationId, entry] = item.value
              nextObs[stationId] = entry
            }
          }
          if (Object.keys(nextObs).length > 0) {
            setStationObsMap(prev => ({ ...prev, ...nextObs }))
          }
          return mergeObservationSlots(nextObs)
        }).catch(() => [])
        : Promise.resolve([])

    const gridsPromise: Promise<{ readonly ok: true; readonly slots: readonly string[]; readonly observationSlots?: readonly string[] } | { readonly ok: false }> =
      listForecastGrids !== undefined
        ? Promise.all([listForecastGrids('tem_ots'), listForecastGrids('tem_obs').catch(() => [])])
          .then(([grids, observations]) => ({ ok: true as const, slots: grids[0]?.validTimes ?? [], observationSlots: observations.filter(grid => grid.productCode === 'tem_obs').flatMap(grid => grid.validTimes).sort((a, b) => Date.parse(a) - Date.parse(b)) }))
          .catch(() => ({ ok: false as const }))
        : Promise.resolve({ ok: true as const, slots: [] })

    if (listForecastGrids !== undefined || (fetchCatalog !== undefined && fetchStationObservations !== undefined)) {
      void Promise.all([obsSlotsPromise, gridsPromise]).then(([obsSlots, gridOutcome]) => {
        if (cancelled) return
        if (gridOutcome.ok && (gridOutcome.observationSlots?.length ?? 0) > 0) obsSlots = [...(gridOutcome.observationSlots ?? obsSlots)]
        const fcstSlots = gridOutcome.ok ? gridOutcome.slots : []
        const observationSlots = observationTimelineSlots(obsSlots, Date.now())
        controller.setTimelineSlots(
          [...observationSlots, ...fcstSlots], 'observation', observationSlots.length, observationSlots.length - 1,
        )
        if (!gridOutcome.ok) setMapError('grid.loadFailed')
      })
    }
    return () => { cancelled = true }
  }, [controller, fetchCatalog, fetchStationObservations, fetchWeatherWarnings, listForecastGrids])

  useEffect(() => {
    if (timelineMode === undefined || snapshot.timeline.slots.length === 0) return
    const timeline = controller.state.getSnapshot().timeline
    if (timelineMode === 'observation') {
      setMapError(current => current === 'grid.forecastUnavailable' ? null : current)
    }
    if (timeline.mode === timelineMode) return
    if (timelineMode === 'forecast' && timeline.pivotIndex < timeline.slots.length) {
      const next = nextForecastTimeIndex(timeline.slots.slice(timeline.pivotIndex), Date.now())
      if (next < 0) setMapError('grid.forecastUnavailable')
      else {
        setMapError(null)
        controller.setTimelineIndex(timeline.pivotIndex + next)
      }
    } else if (timelineMode === 'forecast') {
      setMapError('grid.forecastUnavailable')
    } else if (timelineMode === 'observation' && timeline.pivotIndex > 0) {
      controller.setTimelineIndex(timeline.pivotIndex - 1)
    }
  }, [controller, timelineMode, snapshot.timeline.slots, snapshot.timeline.pivotIndex])

  // Load Ningxia province and Wuzhong city GeoJSON boundaries for grid clipping & outline.
  useEffect(() => {
    if (typeof fetch !== 'function') return
    let cancelled = false
    const loadBoundary = async (url: string): Promise<ParsedBoundary | null> => {
      try {
        const res = await fetch(url)
        if (!res.ok) return null
        return parseBoundaryGeoJson(await res.json())
      } catch {
        return null
      }
    }
    void Promise.all([loadBoundary('./geo/nxhzzzq.json'), loadBoundary('./geo/wuzhong.json')]).then(([ningxia, wuzhong]) => {
      if (!cancelled) setBoundaries({ ningxia, wuzhong })
    })
    return () => { cancelled = true }
  }, [])

  const activeBoundary = snapshot.gridOverlay.clipRegion === 'wuzhong' ? boundaries.wuzhong : boundaries.ningxia
  const activeGridProduct = canonicalGridProductCode(snapshot.gridOverlay.productCode)
  const activeTimelineSlot = snapshot.timeline.slots[snapshot.timeline.activeIndex]
  const isObsTimelineSlot = snapshot.timeline.slots.length > 0
    && snapshot.timeline.activeIndex < snapshot.timeline.pivotIndex
  const isForecastMode = snapshot.timeline.slots.length > 0
    && snapshot.timeline.activeIndex >= snapshot.timeline.pivotIndex

  const gridVisible = snapshot.gridOverlay.visible && (timelineMode !== 'forecast' || isForecastMode)
  const windVisible = snapshot.gridOverlay.windFieldVisible && (timelineMode !== 'forecast' || isForecastMode)

  // Observation files each carry one real valid time and use separate product identifiers.
  useEffect(() => {
    if (!isObsTimelineSlot || listForecastGrids === undefined) return
    if (!gridVisible) return
    if (!['tem_ots', 'pre_ots', 'rhu', 'win'].includes(activeGridProduct)) {
      controller.setGridOverlay({ productCode: 'tem_ots', validTime: null, overlayUrl: null })
      return
    }
    let cancelled = false
    const element = normalizeGridElement(activeGridProduct)
    const product = `${element === 'vis' ? 'tem' : element}_obs`
    setGridSlice(null)
    setObservationGrids([])
    void listForecastGrids(product).then(result => {
      if (cancelled) return
      const grids = result.filter(grid => grid.productCode === product)
      setObservationGrids(grids)
      const current = controller.state.getSnapshot().timeline
      const previous = current.slots[current.activeIndex]
      const times = observationTimelineSlots(grids.flatMap(grid => grid.validTimes), Date.now(), previous)
      if (!sameSlotSequence(current.slots.slice(0, current.pivotIndex), times)) {
        const index = previous === undefined ? -1 : times.findIndex(time => Date.parse(time) === Date.parse(previous))
        controller.setTimelineSlots([...times, ...current.slots.slice(current.pivotIndex)], 'observation', times.length, index >= 0 ? index : times.length - 1)
      }
    }).catch(() => { if (!cancelled) setMapError('grid.observationUnavailable') })
    return () => { cancelled = true }
  }, [activeGridProduct, controller, isObsTimelineSlot, listForecastGrids, gridVisible])

  useEffect(() => {
    if (!isObsTimelineSlot || !gridVisible || fetchGridSlice === undefined) return
    let cancelled = false
    setGridSlice(null)
    controller.setGridOverlay({ overlayUrl: null, validTime: null })
    const product = `${normalizeGridElement(activeGridProduct)}_obs`
    const target = observationGrids.find(grid => grid.productCode === product
      && activeTimelineSlot !== undefined
      && grid.validTimes.some(time => Date.parse(time) === Date.parse(activeTimelineSlot)))
    if (target === undefined || activeTimelineSlot === undefined) {
      setMapError('grid.observationUnavailable')
      return
    }
    void fetchGridSlice(target.gridId, activeTimelineSlot, 0).then(slice => {
      if (cancelled) return
      setGridSlice(slice)
      setMapError(previous => previous === 'grid.observationUnavailable' ? null : previous)
      controller.setGridOverlay({ gridId: slice.gridId, validTime: slice.validTime })
    }).catch(() => { if (!cancelled) setMapError('grid.observationUnavailable') })
    return () => { cancelled = true }
  }, [activeGridProduct, activeTimelineSlot, controller, fetchGridSlice, isObsTimelineSlot, observationGrids, gridVisible])

  // Reset discrete legend filter, stale slice, and cell highlight whenever the grid element changes,
  // and align any open forecast chart with the newly selected element.
  useEffect(() => {
    setGridFilterRange(null)
    setMapError(previous => previous === 'grid.observationUnavailable' ? null : previous)
    setGridSlice(null)
    loadedGridSliceRef.current = null
    clearClickedCell()
    const current = controller.state.getSnapshot()
    if (current.activePanel === null || current.activeChart?.kind !== 'grid_forecast') return
    const targetId = current.activeChart.stationId
    const activeMetric = metricForGridProduct(activeGridProduct)
    const initialMetrics = activeMetric === undefined ? undefined : [activeMetric]
    if (targetId !== undefined && stationFcstMapRef.current[targetId] !== undefined) {
      const series = stationFcstMapRef.current[targetId]
      const rows = buildGridForecastRows(series, activeGridProduct)
      controller.openGridPointChart(
        targetId,
        rows,
        series.issueTime,
        rows[0]?.time,
        rows[rows.length - 1]?.time,
        initialMetrics,
      )
    } else if (lastGridPointClickRef.current !== null && lastGridPointClickRef.current.label === targetId) {
      const { label, series } = lastGridPointClickRef.current
      const rows = buildGridForecastRows(series, activeGridProduct)
      controller.openGridPointChart(
        label,
        rows,
        series.issueTime,
        rows[0]?.time,
        rows[rows.length - 1]?.time,
        initialMetrics,
      )
    }
  }, [activeGridProduct, clearClickedCell, controller])

  // Prefetch per-station coordinate forecast series once when entering forecast mode so station markers and cards sync with the timeline.
  useEffect(() => {
    if (!isForecastMode || fetchGridPointSeries === undefined) return
    const missing = Object.values(snapshot.stations).filter(
      st => stationFcstMapRef.current[st.stationId] === undefined && !stationFcstInFlightRef.current.has(st.stationId),
    )
    if (missing.length === 0) return
    let cancelled = false
    for (const st of missing) stationFcstInFlightRef.current.add(st.stationId)
    void Promise.allSettled(
      missing.map(async (st) => {
        const series = await fetchGridPointSeries(st.longitude, st.latitude)
        return [st.stationId, series] as const
      }),
    ).then((results) => {
      for (const st of missing) stationFcstInFlightRef.current.delete(st.stationId)
      if (cancelled) return
      const next: Record<string, AgriGridPointSeriesResult> = {}
      for (const item of results) {
        if (item.status === 'fulfilled') {
          const [stationId, series] = item.value
          next[stationId] = series
        }
      }
      if (Object.keys(next).length > 0) {
        setStationFcstMap(prev => ({ ...prev, ...next }))
      }
    })
    return () => { cancelled = true }
  }, [fetchGridPointSeries, isForecastMode, snapshot.stations])

  // Project station readings onto the active timeline timestamp (hourly observations in obs mode, grid point forecasts in forecast mode).
  const displayStations = useMemo<Readonly<Record<string, WorkspaceStation>>>(() => {
    if (timelineMode === 'forecast' && !isForecastMode) {
      const unavailable: Record<string, WorkspaceStation> = {}
      for (const [id, station] of Object.entries(snapshot.stations)) {
        unavailable[id] = { ...station, status: 'no_data', observedAt: null, latest: null }
      }
      return unavailable
    }
    if (activeTimelineSlot === undefined) return snapshot.stations
    const next: Record<string, WorkspaceStation> = {}
    let changed = false
    for (const [id, st] of Object.entries(snapshot.stations)) {
      if (st.latest === null) {
        next[id] = st
        continue
      }
      if (isObsTimelineSlot) {
        const cached = stationObsMap[id]
        if (cached === undefined && Date.parse(st.observedAt) === Date.parse(activeTimelineSlot)) {
          next[id] = st
          continue
        }
        const row = cached === undefined ? undefined : matchObservationAtSlot(cached.rows, activeTimelineSlot)
        changed = true
        next[id] = row !== undefined
          ? {
            ...st,
            observedAt: row.time,
            latest: {
              temperature: roundMetricValue(row.temperature),
              humidity: roundMetricValue(row.humidity),
              windSpeed: roundMetricValue(row.windSpeed),
              precipitation: roundMetricValue(row.precipitation),
              soilMoisture: roundMetricValue(row.soilMoisture),
            },
          }
          : {
            ...st,
            observedAt: null,
            status: 'no_data',
            latest: null,
          }
        continue
      }
      if (isForecastMode) {
        const fcst = stationFcstMap[id]
        if (fcst === undefined) {
          next[id] = st
          continue
        }
        const tempKey: string = (activeGridProduct === 'temmax_ots' || activeGridProduct === 'temmin_ots')
          && (fcst.series[activeGridProduct]?.length ?? 0) > 0
          ? activeGridProduct
          : 'tem_ots'
        const precipKey: string = activeGridProduct === 'pre_ots_12' && (fcst.series.pre_ots_12?.length ?? 0) > 0
          ? 'pre_ots_12'
          : 'pre_ots'
        changed = true
        next[id] = {
          ...st,
          observedAt: activeTimelineSlot,
          latest: {
            temperature: matchSeriesValueAtSlot(fcst.series[tempKey], activeTimelineSlot),
            humidity: matchSeriesValueAtSlot(fcst.series.rhu, activeTimelineSlot),
            windSpeed: matchSeriesValueAtSlot(fcst.series.win, activeTimelineSlot),
            precipitation: matchSeriesValueAtSlot(fcst.series[precipKey], activeTimelineSlot),
            soilMoisture: null,
          },
        }
        continue
      }
      next[id] = st
    }
    return changed ? next : snapshot.stations
  }, [activeGridProduct, activeTimelineSlot, isForecastMode, isObsTimelineSlot, snapshot.stations, stationFcstMap, stationObsMap, timelineMode])

  const displayStationMetrics = useMemo<readonly MetricKey[]>(() => {
    if (metric !== undefined) return [metric]
    if (isForecastMode) {
      const gridMetric = metricForGridProduct(activeGridProduct)
      if (gridMetric !== undefined) return [gridMetric]
    }
    return snapshot.selectedMetrics
  }, [activeGridProduct, isForecastMode, metric, snapshot.selectedMetrics])

  const renderedStations = useMemo(() => visibleStationIds === undefined ? displayStations : Object.fromEntries(
    visibleStationIds.flatMap(id => displayStations[id] === undefined ? [] : [[id, displayStations[id]]]),
  ), [displayStations, visibleStationIds])
  const displayStationsRef = useRef(renderedStations)
  displayStationsRef.current = renderedStations
  const highlightIdsRef = useRef(highlightedStationIds)
  highlightIdsRef.current = highlightedStationIds
  const displayStationMetricsRef = useRef(displayStationMetrics)
  displayStationMetricsRef.current = displayStationMetrics

  // Clear the grid-cell highlight box when the grid forecast chart is closed or replaced.
  useEffect(() => {
    if (snapshot.activePanel === null || snapshot.activeChart?.kind !== 'grid_forecast') {
      clearClickedCell()
    }
  }, [clearClickedCell, snapshot.activeChart?.kind, snapshot.activePanel])

  const windStrokeColor = baseMap === 'street' || baseMap === 'terrain'
    ? 'rgba(15, 23, 42, 0.85)'
    : 'rgba(240, 249, 255, 0.92)'

  useEffect(() => controller.state.subscribe(() => {
    setSnapshot(controller.state.getSnapshot())
  }), [controller])

  // Initialize Leaflet map and Canvas renderers FIRST so every downstream overlay effect sees live refs.
  useEffect(() => {
    const container = containerRef.current
    const leaflet = leafletGlobal()
    if (container === null || leaflet === null) return
    leafletRef.current = leaflet
    const map = leaflet.map(container, {
      center: [OVERVIEW.latitude, OVERVIEW.longitude], zoom: 10, maxZoom: 20,
      zoomControl: false, attributionControl: false,
    })
    mapRef.current = map
    if (typeof map.getPanes === 'function' && map.getPanes().overlayPane !== undefined) {
      gridRendererRef.current = new GridCanvasRenderer(map)
      windRendererRef.current = new WindFieldCanvasRenderer(map)
    }
    const onMapClick = (event: Leaflet.LeafletMouseEvent): void => {
      const renderer = gridRendererRef.current
      if (renderer === null) return
      const cell = renderer.hitTest(event.latlng)
      if (cell === null) {
        clearClickedCell()
        return
      }
      clearClickedCell()
      if (typeof leaflet.rectangle === 'function') {
        clickedCellRectRef.current = leaflet.rectangle(
          [[cell.south, cell.west], [cell.north, cell.east]],
          { color: '#000000', weight: 1.5, fillOpacity: 0, interactive: false },
        ).addTo(map)
      }
      if (controller.state.getSnapshot().timeline.mode === 'observation') return
      const pointFetcher = fetchGridPointSeriesRef.current
      if (pointFetcher === undefined) return
      const reqId = ++gridClickReqRef.current
      void pointFetcher(cell.lon, cell.lat).then((series) => {
        if (gridClickReqRef.current !== reqId) return
        const product = canonicalGridProductCode(controller.state.getSnapshot().gridOverlay.productCode)
        const rows = buildGridForecastRows(series, product)
        if (rows.length > 0) {
          const label = t('grid.coordinates', { longitude: series.gridLon.toFixed(2), latitude: series.gridLat.toFixed(2) })
          lastGridPointClickRef.current = { label, series }
          const activeMetric = metricForGridProduct(product)
          controller.openGridPointChart(
            label,
            rows,
            series.issueTime,
            rows[0]?.time,
            rows[rows.length - 1]?.time,
            activeMetric === undefined ? undefined : [activeMetric],
          )
        }
      }).catch(() => { setMapError('grid.loadFailed') })
    }
    if (typeof map.on === 'function') map.on('click', onMapClick)
    const markers = markersRef.current
    const layers = layersRef.current
    const renderedLayers = renderedLayersRef.current
    renderedLayers.clear()
    const syncStations = (): void => {
      const current = controller.state.getSnapshot()
      reconcileStations(
        map,
        leaflet,
        displayStationsRef.current,
        capStationsRef.current && current.stationsVisible,
        highlightIdsRef.current ?? current.highlightIds,
        displayStationMetricsRef.current,
        markers,
        (stationId) => { selectStationRef.current(stationId) },
      )
    }
    const fitParcelsBounds = (dataset: unknown): void => {
      if (!fitParcelsOnLoadRef.current) return
      const points = featureSpecs('parcels', dataset)
        .flatMap(spec => spec.ring.map(([lon, lat]) => leaflet.latLng(lat, lon)))
      if (points.length === 0) return
      const bounds = leaflet.latLngBounds(points)
      parcelBoundsRef.current = bounds
      if (!initialParcelsFitRef.current) {
        initialParcelsFitRef.current = true
        map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 })
      }
    }
    const renderLayer = (layerId: string): void => {
      const current = controller.state.getSnapshot()
      const layer = current.layers[layerId]
      if (layer === undefined) return
      const dataset = current.datasets[layer.datasetRef]
      const resolver = layerId === 'parcels' ? plotStyleResolverRef.current : undefined
      renderGeoJsonLayer(
        map,
        leaflet,
        layerId,
        dataset,
        layer.visible,
        layers,
        (spec) => {
          if (layerId === 'parcels' && spec.properties !== undefined) selectPlotRef.current(spec.properties)
        },
        {
          selectedPlotId: current.selectedPlotId,
          hoveredPlotId: hoveredPlotIdRef.current,
          highlightedPlotIds: highlightedPlotSetRef.current,
          ...(onPlotHoverRef.current === undefined ? {} : { onPlotHover: (id: string | null) => { onPlotHoverRef.current?.(id) } }),
          riskLayer: current.riskLayer,
          pendingRiskLabel: t('risk.pending'),
          ...(resolver === undefined ? {} : { plotStyleResolver: resolver }),
        },
      )
      if (layerId === 'parcels') fitParcelsBounds(dataset)
      renderedLayers.set(layerId, {
        dataset,
        visible: layer.visible,
        selectedPlotId: layerId === 'parcels' ? current.selectedPlotId : null,
        riskLayer: layerId === 'parcels' ? current.riskLayer : null,
        plotStyleResolver: resolver,
      })
    }
    syncStations()
    for (const layerId of Object.keys(controller.state.getSnapshot().layers)) renderLayer(layerId)
    const unbind = controller.bindMap((action: UiAction) => {
      switch (action.type) {
        case 'scene.render_stations':
        case 'scene.highlight':
          syncStations()
          break
        case 'scene.fly_to': {
          const payload = action.payload
          const current = controller.state.getSnapshot()
          const height = typeof payload.height === 'number' ? payload.height : OVERVIEW.height
          const plotId = typeof payload.plotId === 'string' ? payload.plotId : undefined
          if (plotId !== undefined && typeof payload.longitude !== 'number' && typeof payload.latitude !== 'number') {
            const center = plotCenterFromState(current, plotId)
            if (center !== null) {
              pendingPlotFlyRef.current = null
              safeFlyTo(map, center[0], center[1], height)
            } else {
              pendingPlotFlyRef.current = { plotId, height }
            }
            break
          }
          const stationId = typeof payload.stationId === 'string' ? payload.stationId : undefined
          const station = stationId === undefined ? undefined : current.stations[stationId]
          const lon = typeof payload.longitude === 'number' ? payload.longitude : station?.longitude ?? OVERVIEW.longitude
          const lat = typeof payload.latitude === 'number' ? payload.latitude : station?.latitude ?? OVERVIEW.latitude
          safeFlyTo(map, lon, lat, height)
          break
        }
        case 'scene.clear':
          for (const marker of markers.values()) marker.off().unbindTooltip().remove()
          markers.clear()
          for (const layerId of [...layers.keys()]) removeLayerEntities(layerId, layers)
          renderedLayers.clear()
          clearClickedCell()
          pendingPlotFlyRef.current = null
          setSelectedStationId(null)
          setDismissedStationId(null)
          setLocalPlot(null)
          setDismissedPlotId(null)
          break
        case 'scene.render_geojson':
          if (typeof action.payload.layerId === 'string') renderLayer(action.payload.layerId)
          break
        case 'scene.render_risk_layer':
          if (controller.state.getSnapshot().layers.parcels !== undefined) renderLayer('parcels')
          break
        case 'scene.set_layer_visibility': {
          const layerId = typeof action.payload.layerId === 'string' ? action.payload.layerId : ''
          const visible = action.payload.visible !== false
          applyLayerVisibility(map, layerId, visible, layers)
          const prev = renderedLayers.get(layerId)
          if (prev !== undefined) renderedLayers.set(layerId, { ...prev, visible })
          break
        }
        default:
          break
      }
    })
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false })
      const pending = pendingFlyRef.current
      if (pending !== null && map.getSize().y >= 32) {
        pendingFlyRef.current = null
        flyTo(map, pending.longitude, pending.latitude, pending.height)
      }
    })
    observer.observe(container)
    return () => {
      unbind()
      observer.disconnect()
      if (typeof map.off === 'function') map.off('click', onMapClick)
      gridRendererRef.current?.dispose()
      gridRendererRef.current = null
      windRendererRef.current?.dispose()
      windRendererRef.current = null
      clearClickedCell()
      wuzhongBoundaryLayerRef.current?.remove()
      wuzhongBoundaryLayerRef.current = null
      ningxiaBoundaryLayerRef.current?.remove()
      ningxiaBoundaryLayerRef.current = null
      for (const layerId of [...layers.keys()]) removeLayerEntities(layerId, layers)
      renderedLayers.clear()
      for (const marker of markers.values()) marker.off().unbindTooltip().remove()
      markers.clear()
      pendingFlyRef.current = null
      pendingPlotFlyRef.current = null
      initialParcelsFitRef.current = false
      initialBoundaryFitRef.current = false
      parcelBoundsRef.current = null
      wuzhongBoundsRef.current = null
      mapRef.current = null
      leafletRef.current = null
      map.remove()
    }
  }, [clearClickedCell, controller])

  // Display Wuzhong City boundary (default ON, toggleable) and fit initial camera to Wuzhong City's extent.
  const showWuzhongOutline = wuzhongBoundaryVisible
    || ((gridVisible || windVisible) && snapshot.gridOverlay.clipRegion === 'wuzhong')
  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (wuzhongBoundaryLayerRef.current !== null) {
      wuzhongBoundaryLayerRef.current.remove()
      wuzhongBoundaryLayerRef.current = null
    }
    const wuzhong = boundaries.wuzhong
    if (
      map === null
      || leaflet === null
      || wuzhong === null
      || typeof leaflet.geoJSON !== 'function'
    ) {
      return
    }
    const bounds = typeof leaflet.latLngBounds === 'function'
      ? leaflet.latLngBounds(
          [wuzhong.minLat, wuzhong.minLon],
          [wuzhong.maxLat, wuzhong.maxLon],
        )
      : null
    wuzhongBoundsRef.current = bounds
    const hasExplicitFocus = (focusPlotIds !== undefined && focusPlotIds.length > 0)
      || pendingPlotFlyRef.current !== null
      || pendingFlyRef.current !== null
    if (
      bounds !== null
      && !initialBoundaryFitRef.current
      && !fitParcelsOnLoadRef.current
      && !hasExplicitFocus
      && typeof map.fitBounds === 'function'
    ) {
      initialBoundaryFitRef.current = true
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 12 })
    }
    if (!showWuzhongOutline) return
    const outline = leaflet.geoJSON(wuzhong.raw as GeoJSON.GeoJsonObject, {
      style: {
        color: '#000000',
        weight: 2,
        opacity: 0.78,
        fill: false,
      },
      interactive: false,
    }).addTo(map)
    wuzhongBoundaryLayerRef.current = outline
    return () => {
      outline.remove()
      if (wuzhongBoundaryLayerRef.current === outline) wuzhongBoundaryLayerRef.current = null
    }
  }, [boundaries.wuzhong, controller, focusPlotIds, showWuzhongOutline])

  // Toggleable Ningxia provincial boundary outline (also shown when grid/wind clips to Ningxia).
  const showNingxiaOutline = ningxiaBoundaryVisible
    || ((gridVisible || windVisible) && snapshot.gridOverlay.clipRegion === 'ningxia')
  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (ningxiaBoundaryLayerRef.current !== null) {
      ningxiaBoundaryLayerRef.current.remove()
      ningxiaBoundaryLayerRef.current = null
    }
    const ningxia = boundaries.ningxia
    if (
      map === null
      || leaflet === null
      || ningxia === null
      || !showNingxiaOutline
      || typeof leaflet.geoJSON !== 'function'
    ) {
      return
    }
    const outline = leaflet.geoJSON(ningxia.raw as GeoJSON.GeoJsonObject, {
      style: {
        color: '#000000',
        weight: 1.8,
        opacity: 0.65,
        dashArray: '6 5',
        fill: false,
      },
      interactive: false,
    }).addTo(map)
    ningxiaBoundaryLayerRef.current = outline
    return () => {
      outline.remove()
      if (ningxiaBoundaryLayerRef.current === outline) ningxiaBoundaryLayerRef.current = null
    }
  }, [boundaries.ningxia, controller, showNingxiaOutline])

  // Sync Canvas 2D GRIB-parsed JSON grid cells and zoom-adaptive value labels.
  useEffect(() => {
    const visible = gridVisible && fetchGridSlice !== undefined
      && gridSlice !== null && gridSlice.validTime === activeTimelineSlot
      && gridSlice.productCode.endsWith('_obs') === isObsTimelineSlot
      && normalizeGridElement(gridSlice.productCode) === normalizeGridElement(activeGridProduct)
    gridRendererRef.current?.update({
      slice: gridSlice,
      visible,
      showValues: snapshot.gridOverlay.showValues,
      filterRange: gridFilterRange,
      boundary: activeBoundary,
    })
    if (!visible) clearClickedCell()
  }, [
    activeBoundary,
    clearClickedCell,
    controller,
    fetchGridSlice,
    gridFilterRange,
    gridSlice,
    activeTimelineSlot,
    activeGridProduct,
    isObsTimelineSlot,
    snapshot.gridOverlay.showValues,
    gridVisible,
  ])

  // Sync Canvas 2D animated wind streamline particles from U/V matrices.
  useEffect(() => {
    windRendererRef.current?.update({
      slice: windSlice,
      visible: windVisible && windSlice !== null
        && windSlice.validTime === activeTimelineSlot
        && windSlice.productCode.endsWith('_obs') === isObsTimelineSlot,
      boundary: activeBoundary,
      strokeColor: windStrokeColor,
    })
  }, [activeBoundary, activeTimelineSlot, controller, isObsTimelineSlot, windVisible, windSlice, windStrokeColor])

  // Sync fallback Leaflet EPSG:3857 grid PNG overlay when raw JSON slice fetcher is absent.
  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (imageOverlayRef.current !== null) {
      imageOverlayRef.current.remove()
      imageOverlayRef.current = null
    }
    if (
      map === null
      || leaflet === null
      || fetchGridSlice !== undefined
      || !gridVisible
      || isObsTimelineSlot
      || snapshot.gridOverlay.overlayUrl === null
      || snapshot.gridOverlay.bbox === null
      || typeof leaflet.imageOverlay !== 'function'
    ) {
      return
    }
    const bounds: Leaflet.LatLngBoundsExpression = [
      [snapshot.gridOverlay.bbox[0][0], snapshot.gridOverlay.bbox[0][1]],
      [snapshot.gridOverlay.bbox[1][0], snapshot.gridOverlay.bbox[1][1]],
    ]
    const overlay = leaflet.imageOverlay(snapshot.gridOverlay.overlayUrl, bounds, { opacity: 0.72 }).addTo(map)
    imageOverlayRef.current = overlay
    return () => {
      overlay.remove()
      if (imageOverlayRef.current === overlay) imageOverlayRef.current = null
    }
  }, [
    controller,
    fetchGridSlice,
    isObsTimelineSlot,
    snapshot.gridOverlay.bbox,
    snapshot.gridOverlay.overlayUrl,
    gridVisible,
  ])

  // Load GRIB-parsed JSON grid slice (preferred) or PNG overlay (fallback) on forecast timeline slots.
  useEffect(() => {
    if (!gridVisible) {
      setGridSlice(null)
      loadedGridSliceRef.current = null
      return
    }
    if (isObsTimelineSlot || listForecastGrids === undefined) return
    let cancelled = false
    const productCode = canonicalGridProductCode(snapshot.gridOverlay.productCode)
    const forecastIndex = Math.max(0, snapshot.timeline.activeIndex - snapshot.timeline.pivotIndex)
    const alignTimelineAndIndex = (
      target: AgriForecastGridItem,
    ): { readonly idx: number; readonly validTime: string | undefined } | null => {
      const currentTimeline = controller.state.getSnapshot().timeline
      const obsPrefix = currentTimeline.slots.slice(0, currentTimeline.pivotIndex)
      const currentForecast = currentTimeline.slots.slice(currentTimeline.pivotIndex)
      const changedTimes = !sameSlotSequence(currentForecast, target.validTimes)
      const matchedIdx = changedTimes
        ? nextForecastTimeIndex(target.validTimes, Date.now())
        : nearestValidTimeIndex(target.validTimes, activeTimelineSlot, forecastIndex)
      if (matchedIdx < 0 || target.validTimes.length === 0) return null
      const matchedTime = target.validTimes[matchedIdx]
      if (changedTimes) {
        controller.setTimelineSlots(
          [...obsPrefix, ...target.validTimes],
          'forecast',
          obsPrefix.length,
          obsPrefix.length + matchedIdx,
        )
      }
      return { idx: matchedIdx, validTime: matchedTime }
    }
    if (fetchGridSlice !== undefined) {
      setMapError(prev => (prev === 'grid.loadFailed' ? null : prev))
      void listForecastGrids(productCode).then(async (grids) => {
        const target = grids[0]
        if (cancelled) return
        if (target === undefined) {
          setGridSlice(null)
          setMapError('grid.loadFailed')
          return
        }
        const selection = alignTimelineAndIndex(target)
        if (selection === null) {
          setGridSlice(null)
          controller.setGridOverlay({ overlayUrl: null, validTime: null })
          setMapError('grid.forecastUnavailable')
          return
        }
        const { idx, validTime } = selection
        setMapError(null)
        if (
          validTime !== undefined
          && loadedGridSliceRef.current?.gridId === target.gridId
          && loadedGridSliceRef.current?.validTime === validTime
        ) {
          return
        }
        const slice = await fetchGridSlice(target.gridId, validTime, idx)
        if (cancelled) return
        loadedGridSliceRef.current = { gridId: slice.gridId, validTime: slice.validTime }
        setGridSlice(slice)
        const scale = gridColorScale(normalizeGridElement(slice.productCode))
        controller.setGridOverlay({
          gridId: slice.gridId,
          validTime: slice.validTime,
          legendLabel: null,
          legendUnit: scale.unit,
        })
      }).catch(() => {
        if (!cancelled) setMapError('grid.loadFailed')
      })
      return () => { cancelled = true }
    }
    if (fetchGridOverlay === undefined) return
    const currentGrid = controller.state.getSnapshot().gridOverlay
    if (
      currentGrid.overlayUrl !== null
      && currentGrid.overlayUrl.startsWith('data:')
      && activeTimelineSlot !== undefined
      && currentGrid.validTime === activeTimelineSlot
    ) {
      return
    }
    setMapError(prev => (prev === 'grid.loadFailed' ? null : prev))
    void listForecastGrids(productCode).then(async (grids) => {
      const target = grids[0]
      if (cancelled) return
      if (target === undefined) {
        setMapError('grid.loadFailed')
        return
      }
      const selection = alignTimelineAndIndex(target)
      if (selection === null) {
        controller.setGridOverlay({ overlayUrl: null, validTime: null })
        setMapError('grid.forecastUnavailable')
        return
      }
      const { idx, validTime } = selection
      setMapError(null)
      const overlay = await fetchGridOverlay(target.gridId, validTime, idx)
      if (cancelled) return
      controller.setGridOverlay({
        gridId: overlay.gridId,
        validTime: overlay.validTime,
        bbox: overlay.bbox,
        overlayUrl: overlay.overlayUrl,
        legendLabel: typeof overlay.legend.label === 'string' ? overlay.legend.label : null,
        legendUnit: typeof overlay.legend.unit === 'string' ? overlay.legend.unit : null,
      })
    }).catch(() => {
      if (!cancelled) setMapError('grid.loadFailed')
    })
    return () => { cancelled = true }
  }, [
    activeTimelineSlot,
    controller,
    fetchGridOverlay,
    fetchGridSlice,
    isObsTimelineSlot,
    listForecastGrids,
    snapshot.gridOverlay.productCode,
    gridVisible,
    snapshot.timeline.activeIndex,
    snapshot.timeline.pivotIndex,
  ])

  // Auto-evaluate 6-hazard risks for all known plots when the user enables the disaster risk layer.
  useEffect(() => {
    if (!snapshot.riskLayer.visible || evaluateRisk === undefined) return
    const parcels = snapshot.layers.parcels
    if (parcels === undefined) return
    const plotIds = featureSpecs('parcels', snapshot.datasets[parcels.datasetRef])
      .map(spec => (typeof spec.properties?.plot_id === 'string' ? spec.properties.plot_id : null))
      .filter((id): id is string => id !== null && snapshot.riskLayer.plotRisks[id] === undefined)
    if (plotIds.length === 0) return
    let cancelled = false
    setMapError(prev => (prev === 'risk.loadFailed' ? null : prev))
    void Promise.allSettled(plotIds.map(id => evaluateRisk(id, 72))).then((results) => {
      if (cancelled) return
      const next: Record<string, { readonly riskLevel: string; readonly stageName?: string; readonly detail?: string }> = {}
      let failed = 0
      for (let i = 0; i < plotIds.length; i += 1) {
        const plotId = plotIds[i]
        const settled = results[i]
        if (plotId === undefined || settled === undefined) continue
        if (settled.status !== 'fulfilled') {
          failed += 1
          continue
        }
        const res = settled.value
        const detail = res.triggeredRules.length > 0
          ? res.triggeredRules.map(rule => rule.ruleName).join('、')
          : res.missingElements.length > 0
            ? res.missingElements.join(', ')
            : undefined
        next[plotId] = {
          riskLevel: res.overallRiskLevel,
          ...(res.growthStage === null ? {} : { stageName: res.growthStage }),
          ...(detail === undefined ? {} : { detail }),
        }
      }
      if (Object.keys(next).length > 0) controller.setPlotRisks(next)
      else if (failed > 0) setMapError('risk.loadFailed')
    })
    return () => { cancelled = true }
  }, [controller, evaluateRisk, snapshot.datasets, snapshot.layers.parcels, snapshot.riskLayer.plotRisks, snapshot.riskLayer.visible])

  // Load U/V wind slice whenever the animated wind streamline layer is toggled on.
  useEffect(() => {
    if (!windVisible || listForecastGrids === undefined || fetchGridSlice === undefined) {
      if (!windVisible) setWindSlice(null)
      return
    }
    let cancelled = false
    setMapError(prev => (prev === 'grid.windLoadFailed' ? null : prev))
    setWindSlice(null)
    void listForecastGrids(isObsTimelineSlot ? 'win_obs' : 'win').then(async (grids) => {
      const target = isObsTimelineSlot ? grids.find(grid => activeTimelineSlot !== undefined && grid.validTimes.includes(activeTimelineSlot)) : grids[0]
      if (cancelled || target === undefined) return
      const matchedIdx = activeTimelineSlot === undefined ? -1 : target.validTimes.indexOf(activeTimelineSlot)
      if (matchedIdx < 0) {
        setWindSlice(null)
        return
      }
      const matchedTime = target.validTimes[matchedIdx]
      const slice = await fetchGridSlice(target.gridId, matchedTime, matchedIdx)
      if (!cancelled) setWindSlice(slice)
    }).catch(() => {
      if (!cancelled) setMapError('grid.windLoadFailed')
    })
    return () => { cancelled = true }
  }, [
    activeTimelineSlot,
    fetchGridSlice,
    isObsTimelineSlot,
    listForecastGrids,
    windVisible,
    snapshot.timeline.activeIndex,
    snapshot.timeline.pivotIndex,
  ])

  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (map === null || leaflet === null) return
    reconcileStations(
      map,
      leaflet,
      renderedStations,
      capStations && snapshot.stationsVisible,
      highlightedStationIds ?? snapshot.highlightIds,
      displayStationMetrics,
      markersRef.current,
      (stationId) => { selectStationRef.current(stationId) },
    )
  }, [capStations, controller, displayStationMetrics, highlightedStationIds, renderedStations, snapshot.highlightIds, snapshot.stationsVisible])

  // Reactively sync GeoJSON layers only when a layer's own dataset, visibility, plot selection, risk state, or custom resolver changed.
  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (map === null || leaflet === null) return
    const layers = layersRef.current
    const renderedLayers = renderedLayersRef.current
    for (const [layerId, layer] of Object.entries(snapshot.layers)) {
      const dataset = snapshot.datasets[layer.datasetRef]
      const nextSelectedPlot = layerId === 'parcels' ? snapshot.selectedPlotId : null
      const nextRiskLayer = layerId === 'parcels' ? snapshot.riskLayer : null
      const nextResolver = layerId === 'parcels' ? plotStyleResolver : undefined
      const prev = renderedLayers.get(layerId)
      if (
        prev !== undefined
        && prev.dataset === dataset
        && prev.selectedPlotId === nextSelectedPlot
        && prev.riskLayer === nextRiskLayer
        && prev.plotStyleResolver === nextResolver
      ) {
        if (prev.visible !== layer.visible) {
          applyLayerVisibility(map, layerId, layer.visible, layers)
          renderedLayers.set(layerId, { ...prev, visible: layer.visible })
        }
        continue
      }
      renderGeoJsonLayer(
        map,
        leaflet,
        layerId,
        dataset,
        layer.visible,
        layers,
        (spec) => {
          if (layerId === 'parcels' && spec.properties !== undefined) selectPlotRef.current(spec.properties)
        },
        {
          selectedPlotId: snapshot.selectedPlotId,
          hoveredPlotId: hoveredPlotIdRef.current,
          highlightedPlotIds: highlightedPlotSetRef.current,
          ...(onPlotHoverRef.current === undefined ? {} : { onPlotHover: (id: string | null) => { onPlotHoverRef.current?.(id) } }),
          riskLayer: snapshot.riskLayer,
          pendingRiskLabel: t('risk.pending'),
          ...(nextResolver === undefined ? {} : { plotStyleResolver: nextResolver }),
        },
      )
      if (layerId === 'parcels' && fitParcelsOnLoad && prev?.dataset !== dataset) {
        const points = featureSpecs('parcels', dataset)
          .flatMap(spec => spec.ring.map(([lon, lat]) => leaflet.latLng(lat, lon)))
        if (points.length > 0) {
          const bounds = leaflet.latLngBounds(points)
          parcelBoundsRef.current = bounds
          if (!initialParcelsFitRef.current) {
            initialParcelsFitRef.current = true
            map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 })
          }
        }
      }
      renderedLayers.set(layerId, {
        dataset,
        visible: layer.visible,
        selectedPlotId: nextSelectedPlot,
        riskLayer: nextRiskLayer,
        plotStyleResolver: nextResolver,
      })
    }
    for (const existingId of [...layers.keys()]) {
      if (snapshot.layers[existingId] === undefined) {
        removeLayerEntities(existingId, layers)
        renderedLayers.delete(existingId)
      }
    }
    const pendingPlot = pendingPlotFlyRef.current
    if (pendingPlot !== null) {
      const center = plotCenterFromState(snapshot, pendingPlot.plotId)
      if (center !== null) {
        pendingPlotFlyRef.current = null
        safeFlyTo(map, center[0], center[1], pendingPlot.height)
      }
    }
  }, [controller, fitParcelsOnLoad, plotStyleResolver, snapshot.datasets, snapshot.layers, snapshot.riskLayer, snapshot.selectedPlotId])

  useEffect(() => {
    applyParcelInteractionStyles(layersRef.current, hoveredPlotId, highlightedPlotSet)
  }, [highlightedPlotSet, hoveredPlotId])

  const prevFocusKeyRef = useRef<string | null>(null)
  const clusterGroupRef = useRef<Leaflet.LayerGroup | null>(null)
  const onClusterSelectRef = useRef(onClusterSelect)
  onClusterSelectRef.current = onClusterSelect

  // Fit map camera smoothly whenever focusPlotIds changes (single plot zoom, town zoom, or city reset).
  useEffect(() => {
    if (focusPlotIds === undefined) return
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (map === null || leaflet === null) return
    const parcelsLayer = snapshot.layers.parcels
    const dataset = parcelsLayer === undefined ? undefined : snapshot.datasets[parcelsLayer.datasetRef]
    if (dataset === undefined) return
    const focusKey = focusPlotIds.join('|')
    if (prevFocusKeyRef.current === focusKey) return
    prevFocusKeyRef.current = focusKey
    if (focusPlotIds.length === 0) {
      if (wuzhongBoundsRef.current !== null) {
        map.fitBounds(wuzhongBoundsRef.current, { padding: [24, 24], maxZoom: 12 })
      } else if (parcelBoundsRef.current !== null) {
        map.fitBounds(parcelBoundsRef.current, { padding: [36, 36], maxZoom: 15 })
      }
      return
    }
    const targetSet = new Set(focusPlotIds)
    const points = featureSpecs('parcels', dataset)
      .filter(spec => typeof spec.properties?.plot_id === 'string' && targetSet.has(spec.properties.plot_id))
      .flatMap(spec => spec.ring.map(([lon, lat]) => leaflet.latLng(lat, lon)))
    if (points.length > 0) {
      map.fitBounds(leaflet.latLngBounds(points), {
        padding: [48, 48],
        maxZoom: focusPlotIds.length === 1 ? 16 : 14,
      })
    }
  }, [focusPlotIds, snapshot.datasets, snapshot.layers])

  // Render town/region summary markers at overview zoom (< 14) and auto-hide when zoomed into parcels.
  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (map === null || leaflet === null) return
    if (clusterGroupRef.current !== null) {
      clusterGroupRef.current.remove()
      clusterGroupRef.current = null
    }
    if (!clusterBadges || clusterBadges.length === 0) return
    const parcelsLayer = snapshot.layers.parcels
    const dataset = parcelsLayer === undefined ? undefined : snapshot.datasets[parcelsLayer.datasetRef]
    if (dataset === undefined) return
    const specsByPlot = new Map<string, ReturnType<typeof featureSpecs>[number]>()
    for (const spec of featureSpecs('parcels', dataset)) {
      if (typeof spec.properties?.plot_id === 'string') specsByPlot.set(spec.properties.plot_id, spec)
    }
    const group = leaflet.layerGroup()
    for (const badge of clusterBadges) {
      let sumLon = 0
      let sumLat = 0
      let count = 0
      for (const pid of badge.plotIds) {
        const spec = specsByPlot.get(pid)
        if (!spec) continue
        const center = polygonCentroid(spec.ring)
        if (center === null) continue
        const [lon, lat] = center
        sumLon += lon
        sumLat += lat
        count += 1
      }
      if (count === 0) continue
      const root = document.createElement('button')
      root.type = 'button'
      root.style.display = 'inline-flex'
      root.style.flexDirection = 'column'
      root.style.alignItems = 'flex-start'
      root.style.gap = '2px'
      root.style.padding = '6px 10px'
      root.style.borderRadius = '10px'
      root.style.border = `1px solid ${badge.accentColor}`
      root.style.background = 'color-mix(in srgb, var(--dsw-alias-bg-base) 90%, transparent)'
      root.style.color = 'var(--dsw-alias-label-primary)'
      root.style.boxShadow = 'var(--dsw-shadow-lv3)'
      root.style.backdropFilter = 'blur(16px) saturate(1.4)'
      root.style.cursor = 'pointer'
      root.style.whiteSpace = 'nowrap'
      root.style.fontFamily = 'inherit'
      root.style.transform = 'translate(-50%, -50%)'

      const top = document.createElement('span')
      top.style.display = 'inline-flex'
      top.style.alignItems = 'center'
      top.style.gap = '5px'
      top.style.fontSize = '12px'
      top.style.fontWeight = '500'
      const dot = document.createElement('i')
      dot.style.display = 'inline-block'
      dot.style.width = '8px'
      dot.style.height = '8px'
      dot.style.borderRadius = '50%'
      dot.style.background = badge.accentColor
      const titleSpan = document.createElement('span')
      titleSpan.textContent = badge.title
      top.appendChild(dot)
      top.appendChild(titleSpan)
      root.appendChild(top)

      const sub = document.createElement('span')
      sub.style.fontSize = '11px'
      sub.style.color = 'var(--dsw-alias-label-secondary)'
      sub.textContent = badge.subtitle
      root.appendChild(sub)

      if (badge.alert) {
        const alertEl = document.createElement('span')
        alertEl.style.fontSize = '10px'
        alertEl.style.fontWeight = '500'
        alertEl.style.color = 'var(--dsw-alias-state-warn-primary)'
        alertEl.textContent = badge.alert
        root.appendChild(alertEl)
      }

      const icon = leaflet.divIcon({ className: '', html: root, iconSize: [0, 0], iconAnchor: [0, 0] })
      const marker = leaflet.marker([sumLat / count, sumLon / count], { icon, zIndexOffset: 240 })
      marker.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (typeof leaflet.DomEvent.stopPropagation === 'function') {
          leaflet.DomEvent.stopPropagation(event)
        }
        onClusterSelectRef.current?.(badge.id)
      })
      marker.addTo(group)
    }
    clusterGroupRef.current = group
    const syncZoomVisibility = (): void => {
      if (map.getZoom() >= 14) {
        if (map.hasLayer(group)) group.remove()
      } else if (!map.hasLayer(group)) {
        group.addTo(map)
      }
    }
    syncZoomVisibility()
    map.on('zoomend', syncZoomVisibility)
    return () => {
      map.off('zoomend', syncZoomVisibility)
      group.remove()
      if (clusterGroupRef.current === group) clusterGroupRef.current = null
    }
  }, [clusterBadges, snapshot.datasets, snapshot.layers])

  useEffect(() => {
    const map = mapRef.current
    const leaflet = leafletRef.current
    if (map === null || leaflet === null) return
    const option = BASE_MAPS.find(item => item.id === baseMap)
    if (option === undefined) return
    const tiles = leaflet.tileLayer(option.url, {
      maxNativeZoom: option.maximumLevel, maxZoom: 20, attribution: option.attribution,
    }).addTo(map)
    return () => { tiles.remove() }
  }, [controller, baseMap])

  // Ask the session to analyze what the dock is showing for this station: the
  // prompt names the station plus the metrics currently drawn, so the model's
  // reading lines up with the curves on screen.
  const runAnalysis = (station: WorkspaceStation): void => {
    if (sendPrompt === undefined) return
    const metrics = controller.state.getSnapshot().selectedMetrics
    setAnalysis('pending')
    const prompt = analysisPrompt(t('panel.analyzePrompt'), {
      station: station.stationName,
      metrics: metrics.map(metric => t(METRIC_LABEL_KEY[metric])).join(t('panel.metricSeparator')),
      window: analysisWindow ?? t('workbench.window24h'),
    })
    sendPrompt(prompt).then(
      () => { setAnalysis('idle') },
      () => { setAnalysis('failed') },
    )
  }

  const plotLayer = snapshot.layers.parcels
  const dashboardPlot = plotLayer === undefined || snapshot.selectedPlotId === null
    ? null
    : featureSpecs('parcels', snapshot.datasets[plotLayer.datasetRef])
      .find(spec => spec.properties?.plot_id === snapshot.selectedPlotId)?.properties ?? null
  const plot = localPlot !== null && (snapshot.dashboardUpdating || localPlot.plot_id === snapshot.selectedPlotId)
    ? localPlot
    : snapshot.selectedPlotId === dismissedPlotId ? null : dashboardPlot
  const plotMatches = plotLayer === undefined ? [] : matchingPlotSpecs(snapshot.datasets[plotLayer.datasetRef], plotSearch)

  const highlightedSingleStationId = snapshot.highlightIds.length === 1 ? snapshot.highlightIds[0] : undefined
  const activeStationId = selectedStationId !== null
    && (snapshot.dashboardUpdating || snapshot.highlightIds.includes(selectedStationId))
    ? selectedStationId
    : plot === null
      && snapshot.selectedPlotId === null
      && highlightedSingleStationId !== undefined
      && highlightedSingleStationId !== dismissedStationId
      ? highlightedSingleStationId
      : null
  const selected = activeStationId === null ? null : (displayStations[activeStationId] ?? null)

  const runPlotQuery = (template: SceneKey): void => {
    if (sendPrompt === undefined || plot === null || typeof plot.plot_id !== 'string') return
    setAnalysis('pending')
    sendPrompt(analysisPrompt(t(template), { plot: plot.plot_id, station: String(plot.primary_station_id ?? '') })).then(
      () => { setAnalysis('idle') },
      () => { setAnalysis('failed') },
    )
  }

  const openPlotStation = (): void => {
    if (plot === null || typeof plot.primary_station_id !== 'string') return
    const station = controller.state.getSnapshot().stations[plot.primary_station_id]
    if (station === undefined) {
      runPlotQuery('plot.stationPrompt')
      return
    }
    selectStation(station.stationId)
  }

  const liveStationCount = Object.values(snapshot.stations).filter(st => st.latest !== null).length
  const activeWarningsCount = snapshot.warnings.length
  const highRiskCount = Object.values(snapshot.riskLayer.plotRisks).filter(
    r => r.riskLevel === 'high' || r.riskLevel === 'critical',
  ).length
  const activeOverlayCount = (capGrid && gridVisible ? 1 : 0)
    + (capWind && windVisible ? 1 : 0)
    + (capRisk && snapshot.riskLayer.visible ? 1 : 0)
    + (capWarnings && snapshot.warningsVisible ? 1 : 0)
    + (ningxiaBoundaryVisible ? 1 : 0)
  const hasOverlayToggles = true
  const hasLayersMenu = capBaseMap || capMetrics || hasOverlayToggles
  const chartDockVisible = showChartDock && snapshot.activePanel !== null && snapshot.activeChart !== null
  const gridProductLabelKey: Record<GridProductCode, SceneKey> = {
    tem_ots: 'layer.gridTem',
    temmax_ots: 'layer.gridTemMax',
    temmin_ots: 'layer.gridTemMin',
    pre_ots: 'layer.gridPre',
    pre_ots_12: 'layer.gridPre12',
    rhu: 'layer.gridRhu',
    win: 'layer.gridWin',
    vis: 'layer.gridVis',
  }

  const activeDisplayMetric: MetricKey = metric ?? displayStationMetrics[0] ?? 'temperature'
  const selectDisplayMetric = (next: MetricKey): void => {
    onMetricChange?.(next)
    if (metric === undefined) {
      const current = controller.state.getSnapshot()
      controller.state.set({
        ...current,
        selectedMetrics: [next],
        activeChart: current.activeChart?.kind === 'weather_timeseries'
          ? { ...current.activeChart, metrics: [next] }
          : current.activeChart,
      })
    }
    if (gridVisible) {
      const mappedProduct = METRIC_TO_GRID_PRODUCT[next]
      if (mappedProduct !== undefined) {
        controller.setGridOverlay({ productCode: mappedProduct, visible: true, overlayUrl: null, validTime: null })
      }
    }
  }

  const activeErrorKey: SceneKey | null = snapshot.dashboardUpdateFailed
    ? 'panel.stateUpdateFailed'
    : mapError
  const isSidebar = variant === 'sidebar'
  const suppressStationCard = isSidebar
    && chartDockVisible
    && selected !== null
    && snapshot.activeChart?.stationId === selected.stationId

  useEffect(() => () => { sheetDragCleanupRef.current?.() }, [])

  useEffect(() => {
    setSheetHeightPx(null)
  }, [chartDockVisible, snapshot.chartExpanded])

  const handleSheetResizeStart = useCallback((event: ReactPointerEvent<HTMLDivElement>): void => {
    event.preventDefault()
    sheetDragCleanupRef.current?.()
    const startY = event.clientY
    const startHeight = sheetRef.current?.getBoundingClientRect().height ?? 260
    const wrapperHeight = mapWrapperRef.current?.getBoundingClientRect().height ?? 600
    const maxHeight = Math.max(220, Math.round(wrapperHeight - 64))
    const onMove = (moveEvent: PointerEvent): void => {
      const next = Math.max(180, Math.min(maxHeight, Math.round(startHeight + (startY - moveEvent.clientY))))
      setSheetHeightPx(next)
    }
    const stop = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      sheetDragCleanupRef.current = null
    }
    sheetDragCleanupRef.current = stop
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }, [])

  const reopenChart = (): void => {
    const active = snapshot.activeChart
    const activeDataset = active === null ? undefined : snapshot.datasets[active.datasetRef]
    const modeMatchesActive = active !== null && (
      isForecastMode
        ? active.kind === 'grid_forecast'
        : active.kind !== 'grid_forecast'
    )
    const isSinglePointChart = active !== null && (
      active.kind === 'weather_metric_cards'
      || (
        (active.kind === 'weather_timeseries' || active.kind === 'observation_timeseries')
        && (!Array.isArray(activeDataset) || activeDataset.length <= 1)
      )
    )
    if (active !== null && modeMatchesActive && (!isSinglePointChart || fetchStationObservations === undefined)) {
      controller.openPanel()
      return
    }
    const activeOnline = active?.stationId !== undefined && snapshot.stations[active.stationId]?.latest !== null
      ? active.stationId
      : undefined
    const selectedOnline = selected !== null && selected.latest !== null ? selected.stationId : undefined
    const plotStationId = typeof plot?.primary_station_id === 'string' ? plot.primary_station_id : undefined
    const plotOnline = plotStationId !== undefined && snapshot.stations[plotStationId]?.latest !== null
      ? plotStationId
      : undefined
    const anyOnline = Object.values(snapshot.stations).find(st => st.latest !== null)?.stationId
    const targetStationId = activeOnline ?? selectedOnline ?? plotOnline ?? anyOnline ?? selected?.stationId
    if (targetStationId !== undefined) {
      selectStation(targetStationId)
    } else if (active !== null) {
      controller.openPanel()
    }
  }

  const plotInfoCard = plot === null ? null : (
    <div className={css.infoWindow}>
      <Tooltip label={t('panel.close')} side="bottom"><button type="button" className={css.infoClose} onClick={() => {
        setDismissedPlotId(typeof plot.plot_id === 'string' ? plot.plot_id : null)
        if (typeof plot.primary_station_id === 'string') {
          setDismissedStationId(plot.primary_station_id)
        }
        setSelectedStationId(null)
        setLocalPlot(null)
      }} aria-label={t('panel.close')}><IconCloseOutlineRegular /></button></Tooltip>
      <div className={css.infoHeader}>
        <div className={css.infoTitle}>{String(plot.plot_name ?? plot.plot_id)}</div>
        <div className={css.infoId}>{String(plot.plot_id)}</div>
      </div>
      <div className={css.infoGrid}>
        <div className={css.infoGridCell}><span className={css.infoGridLabel}>{t('plot.location')}</span>{String(plot.town ?? '')} {String(plot.village ?? '')}</div>
        <div className={css.infoGridCell}><span className={css.infoGridLabel}>{t('plot.area')}</span>{String(plot.area_mu ?? '')}{t('plot.mu')}</div>
        <div className={css.infoGridCell}><span className={css.infoGridLabel}>{t('plot.crop')}</span>{String(plot.variety ?? plot.crop_type ?? '')}</div>
        <div className={css.infoGridCell}><span className={css.infoGridLabel}>{t('plot.station')}</span>{String(plot.primary_station_id ?? '')}</div>
      </div>
      <div className={css.infoActionsRow}>
        {sendPrompt === undefined && (typeof plot.primary_station_id !== 'string' || snapshot.stations[plot.primary_station_id] === undefined) ? null : (
          <button type="button" className={css.infoAction} disabled={analysis === 'pending'} onClick={openPlotStation}>{t('plot.stationShort')}</button>
        )}
        {sendPrompt === undefined ? null : (
          <>
            <button type="button" className={css.infoAction} disabled={analysis === 'pending'} onClick={() => { runPlotQuery('plot.forecastPrompt') }}>{t('plot.forecastShort')}</button>
            <button type="button" className={css.infoAction} disabled={analysis === 'pending'} onClick={() => { runPlotQuery('plot.riskPrompt') }}>{t('plot.riskShort')}</button>
          </>
        )}
      </div>
      {analysis === 'failed' ? <div className={css.infoError}>{t('panel.analyzeFailed')}</div> : null}
    </div>
  )

  const stationInfoCard = selected !== null && plot === null && !suppressStationCard ? (
    <div className={css.infoWindow}>
      <Tooltip label={t('panel.close')} side="bottom">
        <button type="button" className={css.infoClose} onClick={() => {
          setDismissedStationId(selected.stationId)
          setSelectedStationId(null)
        }} aria-label={t('panel.close')}>
          <IconCloseOutlineRegular />
        </button>
      </Tooltip>
      <div className={css.infoHeader}>
        <div><div className={css.infoTitle}>{selected.stationName}</div><div className={css.infoId}>{selected.stationId}</div></div>
        <span className={`${css.infoStatus} ${css[`infoStatus_${selected.status}`]}`}>{t(`status.${selected.status}`)}</span>
      </div>
      {selected.latest === null ? (
        <div className={css.infoRow}>{t(selected.status === 'offline' ? 'panel.offline' : 'panel.noData')}</div>
      ) : (
        <>
          <div className={css.infoTime}>
            {isForecastMode ? t('timeline.forecast') : t('timeline.observation')} · {formatLocalHour(selected.observedAt)}
          </div>
          <div className={css.infoMetrics}>
            <div><span>{t('metric.temperature')}</span><strong>{selected.latest.temperature ?? '—'}<small>℃</small></strong></div>
            <div><span>{t('metric.humidity')}</span><strong>{selected.latest.humidity ?? '—'}<small>%</small></strong></div>
            <div><span>{t('metric.windSpeed')}</span><strong>{formatMetricValue('windSpeed', selected.latest.windSpeed)}<small>{t('unit.windSpeed')}</small></strong></div>
            <div><span>{t('metric.precipitation')}</span><strong>{selected.latest.precipitation ?? '—'}<small>{t('unit.precipitation')}</small></strong></div>
            <div><span>{t('metric.soilMoisture')}</span><strong>{selected.latest.soilMoisture ?? '—'}<small>%</small></strong></div>
          </div>
        </>
      )}
      {sendPrompt === undefined || selected.latest === null ? null : (
        <div className={css.infoActionsRow}>
          <button
            type="button"
            className={css.infoAction}
            disabled={analysis === 'pending'}
            onClick={() => { runAnalysis(selected) }}
          >
            {analysis === 'pending' ? t('panel.analyzing') : t('panel.analyze')}
          </button>
        </div>
      )}
      {analysis === 'failed' ? <div className={css.infoError}>{t('panel.analyzeFailed')}</div> : null}
    </div>
  ) : null

  const activeTimelineIso = snapshot.timeline.slots[snapshot.timeline.activeIndex] ?? null
  useEffect(() => {
    onActiveTimeChange?.(activeTimelineIso)
  }, [activeTimelineIso, onActiveTimeChange])

  const canReopenChart = showChartDock
    && !chartDockVisible
    && bottomSheetOverlay === undefined
    && (snapshot.activeChart !== null || selected !== null || plot !== null || liveStationCount > 0)

  const defaultLegendCapsule = ((capStations && snapshot.stationsVisible) || (capRisk && snapshot.riskLayer.visible)) ? (
    <div className={css.mapLegendCapsule} role="region" aria-label={t('panel.stationLegend')}>
      {capStations && snapshot.stationsVisible ? (
        <div className={css.legendRow}>
          <span className={css.legendGroupLabel}>{t('legend.stations')}</span>
          {(['normal', 'no_data'] as const).map(status => (
            <span key={status} className={css.legendItem}>
              <i className={`${css.legendDot} ${css[`legend_${status}`]}`} />
              {t(`status.${status}`)}
            </span>
          ))}
        </div>
      ) : null}
      {capRisk && snapshot.riskLayer.visible ? (
        <div className={css.legendRow}>
          <span className={css.legendGroupLabel}>{t('legend.plots')}</span>
          {([
            ['high', 'layer.riskHigh'],
            ['moderate', 'layer.riskModerate'],
            ['low', 'layer.riskLow'],
            ['pending', 'layer.riskPending'],
          ] as const).map(([level, key]) => (
            <span key={level} className={css.legendItem}>
              <i className={`${css.legendSwatch} ${css[`risk_${level}`]}`} />
              {t(key)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  ) : null
  const legendCapsule = legendOverlay !== undefined ? legendOverlay : defaultLegendCapsule

  const zoomControls = (
    <div className={isSidebar ? `${css.mapZoomControls} ${css.mapZoomControlsSidebar}` : css.mapZoomControls}>
      <button
        type="button"
        className={css.mapZoomBtn}
        aria-label={t('map.zoomIn')}
        title={t('map.zoomIn')}
        onClick={() => { mapRef.current?.zoomIn() }}
      >
        <IconPlusOutlineRegular size={14} />
      </button>
      <button
        type="button"
        className={css.mapZoomBtn}
        aria-label={t('map.zoomOut')}
        title={t('map.zoomOut')}
        onClick={() => { mapRef.current?.zoomOut() }}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.5 8h11" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        className={css.mapZoomBtn}
        aria-label={t('map.resetView')}
        title={t('map.resetView')}
        onClick={() => {
          const map = mapRef.current
          if (map === null) return
          if (wuzhongBoundsRef.current !== null) {
            map.fitBounds(wuzhongBoundsRef.current, { padding: [24, 24], maxZoom: 12 })
          } else if (fitParcelsOnLoad && parcelBoundsRef.current !== null) {
            map.fitBounds(parcelBoundsRef.current, { padding: [30, 30], maxZoom: 16 })
          } else {
            safeFlyTo(map, OVERVIEW.longitude, OVERVIEW.latitude, OVERVIEW.height)
          }
        }}
      >
        <IconRefreshOutlineRegular size={14} />
      </button>
    </div>
  )

  const panelClass = isSidebar
    ? css.panelSidebar
    : !chartDockVisible
      ? css.panel
      : snapshot.chartExpanded
        ? `${css.panel} ${css.chartOpen} ${css.chartExpanded}`
        : `${css.panel} ${css.chartOpen}`

  return (
    <div className={panelClass}>
      <div ref={mapWrapperRef} className={css.mapWrapper}>
        {leafletAvailable ? (
          <div ref={containerRef} className={css.leafletContainer} role="region" aria-label={t('panel.title')} />
        ) : (
          <div className={css.placeholder}>
            {t('panel.leafletMissing')}
          </div>
        )}

        {leafletAvailable || topLeftOverlay !== undefined || topCenterOverlay !== undefined || topRightActions !== undefined ? (
          <div className={css.topHud}>
            <div className={css.topHudLeftColumn}>
              {topLeftOverlay !== undefined ? topLeftOverlay : leafletAvailable ? (
                <div className={css.topHudLeft}>
                  {plotLayer === undefined || plot !== null || selected !== null ? null : (
                    <div className={css.plotSearch} onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) setPlotSearch('')
                    }}>
                      <input value={plotSearch} onChange={(event) => { setPlotSearch(event.target.value) }} onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          setPlotSearch('')
                          event.currentTarget.blur()
                        }
                      }} placeholder={t('plot.search')} aria-label={t('plot.search')} />
                      {plotSearch.trim() === '' ? null : <div className={css.plotResults}>
                        {plotMatches.length === 0 ? <div>{t('plot.noMatches')}</div> : plotMatches.map(spec => <button type="button" key={spec.entityId} onClick={() => {
                          if (spec.properties === undefined) return
                          selectPlot(spec.properties)
                          setPlotSearch('')
                          const center = polygonCentroid(spec.ring) ?? spec.ring[0]
                          const map = mapRef.current
                          if (map !== null && center !== undefined) safeFlyTo(map, center[0], center[1], 3500)
                        }}>{String(spec.properties?.plot_name ?? spec.properties?.plot_id)} ({String(spec.properties?.plot_id)})</button>)}
                      </div>}
                    </div>
                  )}

                  {(liveStationCount > 0 || activeWarningsCount > 0 || highRiskCount > 0) ? (
                    <div className={css.situationPillBar}>
                      <i className={css.situationDot} />
                      <span>{t('situation.liveStations')} {liveStationCount}</span>
                      {activeWarningsCount > 0 ? (
                        <button
                          type="button"
                          className={css.situationWarn}
                          onClick={() => {
                            const nextVisible = !snapshot.warningsVisible
                            if (nextVisible) setLayersMenuOpen(false)
                            controller.setWarningsVisible(nextVisible)
                          }}
                        >
                          {t('situation.warnings')} {activeWarningsCount}
                        </button>
                      ) : null}
                      {highRiskCount > 0 ? <span className={css.situationDanger}>{t('situation.highRiskBases')} {highRiskCount}</span> : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {showInfoCards ? plotInfoCard : null}
              {showInfoCards ? stationInfoCard : null}
            </div>

            {topCenterOverlay === undefined ? <div className={css.topHudSpacer} /> : (
              <div className={css.topHudCenter}>{topCenterOverlay}</div>
            )}

            <div ref={layersWrapRef} className={css.topRightToolbar}>
              {topRightActions}
              {leafletAvailable && hasLayersMenu ? (
                <button
                  type="button"
                  className={layersMenuOpen || activeOverlayCount > 0
                    ? `${css.layerTrigger} ${css.layerTriggerActive}`
                    : css.layerTrigger}
                  aria-expanded={layersMenuOpen}
                  onClick={() => {
                    setLayersMenuOpen((open) => {
                      const next = !open
                      if (next && snapshot.warningsVisible) controller.setWarningsVisible(false)
                      return next
                    })
                  }}
                >
                  <IconLayersOutlineRegular size={14} />
                  <span>{t('layer.button')}</span>
                  {activeOverlayCount > 0 ? <span className={css.layerCountBadge}>{activeOverlayCount}</span> : null}
                </button>
              ) : null}
              {leafletAvailable && hasLayersMenu && layersMenuOpen ? (
                <div className={css.layerPopover} role="group" aria-label={t('layer.controls')}>
                  <div className={css.layerPopoverHeader}>
                    <span className={css.layerPopoverTitle}>{t('layer.controls')}</span>
                    <button
                      type="button"
                      className={css.layerPopoverClose}
                      aria-label={t('panel.close')}
                      onClick={() => { setLayersMenuOpen(false) }}
                    >
                      <IconCloseOutlineRegular size={14} />
                    </button>
                  </div>

                  {capBaseMap ? (
                    <div className={css.layerSection}>
                      <span className={css.layerSectionLabel}>{t('layer.sectionBaseMap')}</span>
                      <div className={css.baseMapGrid} role="radiogroup" aria-label={t('baseMap.label')}>
                        {BASE_MAPS.map(item => (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={baseMap === item.id}
                            aria-label={t(item.labelKey)}
                            className={baseMap === item.id ? `${css.baseMapCard} ${css.baseMapCardActive}` : css.baseMapCard}
                            onClick={() => { setBaseMap(item.id) }}
                          >
                            <span className={`${css.baseMapThumb} ${css[`baseMapThumb_${item.id}`]}`} aria-hidden="true" />
                            <span className={css.baseMapCardLabel}>{t(item.labelKey)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {capMetrics ? (
                    <div className={css.layerSection}>
                      <span className={css.layerSectionLabel}>{t('layer.sectionMetrics')}</span>
                      <div className={css.metricPillGrid}>
                        {DISPLAY_METRIC_OPTIONS.map(option => (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={activeDisplayMetric === option}
                            className={activeDisplayMetric === option ? `${css.metricPill} ${css.metricPillActive}` : css.metricPill}
                            onClick={() => { selectDisplayMetric(option) }}
                          >
                            {t(METRIC_LABEL_KEY[option])}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {hasOverlayToggles ? (
                    <div className={css.layerSection}>
                      <span className={css.layerSectionLabel}>{t('layer.sectionOverlays')}</span>
                      <div className={css.layerGroupCard}>
                        {capStations ? (
                          <div className={css.layerRow}>
                            <span className={css.layerRowLabel}>{t('layer.stations')}</span>
                            <Switch
                              checked={snapshot.stationsVisible}
                              onChange={(checked) => { controller.setStationsVisible(checked) }}
                              label={t('layer.stations')}
                            />
                          </div>
                        ) : null}
                        {capParcels && plotLayer !== undefined ? (
                          <div className={css.layerRow}>
                            <span className={css.layerRowLabel}>{t('layer.parcels')}</span>
                            <Switch
                              checked={plotLayer.visible}
                              onChange={(checked) => { controller.setLayerVisible('parcels', checked) }}
                              label={t('layer.parcels')}
                            />
                          </div>
                        ) : null}
                        {capGrid ? (
                          <>
                            <div className={css.layerRow}>
                              <span className={css.layerRowLabel}>{t(isObsTimelineSlot ? 'layer.observationGrid' : 'layer.grid')}</span>
                              <Switch
                                checked={gridVisible}
                                onChange={(checked) => { controller.setGridOverlay({ visible: checked }) }}
                                label={t(isObsTimelineSlot ? 'layer.observationGrid' : 'layer.grid')}
                              />
                            </div>
                            {gridVisible ? (
                              <div className={css.gridSubPanel}>
                                {!isObsTimelineSlot ? (
                                  <div className={css.gridSubBlock}>
                                    <span className={css.gridSubLabel}>{t('layer.sectionGridExtras')}</span>
                                    <div className={css.gridElementRow}>
                                      {FORECAST_EXTRA_GRID_OPTIONS.map(([code, key]) => (
                                        <button
                                          key={code}
                                          type="button"
                                          aria-pressed={activeGridProduct === code}
                                          className={activeGridProduct === code
                                            ? `${css.gridElementBtn} ${css.gridElementBtnActive}`
                                            : css.gridElementBtn}
                                          onClick={() => {
                                            controller.setGridOverlay({ productCode: code, visible: true, overlayUrl: null, validTime: null })
                                            const nextMetric = metricForGridProduct(code)
                                            if (nextMetric !== undefined) onMetricChange?.(nextMetric)
                                          }}
                                        >
                                          {t(key)}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}
                                <div className={css.layerSubRow}>
                                  <span className={css.layerRowLabel}>{t('layer.gridValues')}</span>
                                  <Switch
                                    checked={snapshot.gridOverlay.showValues}
                                    onChange={(checked) => { controller.setGridOverlay({ showValues: checked }) }}
                                    label={t('layer.gridValues')}
                                  />
                                </div>
                                <div className={css.gridSubBlock}>
                                  <span className={css.gridSubLabel}>{t('layer.sectionClipRegion')}</span>
                                  <div className={css.regionSegment}>
                                    {([
                                      ['ningxia', 'layer.clipNingxia'],
                                      ['wuzhong', 'layer.clipWuzhong'],
                                    ] as const).map(([region, key]) => (
                                      <button
                                        key={region}
                                        type="button"
                                        aria-pressed={snapshot.gridOverlay.clipRegion === region}
                                        className={snapshot.gridOverlay.clipRegion === region
                                          ? `${css.regionBtn} ${css.regionBtnActive}`
                                          : css.regionBtn}
                                        onClick={() => { controller.setGridOverlay({ clipRegion: region }) }}
                                      >
                                        {t(key)}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ) : null}
                          </>
                        ) : null}
                        {capWind ? (
                          <div className={css.layerRow}>
                            <span className={css.layerRowLabel}>{t('layer.windField')}</span>
                            <Switch
                              checked={windVisible}
                              onChange={(checked) => { controller.setGridOverlay({ windFieldVisible: checked }) }}
                              label={t('layer.windField')}
                            />
                          </div>
                        ) : null}
                        {capRisk ? (
                          <div className={css.layerRow}>
                            <span className={css.layerRowLabel}>{t('layer.risk')}</span>
                            <Switch
                              checked={snapshot.riskLayer.visible}
                              onChange={(checked) => { controller.setRiskLayerVisible(checked) }}
                              label={t('layer.risk')}
                            />
                          </div>
                        ) : null}
                        <div className={css.layerRow}>
                          <span className={css.layerRowLabel}>{t('layer.wuzhongBoundary')}</span>
                          <Switch
                            checked={wuzhongBoundaryVisible}
                            onChange={setWuzhongBoundaryVisible}
                            label={t('layer.wuzhongBoundary')}
                          />
                        </div>
                        <div className={css.layerRow}>
                          <span className={css.layerRowLabel}>{t('layer.ningxiaBoundary')}</span>
                          <Switch
                            checked={ningxiaBoundaryVisible}
                            onChange={setNingxiaBoundaryVisible}
                            label={t('layer.ningxiaBoundary')}
                          />
                        </div>
                        {capWarnings ? (
                          <div className={css.layerRow}>
                            <span className={css.layerRowLabel}>{t('layer.warnings')}</span>
                            <Switch
                              checked={snapshot.warningsVisible}
                              onChange={(checked) => {
                                if (checked) setLayersMenuOpen(false)
                                controller.setWarningsVisible(checked)
                              }}
                              label={t('layer.warnings')}
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {leafletAvailable && activeErrorKey !== null ? (
          <div className={css.mapErrorToast} role="alert">
            <span>{t(activeErrorKey)}</span>
            <button
              type="button"
              className={css.mapErrorClose}
              aria-label={t('panel.close')}
              onClick={() => {
                setMapError(null)
                controller.clearDashboardError()
              }}
            >
              <IconCloseOutlineRegular />
            </button>
          </div>
        ) : null}

        {leafletAvailable && snapshot.warningsVisible ? (
          <div className={css.warningsOverlay} role="region" aria-label={t('warnings.title')}>
            <div className={css.warningsHeader}>
              <span>{t('warnings.title')} ({snapshot.warnings.length})</span>
              <button
                type="button"
                className={css.warningsClose}
                onClick={() => { controller.setWarningsVisible(false) }}
                aria-label={t('panel.close')}
              >
                <IconCloseOutlineRegular />
              </button>
            </div>
            {snapshot.warnings.length === 0 ? (
              <div className={css.warningsEmpty}>{t('warnings.empty')}</div>
            ) : (
              <div className={css.warningsList}>
                {snapshot.warnings.map(item => (
                  <div
                    key={item.warningId}
                    className={item.severity === 'red' || item.severity === 'orange'
                      ? `${css.warningItem} ${css.warningItemRed}`
                      : css.warningItem}
                  >
                    <div className={css.warningItemHead}>
                      <span>{item.headline}</span>
                      <span>{item.isMock ? t('warnings.demo') : t('warnings.official')}</span>
                    </div>
                    <div className={css.warningItemMeta}>
                      {item.areaName ?? ''} · {formatLocalHour(item.issuedAt)}
                    </div>
                    <div className={css.warningItemBody}>{item.content}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {isSidebar ? (
          <>
            {leafletAvailable ? zoomControls : null}
            <div className={css.sidebarBottomOverlay}>
              {leafletAvailable && !hideLegendRow && (!chartDockVisible || !snapshot.chartExpanded) && (legendCapsule !== null || gridVisible || canReopenChart) ? (
                <div className={css.sidebarLegendRow}>
                  {legendCapsule}
                  {gridVisible ? (
                    <GridLegendBar
                      element={normalizeGridElement(activeGridProduct)}
                      label={snapshot.gridOverlay.legendLabel ?? t(gridProductLabelKey[activeGridProduct])}
                      validTimeText={snapshot.gridOverlay.validTime !== null ? formatLocalHour(snapshot.gridOverlay.validTime) : ''}
                      isObsSlot={false}
                      filterRange={gridFilterRange}
                      t={t}
                      onFilterChange={setGridFilterRange}
                    />
                  ) : null}
                  {canReopenChart ? (
                    <button type="button" className={css.reopenChartPill} onClick={reopenChart}>
                      <IconChevronUpOutlineRegular size={14} />
                      <span>{t('panel.reopenChart')}</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
              {leafletAvailable && chartDockVisible ? (
                <div
                  ref={sheetRef}
                  className={snapshot.chartExpanded ? `${css.chartSheet} ${css.chartSheetExpanded}` : css.chartSheet}
                  style={sheetHeightPx === null ? undefined : { height: `${sheetHeightPx}px` }}
                >
                  <WeatherPanel
                    controller={controller}
                    t={t}
                    variant="sheet"
                    activeStation={selected}
                    isForecastMode={isForecastMode}
                    onAnalyze={sendPrompt === undefined ? undefined : runAnalysis}
                    analysisState={analysis}
                    onResizeStart={handleSheetResizeStart}
                  />
                </div>
              ) : bottomSheetOverlay}
            </div>
          </>
        ) : leafletAvailable ? (
          <div className={bottomClearance ? `${css.mapBottomControls} ${css.mapBottomControlsRaised}` : css.mapBottomControls}>
            <div className={css.mapBottomRow}>
              {legendCapsule}
              {gridVisible ? (
                <GridLegendBar
                  element={normalizeGridElement(activeGridProduct)}
                  label={snapshot.gridOverlay.legendLabel ?? t(gridProductLabelKey[activeGridProduct])}
                  validTimeText={snapshot.gridOverlay.validTime !== null ? formatLocalHour(snapshot.gridOverlay.validTime) : ''}
                  isObsSlot={false}
                  filterRange={gridFilterRange}
                  t={t}
                  onFilterChange={setGridFilterRange}
                />
              ) : null}
              {zoomControls}
            </div>
              {!hideTimeline && (timelineOverride ?? (
                <MapTimelineBar
                  timeline={snapshot.timeline}
                  pivotIndex={snapshot.timeline.pivotIndex}
                  t={t}
                  onScrub={handleTimelineScrub}
                  onTogglePlay={handleTimelineTogglePlay}
                  onSwitchMode={handleTimelineModeSwitch}
                />
              ))}
          </div>
        ) : null}
      </div>
      {!hideTimeline && isSidebar && (timelineOverride !== undefined || (leafletAvailable && snapshot.timeline.slots.length > 0)) ? (
        <div className={css.sidebarTimelineFooter}>
          {timelineOverride ?? (
            <MapTimelineBar
              variant="compact"
              timeline={snapshot.timeline}
              pivotIndex={snapshot.timeline.pivotIndex}
              t={t}
              onScrub={handleTimelineScrub}
              onTogglePlay={handleTimelineTogglePlay}
              onSwitchMode={handleTimelineModeSwitch}
            />
          )}
        </div>
      ) : null}
      {!isSidebar && showChartDock ? <WeatherPanel controller={controller} t={t} /> : null}
      {!isSidebar && canReopenChart ? (
        <button
          type="button"
          className={css.reopenChartBar}
          onClick={reopenChart}
        >
          <IconChevronUpOutlineRegular />
          {t('panel.reopenChart')}
        </button>
      ) : null}
    </div>
  )
}
