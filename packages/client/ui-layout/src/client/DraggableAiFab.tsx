/**
 * Freely draggable global AI assistant floating action button mounted in {@link AppFrame}.
 *
 * Clean clicks open the AI chat drawer directly without pre-filling any text;
 * pointer drags (`>= 5px`) reposition the button within the frame, snap lightly
 * to horizontal edges, and persist the relative placement across reloads.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { IconSparkleRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './AppFrame.module.css'

const STORAGE_KEY = 'dsh.layout.aiFabPos.v1'
const DRAG_THRESHOLD_PX = 5
const EDGE_MARGIN_PX = 14
const SNAP_THRESHOLD_PX = 28

interface SavedRatio {
  readonly rx: number
  readonly ry: number
}

interface PixelPos {
  readonly x: number
  readonly y: number
}

/** Props for {@link DraggableAiFab}. */
export interface DraggableAiFabProps {
  /** Visible capsule label rendered beside the sparkle icon. */
  readonly label?: string | undefined
  /** Accessible button label for screen readers. */
  readonly ariaLabel?: string | undefined
  /** Invoked on clean click or keyboard activation to open the AI drawer. */
  readonly onOpen: () => void
}

function readSavedRatio(): SavedRatio | null {
  try {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const rec = parsed as Record<string, unknown>
    if (typeof rec.rx !== 'number' || typeof rec.ry !== 'number') return null
    if (!Number.isFinite(rec.rx) || !Number.isFinite(rec.ry)) return null
    return { rx: Math.min(1, Math.max(0, rec.rx)), ry: Math.min(1, Math.max(0, rec.ry)) }
  } catch (error) {
    // Storage may be unavailable in restricted or private browser contexts.
    void error
    return null
  }
}

function writeSavedRatio(ratio: SavedRatio): void {
  try {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ratio))
  } catch (error) {
    // Ignore storage quota or privacy-mode errors; in-memory position remains active.
    void error
  }
}

function clampToParent(
  x: number,
  y: number,
  parentWidth: number,
  parentHeight: number,
  elWidth: number,
  elHeight: number,
): PixelPos {
  const maxX = Math.max(EDGE_MARGIN_PX, parentWidth - elWidth - EDGE_MARGIN_PX)
  const maxY = Math.max(EDGE_MARGIN_PX, parentHeight - elHeight - EDGE_MARGIN_PX)
  return {
    x: Math.round(Math.min(Math.max(x, EDGE_MARGIN_PX), maxX)),
    y: Math.round(Math.min(Math.max(y, EDGE_MARGIN_PX), maxY)),
  }
}

function resolveContainer(el: HTMLButtonElement | null): HTMLElement | null {
  if (!el) return null
  return (el.offsetParent as HTMLElement | null) ?? el.parentElement
}

/**
 * Render the freely draggable global AI assistant capsule inside the app frame.
 * @param props - Localized labels and drawer-open callback.
 * @returns The draggable floating AI assistant button.
 */
export function DraggableAiFab({ label, ariaLabel, onOpen }: DraggableAiFabProps): ReactNode {
  const btnRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<PixelPos | null>(null)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{
    startClientX: number
    startClientY: number
    originX: number
    originY: number
    moved: boolean
    lastPos: PixelPos
  } | null>(null)
  const suppressClickRef = useRef(false)

  useEffect(() => {
    const el = btnRef.current
    const parent = resolveContainer(el)
    if (!el || !parent) return
    const saved = readSavedRatio()
    if (saved && parent.clientWidth > 0 && parent.clientHeight > 0) {
      const elWidth = el.offsetWidth || 104
      const elHeight = el.offsetHeight || 38
      const availW = Math.max(1, parent.clientWidth - elWidth - EDGE_MARGIN_PX * 2)
      const availH = Math.max(1, parent.clientHeight - elHeight - EDGE_MARGIN_PX * 2)
      setPos(clampToParent(
        EDGE_MARGIN_PX + saved.rx * availW,
        EDGE_MARGIN_PX + saved.ry * availH,
        parent.clientWidth,
        parent.clientHeight,
        elWidth,
        elHeight,
      ))
    }
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      setPos((current) => {
        const button = btnRef.current
        if (!current || !button) return current
        const w = parent.clientWidth || parent.getBoundingClientRect().width
        const h = parent.clientHeight || parent.getBoundingClientRect().height
        if (w <= 0 || h <= 0) return current
        return clampToParent(
          current.x,
          current.y,
          w,
          h,
          button.offsetWidth || 104,
          button.offsetHeight || 38,
        )
      })
    })
    observer.observe(parent)
    return () => { observer.disconnect() }
  }, [])

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    const el = btnRef.current
    const parent = resolveContainer(el)
    if (!el || !parent) return
    const parentRect = parent.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const originX = pos ? pos.x : elRect.left - parentRect.left
    const originY = pos ? pos.y : elRect.top - parentRect.top
    dragRef.current = {
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX,
      originY,
      moved: false,
      lastPos: { x: originX, y: originY },
    }
    if (typeof el.setPointerCapture === 'function') {
      el.setPointerCapture(event.pointerId)
    }
  }, [pos])

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current
    const el = btnRef.current
    const parent = resolveContainer(el)
    if (!state || !el || !parent) return
    const dx = event.clientX - state.startClientX
    const dy = event.clientY - state.startClientY
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    if (!state.moved) {
      state.moved = true
      setDragging(true)
    }
    const parentRect = parent.getBoundingClientRect()
    const parentW = parent.clientWidth || parentRect.width
    const parentH = parent.clientHeight || parentRect.height
    const clamped = clampToParent(
      state.originX + dx,
      state.originY + dy,
      parentW,
      parentH,
      el.offsetWidth || 104,
      el.offsetHeight || 38,
    )
    state.lastPos = clamped
    setPos(clamped)
  }, [])

  const finishDrag = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current
    if (!state) return
    dragRef.current = null
    const el = btnRef.current
    if (el && typeof el.releasePointerCapture === 'function' && el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId)
    }
    if (!state.moved) return
    setDragging(false)
    suppressClickRef.current = true
    const parent = resolveContainer(el)
    if (!el || !parent) return
    const parentRect = parent.getBoundingClientRect()
    const parentW = parent.clientWidth || parentRect.width
    const parentH = parent.clientHeight || parentRect.height
    const elWidth = el.offsetWidth || 104
    const elHeight = el.offsetHeight || 38
    const maxX = Math.max(EDGE_MARGIN_PX, parentW - elWidth - EDGE_MARGIN_PX)
    let finalX = state.lastPos.x
    if (finalX - EDGE_MARGIN_PX <= SNAP_THRESHOLD_PX) finalX = EDGE_MARGIN_PX
    else if (maxX - finalX <= SNAP_THRESHOLD_PX) finalX = maxX
    const finalPos = clampToParent(finalX, state.lastPos.y, parentW, parentH, elWidth, elHeight)
    setPos(finalPos)
    const availW = Math.max(1, maxX - EDGE_MARGIN_PX)
    const maxY = Math.max(EDGE_MARGIN_PX, parentH - elHeight - EDGE_MARGIN_PX)
    const availH = Math.max(1, maxY - EDGE_MARGIN_PX)
    writeSavedRatio({
      rx: (finalPos.x - EDGE_MARGIN_PX) / availW,
      ry: (finalPos.y - EDGE_MARGIN_PX) / availH,
    })
  }, [])

  const handleClick = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onOpen()
  }, [onOpen])

  const style: CSSProperties | undefined = pos === null ? undefined : { left: `${pos.x}px`, top: `${pos.y}px` }
  const className = [
    css.aiFab,
    pos === null ? css.aiFabDefaultPos : '',
    dragging ? css.aiFabDragging : '',
  ].filter(Boolean).join(' ')

  return (
    <button
      ref={btnRef}
      type="button"
      className={className}
      style={style}
      data-ai-drawer-fab
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClick={handleClick}
    >
      <IconSparkleRegular size={16} />
      <span>{label}</span>
    </button>
  )
}
