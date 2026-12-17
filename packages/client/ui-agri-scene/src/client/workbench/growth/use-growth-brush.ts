/** Local pointer selection across dated plot rows; commits an explicit cross-view id scope. */
import { useRef, useState, type PointerEventHandler, type MouseEventHandler } from 'react'

/**
 * Select intersected plot rows by dragging with a primary pointer while selection mode is enabled.
 * @param commit - Accepts ids from the current rendered rows, including an empty selection.
 * @returns Mode controls, rectangle, and handlers attached to the board containing data-growth-plot rows.
 */
export function useGrowthBrush(commit: (ids: readonly string[]) => void): {
  enabled: boolean
  toggle: () => void
  rectangle: { top: number; height: number } | null
  onClickCapture: MouseEventHandler<HTMLDivElement>
  onPointerDown: PointerEventHandler<HTMLDivElement>
  onPointerMove: PointerEventHandler<HTMLDivElement>
  onPointerUp: PointerEventHandler<HTMLDivElement>
  onPointerCancel: PointerEventHandler<HTMLDivElement>
} {
  const suppressClick = useRef(false)
  const [enabled, setEnabled] = useState(false)
  const [drag, setDrag] = useState<{ first: number; last: number } | null>(null)
  return {
    enabled,
    toggle: () => { setEnabled(value => !value); setDrag(null) },
    rectangle: drag ? { top: Math.min(drag.first, drag.last), height: Math.abs(drag.last - drag.first) } : null,
    onClickCapture: (event) => {
      if (!suppressClick.current) return
      suppressClick.current = false
      event.preventDefault()
      event.stopPropagation()
    },
    onPointerDown: (event) => {
      if (!enabled || event.button !== 0) return
      const rect = event.currentTarget.getBoundingClientRect()
      const y = event.clientY - rect.top
      suppressClick.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDrag({ first: y, last: y })
      event.preventDefault()
    },
    onPointerMove: (event) => {
      if (!drag) return
      const rect = event.currentTarget.getBoundingClientRect()
      setDrag({ first: drag.first, last: event.clientY - rect.top })
    },
    onPointerUp: (event) => {
      if (!drag) return
      const board = event.currentTarget
      const rect = board.getBoundingClientRect()
      const a = Math.min(drag.first, event.clientY - rect.top) + rect.top
      const b = Math.max(drag.first, event.clientY - rect.top) + rect.top
      const ids = [...board.querySelectorAll<HTMLElement>('[data-growth-plot]')].filter((row) => {
        const bounds = row.getBoundingClientRect()
        return bounds.bottom >= a && bounds.top <= b
      }).flatMap(row => row.dataset.growthPlot ? [row.dataset.growthPlot] : [])
      commit(ids)
      setDrag(null)
      setEnabled(false)
    },
    onPointerCancel: () => { setDrag(null) },
  }
}
