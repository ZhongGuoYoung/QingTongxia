/**
 * Tiny lifecycle hook over echarts: init once per container, dispose on unmount
 * or container swap, resize on container size change, and push `setOption` when
 * the option changes. Components stay declarative — they only hand an option
 * object here.
 */
import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'

/** A disposable echarts instance. */
export type EChartsHandle = echarts.ECharts

/**
 * Bind a chart to a div ref. Supports conditionally mounted or remounted
 * containers and re-renders whenever `option` changes (`notMerge=true` so
 * metric toggles fully replace series).
 * @param option - the ECharts option to render; null renders nothing.
 * @returns a ref to attach to the container div.
 */
export function useEcharts(option: echarts.EChartsOption | null): React.RefObject<HTMLDivElement | null> {
  const containerRef = useRef<HTMLDivElement>(null)
  const boundContainerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const lastOptionRef = useRef<echarts.EChartsOption | null | undefined>(undefined)
  const rafRef = useRef<number | null>(null)

  const cancelPendingResize = (): void => {
    if (rafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafRef.current)
    }
    rafRef.current = null
  }

  const disposeBound = (): void => {
    cancelPendingResize()
    observerRef.current?.disconnect()
    observerRef.current = null
    if (chartRef.current !== null && !chartRef.current.isDisposed()) {
      chartRef.current.dispose()
    }
    chartRef.current = null
    boundContainerRef.current = null
    lastOptionRef.current = undefined
  }

  useEffect(() => disposeBound, [])

  useEffect(() => {
    const container = containerRef.current
    if (container === null) {
      disposeBound()
      return
    }

    const rebound = boundContainerRef.current !== container
      || chartRef.current === null
      || chartRef.current.isDisposed()
    if (rebound) {
      disposeBound()
      const chart = echarts.init(container)
      chartRef.current = chart
      boundContainerRef.current = container
      const observer = new ResizeObserver(() => {
        if (!chart.isDisposed()) chart.resize()
      })
      observer.observe(container)
      observerRef.current = observer
    }

    if (!rebound && lastOptionRef.current === option) return
    lastOptionRef.current = option

    const chart = chartRef.current
    if (chart === null || chart.isDisposed()) return
    cancelPendingResize()
    if (option === null) {
      chart.clear()
      return
    }
    chart.setOption(option, true)
    if (typeof requestAnimationFrame === 'function') {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        if (!chart.isDisposed()) chart.resize()
      })
    }
  })

  return containerRef
}
