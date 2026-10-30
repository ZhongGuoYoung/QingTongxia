/**
 * Scene panel body: owns the Cesium Viewer, renders the weather-station layer,
 * flies the camera, highlights stations, shows click info windows, and docks
 * the ECharts panel below the map. State comes entirely from the injected
 * SceneStore; Cesium lifecycle belongs to this component.
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IconCloseOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { UiAction } from './ui-protocol.ts'
import type { MetricKey, SceneStore, WorkspaceState, WorkspaceStation } from './scene-store.ts'
import { WeatherPanel } from './weather/WeatherPanel.tsx'
import { applyLayerVisibility, renderGeoJsonLayer, type LayerRegistry } from './layer-render.ts'
import { analysisPrompt } from './contract/analysis.ts'
import { formatLocalHour } from './contract/format.ts'
import type { SceneKey } from './locales.ts'
import css from './ScenePanel.module.css'

/** Station entity fields this panel mutates after creation. */
interface CesiumEntity {
  readonly id?: string
  point?: {
    pixelSize?: unknown
    outlineColor?: unknown
    outlineWidth?: unknown
    color?: unknown
    disableDepthTestDistance?: unknown
  }
}

/** Minimal Cesium Viewer surface this panel uses. */
interface CesiumViewer {
  camera: {
    flyTo(options: { destination: unknown; duration?: number }): void
  }
  entities: {
    getById(id: string): CesiumEntity | undefined
    remove(entity: CesiumEntity): boolean
    add(options: Record<string, unknown>): CesiumEntity
    removeAll(): void
  }
  scene: {
    canvas: HTMLCanvasElement
    pick(position: unknown): { id?: unknown } | undefined
  }
  imageryLayers: {
    removeAll(): void
    addImageryProvider(provider: unknown): unknown
  }
  resize(): void
  isDestroyed(): boolean
  destroy(): void
}

/** The global Cesium namespace, loaded by the host page. */
interface CesiumGlobal {
  Viewer: new (container: HTMLElement, options?: Record<string, unknown>) => CesiumViewer
  Cartesian3: {
    fromDegrees(lon: number, lat: number, height?: number): unknown
    fromDegreesArray(lonLat: readonly number[]): unknown
    new(x: number, y: number, z: number): unknown
  }
  Cartesian2: { new(x: number, y: number): unknown }
  Color: { fromCssColorString(color: string): unknown; WHITE: unknown; BLACK: unknown }
  LabelStyle: { FILL_AND_OUTLINE: unknown }
  ScreenSpaceEventHandler: new (canvas: HTMLCanvasElement) => {
    setInputAction(action: (event: { position: unknown }) => void, type: unknown): void
    destroy(): void
  }
  ScreenSpaceEventType: { LEFT_CLICK: unknown }
  UrlTemplateImageryProvider: new (options: { url: string; maximumLevel?: number }) => unknown
}

/** Controller injected by the plugin's slot registration. */
export interface ScenePanelInjected {
  controller: SceneStore
  /**
   * Hand a prompt to the current session, so the model runs the existing
   * weather tools against the station the user is looking at. Absent when the
   * host has no conversation service — the analyze button then hides.
   */
  sendPrompt?: (text: string) => Promise<void>
}

type ScenePanelProps =
  & PropsRuntime<'sidebar.right.pane.tab'>
  & InjectFace<ScenePanelInjected>
  & PropsLocale<'scene'>

/** Status → point fill color. */
const STATUS_COLOR: Record<WorkspaceStation['status'], string> = {
  normal: '#2ecc71',
  warning: '#f1c40f',
  danger: '#e74c3c',
  offline: '#95a5a6',
}

/** Metric → locale key naming it in the analysis prompt. */
const METRIC_LABEL_KEY: Record<MetricKey, SceneKey> = {
  temperature: 'metric.temperature',
  humidity: 'metric.humidity',
  windSpeed: 'metric.windSpeed',
  precipitation: 'metric.precipitation',
  soilMoisture: 'metric.soilMoisture',
}

/** Where the analyze gesture currently stands, for the info window's button. */
type AnalysisState = 'idle' | 'pending' | 'failed'

/** Overview camera when no station is targeted. */
const OVERVIEW = { longitude: 105.95, latitude: 37.92, height: 60_000 } as const

/** Resolve Cesium from the global scope. */
function cesiumGlobal(): CesiumGlobal | null {
  const candidate = (globalThis as { Cesium?: unknown }).Cesium
  if (typeof candidate === 'object' && candidate !== null) {
    const g = candidate as Partial<CesiumGlobal>
    if (typeof g.Viewer === 'function' && typeof g.Cartesian3?.fromDegrees === 'function') {
      return candidate as CesiumGlobal
    }
  }
  return null
}

/** Base map imagery options. */
interface BaseMapOption {
  readonly id: string
  readonly labelKey: 'baseMap.satellite' | 'baseMap.street' | 'baseMap.dark' | 'baseMap.terrain'
  readonly url: string
  readonly maximumLevel: number
}

const BASE_MAPS: readonly BaseMapOption[] = [
  { id: 'satellite', labelKey: 'baseMap.satellite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maximumLevel: 19 },
  { id: 'street', labelKey: 'baseMap.street', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maximumLevel: 19 },
  { id: 'dark', labelKey: 'baseMap.dark', url: 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', maximumLevel: 20 },
  { id: 'terrain', labelKey: 'baseMap.terrain', url: 'https://a.tile.opentopomap.org/{z}/{x}/{y}.png', maximumLevel: 17 },
]

/** Replace all imagery layers with the selected base map. */
function applyBaseMap(viewer: CesiumViewer, cesium: CesiumGlobal, id: string): void {
  viewer.imageryLayers.removeAll()
  const option = BASE_MAPS.find(map => map.id === id)
  if (option === undefined) return
  viewer.imageryLayers.addImageryProvider(
    new cesium.UrlTemplateImageryProvider({ url: option.url, maximumLevel: option.maximumLevel }),
  )
}

/** Resolve a Cesium pick result to a station id across string and Entity ids. */
function pickedStationId(id: unknown): string | null {
  const raw = typeof id === 'string'
    ? id
    : typeof id === 'object' && id !== null && typeof (id as { id?: unknown }).id === 'string'
      ? (id as { id: string }).id
      : null
  if (raw === null || !raw.startsWith('station:')) return null
  return raw.slice('station:'.length)
}

/**
 * Reconcile station entities against store state. Adds missing stations,
 * updates highlight visuals in place, and removes stations no longer present —
 * so repeated render_stations never duplicates entities.
 */
function reconcileStations(
  viewer: CesiumViewer,
  cesium: CesiumGlobal,
  stations: Readonly<Record<string, WorkspaceStation>>,
  highlightIds: readonly string[],
  renderedEntityIds: Set<string>,
): void {
  const highlighted = new Set(highlightIds)
  const nextEntityIds = new Set<string>()
  for (const station of Object.values(stations)) {
    const entityId = `station:${station.stationId}`
    nextEntityIds.add(entityId)
    const highlight = highlighted.has(station.stationId)
    const color = cesium.Color.fromCssColorString(STATUS_COLOR[station.status])
    const outlineColor = highlight
      ? cesium.Color.fromCssColorString('#ffaa00')
      : cesium.Color.fromCssColorString('#222222')
    const existing = viewer.entities.getById(entityId)
    if (existing === undefined) {
      renderedEntityIds.add(entityId)
      const entity = viewer.entities.add({
        id: entityId,
        position: cesium.Cartesian3.fromDegrees(station.longitude, station.latitude, 50),
        point: {
          pixelSize: highlight ? 21 : 13,
          color,
          outlineColor,
          outlineWidth: highlight ? 5 : 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: station.stationId,
          font: highlight ? '500 11px sans-serif' : '9px sans-serif',
          fillColor: cesium.Color.WHITE,
          outlineColor: cesium.Color.BLACK,
          outlineWidth: 2,
          style: cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new cesium.Cartesian2(0, -18),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      })
      if (entity.id === undefined) renderedEntityIds.add(entityId)
    } else {
      renderedEntityIds.add(entityId)
      if (existing.point !== undefined) {
        existing.point.pixelSize = highlight ? 21 : 13
        existing.point.outlineWidth = highlight ? 5 : 2
        existing.point.outlineColor = outlineColor
        existing.point.color = color
        existing.point.disableDepthTestDistance = Number.POSITIVE_INFINITY
      }
    }
  }
  for (const entityId of [...renderedEntityIds]) {
    if (nextEntityIds.has(entityId)) continue
    const entity = viewer.entities.getById(entityId)
    if (entity !== undefined) viewer.entities.remove(entity)
    renderedEntityIds.delete(entityId)
  }
}

/**
 * Render the Scene panel: Cesium canvas, station layer, info window, base-map
 * selector, status bar, and the docked weather panel.
 */
export function ScenePanel({ controller, t, sendPrompt }: ScenePanelProps): ReactNode {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<CesiumViewer | null>(null)
  const cesiumRef = useRef<CesiumGlobal | null>(null)
  const renderedEntityIdsRef = useRef<Set<string>>(new Set())
  const layerEntityIdsRef = useRef<LayerRegistry>(new Map<string, string[]>())
  const [cesiumAvailable, setCesiumAvailable] = useState<boolean>(() => cesiumGlobal() !== null)
  const [baseMap, setBaseMap] = useState<string>('satellite')
  const [selected, setSelected] = useState<WorkspaceStation | null>(null)
  const [analysis, setAnalysis] = useState<AnalysisState>('idle')
  const [snapshot, setSnapshot] = useState<WorkspaceState>(() => controller.state.getSnapshot())

  // Subscribe to store state.
  useEffect(() => controller.state.subscribe(() => {
    setSnapshot(controller.state.getSnapshot())
  }), [controller])

  // Mount Cesium and bind the scene executor.
  useEffect(() => {
    const container = containerRef.current
    if (container === null) return

    const cesium = cesiumGlobal()
    if (cesium === null) {
      setCesiumAvailable(false)
      return
    }
    setCesiumAvailable(true)
    cesiumRef.current = cesium

    const viewer = new cesium.Viewer(container, {
      animation: false,
      timeline: false,
      baseLayer: false,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      fullscreenButton: false,
    })
    viewerRef.current = viewer

    const unbind = controller.bindCesium((action: UiAction) => {
      switch (action.type) {
        case 'scene.render_stations':
        case 'scene.highlight': {
          const current = controller.state.getSnapshot()
          reconcileStations(viewer, cesium, current.stations, current.highlightIds, renderedEntityIdsRef.current)
          if (action.type === 'scene.render_stations') {
            viewer.camera.flyTo({
              destination: cesium.Cartesian3.fromDegrees(OVERVIEW.longitude, OVERVIEW.latitude, OVERVIEW.height),
              duration: 1.5,
            })
          }
          break
        }
        case 'scene.fly_to': {
          const payload = action.payload
          const stationId = typeof payload.stationId === 'string' ? payload.stationId : undefined
          const station = stationId === undefined ? undefined : controller.state.getSnapshot().stations[stationId]
          const lon = typeof payload.longitude === 'number' ? payload.longitude : station?.longitude ?? OVERVIEW.longitude
          const lat = typeof payload.latitude === 'number' ? payload.latitude : station?.latitude ?? OVERVIEW.latitude
          const height = typeof payload.height === 'number' ? payload.height : OVERVIEW.height
          viewer.camera.flyTo({
            destination: cesium.Cartesian3.fromDegrees(lon, lat, height),
            duration: 1.5,
          })
          break
        }
        case 'scene.clear':
          viewer.entities.removeAll()
          renderedEntityIdsRef.current.clear()
          layerEntityIdsRef.current.clear()
          setSelected(null)
          break
        case 'scene.render_geojson': {
          const value = controller.state.getSnapshot()
          const layerId = typeof action.payload.layerId === 'string' ? action.payload.layerId : undefined
          const layer = layerId === undefined ? undefined : value.layers[layerId]
          if (layer === undefined) break
          renderGeoJsonLayer(
            viewer,
            cesium,
            layer.layerId,
            value.datasets[layer.datasetRef],
            action.payload.visible !== false,
            layerEntityIdsRef.current,
          )
          break
        }
        case 'scene.set_layer_visibility':
          applyLayerVisibility(
            viewer,
            typeof action.payload.layerId === 'string' ? action.payload.layerId : '',
            action.payload.visible !== false,
            layerEntityIdsRef.current,
          )
          break
        default:
          break
      }
    })

    // Click picking: resolve the clicked entity to its station, open the info
    // window, and draw that station's curve from the datasets already in hand.
    const handler = new cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction((event: { position: unknown }) => {
      const pick = viewer.scene.pick(event.position)
      const stationId = pickedStationId(pick?.id)
      if (stationId === null) return
      const station = controller.state.getSnapshot().stations[stationId]
      if (station === undefined) return
      controller.selectStation(stationId)
      setAnalysis('idle')
      setSelected(station)
    }, cesium.ScreenSpaceEventType.LEFT_CLICK)

    // Resize: tell Cesium the canvas changed size.
    const observer = new ResizeObserver(() => {
      if (!viewer.isDestroyed()) viewer.resize()
    })
    observer.observe(container)

    return () => {
      unbind()
      observer.disconnect()
      handler.destroy()
      viewerRef.current = null
      cesiumRef.current = null
      layerEntityIdsRef.current.clear()
      viewer.destroy()
    }
  }, [controller])

  // Reconcile station entities whenever the store changes.
  useEffect(() => {
    const viewer = viewerRef.current
    const cesium = cesiumRef.current
    if (viewer === null || cesium === null) return
    reconcileStations(viewer, cesium, snapshot.stations, snapshot.highlightIds, renderedEntityIdsRef.current)
  }, [snapshot.highlightIds, snapshot.stations])

  // Swap the imagery layer when the selected base map changes.
  useEffect(() => {
    const viewer = viewerRef.current
    if (viewer === null) return
    const cesium = cesiumGlobal()
    if (cesium === null) return
    applyBaseMap(viewer, cesium, baseMap)
  }, [baseMap])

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
    })
    sendPrompt(prompt).then(
      () => { setAnalysis('idle') },
      () => { setAnalysis('failed') },
    )
  }

  return (
    <div
      className={snapshot.activePanel === null
        ? css.panel
        : snapshot.chartExpanded
          ? `${css.panel} ${css.chartOpen} ${css.chartExpanded}`
          : `${css.panel} ${css.chartOpen}`}
    >
      <div className={css.mapWrapper}>
        {cesiumAvailable ? (
          <div ref={containerRef} className={css.cesiumContainer} />
        ) : (
          <div className={css.placeholder}>
            {t('panel.cesiumMissing')}
          </div>
        )}
        {cesiumAvailable ? (
          <select
            className={css.baseMapSelect}
            value={baseMap}
            onChange={(event) => { setBaseMap(event.target.value) }}
            aria-label={t('baseMap.label')}
          >
            {BASE_MAPS.map(map => (
              <option key={map.id} value={map.id}>{t(map.labelKey)}</option>
            ))}
          </select>
        ) : null}
        {cesiumAvailable ? (
          <div className={css.mapLegend} aria-label={t('panel.stationLegend')}>
            <div className={css.legendTitle}>{t('panel.stationLegend')}</div>
            {(['normal', 'warning', 'danger', 'offline'] as const).map(status => (
              <span key={status} className={css.legendItem}>
                <i className={`${css.legendDot} ${css[`legend_${status}`]}`} />
                {t(`status.${status}`)}
              </span>
            ))}
          </div>
        ) : null}
        {selected !== null ? (
          <div className={css.infoWindow}>
            <Tooltip label={t('panel.close')} side="bottom">
              <button type="button" className={css.infoClose} onClick={() => { setSelected(null) }} aria-label={t('panel.close')}>
                <IconCloseOutlineRegular />
              </button>
            </Tooltip>
            <div className={css.infoHeader}>
              <div><div className={css.infoTitle}>{selected.stationName}</div><div className={css.infoId}>{selected.stationId}</div></div>
              <span className={`${css.infoStatus} ${css[`infoStatus_${selected.status}`]}`}>{t(`status.${selected.status}`)}</span>
            </div>
            {selected.status === 'offline' ? (
              <>
                {selected.snapshotTime === undefined ? null : <div className={css.infoTime}>{t('panel.snapshotAt')} · {formatLocalHour(selected.snapshotTime)}</div>}
                <div className={css.infoRow}>{t('panel.offline')}</div>
              </>
            ) : (
              <>
                {selected.snapshotTime === undefined ? null : <div className={css.infoTime}>{t('panel.snapshotAt')} · {formatLocalHour(selected.snapshotTime)}</div>}
                <div className={css.infoTime}>{t('panel.observedAt')} · {formatLocalHour(selected.observedAt)}</div>
                <div className={css.infoMetrics}>
                  <div><span>{t('metric.temperature')}</span><strong>{selected.latest.temperature}<small>℃</small></strong></div>
                  <div><span>{t('metric.humidity')}</span><strong>{selected.latest.humidity}<small>%</small></strong></div>
                  <div><span>{t('metric.windSpeed')}</span><strong>{selected.latest.windSpeed}<small>m/s</small></strong></div>
                  <div><span>{t('metric.precipitation')}</span><strong>{selected.latest.precipitation}<small>mm</small></strong></div>
                  <div><span>{t('metric.soilMoisture')}</span><strong>{selected.latest.soilMoisture}<small>%</small></strong></div>
                </div>
              </>
            )}
            {/* An offline station has no readings for the model to analyze, so
                the gesture would only send it a question it cannot answer. */}
            {sendPrompt === undefined || selected.status === 'offline' ? null : (
              <button
                type="button"
                className={css.infoAction}
                disabled={analysis === 'pending'}
                onClick={() => { runAnalysis(selected) }}
              >
                {analysis === 'pending' ? t('panel.analyzing') : t('panel.analyze')}
              </button>
            )}
            {analysis === 'failed' ? <div className={css.infoError}>{t('panel.analyzeFailed')}</div> : null}
          </div>
        ) : null}
      </div>
      <WeatherPanel controller={controller} t={t} />
      <div className={css.statusBar}>
        <i className={css.statusPulse} />
        <span className={css.statusMessage}>{snapshot.lastMessage === null ? t('panel.idle') : t('panel.dataReady')}</span>
        {snapshot.highlightIds[0] === undefined ? null : <span className={css.statusTarget}>{snapshot.highlightIds[0]}</span>}
        <span className={css.statusMeta}>{t('panel.simulatedData')} · demo-rules-1</span>
      </div>
    </div>
  )
}
