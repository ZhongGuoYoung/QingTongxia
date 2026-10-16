import { describe, expect, it } from 'vitest'
import { featureSpecs, layerStyle } from '../src/client/layer-util.ts'

/** Build one feature; geometry defaults to a Polygon over the ring. */
function feature(ring: unknown, props?: unknown, geometry?: unknown): unknown {
  return {
    type: 'Feature',
    properties: props,
    geometry: geometry ?? { type: 'Polygon', coordinates: [ring] },
  }
}

const RING = [[105.9, 37.9], [106.0, 37.9], [106.0, 37.91], [105.9, 37.9]]

describe('featureSpecs', () => {
  it('parses valid Polygon features with stable ids and names', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        feature(RING, { name: '地块A', type: 'parcel' }),
        feature(RING, { name: '大风风险区', type: 'risk' }),
      ],
    }
    expect(featureSpecs('parcels', fc)).toEqual([
      { entityId: 'layer:parcels:0', ring: RING, name: '地块A' },
      { entityId: 'layer:parcels:1', ring: RING, name: '大风风险区' },
    ])
  })

  it('omits the name when the feature carries none, an empty string, or a non-string', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        feature(RING, undefined),
        feature(RING, null),
        feature(RING, { name: '' }),
        feature(RING, { name: 42 }),
      ],
    }
    const specs = featureSpecs('risk_zone', fc)
    expect(specs).toHaveLength(4)
    for (const spec of specs) {
      expect(spec).toEqual({ entityId: spec.entityId, ring: RING })
    }
  })

  it('returns empty for malformed collections', () => {
    expect(featureSpecs('p', null)).toEqual([])
    expect(featureSpecs('p', 'nope')).toEqual([])
    expect(featureSpecs('p', undefined)).toEqual([])
    expect(featureSpecs('p', { type: 'FeatureCollection' })).toEqual([])
    expect(featureSpecs('p', { type: 'FeatureCollection', features: 'not-an-array' })).toEqual([])
  })

  it('skips non-object features and malformed geometries', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        null,
        42,
        { type: 'Feature', properties: undefined, geometry: null },
        feature(RING, undefined, { type: 'Point', coordinates: [1, 2] }),
        feature(RING, undefined, { type: 'Polygon' }),
        feature(RING, undefined, { type: 'Polygon', coordinates: 'x' }),
        feature(RING, undefined, { type: 'Polygon', coordinates: [] }),
      ],
    }
    expect(featureSpecs('p', fc)).toEqual([])
  })

  it('skips features with broken rings or points', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        feature([[105.9, 37.9], 'oops']),
        feature([[105.9]]),
        feature([[105.9, '37.9']]),
        feature([]),
        feature(RING, undefined, { type: 'Polygon', coordinates: [[1]] }),
      ],
    }
    expect(featureSpecs('p', fc)).toEqual([])
  })
})

describe('layerStyle', () => {
  it('maps known layers to palette entries', () => {
    expect(layerStyle('parcels')).toEqual({ fill: '#2ecc71', outline: '#145a32' })
    expect(layerStyle('risk_zone')).toEqual({ fill: '#e74c3c', outline: '#7b241c' })
  })

  it('falls back to a neutral style for unknown layers', () => {
    expect(layerStyle('roads')).toEqual({ fill: '#95a5a6', outline: '#4a4a4a' })
  })
})
