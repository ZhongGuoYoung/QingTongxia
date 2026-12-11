/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { WeatherPanel } from '../src/client/weather/WeatherPanel.tsx'
import { SceneStore, type WorkspaceStation } from '../src/client/scene-store.ts'
import { zh } from '../src/client/locales.ts'

vi.mock('echarts', () => ({
  init: () => ({
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
    isDisposed: () => false,
  }),
}))

const t = makeTranslate(zh)
const stores: SceneStore[] = []

afterEach(() => {
  cleanup()
  for (const store of stores.splice(0)) store.dispose()
  vi.restoreAllMocks()
})

const STATION: WorkspaceStation = {
  stationId: '53612',
  stationName: '吴忠国家气象站',
  longitude: 106.2,
  latitude: 37.98,
  status: 'normal',
  observedAt: '2026-12-06T16:00:00+08:00',
  latest: {
    temperature: -2.5,
    humidity: 80,
    windSpeed: 4.6,
    precipitation: 0.1,
    soilMoisture: null,
  },
}

describe('WeatherPanel sheet mode', () => {
  it('preserves current station status alongside 24h peak risk alerts and renders live metrics and analyze action', () => {
    const controller = new SceneStore()
    stores.push(controller)
    controller.dispatch({
      type: 'ui_actions',
      message: 'ready',
      ui_actions: [{ type: 'scene.render_stations', payload: { stations: [STATION] } }],
    })
    controller.openLocalStationChart(
      STATION.stationId,
      [
        { time: '2026-12-06T04:00:00+08:00', temperature: 1.2, humidity: 72, windSpeed: 11.2, precipitation: 0, soilMoisture: null },
        { time: '2026-12-06T16:00:00+08:00', temperature: -2.5, humidity: 80, windSpeed: 4.6, precipitation: 0.1, soilMoisture: null },
      ],
    )
    const onAnalyze = vi.fn()
    render(
      <WeatherPanel
        controller={controller}
        t={t}
        variant="sheet"
        activeStation={STATION}
        onAnalyze={onAnalyze}
      />,
    )

    expect(screen.getByText('吴忠国家气象站 (53612)')).toBeTruthy()
    expect(screen.getByText(zh['status.normal'])).toBeTruthy()
    expect(screen.queryByText(zh['status.danger'])).toBeNull()
    expect(screen.getByText(zh['panel.riskPeak24h'])).toBeTruthy()
    expect(screen.getByText('风速 11.2m/s')).toBeTruthy()
    expect(screen.getByText('-2.5')).toBeTruthy()

    const analyzeBtn = screen.getByRole('button', { name: zh['panel.analyze'] })
    fireEvent.click(analyzeBtn)
    expect(onAnalyze).toHaveBeenCalledWith(STATION)

    const expandBtn = screen.getByRole('button', { name: zh['panel.expandChart'] })
    act(() => { fireEvent.click(expandBtn) })
    expect(controller.state.getSnapshot().chartExpanded).toBe(true)
    expect(screen.getByRole('button', { name: zh['panel.collapse'] })).toBeTruthy()
  })
})
