/** Leaflet polygon groups owned by the mounted agricultural map. */
import type * as Leaflet from 'leaflet'
import { featureSpecs, layerStyle, riskLevelStyle } from './layer-util.ts'
import type { LayerSpec } from './layer-util.ts'
import type { RiskLayerState } from './scene-store.ts'

/** Layer identifiers mapped to their polygons, including hidden groups. */
export type LayerRegistry = Map<string, Leaflet.LayerGroup>

/** Optional dynamic selection and risk-coloring overrides for polygon rendering. */
export interface GeoJsonLayerRenderOptions {
  readonly selectedPlotId?: string | null
  readonly riskLayer?: RiskLayerState
  /** Localized label for plots without a risk evaluation. */
  readonly pendingRiskLabel?: string
}

/**
 * Replace a layer's polygons without retaining duplicate geometry or click handlers.
 * @param map - The mounted Leaflet map.
 * @param leaflet - The locally loaded Leaflet namespace.
 * @param layerId - The layer to replace.
 * @param featureCollection - Untrusted GeoJSON dataset from the store.
 * @param visible - Whether to attach the group to the map immediately.
 * @param registry - Groups owned by this map.
 * @param select - Optional callback receiving the clicked polygon's parsed fields.
 * @param options - Optional plot selection and disaster risk coloring state.
 */
export function renderGeoJsonLayer(
  map: Leaflet.Map,
  leaflet: typeof Leaflet,
  layerId: string,
  featureCollection: unknown,
  visible: boolean,
  registry: LayerRegistry,
  select?: (spec: LayerSpec) => void,
  options?: GeoJsonLayerRenderOptions,
): void {
  removeLayerEntities(layerId, registry)
  const baseStyle = layerStyle(layerId)
  const group = leaflet.layerGroup()
  const selectedPlotId = options?.selectedPlotId ?? null
  const riskLayer = options?.riskLayer
  for (const spec of featureSpecs(layerId, featureCollection)) {
    const plotId = typeof spec.properties?.plot_id === 'string' ? spec.properties.plot_id : undefined
    const plotRisk = layerId === 'parcels' && riskLayer?.visible && plotId !== undefined
      ? riskLayer.plotRisks[plotId]
      : undefined
    const isSelected = layerId === 'parcels' && selectedPlotId !== null && plotId === selectedPlotId
    const palette = layerId === 'parcels' && riskLayer?.visible
      ? riskLevelStyle(plotRisk?.riskLevel ?? 'unknown')
      : baseStyle
    const polygon = leaflet.polygon(spec.ring.map(([lon, lat]) => [lat, lon]), {
      fillColor: palette.fill,
      fillOpacity: plotRisk !== undefined ? 0.52 : isSelected ? 0.45 : 0.3,
      color: isSelected ? '#ffaa00' : palette.outline,
      weight: isSelected ? 3.5 : 2,
    }).addTo(group)
    const tooltipParts: string[] = []
    if (spec.name !== undefined) tooltipParts.push(spec.name)
    if (layerId === 'parcels' && riskLayer?.visible && plotRisk === undefined && options?.pendingRiskLabel !== undefined) {
      tooltipParts.push(options.pendingRiskLabel)
    }
    if (plotRisk !== undefined) {
      const riskSummary = plotRisk.detail !== undefined && plotRisk.detail !== ''
        ? `${plotRisk.riskLevel} · ${plotRisk.detail}`
        : plotRisk.riskLevel
      tooltipParts.push(riskSummary)
    }
    if (tooltipParts.length > 0) {
      const label = document.createElement('span')
      label.textContent = tooltipParts.join(' — ')
      polygon.bindTooltip(label)
    }
    polygon.on('click', (event: Leaflet.LeafletMouseEvent) => {
      if (typeof leaflet.DomEvent?.stopPropagation === 'function' && event !== undefined) {
        leaflet.DomEvent.stopPropagation(event)
      }
      select?.(spec)
    })
  }
  registry.set(layerId, group)
  if (visible) group.addTo(map)
}

/**
 * Attach or detach a layer while retaining its polygons for later visibility changes.
 * @param map - The mounted Leaflet map.
 * @param layerId - The layer to toggle; unknown layers are ignored.
 * @param visible - Whether the polygons should be visible.
 * @param registry - Groups owned by this map.
 */
export function applyLayerVisibility(map: Leaflet.Map, layerId: string, visible: boolean, registry: LayerRegistry): void {
  const group = registry.get(layerId)
  if (group === undefined) return
  if (visible) group.addTo(map)
  else group.remove()
}

/**
 * Release a layer's polygons and unregister it; unknown layers are ignored.
 * @param layerId - The layer to remove.
 * @param registry - Groups owned by this map.
 */
export function removeLayerEntities(layerId: string, registry: LayerRegistry): void {
  const group = registry.get(layerId)
  if (group === undefined) return
  group.remove()
  group.eachLayer((layer) => { layer.off(); layer.unbindTooltip() })
  group.clearLayers()
  registry.delete(layerId)
}
