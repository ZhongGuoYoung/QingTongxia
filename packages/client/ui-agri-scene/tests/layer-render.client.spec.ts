/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Leaflet from 'leaflet'
import { applyLayerVisibility, removeLayerEntities, renderGeoJsonLayer, type LayerRegistry } from '../src/client/layer-render.ts'
import { loadLeaflet } from './leaflet-fixture.ts'

const FC = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature', properties: { plot_id: 'P023', name: '<img src=x onerror=alert(1)>' },
      geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [106, 37.9], [106, 37.91], [105.9, 37.9]]] },
    },
    {
      type: 'Feature', properties: {},
      geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [106, 37.9], [106, 37.91], [105.9, 37.9]]] },
    },
  ],
}

let leaflet: typeof Leaflet
let map: Leaflet.Map
let container: HTMLDivElement
let registry: LayerRegistry
beforeEach(() => {
  leaflet = loadLeaflet()
  container = document.createElement('div')
  document.body.append(container)
  map = leaflet.map(container, { zoomAnimation: false }).setView([37.9, 105.9], 10)
  registry = new Map()
})
afterEach(() => { map?.remove(); container?.remove() })

function polygons(): Leaflet.Polygon[] {
  return (registry.get('parcels')?.getLayers() ?? []) as Leaflet.Polygon[]
}

describe('Leaflet GeoJSON layers', () => {
  it('converts longitude/latitude coordinates, preserves selection fields, and treats labels as text', () => {
    const select = vi.fn()
    renderGeoJsonLayer(map, leaflet, 'parcels', FC, true, registry, select)
    expect(polygons()).toHaveLength(2)
    const first = polygons()[0]!
    expect(first.getLatLngs()).toMatchObject([[{ lat: 37.9, lng: 105.9 }, { lat: 37.9, lng: 106 }, { lat: 37.91, lng: 106 }]])
    expect(first.options).toMatchObject({ fillColor: '#2ecc71', color: '#145a32', fillOpacity: 0.3 })
    const label = first.getTooltip()?.getContent() as HTMLElement
    expect(label.textContent).toBe('<img src=x onerror=alert(1)>')
    expect(label.querySelector('img')).toBeNull()
    expect(polygons()[1]?.getTooltip()).toBeUndefined()
    first.fire('click')
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ properties: FC.features[0]?.properties }))
    expect(map.hasLayer(first)).toBe(true)
  })

  it('retains hidden groups and toggles them without duplicating geometry', () => {
    renderGeoJsonLayer(map, leaflet, 'risk_zone', FC, false, registry)
    const group = registry.get('risk_zone')!
    expect(map.hasLayer(group)).toBe(false)
    expect((group.getLayers()[0] as Leaflet.Polygon).options.fillColor).toBe('#e74c3c')
    applyLayerVisibility(map, 'risk_zone', true, registry)
    applyLayerVisibility(map, 'risk_zone', true, registry)
    expect(map.hasLayer(group)).toBe(true)
    expect(group.getLayers()).toHaveLength(2)
    applyLayerVisibility(map, 'risk_zone', false, registry)
    expect(map.hasLayer(group)).toBe(false)
    expect(() => { applyLayerVisibility(map, 'missing', false, registry) }).not.toThrow()
  })

  it('replaces polygons and releases their callbacks when rerendered or removed', () => {
    const select = vi.fn()
    renderGeoJsonLayer(map, leaflet, 'parcels', FC, true, registry, select)
    const old = polygons()[0]!
    renderGeoJsonLayer(map, leaflet, 'parcels', FC, true, registry, select)
    expect(polygons()).toHaveLength(2)
    expect(map.hasLayer(old)).toBe(false)
    old.fire('click')
    expect(select).not.toHaveBeenCalled()
    const current = polygons()[0]!
    removeLayerEntities('parcels', registry)
    removeLayerEntities('missing', registry)
    expect(registry.size).toBe(0)
    expect(map.hasLayer(current)).toBe(false)
    current.fire('click')
    expect(select).not.toHaveBeenCalled()
  })

  it('replaces a previously visible layer with no polygons for malformed data', () => {
    renderGeoJsonLayer(map, leaflet, 'parcels', FC, true, registry)
    const old = polygons()[0]!
    renderGeoJsonLayer(map, leaflet, 'parcels', { features: [null] }, true, registry)
    expect(polygons()).toHaveLength(0)
    expect(map.hasLayer(old)).toBe(false)
  })

  it('applies disaster risk coloring and selected plot highlight borders', () => {
    renderGeoJsonLayer(map, leaflet, 'parcels', FC, true, registry, undefined, {
      selectedPlotId: 'P023',
      riskLayer: {
        visible: true,
        plotRisks: { P023: { riskLevel: 'high', detail: '高温高风险' } },
      },
    })
    const first = polygons()[0]!
    expect(first.options).toMatchObject({ fillColor: '#ef4444', fillOpacity: 0.52, color: '#ffaa00', weight: 3.5 })
    const tooltip = first.getTooltip()?.getContent() as HTMLElement
    expect(tooltip.textContent).toContain('high')
    expect(tooltip.textContent).toContain('高温高风险')
  })

  it('applies custom plotStyleResolver overrides, omits null entries, and blocks clicks on non-interactive polygons', () => {
    const select = vi.fn()
    const multi = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature', properties: { plot_id: 'P001', plot_name: '一号田' },
          geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [106, 37.9], [106, 37.91], [105.9, 37.9]]] },
        },
        {
          type: 'Feature', properties: { plot_id: 'P002', plot_name: '二号田' },
          geometry: { type: 'Polygon', coordinates: [[[105.91, 37.9], [106.01, 37.9], [106.01, 37.91], [105.91, 37.9]]] },
        },
        {
          type: 'Feature', properties: { plot_id: 'P003', plot_name: '三号田' },
          geometry: { type: 'Polygon', coordinates: [[[105.92, 37.9], [106.02, 37.9], [106.02, 37.91], [105.92, 37.9]]] },
        },
      ],
    }
    renderGeoJsonLayer(map, leaflet, 'parcels', multi, true, registry, select, {
      plotStyleResolver: (plotId) => {
        if (plotId === 'P001') {
          return { fillColor: '#147a54', fillOpacity: 0.84, color: '#ffffff', weight: 4, dashArray: '5 3', tooltip: '一号田 · 拔节期' }
        }
        if (plotId === 'P002') {
          return { fillColor: '#aaa', fillOpacity: 0.21, color: '#293d3c', weight: 1.5, interactive: false }
        }
        return null
      },
    })
    expect(polygons()).toHaveLength(2)
    const [active, dimmed] = polygons()
    expect(active?.options).toMatchObject({ fillColor: '#147a54', fillOpacity: 0.84, color: '#ffffff', weight: 4, dashArray: '5 3', interactive: true })
    expect((active?.getTooltip()?.getContent() as HTMLElement).textContent).toBe('一号田 · 拔节期')
    expect(dimmed?.options).toMatchObject({ fillColor: '#aaa', fillOpacity: 0.21, interactive: false })
    dimmed?.fire('click')
    expect(select).not.toHaveBeenCalled()
    active?.fire('click')
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ properties: expect.objectContaining({ plot_id: 'P001' }) }))
  })
})
