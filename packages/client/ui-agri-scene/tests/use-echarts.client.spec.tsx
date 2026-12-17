/** @vitest-environment jsdom */
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EChartsOption } from 'echarts'
import { useEcharts } from '../src/client/weather/use-echarts.ts'

const instances: {
  readonly container: HTMLDivElement
  readonly setOption: ReturnType<typeof vi.fn>
  readonly clear: ReturnType<typeof vi.fn>
  readonly resize: ReturnType<typeof vi.fn>
  readonly dispose: ReturnType<typeof vi.fn>
  disposed: boolean
  isDisposed: () => boolean
}[] = []

const initMock = vi.hoisted(() => vi.fn())

vi.mock('echarts', () => ({
  init: (container: HTMLDivElement) => initMock(container),
}))

class FakeResizeObserver implements ResizeObserver {
  static latest: FakeResizeObserver | null = null
  readonly callback: ResizeObserverCallback
  readonly observe = vi.fn()
  readonly unobserve = vi.fn()
  readonly disconnect = vi.fn()
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    FakeResizeObserver.latest = this
  }
}

function Harness({ show, option }: { readonly show: boolean; readonly option: EChartsOption | null }) {
  const ref = useEcharts(option)
  return show ? <div data-testid="chart" ref={ref} /> : null
}

beforeEach(() => {
  instances.length = 0
  FakeResizeObserver.latest = null
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  initMock.mockImplementation((container: HTMLDivElement) => {
    const instance = {
      container,
      setOption: vi.fn(),
      clear: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(() => { instance.disposed = true }),
      disposed: false,
      isDisposed: () => instance.disposed,
    }
    instances.push(instance)
    return instance
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useEcharts', () => {
  it('initializes when the container mounts after initial render and rebinds across unmount/remount', () => {
    const optA: EChartsOption = { series: [{ type: 'line', data: [1, 2] }] }
    const optB: EChartsOption = { series: [{ type: 'line', data: [3, 4] }] }

    // Initial render without container (e.g. while async query is loading)
    const { rerender, unmount } = render(<Harness show={false} option={null} />)
    expect(initMock).not.toHaveBeenCalled()

    // Data resolves and container mounts
    rerender(<Harness show={true} option={optA} />)
    expect(initMock).toHaveBeenCalledTimes(1)
    expect(instances[0]?.setOption).toHaveBeenCalledWith(optA, true)

    // Unrelated rerender with same option does not re-apply setOption
    rerender(<Harness show={true} option={optA} />)
    expect(instances[0]?.setOption).toHaveBeenCalledTimes(1)

    // ResizeObserver triggers resize
    const observer = FakeResizeObserver.latest
    expect(observer).not.toBeNull()
    observer?.callback([], observer)
    expect(instances[0]?.resize).toHaveBeenCalledTimes(1)

    // Switching to null clears the chart without disposing
    rerender(<Harness show={true} option={null} />)
    expect(instances[0]?.clear).toHaveBeenCalledTimes(1)
    expect(instances[0]?.dispose).not.toHaveBeenCalled()

    // Unmounting container disposes bound instance; remounting initializes a fresh one
    rerender(<Harness show={false} option={null} />)
    expect(instances[0]?.dispose).toHaveBeenCalledTimes(1)

    rerender(<Harness show={true} option={optB} />)
    expect(initMock).toHaveBeenCalledTimes(2)
    expect(instances[1]?.setOption).toHaveBeenCalledWith(optB, true)

    unmount()
    expect(instances[1]?.dispose).toHaveBeenCalledTimes(1)
  })
})
