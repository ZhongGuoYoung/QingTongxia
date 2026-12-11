/**
 * Pure helpers for GeoJSON layer rendering. Parses the wire FeatureCollection
 * (which arrives through the untrusted `datasets` registry) into flat specs the
 * Leaflet renderer consumes, and maps layer ids to fill/outline colors. No Leaflet
 * dependency: everything here is unit-testable in isolation.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/layer-util
 */

/** One normalized polygon to draw: stable entity id, closed lon/lat ring, optional label. */
export interface LayerSpec {
  readonly entityId: string
  readonly ring: readonly (readonly [number, number])[]
  readonly name?: string
  readonly properties?: Readonly<Record<string, unknown>>
}

/** Fill and outline colors for one layer's polygons. */
export interface LayerStyle {
  readonly fill: string
  readonly outline: string
}

const LAYER_STYLES: Readonly<Record<string, LayerStyle>> = {
  parcels: { fill: '#2ecc71', outline: '#145a32' },
  risk_zone: { fill: '#e74c3c', outline: '#7b241c' },
}

/** Fallback style for layers without a registered palette entry. */
const DEFAULT_STYLE: LayerStyle = { fill: '#95a5a6', outline: '#4a4a4a' }

const UNKNOWN_RISK_STYLE: LayerStyle = { fill: '#64748b', outline: '#334155' }

const RISK_LEVEL_STYLES: Readonly<Record<string, LayerStyle>> = {
  critical: { fill: '#b91c1c', outline: '#7f1d1d' },
  high: { fill: '#ef4444', outline: '#991b1b' },
  moderate: { fill: '#f59e0b', outline: '#b45309' },
  medium: { fill: '#f59e0b', outline: '#b45309' },
  low: { fill: '#10b981', outline: '#047857' },
  none: { fill: '#2ecc71', outline: '#145a32' },
  pending_missing_data: UNKNOWN_RISK_STYLE,
}

/**
 * Resolve the palette for a layer id, falling back to a neutral gray.
 * @param layerId - Dataset layer identifier.
 * @returns The registered or fallback fill and outline colors.
 */
export function layerStyle(layerId: string): LayerStyle {
  return LAYER_STYLES[layerId] ?? DEFAULT_STYLE
}

/**
 * Resolve polygon fill and outline colors for one disaster risk level.
 * @param riskLevel - Normalized risk level from the deterministic risk engine.
 * @returns Risk-level palette colors.
 */
export function riskLevelStyle(riskLevel: string): LayerStyle {
  return RISK_LEVEL_STYLES[riskLevel.trim().toLowerCase()] ?? UNKNOWN_RISK_STYLE
}

/**
 * Compute the bounding-box center `[lon, lat]` of a polygon ring for camera targeting.
 * @param ring - Closed polygon coordinate ring `[lon, lat][]`.
 * @returns The center `[lon, lat]`, or null when the ring is empty.
 */
export function polygonCentroid(ring: readonly (readonly [number, number])[]): [number, number] | null {
  if (ring.length === 0) return null
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const [lon, lat] of ring) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue
    minLon = Math.min(minLon, lon)
    maxLon = Math.max(maxLon, lon)
    minLat = Math.min(minLat, lat)
    maxLat = Math.max(maxLat, lat)
  }
  if (!Number.isFinite(minLon) || !Number.isFinite(maxLon) || !Number.isFinite(minLat) || !Number.isFinite(maxLat)) {
    return null
  }
  return [(minLon + maxLon) / 2, (minLat + maxLat) / 2]
}

/** Narrow an arbitrary payload slot to a `[lon, lat]` point, or null. */
function toPoint(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length < 2) return null
  const lon: unknown = value[0]
  const lat: unknown = value[1]
  if (typeof lon !== 'number' || typeof lat !== 'number') return null
  return [lon, lat]
}

/**
 * Parse a FeatureCollection into polygon specs. Defensively drops malformed
 * features (non-object feature/geometry, non-Polygon types, broken points);
 * an invalid collection yields an empty array instead of throwing.
 * @param layerId - owner layer; prefixes every entity id.
 * @param featureCollection - wire payload, treated as untrusted.
 * @returns one spec per outer polygon ring.
 */
export function featureSpecs(layerId: string, featureCollection: unknown): readonly LayerSpec[] {
  if (typeof featureCollection !== 'object' || featureCollection === null) return []
  const record = featureCollection as { features?: unknown }
  if (!Array.isArray(record.features)) return []
  const specs: LayerSpec[] = []
  for (const feature of record.features) {
    if (typeof feature !== 'object' || feature === null) continue
    const geometry = (feature as { geometry?: unknown }).geometry
    if (typeof geometry !== 'object' || geometry === null) continue
    const candidate = geometry as { type?: unknown; coordinates?: unknown }
    if (candidate.type !== 'Polygon') continue
    if (!Array.isArray(candidate.coordinates)) continue
    const outer: unknown = candidate.coordinates[0]
    if (!Array.isArray(outer)) continue
    const ring: [number, number][] = []
    let valid = true
    for (const point of outer) {
      const parsed = toPoint(point)
      if (parsed === null) {
        valid = false
        break
      }
      ring.push(parsed)
    }
    if (!valid || ring.length === 0) continue
    const properties = (feature as { properties?: unknown }).properties
    let name: string | undefined
    if (typeof properties === 'object' && properties !== null) {
      const raw = (properties as { name?: unknown; plot_name?: unknown }).name ?? (properties as { plot_name?: unknown }).plot_name
      if (typeof raw === 'string' && raw !== '') name = raw
    }
    const index = specs.length
    specs.push({
      entityId: `layer:${layerId}:${index}`,
      ring,
      ...(typeof properties === 'object' && properties !== null && !Array.isArray(properties) && typeof (properties as { plot_id?: unknown }).plot_id === 'string' ? { properties: properties as Record<string, unknown> } : {}),
      ...(name === undefined ? {} : { name }),
    })
  }
  return specs
}

/**
 * Search plot catalog fields used by the map picker.
 * @param featureCollection - plot FeatureCollection from the service.
 * @param query - user-entered id, name, area, or enterprise fragment.
 * @returns matching plot specs in catalog order.
 */
export function matchingPlotSpecs(featureCollection: unknown, query: string): readonly LayerSpec[] {
  const normalized = query.trim().toLocaleLowerCase()
  if (normalized === '') return []
  return featureSpecs('parcels', featureCollection).filter(spec => {
    const properties = spec.properties
    if (properties === undefined) return false
    return ['plot_id', 'plot_name', 'town', 'village', 'enterprise_name'].some(key =>
      typeof properties[key] === 'string' && properties[key].toLocaleLowerCase().includes(normalized),
    )
  })
}
