/**
 * Animated Canvas 2D wind streamline particle layer driven by GRIB-parsed
 * U/V 2D wind matrices, clipped to the Ningxia / Wuzhong administrative boundary.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/grid/wind-field-canvas
 */
import type * as Leaflet from 'leaflet'
import type { AgriGridSliceResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import { traceBoundaryClipPath, type ParsedBoundary } from './boundary-clip.ts'

interface WindParticle {
  x: number
  y: number
  age: number
  maxAge: number
}

/** Render parameters for the wind streamline Canvas layer. */
export interface WindFieldParams {
  readonly slice: AgriGridSliceResult | null
  readonly visible: boolean
  readonly boundary: ParsedBoundary | null
  /** Optional stroke color adapted to the active base map contrast. */
  readonly strokeColor?: string
}

function sampleBilinear(
  grid: readonly (readonly (number | null)[])[],
  fx: number,
  fy: number,
): number | null {
  const rows = grid.length
  const cols = grid[0]?.length ?? 0
  if (fx < 0 || fy < 0 || fx >= cols - 1 || fy >= rows - 1) return null
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const dx = fx - x0
  const dy = fy - y0
  const v00 = grid[y0]?.[x0]
  const v10 = grid[y0]?.[x0 + 1]
  const v01 = grid[y0 + 1]?.[x0]
  const v11 = grid[y0 + 1]?.[x0 + 1]
  if (v00 == null || v10 == null || v01 == null || v11 == null) return null
  const top = v00 * (1 - dx) + v10 * dx
  const bottom = v01 * (1 - dx) + v11 * dx
  return top * (1 - dy) + bottom * dy
}

/**
 * Leaflet Canvas overlay that animates wind streamlines from U/V matrices.
 */
export class WindFieldCanvasRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly onViewportChange: () => void
  private readonly onViewportMoveStart: () => void
  private params: WindFieldParams = { slice: null, visible: false, boundary: null }
  private particles: WindParticle[] = []
  private rafId: number | null = null
  private dpr = 1
  private origin: Leaflet.Point = { x: 0, y: 0 } as Leaflet.Point

  constructor(private readonly map: Leaflet.Map) {
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'leaflet-layer leaflet-zoom-hide'
    this.canvas.style.position = 'absolute'
    this.canvas.style.pointerEvents = 'none'
    this.map.getPanes().overlayPane.appendChild(this.canvas)
    this.onViewportChange = () => { this.reset() }
    this.onViewportMoveStart = () => { this.pauseForMove() }
    this.map.on('movestart zoomstart', this.onViewportMoveStart)
    this.map.on('moveend zoomend viewreset resize', this.onViewportChange)
  }

  /**
   * Update wind U/V slice or visibility and restart the animation loop.
   * @param params - Grid data and display settings for the renderer.
   */
  update(params: WindFieldParams): void {
    this.params = params
    this.reset()
  }

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  private pauseForMove(): void {
    this.stop()
    const ctx = this.canvas.getContext('2d')
    if (ctx !== null && this.canvas.width > 0 && this.canvas.height > 0) {
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
      ctx.restore()
    }
  }

  private reset(): void {
    this.stop()
    const size = this.map.getSize()
    const { slice, visible } = this.params
    if (
      !visible
      || slice === null
      || slice.u === undefined
      || slice.v === undefined
      || size.x <= 0
      || size.y <= 0
    ) {
      this.canvas.width = 0
      this.canvas.height = 0
      this.particles = []
      return
    }

    this.dpr = 1
    this.origin = this.map.containerPointToLayerPoint([0, 0])
    this.canvas.style.transform = `translate3d(${this.origin.x}px, ${this.origin.y}px, 0)`
    this.canvas.style.width = `${size.x}px`
    this.canvas.style.height = `${size.y}px`
    this.canvas.width = Math.round(size.x)
    this.canvas.height = Math.round(size.y)

    const ctx = this.canvas.getContext('2d')
    if (ctx === null) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, size.x, size.y)

    const count = Math.min(220, Math.max(90, Math.round((size.x * size.y) / 2200)))
    this.particles = Array.from({ length: count }, () => this.spawn(size.x, size.y))

    const reducedMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) {
      for (let i = 0; i < 18; i += 1) this.step(ctx, size.x, size.y)
      return
    }

    let lastFrame = 0
    const loop = (now: number): void => {
      if (now - lastFrame >= 80) {
        lastFrame = now
        this.step(ctx, size.x, size.y)
      }
      this.rafId = requestAnimationFrame(loop)
    }
    this.rafId = requestAnimationFrame(loop)
  }

  private spawn(width: number, height: number): WindParticle {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      age: Math.floor(Math.random() * 60),
      maxAge: 60 + Math.floor(Math.random() * 40),
    }
  }

  private step(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const { slice, boundary, strokeColor } = this.params
    if (slice === null || slice.u === undefined || slice.v === undefined) return
    const uGrid = slice.u
    const vGrid = slice.v

    // Fade existing trails smoothly.
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)'
    ctx.fillRect(0, 0, width, height)
    ctx.restore()

    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    if (boundary !== null) {
      traceBoundaryClipPath(ctx, this.map, this.origin, boundary)
      ctx.clip('evenodd')
    }
    ctx.lineWidth = 1.45
    ctx.lineCap = 'round'
    ctx.strokeStyle = strokeColor ?? 'rgba(240, 249, 255, 0.9)'
    ctx.beginPath()

    const scale = 0.75
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i]
      if (p === undefined) continue
      if (p.age >= p.maxAge || p.x < 0 || p.x > width || p.y < 0 || p.y > height) {
        this.particles[i] = this.spawn(width, height)
        continue
      }
      const ll = this.map.containerPointToLatLng([p.x, p.y])
      const fx = (ll.lng - slice.startLon) / slice.lonStep
      const fy = (ll.lat - slice.startLat) / slice.latStep
      const u = sampleBilinear(uGrid, fx, fy)
      const v = sampleBilinear(vGrid, fx, fy)
      if (u === null || v === null) {
        this.particles[i] = this.spawn(width, height)
        continue
      }
      const nx = p.x + u * scale
      const ny = p.y - v * scale
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(nx, ny)
      p.x = nx
      p.y = ny
      p.age += 1
    }
    ctx.stroke()
    ctx.restore()
  }

  /** Stop animation, detach listeners, and remove Canvas element. */
  dispose(): void {
    this.stop()
    this.map.off('movestart zoomstart', this.onViewportMoveStart)
    this.map.off('moveend zoomend viewreset resize', this.onViewportChange)
    this.canvas.remove()
  }
}
