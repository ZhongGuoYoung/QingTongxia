/**
 * Administrative boundary GeoJSON parser, fast ray-casting containment test,
 * and Canvas 2D clipping path helper for Ningxia / Wuzhong forecast grids.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/grid/boundary-clip
 */
import type * as Leaflet from 'leaflet'

/** One closed `[lon, lat]` polygon ring. */
export type LonLatRing = readonly (readonly [number, number])[]

/** One polygon with an outer ring and optional inner hole rings. */
export interface ParsedPolygon {
  readonly outer: LonLatRing
  readonly holes: readonly LonLatRing[]
  readonly minLon: number
  readonly maxLon: number
  readonly minLat: number
  readonly maxLat: number
}

/** Normalized administrative boundary ready for fast containment tests and Canvas clipping. */
export interface ParsedBoundary {
  readonly polygons: readonly ParsedPolygon[]
  readonly minLon: number
  readonly maxLon: number
  readonly minLat: number
  readonly maxLat: number
  /** Original GeoJSON object for Leaflet outline rendering (`L.geoJSON`). */
  readonly raw: unknown
}

function parseRing(raw: unknown): LonLatRing | null {
  if (!Array.isArray(raw) || raw.length < 3) return null
  const ring: [number, number][] = []
  for (const pt of raw) {
    if (!Array.isArray(pt) || pt.length < 2) return null
    const lon = Number(pt[0])
    const lat = Number(pt[1])
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null
    ring.push([lon, lat])
  }
  return ring
}

function parsePolygonCoords(coords: unknown): ParsedPolygon | null {
  if (!Array.isArray(coords) || coords.length === 0) return null
  const outer = parseRing(coords[0])
  if (outer === null) return null
  const holes: LonLatRing[] = []
  for (let i = 1; i < coords.length; i += 1) {
    const hole = parseRing(coords[i])
    if (hole !== null) holes.push(hole)
  }
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const [lon, lat] of outer) {
    if (lon < minLon) minLon = lon
    if (lon > maxLon) maxLon = lon
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }
  return { outer, holes, minLon, maxLon, minLat, maxLat }
}

/**
 * Parse a GeoJSON FeatureCollection / Feature containing Polygon or MultiPolygon boundaries.
 * @param geojson - Untrusted GeoJSON payload (e.g. `nxhzzzq.json` or `wuzhong.json`).
 * @returns Normalized boundary structure, or null when no valid polygons are present.
 */
export function parseBoundaryGeoJson(geojson: unknown): ParsedBoundary | null {
  if (typeof geojson !== 'object' || geojson === null) return null
  const record = geojson as { type?: unknown; features?: unknown; geometry?: unknown }
  const features: unknown[] = record.type === 'FeatureCollection' && Array.isArray(record.features)
    ? record.features
    : record.type === 'Feature'
      ? [geojson]
      : []

  const polygons: ParsedPolygon[] = []
  for (const feat of features) {
    if (typeof feat !== 'object' || feat === null) continue
    const geom = (feat as { geometry?: unknown }).geometry
    if (typeof geom !== 'object' || geom === null) continue
    const g = geom as { type?: unknown; coordinates?: unknown }
    if (g.type === 'Polygon') {
      const parsed = parsePolygonCoords(g.coordinates)
      if (parsed !== null) polygons.push(parsed)
    } else if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates)) {
      for (const polyCoords of g.coordinates) {
        const parsed = parsePolygonCoords(polyCoords)
        if (parsed !== null) polygons.push(parsed)
      }
    }
  }
  if (polygons.length === 0) return null
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const p of polygons) {
    if (p.minLon < minLon) minLon = p.minLon
    if (p.maxLon > maxLon) maxLon = p.maxLon
    if (p.minLat < minLat) minLat = p.minLat
    if (p.maxLat > maxLat) maxLat = p.maxLat
  }
  return { polygons, minLon, maxLon, minLat, maxLat, raw: geojson }
}

function pointInRing(lon: number, lat: number, ring: LonLatRing): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]
    const b = ring[j]
    if (a === undefined || b === undefined) continue
    const xi = a[0]
    const yi = a[1]
    const xj = b[0]
    const yj = b[1]
    const intersects = (yi > lat) !== (yj > lat)
      && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

/**
 * Test whether a `[lon, lat]` coordinate lies inside a parsed administrative boundary.
 * @param lon - Longitude in degrees.
 * @param lat - Latitude in degrees.
 * @param boundary - Parsed boundary geometry.
 * @returns True if the point is inside any outer polygon and outside its holes.
 */
export function pointInBoundary(lon: number, lat: number, boundary: ParsedBoundary): boolean {
  if (lon < boundary.minLon || lon > boundary.maxLon || lat < boundary.minLat || lat > boundary.maxLat) {
    return false
  }
  for (const poly of boundary.polygons) {
    if (lon < poly.minLon || lon > poly.maxLon || lat < poly.minLat || lat > poly.maxLat) continue
    if (!pointInRing(lon, lat, poly.outer)) continue
    let inHole = false
    for (const hole of poly.holes) {
      if (pointInRing(lon, lat, hole)) {
        inHole = true
        break
      }
    }
    if (!inHole) return true
  }
  return false
}

/**
 * Test whether a rectangular grid cell is fully contained inside the administrative boundary
 * (coarse edge check equivalent to `turf.booleanContains(boundary, cell)` without polygon clipping).
 * @param lon - Cell center longitude in degrees.
 * @param lat - Cell center latitude in degrees.
 * @param lonHalf - Half cell width in degrees.
 * @param latHalf - Half cell height in degrees.
 * @param boundary - Parsed boundary geometry.
 * @returns True if all four cell corners lie inside the boundary.
 */
export function cellContainedInBoundary(
  lon: number,
  lat: number,
  lonHalf: number,
  latHalf: number,
  boundary: ParsedBoundary,
): boolean {
  const west = lon - lonHalf
  const east = lon + lonHalf
  const south = lat - latHalf
  const north = lat + latHalf
  if (west < boundary.minLon || east > boundary.maxLon || south < boundary.minLat || north > boundary.maxLat) {
    return false
  }
  return (
    pointInBoundary(west, south, boundary)
    && pointInBoundary(east, south, boundary)
    && pointInBoundary(east, north, boundary)
    && pointInBoundary(west, north, boundary)
  )
}

/**
 * Build a flat containment mask for all grid cells (`1` inside boundary, `0` outside).
 * @param lons - Longitude axis coordinates.
 * @param lats - Latitude axis coordinates.
 * @param boundary - Optional parsed administrative boundary; when null, all cells pass.
 * @returns Uint8Array mask indexed by `y * lons.length + x`.
 */
export function buildGridInsideMask(
  lons: readonly number[],
  lats: readonly number[],
  boundary: ParsedBoundary | null,
): Uint8Array {
  const mask = new Uint8Array(lats.length * lons.length)
  if (boundary === null) {
    mask.fill(1)
    return mask
  }
  for (let y = 0; y < lats.length; y += 1) {
    const lat = lats[y]
    if (lat === undefined) continue
    const rowOffset = y * lons.length
    for (let x = 0; x < lons.length; x += 1) {
      const lon = lons[x]
      if (lon === undefined) continue
      if (pointInBoundary(lon, lat, boundary)) mask[rowOffset + x] = 1
    }
  }
  return mask
}

/**
 * Trace the boundary polygons onto a Canvas 2D context for crisp `ctx.clip('evenodd')`.
 * @param ctx - Canvas 2D rendering context.
 * @param map - Mounted Leaflet map.
 * @param origin - Top-left layer point of the canvas overlay.
 * @param boundary - Parsed administrative boundary.
 */
export function traceBoundaryClipPath(
  ctx: CanvasRenderingContext2D,
  map: Leaflet.Map,
  origin: Leaflet.Point,
  boundary: ParsedBoundary,
): void {
  const traceRing = (ring: LonLatRing): void => {
    for (let i = 0; i < ring.length; i += 1) {
      const coord = ring[i]
      if (coord === undefined) continue
      const pt = map.latLngToLayerPoint([coord[1], coord[0]])
      const px = pt.x - origin.x
      const py = pt.y - origin.y
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
  }
  ctx.beginPath()
  for (const poly of boundary.polygons) {
    traceRing(poly.outer)
    for (const hole of poly.holes) traceRing(hole)
  }
}
