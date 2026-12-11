import { describe, expect, it } from 'vitest'
import {
  formatGridValue,
  gridColorScale,
  gridValueSampleStep,
  normalizeGridElement,
  resolveGridThreshold,
} from '../src/client/grid/color-scales.ts'
import {
  buildGridInsideMask,
  cellContainedInBoundary,
  parseBoundaryGeoJson,
  pointInBoundary,
} from '../src/client/grid/boundary-clip.ts'
import { computeCoarseGridStep } from '../src/client/grid/grid-canvas.ts'

describe('grid color scales', () => {
  it('normalizes backend product codes to display scale codes', () => {
    expect(normalizeGridElement('tem_ots')).toBe('tem')
    expect(normalizeGridElement('pre_ots')).toBe('pre')
    expect(normalizeGridElement('rhu')).toBe('rhu')
    expect(normalizeGridElement('WIN')).toBe('win')
    expect(normalizeGridElement('vis')).toBe('vis')
    expect(normalizeGridElement('unknown')).toBe('tem')
  })

  it('matches discrete meteorological thresholds across all 5 elements', () => {
    expect(resolveGridThreshold('tem', -35)).toEqual({ id: 0, color: '#800080' })
    expect(resolveGridThreshold('tem', 11.4)).toEqual({ id: 11, color: '#b4ff82' })
    expect(resolveGridThreshold('tem', 40)).toEqual({ id: 18, color: '#8f0814' })
    expect(resolveGridThreshold('tem', 9999)).toBeNull()
    expect(resolveGridThreshold('tem', null)).toBeNull()

    expect(resolveGridThreshold('pre', 0)).toEqual({ id: 0, color: '#ffffff' })
    expect(resolveGridThreshold('pre', 10)).toEqual({ id: 3, color: '#61b8ff' })
    expect(resolveGridThreshold('rhu', 55)).toEqual({ id: 5, color: '#bcdef0' })
    expect(resolveGridThreshold('win', 4.2)).toEqual({ id: 3, color: '#3b7edb' })
    expect(resolveGridThreshold('vis', 12)).toEqual({ id: 7, color: '#ffffff' })

    expect(gridColorScale('tem').colors.length).toBe(gridColorScale('tem').levels.length + 1)
    expect(formatGridValue('tem', 11.44)).toBe('11.4℃')
    expect(formatGridValue('rhu', 58.6)).toBe('59%')
  })

  it('adapts value label sampling stride by zoom level', () => {
    expect(gridValueSampleStep(7)).toBe(5)
    expect(gridValueSampleStep(8)).toBe(4)
    expect(gridValueSampleStep(9)).toBe(3)
    expect(gridValueSampleStep(10)).toBe(2)
    expect(gridValueSampleStep(11)).toBe(1)
  })
})

describe('administrative boundary clipping', () => {
  const squareFeatureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Demo' },
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [[
              [105.0, 37.0],
              [107.0, 37.0],
              [107.0, 39.0],
              [105.0, 39.0],
              [105.0, 37.0],
            ]],
          ],
        },
      },
    ],
  }

  it('parses MultiPolygon boundaries and tests point containment accurately', () => {
    const boundary = parseBoundaryGeoJson(squareFeatureCollection)
    if (boundary === null) throw new Error('expected parsed boundary')
    expect(boundary.polygons).toHaveLength(1)
    expect(pointInBoundary(106.0, 38.0, boundary)).toBe(true)
    expect(pointInBoundary(104.5, 38.0, boundary)).toBe(false)
    expect(pointInBoundary(106.0, 39.5, boundary)).toBe(false)
  })

  it('builds a grid inside-mask matching boundary containment', () => {
    const boundary = parseBoundaryGeoJson(squareFeatureCollection)
    if (boundary === null) throw new Error('expected parsed boundary')
    const mask = buildGridInsideMask(
      [104.5, 105.5, 106.5, 107.5],
      [36.5, 37.5, 38.5, 39.5],
      boundary,
    )
    // Grid cols: 104.5, 105.5, 106.5, 107.5; rows: 36.5, 37.5, 38.5, 39.5
    // Inside [105..107] x [37..39] are (1,1), (2,1), (1,2), (2,2)
    expect(mask[0 * 4 + 0]).toBe(0)
    expect(mask[1 * 4 + 1]).toBe(1)
    expect(mask[1 * 4 + 2]).toBe(1)
    expect(mask[2 * 4 + 1]).toBe(1)
    expect(mask[2 * 4 + 2]).toBe(1)
    expect(mask[3 * 4 + 3]).toBe(0)
  })

  it('checks full cell containment for coarse whole-cell edge rendering', () => {
    const boundary = parseBoundaryGeoJson(squareFeatureCollection)
    if (boundary === null) throw new Error('expected parsed boundary')
    // Strictly inside [105..107] x [37..39]
    expect(cellContainedInBoundary(106.0, 38.0, 0.25, 0.25, boundary)).toBe(true)
    // Straddling the western edge (105.0) -> excluded like turf.booleanContains(box, cell)
    expect(cellContainedInBoundary(105.1, 38.0, 0.25, 0.25, boundary)).toBe(false)
  })
})

describe('coarse grid rendering stride', () => {
  it('downsamples dense 241x241 OTS grids to coarse blocks so browser paint stays bounded', () => {
    // 241 visible cells across 480px (~1.99px/cell) -> stride 6 so blocks are >= 10px and <= 56 per axis
    expect(computeCoarseGridStep(241, 480)).toBe(6)
    // Zoomed-in 241 cells across 2410px (10px/cell) -> capped to <= 56 blocks per axis (stride 5)
    expect(computeCoarseGridStep(241, 2410)).toBe(5)
    // Small zoomed-in window of 30 cells across 600px (20px/cell) -> stride 1
    expect(computeCoarseGridStep(30, 600)).toBe(1)
  })
})
