import { describe, expect, it, vi } from 'vitest'
import {
  applyLayerVisibility,
  removeLayerEntities,
  renderGeoJsonLayer,
  type CesiumLike,
  type EntitiesLike,
  type EntityLike,
  type ViewerLike,
} from '../src/client/layer-render.ts'

interface CapturedPolygon {
  readonly hierarchy?: unknown
  readonly material?: unknown
  readonly outline?: unknown
  readonly outlineColor?: unknown
  readonly height?: unknown
}

interface CapturedLabel {
  readonly text?: unknown
  readonly style?: unknown
}

interface CapturedEntityOptions {
  readonly id?: unknown
  readonly show?: unknown
  readonly polygon?: CapturedPolygon
  readonly label?: CapturedLabel
}

/** A fake Cesium viewer capturing adds/removes and letting tests read state. */
interface World {
  viewer: ViewerLike
  added: CapturedEntityOptions[]
  removed: EntityLike[]
  byId: Map<string, EntityLike>
}

function makeWorld(): World {
  const added: CapturedEntityOptions[] = []
  const removed: EntityLike[] = []
  const byId = new Map<string, EntityLike>()
  const entities: EntitiesLike = {
    getById: id => byId.get(id),
    add: (options) => {
      added.push(options as CapturedEntityOptions)
      const entity: EntityLike = { id: String(options.id), show: true }
      byId.set(entity.id ?? '', entity)
      return entity
    },
    remove: (entity) => {
      removed.push(entity)
      byId.delete(entity.id ?? '')
      return true
    },
  }
  return { viewer: { entities }, added, removed, byId }
}

function makeCesium(): CesiumLike {
  return {
    Cartesian3: { fromDegreesArray: vi.fn((lonLat: readonly number[]) => `positions:${lonLat.join(',')}`) },
    Color: { fromCssColorString: vi.fn((color: string) => `color:${color}`), WHITE: 'color:#ffffff' },
    LabelStyle: { FILL_AND_OUTLINE: 'fill-outline' },
  }
}

const FC = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: '地块A', type: 'parcel' },
      geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [106.0, 37.9], [106.0, 37.91], [105.9, 37.9]]] },
    },
    {
      type: 'Feature',
      properties: { type: 'parcel' },
      geometry: { type: 'Polygon', coordinates: [[[105.9, 37.9], [106.0, 37.9], [106.0, 37.91], [105.9, 37.9]]] },
    },
  ],
}

describe('renderGeoJsonLayer', () => {
  it('adds polygon entities with palette, labels, and the requested visibility', () => {
    const { viewer, added } = makeWorld()
    const cesium = makeCesium()
    const registry = new Map<string, string[]>()

    renderGeoJsonLayer(viewer, cesium, 'parcels', FC, true, registry)

    expect(added).toHaveLength(2)
    expect(added[0]).toMatchObject({ id: 'layer:parcels:0', show: true })
    expect(added[0]?.polygon).toEqual({
      hierarchy: 'positions:105.9,37.9,106,37.9,106,37.91,105.9,37.9',
      material: 'color:#2ecc71',
      outline: true,
      outlineColor: 'color:#145a32',
      height: 0,
    })
    expect(added[0]?.label).toMatchObject({ text: '地块A', style: 'fill-outline' })
    expect(added[1]?.label).toBeUndefined()
    expect(registry.get('parcels')).toEqual(['layer:parcels:0', 'layer:parcels:1'])
    expect(vi.mocked(cesium.Cartesian3.fromDegreesArray)).toHaveBeenCalledTimes(2)
  })

  it('renders hidden layers with their own palette', () => {
    const { viewer, added } = makeWorld()
    renderGeoJsonLayer(viewer, makeCesium(), 'risk_zone', FC, false, new Map<string, string[]>())

    expect(added[0]?.show).toBe(false)
    expect(added[0]?.polygon?.material).toBe('color:#e74c3c')
    expect(added[0]?.polygon?.outlineColor).toBe('color:#7b241c')
  })

  it('replaces the layer entities on re-render instead of duplicating', () => {
    const { viewer, added, removed, byId } = makeWorld()
    const registry = new Map<string, string[]>()

    renderGeoJsonLayer(viewer, makeCesium(), 'parcels', FC, true, registry)
    renderGeoJsonLayer(viewer, makeCesium(), 'parcels', FC, true, registry)

    expect(added).toHaveLength(4)
    expect(removed.map(entity => entity.id)).toEqual(['layer:parcels:0', 'layer:parcels:1'])
    expect(registry.get('parcels')).toEqual(['layer:parcels:0', 'layer:parcels:1'])
    expect(byId.has('layer:parcels:0')).toBe(true)
  })
})

describe('applyLayerVisibility', () => {
  it('toggles entity show for one layer and tolerates unknown layers', () => {
    const { viewer, byId } = makeWorld()
    const registry = new Map<string, string[]>()
    renderGeoJsonLayer(viewer, makeCesium(), 'parcels', FC, true, registry)

    applyLayerVisibility(viewer, 'parcels', false, registry)
    expect(byId.get('layer:parcels:0')?.show).toBe(false)
    expect(byId.get('layer:parcels:1')?.show).toBe(false)

    applyLayerVisibility(viewer, 'parcels', true, registry)
    expect(byId.get('layer:parcels:0')?.show).toBe(true)

    expect(() => { applyLayerVisibility(viewer, 'unknown', false, registry) }).not.toThrow()
  })
})

describe('removeLayerEntities', () => {
  it('removes the layer entities, unregisters, and tolerates stale ids', () => {
    const { viewer, removed, byId } = makeWorld()
    const registry = new Map<string, string[]>()
    renderGeoJsonLayer(viewer, makeCesium(), 'parcels', FC, true, registry)

    registry.set('ghost', ['layer:gone'])
    removeLayerEntities(viewer, 'ghost', registry)
    expect(removed).toHaveLength(0)
    expect(registry.has('ghost')).toBe(false)

    removeLayerEntities(viewer, 'parcels', registry)
    expect(removed.map(entity => entity.id)).toEqual(['layer:parcels:0', 'layer:parcels:1'])
    expect(registry.has('parcels')).toBe(false)
    expect(byId.size).toBe(0)
  })
})
