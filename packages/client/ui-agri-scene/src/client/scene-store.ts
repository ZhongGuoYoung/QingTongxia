/**
 * Unified workspace store for the agri-scene demo. The toolview folds settled
 * `ui_actions` into this single state object; the Leaflet panel, the ECharts dock,
 * and the tool rows all read it. Leaflet lifecycle belongs to the panel that
 * binds itself on mount — the store only holds the scene actions to flush.
 *
 * Datasets keyed by `datasetRef` arrive with tool results; charts read them
 * through the store so Leaflet and ECharts never fetch their own copies.
 */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { AgriDashboardProjection } from '@deepseek-ai/dsh-agri-dashboard/client'
import { sanitizeActions, type UiAction, type UiActionsMeta } from './ui-protocol.ts'

/** Station health bucket. */
export type StationStatus = 'normal' | 'warning' | 'danger' | 'offline' | 'no_data'

/** Metric keys both charts and metric toggles understand. */
export type MetricKey = 'temperature' | 'humidity' | 'windSpeed' | 'precipitation' | 'soilMoisture'

const METRIC_KEYS: ReadonlySet<string> = new Set(['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture'])

/** Latest scalar readings of one station (elements may be null when unreported). */
export interface StationLatest {
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
}

/** Shared station identity and geometry stored by the scene layer. */
interface WorkspaceStationIdentity {
  readonly stationId: string
  readonly stationName: string
  readonly longitude: number
  readonly latitude: number
  /** Common Mock snapshot time used by the station catalog, when supplied. */
  readonly snapshotTime?: string
  readonly deviceStatus?: string
}

/** Reporting station with a current reading. */
export interface ReportingWorkspaceStation extends WorkspaceStationIdentity {
  readonly status: Exclude<StationStatus, 'offline' | 'no_data'>
  readonly observedAt: string
  readonly latest: StationLatest
}

/** Offline station without a usable current reading. */
export interface OfflineWorkspaceStation extends WorkspaceStationIdentity {
  readonly status: 'offline' | 'no_data'
  readonly observedAt: null
  readonly latest: null
}

/** Station as stored by the scene layer. */
export type WorkspaceStation = ReportingWorkspaceStation | OfflineWorkspaceStation

/** One hourly sample. */
export interface HourlyRow {
  readonly time: string
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
}

/** One grid-forecast sample whose elements may be missing (`null`). */
export interface GridForecastRow {
  readonly time: string
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
  readonly status?: 'ok' | 'missing' | 'suspect'
}

/** Chart kinds the dock can render. */
export type ChartKind = 'weather_timeseries' | 'grid_forecast' | 'observation_timeseries' | 'observation_comparison' | 'weather_metric_cards' | 'station_comparison' | 'abnormal_table'

/** One service observation; non-normal quality is not plotted as a valid value. */
export interface ObservationRow {
  readonly time: string
  readonly quality: string
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture?: number | null
}

/** A station and its observations for a shared comparison interval. */
export interface ObservationSeries {
  readonly stationId: string
  readonly rows: readonly ObservationRow[]
}

/** One service-supplied threshold rendered with the active chart. */
export interface ChartThreshold {
  readonly metric: MetricKey
  readonly value: number
  readonly operator: '≥' | '<'
  readonly level: 'warning' | 'danger'
}

/** The active chart configuration. */
export interface ActiveChart {
  readonly kind: ChartKind
  readonly stationId?: string
  readonly metrics: readonly MetricKey[]
  readonly datasetRef: string
  readonly startTime?: string
  readonly endTime?: string
  readonly sourceKind?: string
  /** Forecast issuance time supplied by the business service. */
  readonly issueTime?: string
  /** Multi-station line arrangement. */
  readonly layout?: 'overlay' | 'split'
  /** Thresholds returned by the deterministic risk service. */
  readonly thresholds?: readonly ChartThreshold[]
  /** Rule identifiers that produced the active risk assessment. */
  readonly ruleVersion?: string
  /** One-line model conclusion shown under the chart, when one came with the call. */
  readonly note?: string
}

/** The report dataset currently shown below the active chart. */
export interface ActiveReport {
  readonly datasetRef: string
}

/** One GeoJSON overlay layer loaded through scene.render_geojson. */
export interface WorkspaceLayer {
  readonly layerId: string
  readonly visible: boolean
  /** Key into `datasets` holding the FeatureCollection. */
  readonly datasetRef: string
}

/** Canonical archived forecast grid product codes (OTS versions for tem/pre/temmin/temmax). */
export type GridProductCode =
  | 'tem_ots'
  | 'temmax_ots'
  | 'temmin_ots'
  | 'pre_ots'
  | 'pre_ots_12'
  | 'rhu'
  | 'win'
  | 'vis'

/**
 * Resolve deprecated raw grid product codes (`tem`, `pre`, `temmin`, `temmax`)
 * to their OTS counterparts while leaving other elements unchanged.
 * @param code - Raw or canonical grid product code.
 * @returns Canonical product code accepted by the forecast grid catalog.
 */
export function canonicalGridProductCode(code: string | undefined): GridProductCode {
  switch (code?.trim().toLowerCase()) {
    case 'tem':
    case 'tem_ots':
      return 'tem_ots'
    case 'temmax':
    case 'temmax_ots':
      return 'temmax_ots'
    case 'temmin':
    case 'temmin_ots':
      return 'temmin_ots'
    case 'pre':
    case 'pre_ots':
      return 'pre_ots'
    case 'pre_ots_12':
      return 'pre_ots_12'
    case 'rhu':
      return 'rhu'
    case 'win':
      return 'win'
    case 'vis':
      return 'vis'
    default:
      return 'tem_ots'
  }
}

/** Active Leaflet forecast grid overlay state. */
export interface GridOverlayState {
  readonly visible: boolean
  readonly gridId: string | null
  readonly productCode: GridProductCode
  readonly validTime: string | null
  readonly bbox: readonly [readonly [number, number], readonly [number, number]] | null
  readonly overlayUrl: string | null
  readonly legendLabel: string | null
  readonly legendUnit: string | null
  /** Whether zoom-adaptive grid cell value labels are shown. */
  readonly showValues: boolean
  /** Whether the animated U/V wind streamline layer is active. */
  readonly windFieldVisible: boolean
  /** Administrative boundary used to clip grid cells and wind flow. */
  readonly clipRegion: 'ningxia' | 'wuzhong'
}

/** Risk coloring state applied over seed-corn base polygons. */
export interface RiskLayerState {
  readonly visible: boolean
  readonly plotRisks: Readonly<Record<string, { readonly riskLevel: string; readonly stageName?: string; readonly detail?: string }>>
}

/** Official meteorological disaster warning item displayed on the map. */
export interface WorkspaceWarning {
  readonly warningId: string
  readonly hazardType: string
  readonly severity: string
  readonly areaName: string | null
  readonly headline: string
  readonly content: string
  readonly issuedAt: string
  readonly expiresAt: string | null
  readonly isMock: boolean
}

/** Unified bottom timeline bar state (past 24h obs + future 72h 3-hourly forecast). */
export interface TimelineState {
  readonly slots: readonly string[]
  readonly activeIndex: number
  /** Index where forecast slots begin; indices strictly below this are observations. */
  readonly pivotIndex: number
  readonly playing: boolean
  readonly mode: 'observation' | 'forecast'
}

/** Session-log-safe metadata reference for a rendered thematic map PNG. */
export interface MapArtifactRef {
  readonly artifactId: string
  readonly style: 'official_report' | 'enterprise_brief'
  readonly title: string
  readonly element?: string
  readonly assessmentId?: string
  readonly dpi?: number
  readonly boundarySource?: string
}

/** Observable workspace state. */
export interface WorkspaceState {
  /** Plot selected through the map or restored dashboard state. */
  readonly selectedPlotId: string | null
  /** Whether the Scene panel is open (mirrors the sidebar tab). */
  readonly isOpen: boolean
  /** Station id set currently highlighted. */
  readonly highlightIds: readonly string[]
  /** Whether the weather-station marker layer is currently shown on the map. */
  readonly stationsVisible: boolean
  /** Station catalog by id. */
  readonly stations: Readonly<Record<string, WorkspaceStation>>
  /** Selected chart metrics (inheritable across follow-up queries). */
  readonly selectedMetrics: readonly MetricKey[]
  /** Time range label, kept for the data contract. */
  readonly timeRange: '24h'
  /** Which bottom panel is open, or null. */
  readonly activePanel: 'weather_chart' | null
  /** Whether the chart dock is expanded. */
  readonly chartExpanded: boolean
  /** The chart to render, or null when dock shows nothing. */
  readonly activeChart: ActiveChart | null
  /** The generated service-report draft to render, or null before generation. */
  readonly activeReport: ActiveReport | null
  /** GeoJSON overlay layers by layerId (parcels, risk zones, …). */
  readonly layers: Readonly<Record<string, WorkspaceLayer>>
  /** Dataset registry keyed by datasetRef. */
  readonly datasets: Readonly<Record<string, unknown>>
  /** Active Leaflet forecast grid overlay. */
  readonly gridOverlay: GridOverlayState
  /** Disaster risk polygon coloring layer. */
  readonly riskLayer: RiskLayerState
  /** Official meteorological warnings visibility toggle. */
  readonly warningsVisible: boolean
  /** Active official meteorological warnings loaded for the map overlay. */
  readonly warnings: readonly WorkspaceWarning[]
  /** Unified observation-to-forecast timeline state. */
  readonly timeline: TimelineState
  /** Session-log-safe thematic map artifacts indexed by artifactId. */
  readonly mapArtifacts: Readonly<Record<string, MapArtifactRef>>
  /** Whether the user manually customized map layers/timeline (prevents unintended reset). */
  readonly manualViewOverride: boolean
  /** Latest natural-language summary from a tool result. */
  readonly lastMessage: string | null
  /** Whether a mouse or toolbar mutation is waiting for Host acceptance. */
  readonly dashboardUpdating: boolean
  /** Whether the latest mouse or toolbar mutation was rejected. */
  readonly dashboardUpdateFailed: boolean
}

/** Execution callback the Leaflet panel registers on mount. */
export type SceneExecutor = (action: UiAction) => void

/** Host mutation callbacks supplied by the session-scoped Client plugin. */
export interface SceneDashboardBridge {
  /** Commit one plot and its associated station against an exact dashboard revision. */
  selectPlot(plotId: string, stationId: string, revision: number): Promise<boolean>
  /** Commit one map selection against an exact dashboard revision. */
  selectStation(stationId: string, revision: number): Promise<boolean>
  /** Commit toolbar metrics against an exact dashboard revision. */
  setMetrics(metrics: readonly MetricKey[], revision: number): Promise<boolean>
}

/** Seeded empty state. */
const INITIAL: WorkspaceState = {
  selectedPlotId: null,
  isOpen: false,
  highlightIds: [],
  stationsVisible: true,
  stations: {},
  selectedMetrics: ['temperature', 'precipitation'],
  timeRange: '24h',
  activePanel: null,
  chartExpanded: false,
  activeChart: null,
  activeReport: null,
  layers: {},
  datasets: {},
  gridOverlay: {
    visible: false,
    gridId: null,
    productCode: 'tem_ots',
    validTime: null,
    bbox: null,
    overlayUrl: null,
    legendLabel: null,
    legendUnit: null,
    showValues: false,
    windFieldVisible: false,
    clipRegion: 'wuzhong',
  },
  riskLayer: {
    visible: false,
    plotRisks: {},
  },
  warningsVisible: false,
  warnings: [],
  timeline: {
    slots: [],
    activeIndex: 0,
    pivotIndex: 0,
    playing: false,
    mode: 'observation',
  },
  mapArtifacts: {},
  manualViewOverride: false,
  lastMessage: null,
  dashboardUpdating: false,
  dashboardUpdateFailed: false,
}

/** Read a string field from an unknown payload. */
function str(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** Read a string-array field from an unknown payload. */
function strArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item !== '')
}

/** Keep only metric keys the chart components understand. */
function metricArray(value: unknown): MetricKey[] {
  return strArray(value).filter((item): item is MetricKey => METRIC_KEYS.has(item))
}

/** Keep only complete service-supplied chart thresholds. */
function thresholdArray(value: unknown): ChartThreshold[] {
  if (!Array.isArray(value)) return []
  const thresholds: ChartThreshold[] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue
    const record = item as Record<string, unknown>
    const metric = str(record.metric)
    if (metric === undefined || !METRIC_KEYS.has(metric)) continue
    if (typeof record.value !== 'number') continue
    if (record.operator !== '≥' && record.operator !== '<') continue
    if (record.level !== 'warning' && record.level !== 'danger') continue
    thresholds.push({ metric: metric as MetricKey, value: record.value, operator: record.operator, level: record.level })
  }
  return thresholds
}

/** Narrow an unknown stations payload into the WorkspaceStation record. */
function narrowStations(raw: unknown): Record<string, WorkspaceStation> {
  if (!Array.isArray(raw)) return {}
  const out: Record<string, WorkspaceStation> = {}
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue
    const record = item as Record<string, unknown>
    const id = str(record.stationId)
    const lon = typeof record.longitude === 'number' ? record.longitude : undefined
    const lat = typeof record.latitude === 'number' ? record.latitude : undefined
    const snapshotTime = str(record.snapshotTime)
    const deviceStatus = str(record.deviceStatus)
    if (id === undefined || lon === undefined || lat === undefined) continue
    const identity = {
      stationId: id,
      stationName: str(record.stationName) ?? id,
      longitude: lon,
      latitude: lat,
      ...(snapshotTime === undefined ? {} : { snapshotTime }),
      ...(deviceStatus === undefined ? {} : { deviceStatus }),
    }
    if (record.status === 'offline' || record.status === 'no_data') {
      out[id] = { ...identity, status: record.status, observedAt: null, latest: null }
      continue
    }
    const status = record.status === 'normal' || record.status === 'warning' || record.status === 'danger'
      ? record.status
      : undefined
    const observedAt = str(record.observedAt)
    const latest = typeof record.latest === 'object' && record.latest !== null
      ? record.latest as Record<string, unknown>
      : undefined
    if (status === undefined || observedAt === undefined || latest === undefined) continue
    if (
      typeof latest.temperature !== 'number'
      || typeof latest.humidity !== 'number'
      || typeof latest.windSpeed !== 'number'
      || typeof latest.precipitation !== 'number'
      || typeof latest.soilMoisture !== 'number'
    ) continue
    out[id] = {
      ...identity,
      status,
      observedAt,
      latest: {
        temperature: latest.temperature,
        humidity: latest.humidity,
        windSpeed: latest.windSpeed,
        precipitation: latest.precipitation,
        soilMoisture: latest.soilMoisture,
      },
    }
  }
  return out
}

/** Merge incoming GeoJSON features into an existing FeatureCollection without dropping other plots. */
function mergeFeatureCollections(existing: unknown, incoming: unknown): unknown {
  if (typeof existing !== 'object' || existing === null || typeof incoming !== 'object' || incoming === null) {
    return incoming
  }
  const prevFeatures = (existing as { features?: unknown }).features
  const nextFeatures = (incoming as { features?: unknown }).features
  if (!Array.isArray(prevFeatures) || !Array.isArray(nextFeatures)) return incoming
  const merged = [...prevFeatures]
  const keyOf = (feature: unknown): string | undefined => {
    if (typeof feature !== 'object' || feature === null) return undefined
    const props = (feature as { properties?: unknown }).properties
    if (typeof props === 'object' && props !== null) {
      const plotId = str((props as { plot_id?: unknown }).plot_id)
      if (plotId !== undefined) return `plot:${plotId}`
    }
    return str((feature as { id?: unknown }).id)
  }
  const indexByKey = new Map<string, number>()
  for (let i = 0; i < merged.length; i += 1) {
    const key = keyOf(merged[i])
    if (key !== undefined) indexByKey.set(key, i)
  }
  for (const feature of nextFeatures) {
    const key = keyOf(feature)
    const idx = key === undefined ? undefined : indexByKey.get(key)
    if (idx !== undefined) {
      merged[idx] = feature
    } else {
      if (key !== undefined) indexByKey.set(key, merged.length)
      merged.push(feature)
    }
  }
  return { type: 'FeatureCollection', features: merged }
}

/** Build a lightweight fingerprint for one presentation envelope to skip duplicate dispatches. */
function presentationKey(message: string, datasets?: Readonly<Record<string, unknown>>): string {
  const keys = datasets === undefined ? '' : Object.keys(datasets).sort().join(',')
  return `${message}\u0000${keys}`
}

/** Build a lightweight signature for one ui_actions envelope. */
function metaSignature(meta: UiActionsMeta): string {
  const actionTypes = meta.ui_actions.map(item => item.type).join(',')
  return `${presentationKey(meta.message, meta.datasets)}\u0001${actionTypes}`
}

/** Match a target timestamp against timeline slots (exact ISO, hour prefix, or nearest within 6h). */
function resolveTimelineSlotIndex(slots: readonly string[], targetTime: string): number {
  const targetMs = Date.parse(targetTime)
  if (Number.isFinite(targetMs)) {
    const exact = slots.findIndex(slot => Date.parse(slot) === targetMs)
    if (exact >= 0) return exact
  }
  const prefix = targetTime.slice(0, 13)
  const byPrefix = slots.findIndex(slot => slot.startsWith(prefix))
  if (byPrefix >= 0) return byPrefix
  if (!Number.isFinite(targetMs)) return -1
  let bestIndex = -1
  let bestDiff = 6 * 3_600_000
  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i]
    if (slot === undefined) continue
    const slotMs = Date.parse(slot)
    if (!Number.isFinite(slotMs)) continue
    const diff = Math.abs(slotMs - targetMs)
    if (diff <= bestDiff) {
      bestDiff = diff
      bestIndex = i
    }
  }
  return bestIndex
}

const CHART_ONLY_ACTIONS: ReadonlySet<UiAction['type']> = new Set([
  'panel.open',
  'panel.close',
  'panel.expand',
  'chart.render',
  'chart.clear',
  'table.render',
  'report.render',
])

/**
 * The workspace store: folds ui_actions into state and forwards scene actions
 * to the bound Leaflet executor, queueing them until a panel binds.
 */
export class SceneStore {
  /** Observable state consumed by the Session-scoped React tree. */
  readonly state = createSnapshotStore<WorkspaceState>(INITIAL)
  private executor: SceneExecutor | null = null
  private readonly queue: UiAction[] = []
  private readonly lifetime = new AbortController()
  private readonly appliedCallIds = new Set<string>()
  private dashboardRevision = -1
  private lastPresentationKey: string | null = null
  private lastSyncedMetaSig: string | null = null
  private catalogCleared = false

  constructor(private readonly dashboardBridge?: SceneDashboardBridge, private readonly closeScene?: () => void) {}

  /**
   * Replace browser-derived query state with one newer durable projection.
   * @param snapshot - Authoritative Session projection snapshot.
   */
  syncDashboard(snapshot: AgriDashboardProjection): void {
    if (this.lifetime.signal.aborted || snapshot.revision <= this.dashboardRevision) return
    this.dashboardRevision = snapshot.revision
    const value = this.state.getSnapshot()
    const isGridForecastChart = value.activeChart?.kind === 'grid_forecast'
    const preserveLocalChart = snapshot.presentation === null
      && value.activePanel === 'weather_chart'
      && value.activeChart !== null
      && (
        isGridForecastChart
        || (
          value.activeChart.stationId !== undefined
          && snapshot.stationIds.length === 1
          && snapshot.stationIds[0] === value.activeChart.stationId
        )
      )
    this.state.set({
      ...value,
      selectedPlotId: snapshot.selectedPlotId ?? null,
      highlightIds: [...snapshot.stationIds],
      selectedMetrics: [...snapshot.metrics],
      activePanel: snapshot.panelOpen && snapshot.presentation !== null
        ? 'weather_chart'
        : preserveLocalChart
          ? 'weather_chart'
          : null,
      chartExpanded: snapshot.panelOpen && snapshot.presentation !== null
        ? value.chartExpanded
        : preserveLocalChart
          ? value.chartExpanded
          : false,
      activeChart: snapshot.presentation === null
        ? value.activeChart !== null
          ? isGridForecastChart
            ? value.activeChart
            : { ...value.activeChart, metrics: [...snapshot.metrics] }
          : null
        : value.activeChart,
      dashboardUpdating: false,
      dashboardUpdateFailed: false,
    })
    if (snapshot.presentation === null) {
      this.lastPresentationKey = null
      this.lastSyncedMetaSig = null
      this.forward({ type: 'scene.highlight', payload: { objectType: 'station', objectIds: [...snapshot.stationIds] } })
      return
    }
    const nextKey = presentationKey(snapshot.presentation.message, snapshot.presentation.datasets)
    const actions = snapshot.presentation.actions as readonly UiAction[]
    const meta: UiActionsMeta = {
      type: 'ui_actions',
      message: snapshot.presentation.message,
      ui_actions: actions,
      datasets: snapshot.presentation.datasets,
    }
    if (nextKey === this.lastPresentationKey) {
      // Metric/layout rewrite on the same presentation: update only chart/panel state
      // without re-flying the camera or resetting map layers.
      const chartActions = sanitizeActions(actions).filter(item => CHART_ONLY_ACTIONS.has(item.type))
      for (const item of chartActions) this.applyAction(item)
      this.lastSyncedMetaSig = metaSignature(meta)
      return
    }
    this.lastPresentationKey = nextKey
    this.lastSyncedMetaSig = metaSignature(meta)
    this.applyMeta(meta)
  }

  /**
   * Fold one settled meta into state and forward scene actions.
   * @param meta - Validated tool presentation metadata.
   * @param callId - Optional tool call identifier used to prevent duplicate replay on remount.
   */
  dispatch(meta: UiActionsMeta, callId?: string): void {
    if (this.lifetime.signal.aborted) return
    if (callId !== undefined) {
      if (this.appliedCallIds.has(callId)) return
      this.appliedCallIds.add(callId)
      if (this.lastSyncedMetaSig !== null && metaSignature(meta) === this.lastSyncedMetaSig) {
        this.lastSyncedMetaSig = null
        return
      }
    }
    this.applyMeta(meta)
  }

  private applyMeta(meta: UiActionsMeta): void {
    this.state.set({ ...this.state.getSnapshot(), lastMessage: meta.message })
    const incomingDatasets = meta.datasets
    if (incomingDatasets !== undefined) {
      const value = this.state.getSnapshot()
      this.state.set({ ...value, datasets: { ...value.datasets, ...incomingDatasets } })
    }
    const actions = sanitizeActions(meta.ui_actions)
    for (const action of actions) this.applyAction(action)
  }

  /** Apply one whitelisted action to state. */
  private applyAction(action: UiAction): void {
    const { type, payload } = action
    switch (type) {
      case 'scene.render_stations': {
        const value = this.state.getSnapshot()
        const explicitMetric = str(payload.metric)
        const nextMetrics: readonly MetricKey[] = explicitMetric !== undefined && METRIC_KEYS.has(explicitMetric)
          ? [explicitMetric as MetricKey]
          : value.selectedMetrics
        this.state.set({
          ...value,
          stations: narrowStations(payload.stations),
          selectedMetrics: nextMetrics,
          isOpen: true,
        })
        this.forward(action)
        return
      }
      case 'scene.highlight':
        this.state.set({
          ...this.state.getSnapshot(),
          highlightIds: (() => {
            const objectIds = strArray(payload.objectIds)
            const stationId = str(payload.stationId)
            return objectIds.length > 0 ? objectIds : stationId === undefined ? [] : [stationId]
          })(),
        })
        this.forward(action)
        return
      case 'scene.clear':
        this.catalogCleared = true
        this.state.set({
          ...this.state.getSnapshot(),
          stations: {},
          highlightIds: [],
          selectedPlotId: null,
          layers: {},
          activeReport: null,
          activeChart: null,
          activePanel: null,
          chartExpanded: false,
          riskLayer: { visible: false, plotRisks: {} },
          gridOverlay: INITIAL.gridOverlay,
        })
        this.forward(action)
        return
      case 'scene.render_geojson': {
        const layerId = str(payload.layerId)
        if (layerId === undefined) return
        const value = this.state.getSnapshot()
        const datasetRef = str(payload.datasetRef) ?? ''
        const existingLayer = value.layers[layerId]
        let nextDatasets = value.datasets
        if (payload.merge === true && existingLayer !== undefined && datasetRef !== '') {
          const merged = mergeFeatureCollections(
            value.datasets[existingLayer.datasetRef],
            value.datasets[datasetRef],
          )
          nextDatasets = { ...value.datasets, [datasetRef]: merged }
        }
        const nextSelectedPlot = str(payload.selectedPlotId)
        this.state.set({
          ...value,
          ...(nextSelectedPlot === undefined ? {} : { selectedPlotId: nextSelectedPlot }),
          datasets: nextDatasets,
          layers: {
            ...value.layers,
            [layerId]: { layerId, visible: payload.visible !== false, datasetRef },
          },
        })
        this.forward(action)
        return
      }
      case 'scene.set_layer_visibility': {
        const layerId = str(payload.layerId)
        if (layerId === undefined) return
        const value = this.state.getSnapshot()
        const current = value.layers[layerId]
        if (current === undefined) return
        const visible = payload.visible !== false
        this.state.set({
          ...value,
          layers: { ...value.layers, [layerId]: { ...current, visible } },
        })
        this.forward(action)
        return
      }
      case 'scene.fly_to':
        this.forward(action)
        return
      case 'panel.open': {
        const value = this.state.getSnapshot()
        if (payload.panel === 'scene') {
          this.state.set({ ...value, isOpen: true })
          return
        }
        this.state.set({ ...value, activePanel: 'weather_chart', chartExpanded: false, isOpen: true })
        return
      }
      case 'panel.close':
        if (payload.panel === 'scene') {
          this.closeScene?.()
          return
        }
        this.state.set({ ...this.state.getSnapshot(), activePanel: null, chartExpanded: false })
        return
      case 'panel.expand':
        this.state.set({ ...this.state.getSnapshot(), chartExpanded: true })
        return
      case 'chart.render': {
        const metrics = metricArray(payload.metrics)
        const thresholds = thresholdArray(payload.thresholds)
        const ruleVersion = str(payload.ruleVersion)
        const value = this.state.getSnapshot()
        const stationId = str(payload.stationId)
        const startTime = str(payload.startTime)
        const endTime = str(payload.endTime)
        const sourceKind = str(payload.sourceKind)
        const issueTime = str(payload.issueTime)
        const note = str(payload.annotation)
        const layout = payload.layout === 'split' ? 'split' : payload.layout === 'overlay' ? 'overlay' : undefined
        // Recorded forecast actions use weather_timeseries; restore them with the
        // time-axis renderer that retains each element's native sampling times.
        const chartType = payload.chartType === 'weather_timeseries' && sourceKind === 'forecast'
          ? 'grid_forecast'
          : payload.chartType
        this.state.set({
          ...value,
          activePanel: 'weather_chart',
          chartExpanded: false,
          activeReport: null,
          selectedMetrics: metrics.length > 0 ? metrics : value.selectedMetrics,
          activeChart: {
            kind: (chartType === 'weather_timeseries'
              || chartType === 'grid_forecast'
              || chartType === 'observation_timeseries'
              || chartType === 'observation_comparison'
              || chartType === 'weather_metric_cards'
              || chartType === 'station_comparison'
              || chartType === 'abnormal_table')
              ? chartType
              : 'weather_timeseries',
            ...(stationId === undefined ? {} : { stationId }),
            metrics: metrics.length > 0 ? metrics : value.selectedMetrics,
            datasetRef: str(payload.datasetRef) ?? '',
            ...(startTime === undefined ? {} : { startTime }),
            ...(endTime === undefined ? {} : { endTime }),
            ...(sourceKind === undefined ? {} : { sourceKind }),
            ...(issueTime === undefined ? {} : { issueTime }),
            ...(layout === undefined ? {} : { layout }),
            ...(thresholds.length === 0 ? {} : { thresholds }),
            ...(ruleVersion === undefined ? {} : { ruleVersion }),
            ...(note === undefined ? {} : { note }),
          },
        })
        return
      }
      case 'table.render': {
        const metrics = metricArray(payload.metrics)
        const value = this.state.getSnapshot()
        this.state.set({
          ...value,
          activePanel: 'weather_chart',
          chartExpanded: false,
          activeChart: {
            kind: 'abnormal_table',
            metrics: metrics.length > 0 ? metrics : value.selectedMetrics,
            datasetRef: str(payload.datasetRef) ?? '',
          },
        })
        return
      }
      case 'chart.clear': {
        const value = this.state.getSnapshot()
        this.state.set({
          ...value,
          activeChart: null,
          ...(value.activeReport === null ? { activePanel: null, chartExpanded: false } : {}),
        })
        return
      }
      case 'report.render': {
        const datasetRef = str(payload.datasetRef)
        if (datasetRef === undefined) return
        this.state.set({
          ...this.state.getSnapshot(),
          activePanel: 'weather_chart',
          chartExpanded: false,
          activeReport: { datasetRef },
        })
        return
      }
      case 'scene.render_grid_overlay': {
        const value = this.state.getSnapshot()
        const rawCode = str(payload.productCode)
        const productCode = rawCode === undefined ? value.gridOverlay.productCode : canonicalGridProductCode(rawCode)
        const rawBbox = payload.bbox
        const bbox: GridOverlayState['bbox'] =
          Array.isArray(rawBbox) && rawBbox.length === 2
          && Array.isArray(rawBbox[0]) && Array.isArray(rawBbox[1])
            ? [[Number(rawBbox[0][0]), Number(rawBbox[0][1])], [Number(rawBbox[1][0]), Number(rawBbox[1][1])]]
            : value.gridOverlay.bbox
        this.state.set({
          ...value,
          gridOverlay: {
            ...value.gridOverlay,
            visible: payload.visible !== false,
            gridId: str(payload.gridId) ?? value.gridOverlay.gridId,
            productCode,
            validTime: str(payload.validTime) ?? value.gridOverlay.validTime,
            bbox,
            overlayUrl: str(payload.overlayUrl) ?? value.gridOverlay.overlayUrl,
            legendLabel: str(payload.legendLabel) ?? value.gridOverlay.legendLabel,
            legendUnit: str(payload.legendUnit) ?? value.gridOverlay.legendUnit,
          },
        })
        this.forward(action)
        return
      }
      case 'scene.render_risk_layer': {
        const value = this.state.getSnapshot()
        const incoming = typeof payload.plotRisks === 'object' && payload.plotRisks !== null
          ? payload.plotRisks as Record<string, { readonly riskLevel: string; readonly stageName?: string; readonly detail?: string }>
          : {}
        const nextSelectedPlot = str(payload.selectedPlotId)
        this.state.set({
          ...value,
          ...(nextSelectedPlot === undefined ? {} : { selectedPlotId: nextSelectedPlot }),
          riskLayer: {
            visible: payload.visible !== false,
            plotRisks: payload.replace === true ? incoming : { ...value.riskLayer.plotRisks, ...incoming },
          },
        })
        this.forward(action)
        return
      }
      case 'scene.set_timeline': {
        const value = this.state.getSnapshot()
        const slots = strArray(payload.slots)
        const nextSlots = slots.length > 0 ? slots : value.timeline.slots
        const explicitMode = payload.mode === 'observation' || payload.mode === 'forecast'
          ? payload.mode
          : undefined
        const nextPivot = typeof payload.pivotIndex === 'number'
          ? Math.max(0, Math.min(nextSlots.length, Math.trunc(payload.pivotIndex)))
          : slots.length > 0
            ? (explicitMode === 'forecast' ? 0 : nextSlots.length)
            : value.timeline.pivotIndex
        const targetTime = str(payload.validTime)
        let activeIndex = typeof payload.activeIndex === 'number'
          ? Math.max(0, Math.min(Math.max(0, nextSlots.length - 1), Math.trunc(payload.activeIndex)))
          : Math.min(value.timeline.activeIndex, Math.max(0, nextSlots.length - 1))
        if (targetTime !== undefined && nextSlots.length > 0) {
          const found = resolveTimelineSlotIndex(nextSlots, targetTime)
          if (found >= 0) activeIndex = found
        }
        const mode = explicitMode ?? (activeIndex < nextPivot ? 'observation' : 'forecast')
        this.state.set({
          ...value,
          timeline: {
            slots: nextSlots,
            activeIndex: Math.max(0, activeIndex),
            pivotIndex: nextPivot,
            playing: payload.playing === true,
            mode,
          },
        })
        this.forward(action)
        return
      }
      case 'map_artifact.render': {
        const artifactId = str(payload.artifactId)
        if (artifactId === undefined) return
        const style = payload.style === 'enterprise_brief' ? 'enterprise_brief' : 'official_report'
        const element = str(payload.element)
        const assessmentId = str(payload.assessmentId)
        const boundarySource = str(payload.boundarySource)
        const value = this.state.getSnapshot()
        this.state.set({
          ...value,
          mapArtifacts: {
            ...value.mapArtifacts,
            [artifactId]: {
              artifactId,
              style,
              title: str(payload.title) ?? artifactId,
              ...(element === undefined ? {} : { element }),
              ...(assessmentId === undefined ? {} : { assessmentId }),
              ...(typeof payload.dpi === 'number' ? { dpi: payload.dpi } : {}),
              ...(boundarySource === undefined ? {} : { boundarySource }),
            },
          },
        })
        return
      }
      default:
        return
    }
  }

  /** Forward a scene action to the bound Leaflet executor, or queue it. */
  private forward(action: UiAction): void {
    if (this.executor !== null) {
      this.executor(action)
    } else {
      this.queue.push(action)
    }
  }

  /**
   * Bind a mounted Leaflet executor and flush queued actions.
   * @param executor - Action consumer owned by the mounted panel.
   * @returns A disposer that detaches this exact executor.
   */
  bindMap(executor: SceneExecutor): () => void {
    this.executor = executor
    this.state.set({ ...this.state.getSnapshot(), isOpen: true })
    const queued = this.queue.splice(0)
    for (const action of queued) executor(action)
    return () => {
      if (this.executor === executor) {
        this.executor = null
        this.state.set({ ...this.state.getSnapshot(), isOpen: false })
      }
    }
  }

  /**
   * Select one plot from the map and persist its primary station with it.
   * @param plotId - selected plot identifier.
   * @param stationId - plot's primary weather-station identifier.
   * @returns Whether the durable or local selection was accepted.
   */
  async selectPlot(plotId: string, stationId: string): Promise<boolean> {
    const value = this.state.getSnapshot()
    if (this.dashboardBridge === undefined) {
      this.state.set({ ...value, selectedPlotId: plotId })
      return true
    }
    this.state.set({ ...value, dashboardUpdating: true, dashboardUpdateFailed: false })
    try {
      const accepted = await this.dashboardBridge.selectPlot(plotId, stationId, this.dashboardRevision)
      if (accepted) return true
    } catch {
      /* fall back to local map selection when the session has no live agent */
    }
    if (!this.lifetime.signal.aborted) {
      this.state.set({
        ...this.state.getSnapshot(),
        selectedPlotId: plotId,
        dashboardUpdating: false,
        dashboardUpdateFailed: false,
      })
    }
    return true
  }

  /**
   * Select one station from the map and open its chart dock. The map loads the
   * requested observation series separately; the catalog provides only the
   * latest reading. Unknown stations are a no-op.
   * @param stationId - the station the user clicked.
   * @returns Whether the station exists and its selection was accepted.
   */
  async selectStation(stationId: string): Promise<boolean> {
    const value = this.state.getSnapshot()
    if (value.stations[stationId] === undefined) return false
    if (this.dashboardBridge !== undefined) {
      this.state.set({ ...value, dashboardUpdating: true, dashboardUpdateFailed: false })
      try {
        const accepted = await this.dashboardBridge.selectStation(stationId, this.dashboardRevision)
        if (accepted) return true
      } catch {
        /* fall back to local station selection when the session has no live agent */
      }
      if (!this.lifetime.signal.aborted) {
        const current = this.state.getSnapshot()
        this.state.set({
          ...current,
          isOpen: true,
          selectedPlotId: null,
          highlightIds: [stationId],
          dashboardUpdating: false,
          dashboardUpdateFailed: false,
        })
        this.forward({ type: 'scene.highlight', payload: { objectType: 'station', objectIds: [stationId] } })
      }
      return true
    }
    this.state.set({
      ...value,
      isOpen: true,
      selectedPlotId: null,
      highlightIds: [stationId],
      activePanel: 'weather_chart',
      chartExpanded: false,
      activeReport: null,
      activeChart: {
        kind: 'weather_timeseries',
        stationId,
        metrics: value.selectedMetrics,
        datasetRef: `weather:${stationId}:24h`,
      },
    })
    this.forward({ type: 'scene.highlight', payload: { objectType: 'station', objectIds: [stationId] } })
    return true
  }

  /**
   * Toggle one metric in the chart dock.
   * @param metric - Metric to add or remove.
   * @returns Whether the selection changed and any durable update was accepted.
   */
  async toggleMetric(metric: MetricKey): Promise<boolean> {
    const value = this.state.getSnapshot()
    if (value.activeChart?.kind === 'grid_forecast') {
      if (metric === 'soilMoisture') return false
      const set = new Set(value.activeChart.metrics)
      if (set.has(metric)) {
        if (set.size === 1) return false
        set.delete(metric)
      } else {
        set.add(metric)
      }
      const nextMetrics = [...set]
      this.state.set({
        ...value,
        activeChart: { ...value.activeChart, metrics: nextMetrics },
      })
      return true
    }
    const set = new Set(value.selectedMetrics)
    if (set.has(metric)) {
      if (set.size === 1) return false
      set.delete(metric)
    } else {
      set.add(metric)
    }
    const selectedMetrics = [...set]
    if (this.dashboardBridge !== undefined) {
      this.state.set({ ...value, dashboardUpdating: true, dashboardUpdateFailed: false })
      try {
        const accepted = await this.dashboardBridge.setMetrics(selectedMetrics, this.dashboardRevision)
        if (accepted) return true
      } catch {
        /* fall back to local chart metric toggle when the session has no live agent */
      }
      if (!this.lifetime.signal.aborted) {
        const current = this.state.getSnapshot()
        this.state.set({
          ...current,
          selectedMetrics,
          activeChart: current.activeChart?.kind === 'weather_timeseries'
            ? { ...current.activeChart, metrics: selectedMetrics }
            : current.activeChart,
          dashboardUpdating: false,
          dashboardUpdateFailed: false,
        })
      }
      return true
    }
    this.state.set({
      ...value,
      selectedMetrics,
      activeChart: value.activeChart?.kind === 'weather_timeseries'
        ? { ...value.activeChart, metrics: selectedMetrics }
        : value.activeChart,
    })
    return true
  }

  /** Toolbar: close the chart dock. */
  closePanel(): void {
    this.state.set({ ...this.state.getSnapshot(), activePanel: null, chartExpanded: false })
  }

  /** Toolbar: re-open the closed chart dock when a chart or report is loaded. */
  openPanel(): void {
    const value = this.state.getSnapshot()
    if (value.activeChart === null && value.activeReport === null) return
    this.state.set({ ...value, activePanel: 'weather_chart', chartExpanded: false })
  }

  /** Toolbar: collapse/expand the chart dock. */
  toggleExpand(): void {
    const value = this.state.getSnapshot()
    this.state.set({ ...value, chartExpanded: !value.chartExpanded })
  }

  /**
   * Hydrate default live station observations and plot outlines on initial ScenePanel mount.
   * @param stations - Station catalog entries.
   * @param plotsFeatureCollection - Plot features to populate the map catalog.
   */
  hydrateDefaultCatalog(
    stations: readonly WorkspaceStation[],
    plotsFeatureCollection?: unknown,
  ): void {
    if (this.catalogCleared) return
    const value = this.state.getSnapshot()
    if (Object.keys(value.stations).length > 0 && value.layers.parcels !== undefined && value.manualViewOverride) return
    const nextStations: Record<string, WorkspaceStation> = { ...value.stations }
    for (const station of stations) {
      nextStations[station.stationId] = station
    }
    const addingParcels = plotsFeatureCollection !== undefined && value.layers.parcels === undefined
    const nextDatasets = plotsFeatureCollection === undefined
      ? value.datasets
      : { ...value.datasets, 'catalog:parcels': plotsFeatureCollection }
    const nextLayers = plotsFeatureCollection === undefined
      ? value.layers
      : {
          ...value.layers,
          parcels: value.layers.parcels ?? {
            layerId: 'parcels',
            visible: true,
            datasetRef: 'catalog:parcels',
          },
        }
    this.state.set({
      ...value,
      stations: nextStations,
      datasets: nextDatasets,
      layers: nextLayers,
    })
    if (addingParcels) {
      this.forward({
        type: 'scene.render_geojson',
        payload: { layerId: 'parcels', datasetRef: 'catalog:parcels', visible: true },
      })
    }
  }

  /**
   * Store active official meteorological warnings fetched for the map overlay.
   * @param warnings - Official weather warning entries.
   */
  setWarnings(warnings: readonly WorkspaceWarning[]): void {
    const value = this.state.getSnapshot()
    this.state.set({ ...value, warnings })
  }

  /**
   * Open the bottom chart dock for a clicked station using freshly fetched
   * observation rows, without triggering an LLM round trip.
   * @param stationId - Station identifier.
   * @param rows - Hourly observation rows for the station.
   * @param startTime - Optional query start timestamp.
   * @param endTime - Optional query end timestamp.
   * @param sourceKind - Optional data source label.
   */
  openLocalStationChart(
    stationId: string,
    rows: readonly HourlyRow[],
    startTime?: string,
    endTime?: string,
    sourceKind?: string,
  ): void {
    if (this.lifetime.signal.aborted) return
    const value = this.state.getSnapshot()
    const datasetRef = `weather:${stationId}:24h`
    this.state.set({
      ...value,
      isOpen: true,
      activePanel: 'weather_chart',
      chartExpanded: false,
      activeReport: null,
      datasets: { ...value.datasets, [datasetRef]: rows },
      activeChart: {
        kind: 'weather_timeseries',
        stationId,
        metrics: value.selectedMetrics,
        datasetRef,
        ...(startTime === undefined ? {} : { startTime }),
        ...(endTime === undefined ? {} : { endTime }),
        ...(sourceKind === undefined ? {} : { sourceKind }),
      },
    })
  }

  /**
   * Open the bottom chart dock for a clicked forecast grid cell or station using
   * its multi-element forecast timeseries, without triggering an LLM round trip.
   * @param label - Station ID or coordinate label shown as the chart target.
   * @param rows - Forecast timeseries rows at the target location.
   * @param issueTime - Forecast run issue timestamp.
   * @param startTime - Optional first valid timestamp.
   * @param endTime - Optional last valid timestamp.
   * @param initialMetrics - Optional initial visible metric subset (defaults to all 4 grid elements).
   */
  openGridPointChart(
    label: string,
    rows: readonly GridForecastRow[],
    issueTime?: string,
    startTime?: string,
    endTime?: string,
    initialMetrics?: readonly MetricKey[],
  ): void {
    if (this.lifetime.signal.aborted) return
    const value = this.state.getSnapshot()
    const datasetRef = `grid-point:${label}`
    const requested = initialMetrics?.filter(metric => metric !== 'soilMoisture')
    const metrics: readonly MetricKey[] = requested !== undefined && requested.length > 0
      ? requested
      : ['temperature', 'humidity', 'windSpeed', 'precipitation']
    this.state.set({
      ...value,
      isOpen: true,
      activePanel: 'weather_chart',
      chartExpanded: false,
      activeReport: null,
      datasets: { ...value.datasets, [datasetRef]: rows },
      activeChart: {
        kind: 'grid_forecast',
        stationId: label,
        metrics,
        datasetRef,
        sourceKind: 'grid_forecast',
        ...(issueTime === undefined ? {} : { issueTime }),
        ...(startTime === undefined ? {} : { startTime }),
        ...(endTime === undefined ? {} : { endTime }),
      },
    })
  }

  /**
   * User gesture: toggle visibility of weather-station markers on the map.
   * @param visible - Whether the layer is visible.
   */
  setStationsVisible(visible: boolean): void {
    const value = this.state.getSnapshot()
    this.state.set({
      ...value,
      manualViewOverride: true,
      stationsVisible: visible,
    })
  }

  /**
   * User gesture: toggle visibility of one loaded GeoJSON overlay layer (e.g. `parcels`).
   * @param layerId - Map layer identifier.
   * @param visible - Whether the layer is visible.
   */
  setLayerVisible(layerId: string, visible: boolean): void {
    const value = this.state.getSnapshot()
    const current = value.layers[layerId]
    if (current === undefined) return
    this.state.set({
      ...value,
      manualViewOverride: true,
      layers: { ...value.layers, [layerId]: { ...current, visible } },
    })
    this.forward({ type: 'scene.set_layer_visibility', payload: { layerId, visible } })
  }

  /** Dismiss the transient dashboard update failure indicator. */
  clearDashboardError(): void {
    const value = this.state.getSnapshot()
    if (!value.dashboardUpdateFailed) return
    this.state.set({ ...value, dashboardUpdateFailed: false })
  }

  /**
   * User gesture: toggle or update the Leaflet forecast grid overlay.
   * @param patch - Fields to update; omitted fields retain their current values.
   */
  setGridOverlay(patch: Partial<GridOverlayState>): void {
    const value = this.state.getSnapshot()
    this.state.set({
      ...value,
      manualViewOverride: true,
      gridOverlay: { ...value.gridOverlay, ...patch },
    })
  }

  /**
   * User gesture: toggle disaster risk polygon layer visibility.
   * @param visible - Whether the layer is visible.
   */
  setRiskLayerVisible(visible: boolean): void {
    const value = this.state.getSnapshot()
    this.state.set({
      ...value,
      manualViewOverride: true,
      riskLayer: { ...value.riskLayer, visible },
    })
  }

  /**
   * Merge evaluated per-plot disaster risk levels into the risk layer without changing visibility.
   * @param plotRisks - Risk details keyed by plot identifier.
   */
  setPlotRisks(
    plotRisks: Readonly<Record<string, { readonly riskLevel: string; readonly stageName?: string; readonly detail?: string }>>,
  ): void {
    if (this.lifetime.signal.aborted) return
    const value = this.state.getSnapshot()
    this.state.set({
      ...value,
      riskLayer: {
        ...value.riskLayer,
        plotRisks: { ...value.riskLayer.plotRisks, ...plotRisks },
      },
    })
  }

  /**
   * User gesture: toggle official meteorological warnings visibility.
   * @param visible - Whether the layer is visible.
   */
  setWarningsVisible(visible: boolean): void {
    const value = this.state.getSnapshot()
    this.state.set({
      ...value,
      manualViewOverride: true,
      warningsVisible: visible,
    })
  }

  /**
   * Update available timeline slots without marking a manual user override.
   * @param slots - Ordered ISO timestamps.
   * @param mode - Optional active segment mode.
   * @param pivotIndex - Optional index where forecast slots start.
   * @param initialIndex - Optional initial active slot index.
   */
  setTimelineSlots(
    slots: readonly string[],
    mode?: 'observation' | 'forecast',
    pivotIndex?: number,
    initialIndex?: number,
  ): void {
    const value = this.state.getSnapshot()
    const maxIndex = Math.max(0, slots.length - 1)
    const nextIndex = slots.length === 0
      ? 0
      : initialIndex !== undefined
        ? Math.max(0, Math.min(maxIndex, Math.trunc(initialIndex)))
        : Math.min(value.timeline.activeIndex, maxIndex)
    const nextPivot = pivotIndex !== undefined
      ? Math.max(0, Math.min(slots.length, Math.trunc(pivotIndex)))
      : mode === 'forecast'
        ? 0
        : slots.length
    this.state.set({
      ...value,
      timeline: {
        ...value.timeline,
        slots,
        activeIndex: nextIndex,
        pivotIndex: nextPivot,
        mode: mode ?? (nextIndex < nextPivot ? 'observation' : 'forecast'),
      },
    })
  }

  /**
   * User gesture: scrub timeline to a specific slot index.
   * @param index - Target timeline frame index.
   */
  setTimelineIndex(index: number): void {
    const value = this.state.getSnapshot()
    if (value.timeline.slots.length === 0) return
    const clamped = Math.max(0, Math.min(value.timeline.slots.length - 1, Math.trunc(index)))
    const nextMode = clamped < value.timeline.pivotIndex ? 'observation' : 'forecast'
    this.state.set({
      ...value,
      manualViewOverride: true,
      timeline: { ...value.timeline, activeIndex: clamped, mode: nextMode },
    })
  }

  /**
   * User gesture: toggle timeline playback.
   * @param playing - Whether timeline playback is active.
   */
  setTimelinePlaying(playing: boolean): void {
    const value = this.state.getSnapshot()
    this.state.set({
      ...value,
      manualViewOverride: true,
      timeline: { ...value.timeline, playing },
    })
  }

  /** Stop updates, detach Leaflet, and discard queued actions. */
  dispose(): void {
    this.lifetime.abort()
    this.executor = null
    this.queue.length = 0
    this.appliedCallIds.clear()
  }
}
