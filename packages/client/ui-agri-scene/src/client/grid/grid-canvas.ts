/**
 * Coarse, high-performance Canvas 2D renderer for GRIB-parsed JSON forecast grids on Leaflet:
 * - Downsamples dense grids (e.g. 241x241 OTS) into coarse screen-space blocks so the browser never stalls
 * - Precomputes 1D axis projections instead of per-cell Leaflet projections
 * - Clips cells cleanly to the Ningxia / Wuzhong administrative boundary via Canvas clip path
 * - Supports legend threshold range filtering and pixel-spaced value labels
 * - Keeps O(1) exact-cell click hit-testing to inspect timeseries
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/grid/grid-canvas
 */
import type * as Leaflet from 'leaflet'
import type { AgriGridSliceResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import {
  cellContainedInBoundary,
  pointInBoundary,
  type ParsedBoundary,
} from './boundary-clip.ts'
import {
  formatGridValue,
  gridValueSampleStep,
  normalizeGridElement,
  resolveGridThreshold,
  type GridElementCode,
} from './color-scales.ts'

/** Minimum rendered block size (CSS px) for coarse grid drawing. */
const COARSE_MIN_CELL_PX = 10
/** Maximum coarse blocks drawn per axis inside the current viewport. */
const COARSE_MAX_AXIS_CELLS = 56
/** Minimum spacing (CSS px) between value pill labels so dense grids stay readable and fast. */
const MIN_LABEL_SPACING_PX = 56

/**
 * Compute a coarse cell stride along one grid axis so rendering stays fast on dense grids.
 * @param visibleCells - Number of raw grid cells intersecting the current viewport on this axis.
 * @param spanPx - Total viewport pixel span covered by those cells.
 * @param minCellPx - Minimum desired block size in CSS pixels.
 * @param maxAxisCells - Hard cap on blocks drawn along this axis.
 * @returns Integer cell stride (>= 1).
 */
export function computeCoarseGridStep(
  visibleCells: number,
  spanPx: number,
  minCellPx: number = COARSE_MIN_CELL_PX,
  maxAxisCells: number = COARSE_MAX_AXIS_CELLS,
): number {
  if (visibleCells <= 1) return 1
  const safeSpan = Math.max(1, spanPx)
  const pxPerCell = safeSpan / visibleCells
  const byMinPx = Math.ceil(minCellPx / pxPerCell)
  const byMaxCells = Math.ceil(visibleCells / Math.max(1, maxAxisCells))
  return Math.max(1, byMinPx, byMaxCells)
}

/** One clicked grid cell geometry and current scalar value. */
export interface PickedGridCell {
  readonly x: number
  readonly y: number
  readonly lon: number
  readonly lat: number
  readonly west: number
  readonly east: number
  readonly south: number
  readonly north: number
  readonly value: number
  readonly element: GridElementCode
}

/** Current render parameters for the grid Canvas overlay. */
export interface GridCanvasParams {
  readonly slice: AgriGridSliceResult | null
  readonly visible: boolean
  readonly showValues: boolean
  /** Inclusive `[minBucketId, maxBucketId]` filter from the legend bar, or null for all buckets. */
  readonly filterRange: readonly [number, number] | null
  readonly boundary: ParsedBoundary | null
}

/**
 * Leaflet Canvas overlay that renders GRIB JSON grid cells coarsely and draws pixel-spaced value labels.
 */
export class GridCanvasRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly onRedraw: () => void
  private params: GridCanvasParams = {
    slice: null,
    visible: false,
    showValues: false,
    filterRange: null,
    boundary: null,
  }

  constructor(private readonly map: Leaflet.Map) {
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'leaflet-layer leaflet-zoom-hide'
    this.canvas.style.position = 'absolute'
    this.canvas.style.pointerEvents = 'none'
    this.map.getPanes().overlayPane.appendChild(this.canvas)
    this.onRedraw = () => { this.redraw() }
    this.map.on('moveend zoomend viewreset resize', this.onRedraw)
  }

  /**
   * Update render inputs and immediately redraw the Canvas overlay.
   * @param params - Grid data and display settings for the renderer.
   */
  update(params: GridCanvasParams): void {
    this.params = params
    this.redraw()
  }

  /**
   * Hit-test a clicked Leaflet coordinate against the currently rendered grid.
   * @param latlng - Geographic point to inspect.
   * @returns Grid cell under the point, or null outside the available grid.
   */
  hitTest(latlng: Leaflet.LatLng): PickedGridCell | null {
    const { slice, visible, boundary, filterRange } = this.params
    if (!visible || slice === null) return null
    if (boundary !== null && !pointInBoundary(latlng.lng, latlng.lat, boundary)) return null
    if (slice.lonCount <= 0 || slice.latCount <= 0 || slice.lonStep === 0 || slice.latStep === 0) return null
    const x = Math.round((latlng.lng - slice.startLon) / slice.lonStep)
    const y = Math.round((latlng.lat - slice.startLat) / slice.latStep)
    if (x < 0 || x >= slice.lonCount || y < 0 || y >= slice.latCount) return null
    const val = slice.values[y]?.[x]
    const element = normalizeGridElement(slice.productCode)
    const match = resolveGridThreshold(element, val)
    if (match === null || val === null || val === undefined) return null
    if (filterRange !== null && (match.id < filterRange[0] || match.id > filterRange[1])) return null
    const lon = slice.lons[x] ?? (slice.startLon + x * slice.lonStep)
    const lat = slice.lats[y] ?? (slice.startLat + y * slice.latStep)
    const lonHalf = Math.abs(slice.lonStep) / 2
    const latHalf = Math.abs(slice.latStep) / 2
    return {
      x,
      y,
      lon,
      lat,
      west: lon - lonHalf,
      east: lon + lonHalf,
      south: lat - latHalf,
      north: lat + latHalf,
      value: val,
      element,
    }
  }

  /** Repaint the Canvas overlay for the current Leaflet viewport using coarse block sampling. */
  redraw(): void {
    const size = this.map.getSize()
    const { slice, visible, showValues, filterRange, boundary } = this.params
    const ctx = this.canvas.getContext('2d')
    if (ctx === null) return

    if (!visible || slice === null || size.x <= 0 || size.y <= 0 || slice.lonCount <= 0 || slice.latCount <= 0) {
      this.canvas.width = 0
      this.canvas.height = 0
      return
    }

    // Use 1x backing resolution for coarse translucent grid blocks to keep browser paint cost low.
    const origin = this.map.containerPointToLayerPoint([0, 0])
    this.canvas.style.transform = `translate3d(${origin.x}px, ${origin.y}px, 0)`
    this.canvas.style.width = `${size.x}px`
    this.canvas.style.height = `${size.y}px`
    const targetW = Math.round(size.x)
    const targetH = Math.round(size.y)
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW
      this.canvas.height = targetH
    }

    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, targetW, targetH)

    const element = normalizeGridElement(slice.productCode)
    const lonAbsStep = Math.abs(slice.lonStep)
    const latAbsStep = Math.abs(slice.latStep)
    const mapBounds = this.map.getBounds()
    const viewWest = mapBounds.getWest()
    const viewEast = mapBounds.getEast()
    const viewSouth = mapBounds.getSouth()
    const viewNorth = mapBounds.getNorth()

    // Collect visible raw indices on each axis.
    const visibleX: number[] = []
    for (let x = 0; x < slice.lonCount; x += 1) {
      const lon = slice.lons[x] ?? (slice.startLon + x * slice.lonStep)
      if (lon + lonAbsStep >= viewWest && lon - lonAbsStep <= viewEast) {
        visibleX.push(x)
      }
    }
    const visibleY: number[] = []
    for (let y = 0; y < slice.latCount; y += 1) {
      const lat = slice.lats[y] ?? (slice.startLat + y * slice.latStep)
      if (lat + latAbsStep >= viewSouth && lat - latAbsStep <= viewNorth) {
        visibleY.push(y)
      }
    }
    if (visibleX.length === 0 || visibleY.length === 0) {
      ctx.restore()
      return
    }

    const firstLon = slice.lons[visibleX[0]!] ?? (slice.startLon + visibleX[0]! * slice.lonStep)
    const lastLon = slice.lons[visibleX[visibleX.length - 1]!] ?? (slice.startLon + visibleX[visibleX.length - 1]! * slice.lonStep)
    const firstLat = slice.lats[visibleY[0]!] ?? (slice.startLat + visibleY[0]! * slice.latStep)
    const lastLat = slice.lats[visibleY[visibleY.length - 1]!] ?? (slice.startLat + visibleY[visibleY.length - 1]! * slice.latStep)

    const spanX = Math.abs(
      this.map.latLngToLayerPoint([firstLat, lastLon]).x - this.map.latLngToLayerPoint([firstLat, firstLon]).x,
    )
    const spanY = Math.abs(
      this.map.latLngToLayerPoint([lastLat, firstLon]).y - this.map.latLngToLayerPoint([firstLat, firstLon]).y,
    )

    const stepX = computeCoarseGridStep(visibleX.length, spanX)
    const stepY = computeCoarseGridStep(visibleY.length, spanY)
    const coarseLonHalf = (lonAbsStep * stepX) / 2
    const coarseLatHalf = (latAbsStep * stepY) / 2

    // Precompute 1D screen-space column and row spans (O(cols + rows) projections instead of O(cols * rows)).
    const sampledCols: Array<{ idx: number; lon: number; left: number; width: number }> = []
    for (let i = 0; i < visibleX.length; i += stepX) {
      const x = visibleX[i]!
      const lon = slice.lons[x] ?? (slice.startLon + x * slice.lonStep)
      if (boundary !== null && (lon - coarseLonHalf < boundary.minLon || lon + coarseLonHalf > boundary.maxLon)) {
        continue
      }
      const left = this.map.latLngToLayerPoint([firstLat, lon - coarseLonHalf]).x - origin.x
      const right = this.map.latLngToLayerPoint([firstLat, lon + coarseLonHalf]).x - origin.x
      sampledCols.push({ idx: x, lon, left, width: Math.max(1, right - left + 0.6) })
    }

    const sampledRows: Array<{ idx: number; lat: number; top: number; height: number }> = []
    for (let i = 0; i < visibleY.length; i += stepY) {
      const y = visibleY[i]!
      const lat = slice.lats[y] ?? (slice.startLat + y * slice.latStep)
      if (boundary !== null && (lat - coarseLatHalf < boundary.minLat || lat + coarseLatHalf > boundary.maxLat)) {
        continue
      }
      const top = this.map.latLngToLayerPoint([lat + coarseLatHalf, firstLon]).y - origin.y
      const bottom = this.map.latLngToLayerPoint([lat - coarseLatHalf, firstLon]).y - origin.y
      sampledRows.push({ idx: y, lat, top, height: Math.max(1, bottom - top + 0.6) })
    }

    // 1. Draw whole rectangular grid cells fully contained in the boundary (no expensive Canvas polygon clip).
    ctx.save()
    ctx.globalAlpha = 0.54
    let lastFill = ''
    for (const rowMeta of sampledRows) {
      const row = slice.values[rowMeta.idx]
      if (row === undefined) continue
      for (const colMeta of sampledCols) {
        if (
          boundary !== null
          && !cellContainedInBoundary(colMeta.lon, rowMeta.lat, coarseLonHalf, coarseLatHalf, boundary)
        ) {
          continue
        }
        const val = row[colMeta.idx]
        const match = resolveGridThreshold(element, val)
        if (match === null) continue
        if (element === 'pre' && match.id === 0 && filterRange === null) continue
        if (filterRange !== null && (match.id < filterRange[0] || match.id > filterRange[1])) continue

        if (match.color !== lastFill) {
          ctx.fillStyle = match.color
          lastFill = match.color
        }
        ctx.fillRect(colMeta.left, rowMeta.top, colMeta.width, rowMeta.height)
      }
    }
    ctx.restore()

    // 2. Draw pixel-spaced grid value pills inside the viewport & boundary.
    if (showValues) {
      const zoomStep = gridValueSampleStep(this.map.getZoom())
      const labelStepX = Math.max(zoomStep, computeCoarseGridStep(visibleX.length, spanX, MIN_LABEL_SPACING_PX, 18))
      const labelStepY = Math.max(zoomStep, computeCoarseGridStep(visibleY.length, spanY, MIN_LABEL_SPACING_PX, 14))
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let yi = 0; yi < visibleY.length; yi += labelStepY) {
        const y = visibleY[yi]!
        const lat = slice.lats[y] ?? (slice.startLat + y * slice.latStep)
        const row = slice.values[y]
        if (row === undefined) continue
        const py = this.map.latLngToLayerPoint([lat, firstLon]).y - origin.y
        for (let xi = 0; xi < visibleX.length; xi += labelStepX) {
          const x = visibleX[xi]!
          const lon = slice.lons[x] ?? (slice.startLon + x * slice.lonStep)
          if (boundary !== null && !pointInBoundary(lon, lat, boundary)) continue
          const val = row[x]
          const match = resolveGridThreshold(element, val)
          if (match === null || val === null || val === undefined) continue
          if (element === 'pre' && match.id === 0 && filterRange === null) continue
          if (filterRange !== null && (match.id < filterRange[0] || match.id > filterRange[1])) continue

          const px = this.map.latLngToLayerPoint([firstLat, lon]).x - origin.x
          const text = formatGridValue(element, val)
          const textW = ctx.measureText(text).width
          const boxW = textW + 8
          const boxH = 15
          ctx.fillStyle = 'rgba(10, 18, 30, 0.68)'
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
          ctx.lineWidth = 0.75
          ctx.fillRect(px - boxW / 2, py - boxH / 2, boxW, boxH)
          ctx.strokeRect(px - boxW / 2, py - boxH / 2, boxW, boxH)
          ctx.fillStyle = '#ffffff'
          ctx.fillText(text, px, py + 0.5)
        }
      }
    }

    ctx.restore()
  }

  /** Detach map listeners and remove the Canvas element. */
  dispose(): void {
    this.map.off('moveend zoomend viewreset resize', this.onRedraw)
    this.canvas.remove()
  }
}
