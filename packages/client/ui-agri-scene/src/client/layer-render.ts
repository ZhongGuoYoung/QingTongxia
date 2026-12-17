/** Leaflet polygon groups owned by the mounted agricultural map. */
import type * as Leaflet from 'leaflet'
import { featureSpecs, layerStyle, riskLevelStyle } from './layer-util.ts'
import type { LayerSpec } from './layer-util.ts'
import type { RiskLayerState } from './scene-store.ts'

/** Layer identifiers mapped to their polygons, including hidden groups. */
export type LayerRegistry = Map<string, Leaflet.LayerGroup>

/** Structured two-line tooltip micro-card rendered via safe DOM nodes on polygon hover. */
export interface PlotTooltipCard {
  readonly title: string
  readonly meta?: string
  readonly badges: readonly { readonly label: string; readonly color: string }[]
}

/** Custom visual style and tooltip override for one rendered plot polygon. */
export interface PlotRenderOverride {
  readonly fillColor: string
  readonly fillOpacity: number
  readonly color: string
  readonly weight: number
  readonly dashArray?: string
  readonly interactive?: boolean
  readonly tooltip?: string
  readonly tooltipCard?: PlotTooltipCard
  readonly visible?: boolean
}

/** Per-plot style and tooltip resolver for the `parcels` layer. Return `null` to omit a plot, `undefined` to use default styling. */
export type PlotStyleResolver = (plotId: string, spec: LayerSpec) => PlotRenderOverride | null | undefined

/** Optional dynamic selection, risk-coloring, hover/brush linkage, and custom plot-style overrides for polygon rendering. */
export interface GeoJsonLayerRenderOptions {
  readonly selectedPlotId?: string | null
  readonly hoveredPlotId?: string | null
  readonly highlightedPlotIds?: ReadonlySet<string> | null
  readonly onPlotHover?: (plotId: string | null) => void
  readonly riskLayer?: RiskLayerState
  /** Localized label for plots without a risk evaluation. */
  readonly pendingRiskLabel?: string
  /** Optional per-plot style and tooltip override applied to the `parcels` layer. */
  readonly plotStyleResolver?: PlotStyleResolver
}

interface IndexedParcelPolygon {
  readonly polygon: Leaflet.Polygon
  readonly baseStyle: Leaflet.PolylineOptions
}

const PARCEL_STYLE_INDEX = new WeakMap<Leaflet.LayerGroup, Map<string, IndexedParcelPolygon>>()

function computeParcelDisplayStyle(
  plotId: string,
  baseStyle: Leaflet.PolylineOptions,
  hoveredPlotId: string | null,
  highlightedPlotIds: ReadonlySet<string> | null,
): Leaflet.PolylineOptions {
  const dimmed = highlightedPlotIds !== null && highlightedPlotIds.size > 0 && !highlightedPlotIds.has(plotId)
  const hovered = hoveredPlotId !== null && hoveredPlotId === plotId
  const baseFillOpacity = baseStyle.fillOpacity ?? 0.3
  const baseWeight = baseStyle.weight ?? 2
  if (hovered) {
    return {
      ...baseStyle,
      color: '#00d4ff',
      weight: Math.max(baseWeight, 3.5),
      fillOpacity: dimmed ? Math.max(baseFillOpacity * 0.65, 0.35) : Math.min(baseFillOpacity + 0.12, 0.96),
    }
  }
  if (dimmed) {
    return {
      ...baseStyle,
      fillOpacity: Math.min(baseFillOpacity, 0.16),
      weight: Math.min(baseWeight, 1.2),
    }
  }
  return baseStyle
}

function isTouchMouseEvent(event: Leaflet.LeafletEvent): boolean {
  if (!('originalEvent' in event)) return false
  const orig = (event as { readonly originalEvent?: unknown }).originalEvent
  return typeof orig === 'object' && orig !== null && 'pointerType' in orig && (orig as { readonly pointerType?: unknown }).pointerType === 'touch'
}

/**
 * Update hover and brush-highlight styles on rendered parcel polygons in place without rebuilding geometry or tooltips.
 * @param registry - Layer groups owned by the map.
 * @param hoveredPlotId - Currently hovered plot identifier, or null.
 * @param highlightedPlotIds - Optional subset of brushed/highlighted plot identifiers; null or empty restores base styles.
 */
export function applyParcelInteractionStyles(
  registry: LayerRegistry,
  hoveredPlotId: string | null,
  highlightedPlotIds: ReadonlySet<string> | null,
): void {
  const group = registry.get('parcels')
  if (group === undefined) return
  const index = PARCEL_STYLE_INDEX.get(group)
  if (index === undefined) return
  for (const [plotId, entry] of index) {
    const next = computeParcelDisplayStyle(plotId, entry.baseStyle, hoveredPlotId, highlightedPlotIds)
    entry.polygon.setStyle(next)
    if (hoveredPlotId === plotId && typeof entry.polygon.bringToFront === 'function') {
      entry.polygon.bringToFront()
    }
  }
}

function buildTooltipCardElement(card: PlotTooltipCard): HTMLElement {
  const root = document.createElement('div')
  root.style.display = 'flex'
  root.style.flexDirection = 'column'
  root.style.gap = '4px'
  root.style.minWidth = '136px'
  root.style.fontSize = '12px'
  root.style.lineHeight = '1.35'

  const header = document.createElement('div')
  header.style.display = 'flex'
  header.style.alignItems = 'baseline'
  header.style.justifyContent = 'space-between'
  header.style.gap = '8px'

  const titleEl = document.createElement('span')
  titleEl.textContent = card.title
  titleEl.style.fontWeight = '500'
  header.appendChild(titleEl)

  if (card.meta) {
    const metaEl = document.createElement('span')
    metaEl.textContent = card.meta
    metaEl.style.fontSize = '11px'
    metaEl.style.opacity = '0.72'
    header.appendChild(metaEl)
  }
  root.appendChild(header)

  if (card.badges.length > 0) {
    const row = document.createElement('div')
    row.style.display = 'flex'
    row.style.flexWrap = 'wrap'
    row.style.gap = '4px 8px'
    row.style.fontSize = '11px'
    for (const badge of card.badges) {
      const item = document.createElement('span')
      item.style.display = 'inline-flex'
      item.style.alignItems = 'center'
      item.style.gap = '4px'
      const dot = document.createElement('i')
      dot.style.display = 'inline-block'
      dot.style.width = '7px'
      dot.style.height = '7px'
      dot.style.borderRadius = '50%'
      dot.style.background = badge.color
      const text = document.createElement('span')
      text.textContent = badge.label
      item.appendChild(dot)
      item.appendChild(text)
      row.appendChild(item)
    }
    root.appendChild(row)
  }
  return root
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
  const parcelIndex = layerId === 'parcels' ? new Map<string, IndexedParcelPolygon>() : null
  const selectedPlotId = options?.selectedPlotId ?? null
  const hoveredPlotId = options?.hoveredPlotId ?? null
  const highlightedPlotIds = options?.highlightedPlotIds ?? null
  const onPlotHover = options?.onPlotHover
  const riskLayer = options?.riskLayer
  for (const spec of featureSpecs(layerId, featureCollection)) {
    const plotId = typeof spec.properties?.plot_id === 'string' ? spec.properties.plot_id : undefined
    const customOverride = layerId === 'parcels' && plotId !== undefined
      ? options?.plotStyleResolver?.(plotId, spec)
      : undefined
    if (customOverride === null || customOverride?.visible === false) continue
    const plotRisk = customOverride === undefined && layerId === 'parcels' && riskLayer?.visible && plotId !== undefined
      ? riskLayer.plotRisks[plotId]
      : undefined
    const isSelected = layerId === 'parcels' && selectedPlotId !== null && plotId === selectedPlotId
    const palette = layerId === 'parcels' && riskLayer?.visible
      ? riskLevelStyle(plotRisk?.riskLevel ?? 'unknown')
      : baseStyle
    const interactive = customOverride === undefined ? true : customOverride.interactive !== false
    const styleOptions: Leaflet.PolylineOptions = customOverride === undefined
      ? {
        fillColor: palette.fill,
        fillOpacity: plotRisk !== undefined ? 0.52 : isSelected ? 0.45 : 0.3,
        color: isSelected ? '#ffaa00' : palette.outline,
        weight: isSelected ? 3.5 : 2,
      }
      : {
        fillColor: customOverride.fillColor,
        fillOpacity: customOverride.fillOpacity,
        color: customOverride.color,
        weight: customOverride.weight,
        ...(customOverride.dashArray === undefined ? {} : { dashArray: customOverride.dashArray }),
        interactive,
      }
    const displayStyle = layerId === 'parcels' && plotId !== undefined
      ? computeParcelDisplayStyle(plotId, styleOptions, hoveredPlotId, highlightedPlotIds)
      : styleOptions
    const polygon = leaflet.polygon(spec.ring.map(([lon, lat]): [number, number] => [lat, lon]), displayStyle).addTo(group)
    if (parcelIndex !== null && plotId !== undefined) {
      parcelIndex.set(plotId, { polygon, baseStyle: styleOptions })
    }
    if (customOverride !== undefined) {
      if (customOverride.tooltipCard !== undefined) {
        polygon.bindTooltip(buildTooltipCardElement(customOverride.tooltipCard))
      } else if (customOverride.tooltip !== undefined && customOverride.tooltip !== '') {
        const label = document.createElement('span')
        label.textContent = customOverride.tooltip
        polygon.bindTooltip(label)
      }
    } else {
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
    }
    if (interactive) {
      polygon.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (typeof leaflet.DomEvent?.stopPropagation === 'function' && event !== undefined) {
          leaflet.DomEvent.stopPropagation(event)
        }
        select?.(spec)
      })
      if (layerId === 'parcels' && plotId !== undefined && onPlotHover !== undefined) {
        polygon.on('mouseover', (event: Leaflet.LeafletMouseEvent) => {
          if (isTouchMouseEvent(event)) return
          onPlotHover(plotId)
        })
        polygon.on('mouseout', (event: Leaflet.LeafletMouseEvent) => {
          if (isTouchMouseEvent(event)) return
          onPlotHover(null)
        })
      }
    }
  }
  if (parcelIndex !== null) {
    PARCEL_STYLE_INDEX.set(group, parcelIndex)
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
