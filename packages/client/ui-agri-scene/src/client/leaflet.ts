/** Access to the Leaflet distribution served locally by the Web host. */
import type * as Leaflet from 'leaflet'

/**
 * Resolve the host-provided map library without requesting a CDN script.
 * @returns The loaded Leaflet namespace, or null when the host omitted its script.
 */
export function leafletGlobal(): typeof Leaflet | null {
  const candidate = (globalThis as { L?: unknown }).L
  if (typeof candidate !== 'object' || candidate === null) return null
  const library = candidate as Partial<typeof Leaflet>
  return typeof library.map === 'function' && typeof library.tileLayer === 'function'
    && typeof library.circleMarker === 'function' && typeof library.polygon === 'function'
    && typeof library.layerGroup === 'function'
    ? candidate as typeof Leaflet
    : null
}
