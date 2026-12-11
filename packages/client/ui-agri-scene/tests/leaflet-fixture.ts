/** Execute the shipped browser distribution in a fresh realm for each map test. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import type * as Leaflet from 'leaflet'

/**
 * Load the exact offline asset used by the Web host.
 * @returns An isolated Leaflet namespace using the test document.
 */
export function loadLeaflet(): typeof Leaflet {
  const context = { window, document, navigator, console, setTimeout, clearTimeout, leaflet: {} as typeof Leaflet }
  const original = Object.getOwnPropertyDescriptor(window, 'L')
  try {
    runInNewContext(readFileSync(resolve(import.meta.dirname, '../../../../apps/web/public/leaflet/leaflet.js'), 'utf8'), context)
  } finally {
    if (original === undefined) Reflect.deleteProperty(window, 'L')
    else Object.defineProperty(window, 'L', original)
  }
  // jsdom supports SVG elements but omits the createSVGRect capability probe.
  Object.defineProperty(context.leaflet.Browser, 'svg', { value: true })
  return context.leaflet
}
