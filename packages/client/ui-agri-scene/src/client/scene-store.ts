/**
 * Unified workspace store for the agri-scene demo. The toolview folds settled
 * `ui_actions` into this single state object; the Cesium panel, the ECharts dock,
 * and the tool rows all read it. Cesium lifecycle belongs to the panel that
 * binds itself on mount — the store only holds the scene actions to flush.
 *
 * Datasets keyed by `datasetRef` arrive with tool results; charts read them
 * through the store so Cesium and ECharts never fetch their own copies.
 */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { sanitizeActions, type UiAction, type UiActionsMeta } from './ui-protocol.ts'

/** Station health bucket. */
export type StationStatus = 'normal' | 'warning' | 'danger' | 'offline'

/** Metric keys both charts and metric toggles understand. */
export type MetricKey = 'temperature' | 'humidity' | 'windSpeed' | 'precipitation' | 'soilMoisture'

const METRIC_KEYS: ReadonlySet<string> = new Set(['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture'])

/** Latest scalar readings of one station. */
export interface StationLatest {
  readonly temperature: number
  readonly humidity: number
  readonly windSpeed: number
  readonly precipitation: number
  readonly soilMoisture: number
}

/** Station as stored by the scene layer. */
export interface WorkspaceStation {
  readonly stationId: string
  readonly stationName: string
  readonly longitude: number
  readonly latitude: number
  readonly status: StationStatus
  readonly observedAt: string
  readonly latest: StationLatest
}

/** One hourly sample. */
export interface HourlyRow {
  readonly time: string
  readonly temperature: number
  readonly humidity: number
  readonly windSpeed: number
  readonly precipitation: number
  readonly soilMoisture: number
}

/** Chart kinds the dock can render. */
export type ChartKind = 'weather_timeseries' | 'weather_metric_cards' | 'station_comparison' | 'abnormal_table'

/** The active chart configuration. */
export interface ActiveChart {
  readonly kind: ChartKind
  readonly stationId?: string
  readonly metrics: readonly MetricKey[]
  readonly datasetRef: string
  /** One-line model conclusion shown under the chart, when one came with the call. */
  readonly note?: string
}

/** One GeoJSON overlay layer loaded through scene.render_geojson. */
export interface WorkspaceLayer {
  readonly layerId: string
  readonly visible: boolean
  /** Key into `datasets` holding the FeatureCollection. */
  readonly datasetRef: string
}

/** Observable workspace state. */
export interface WorkspaceState {
  /** Whether the Scene panel is open (mirrors the sidebar tab). */
  readonly isOpen: boolean
  /** Station id set currently highlighted. */
  readonly highlightIds: readonly string[]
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
  /** GeoJSON overlay layers by layerId (parcels, risk zones, …). */
  readonly layers: Readonly<Record<string, WorkspaceLayer>>
  /** Dataset registry keyed by datasetRef. */
  readonly datasets: Readonly<Record<string, unknown>>
  /** Latest natural-language summary from a tool result. */
  readonly lastMessage: string | null
}

/** Execution callback the Cesium panel registers on mount. */
export type SceneExecutor = (action: UiAction) => void

/** Seeded empty state. */
const INITIAL: WorkspaceState = {
  isOpen: false,
  highlightIds: [],
  stations: {},
  selectedMetrics: ['temperature', 'precipitation'],
  timeRange: '24h',
  activePanel: null,
  chartExpanded: false,
  activeChart: null,
  layers: {},
  datasets: {},
  lastMessage: null,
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
    if (id === undefined || lon === undefined || lat === undefined) continue
    out[id] = {
      stationId: id,
      stationName: str(record.stationName) ?? id,
      longitude: lon,
      latitude: lat,
      status: record.status === 'normal' || record.status === 'warning' || record.status === 'danger' ? record.status : 'offline',
      observedAt: str(record.observedAt) ?? '',
      latest: (typeof record.latest === 'object' && record.latest !== null
        ? record.latest
        : {}) as unknown as StationLatest,
    }
  }
  return out
}

/**
 * The workspace store: folds ui_actions into state and forwards scene actions
 * to the bound Cesium executor, queueing them until a panel binds.
 */
export class SceneStore {
  readonly state = createSnapshotStore<WorkspaceState>(INITIAL)
  private executor: SceneExecutor | null = null
  private readonly queue: UiAction[] = []
  private readonly lifetime = new AbortController()

  /** Fold one settled meta into state and forward scene actions. */
  dispatch(meta: UiActionsMeta): void {
    if (this.lifetime.signal.aborted) return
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
      case 'scene.render_stations':
        this.state.set({
          ...this.state.getSnapshot(),
          stations: narrowStations(payload.stations),
          isOpen: true,
        })
        this.forward(action)
        return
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
        this.state.set({ ...this.state.getSnapshot(), stations: {}, highlightIds: [], layers: {} })
        this.forward(action)
        return
      case 'scene.render_geojson': {
        const layerId = str(payload.layerId)
        if (layerId === undefined) return
        const value = this.state.getSnapshot()
        this.state.set({
          ...value,
          layers: {
            ...value.layers,
            [layerId]: { layerId, visible: payload.visible !== false, datasetRef: str(payload.datasetRef) ?? '' },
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
      case 'panel.open':
        this.state.set({ ...this.state.getSnapshot(), activePanel: 'weather_chart', chartExpanded: true, isOpen: true })
        return
      case 'panel.close':
        this.state.set({ ...this.state.getSnapshot(), activePanel: null, chartExpanded: false })
        return
      case 'panel.expand':
        this.state.set({ ...this.state.getSnapshot(), chartExpanded: true })
        return
      case 'chart.render': {
        const metrics = metricArray(payload.metrics)
        const value = this.state.getSnapshot()
        const stationId = str(payload.stationId)
        const note = str(payload.annotation)
        this.state.set({
          ...value,
          activePanel: 'weather_chart',
          chartExpanded: true,
          selectedMetrics: metrics.length > 0 ? metrics : value.selectedMetrics,
          activeChart: {
            kind: (payload.chartType === 'weather_timeseries'
              || payload.chartType === 'weather_metric_cards'
              || payload.chartType === 'station_comparison'
              || payload.chartType === 'abnormal_table')
              ? payload.chartType
              : 'weather_timeseries',
            ...(stationId === undefined ? {} : { stationId }),
            metrics: metrics.length > 0 ? metrics : value.selectedMetrics,
            datasetRef: str(payload.datasetRef) ?? '',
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
          chartExpanded: true,
          activeChart: {
            kind: 'abnormal_table',
            metrics: metrics.length > 0 ? metrics : value.selectedMetrics,
            datasetRef: str(payload.datasetRef) ?? '',
          },
        })
        return
      }
      case 'chart.clear':
        this.state.set({ ...this.state.getSnapshot(), activeChart: null })
        return
      default:
        return
    }
  }

  /** Forward a scene action to the bound Cesium executor, or queue it. */
  private forward(action: UiAction): void {
    if (this.executor !== null) {
      this.executor(action)
    } else {
      this.queue.push(action)
    }
  }

  /** Called by the Cesium panel on mount: bind executor and flush queued actions. */
  bindCesium(executor: SceneExecutor): () => void {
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
   * Select one station from the map: highlight it, and draw its 24h curve in
   * the dock straight from the datasets already shipped with the catalog — no
   * tool call, no model round trip. Unknown stations are a no-op.
   * @param stationId - the station the user clicked.
   */
  selectStation(stationId: string): void {
    const value = this.state.getSnapshot()
    if (value.stations[stationId] === undefined) return
    this.state.set({
      ...value,
      isOpen: true,
      highlightIds: [stationId],
      activePanel: 'weather_chart',
      chartExpanded: true,
      activeChart: {
        kind: 'weather_timeseries',
        stationId,
        metrics: value.selectedMetrics,
        datasetRef: `weather:${stationId}:24h`,
      },
    })
    this.forward({ type: 'scene.highlight', payload: { objectType: 'station', objectIds: [stationId] } })
  }

  /** Toolbar: user toggles a metric in the chart dock. */
  toggleMetric(metric: MetricKey): void {
    const value = this.state.getSnapshot()
    const set = new Set(value.selectedMetrics)
    if (set.has(metric)) {
      if (set.size === 1) return
      set.delete(metric)
    } else {
      set.add(metric)
    }
    const selectedMetrics = [...set]
    this.state.set({
      ...value,
      selectedMetrics,
      activeChart: value.activeChart?.kind === 'weather_timeseries'
        ? { ...value.activeChart, metrics: selectedMetrics }
        : value.activeChart,
    })
  }

  /** Toolbar: close the chart dock. */
  closePanel(): void {
    this.state.set({ ...this.state.getSnapshot(), activePanel: null, chartExpanded: false })
  }

  /** Toolbar: collapse/expand the chart dock. */
  toggleExpand(): void {
    const value = this.state.getSnapshot()
    this.state.set({ ...value, chartExpanded: !value.chartExpanded })
  }

  dispose(): void {
    this.lifetime.abort()
    this.executor = null
    this.queue.length = 0
  }
}
