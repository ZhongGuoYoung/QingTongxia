/**
 * Pure helpers for GeoJSON layer rendering. Parses the wire FeatureCollection
 * (which arrives through the untrusted `datasets` registry) into flat specs the
 * Cesium renderer consumes, and maps layer ids to fill/outline colors. No Cesium
 * dependency: everything here is unit-testable in isolation.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/layer-util
 */

/** One normalized polygon to draw: stable entity id, closed lon/lat ring, optional label. */
export interface LayerSpec {
  readonly entityId: string
  readonly ring: readonly (readonly [number, number])[]
  readonly name?: string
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

/** Resolve the palette for a layer id, falling back to a neutral gray. */
export function layerStyle(layerId: string): LayerStyle {
  return LAYER_STYLES[layerId] ?? DEFAULT_STYLE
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
      const raw = (properties as { name?: unknown }).name
      if (typeof raw === 'string' && raw !== '') name = raw
    }
    const index = specs.length
    specs.push({
      entityId: `layer:${layerId}:${index}`,
      ring,
      ...(name === undefined ? {} : { name }),
    })
  }
  return specs
}
