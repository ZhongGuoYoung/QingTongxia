/**
 * Tiny lifecycle hook over echarts: init once per container, dispose on unmount,
 * resize on container size change, and push `setOption` when the option changes.
 * Components stay declarative — they only hand an option object here.
 */
import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'

/** A disposable echarts instance. */
export type EChartsHandle = echarts.ECharts

/**
 * Bind a chart to a div ref. The chart re-renders whenever `option` changes
 * (notMerge=true so metric toggles fully replace series).
 * @param option - the ECharts option to render; null renders nothing.
 * @returns a ref to attach to the container div.
 */
export function useEcharts(option: echarts.EChartsOption | null): React.RefObject<HTMLDivElement> {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (container === null) return
    const chart = echarts.init(container)
    chartRef.current = chart
    const observer = new ResizeObserver(() => {
      if (!chart.isDisposed()) chart.resize()
    })
    observer.observe(container)
    return () => {
      observer.disconnect()
      if (!chart.isDisposed()) chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (chart === null || chart.isDisposed()) return
    if (option === null) {
      chart.clear()
      return
    }
    chart.setOption(option, true)
    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => { if (!chart.isDisposed()) chart.resize() })
      : null
    return () => {
      if (raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf)
    }
  }, [option])

  return containerRef
}
