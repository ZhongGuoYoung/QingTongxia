// @vitest-environment jsdom
/** Unit tests for the Today's Live right sidebar and hazard-code localizer. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriStationSummary, AgriWeatherWarning } from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import {
  formatHazardLabel,
  WeatherMonitorSidebar,
  type WeatherMonitorSidebarProps,
} from '../src/client/workbench/weather/WeatherMonitorSidebar.tsx'

afterEach(() => { cleanup() })

const t: TranslateNS<'scene'> = (key, params) => {
  const raw = key in zh ? zh[key as SceneKey] : key
  if (params === undefined) return raw
  let out = raw
  for (const [name, value] of Object.entries(params)) {
    out = out.replaceAll(`{${name}}`, String(value))
  }
  return out
}

const SAMPLE_STATIONS: readonly AgriStationSummary[] = [
  {
    stationId: 'S002',
    stationName: '甘城子站',
    longitude: 105.9,
    latitude: 37.9,
    snapshotTime: '2026-07-18T14:00:00+08:00',
    deviceStatus: 'offline',
    status: 'offline',
    observedAt: null,
    latest: null,
  },
  {
    stationId: '53612',
    stationName: '吴忠国家气象站',
    longitude: 106.19,
    latitude: 37.99,
    snapshotTime: '2026-07-18T14:00:00+08:00',
    deviceStatus: 'online',
    status: 'normal',
    observedAt: '2026-07-18T14:00:00+08:00',
    latest: {
      temperature: 35.8,
      humidity: 28,
      windSpeed: 5.4,
      precipitation: 0,
      soilMoisture: 41,
    },
  },
  {
    stationId: 'Y2738',
    stationName: '恒源林牧基地',
    longitude: 105.85,
    latitude: 38.05,
    snapshotTime: '2026-07-18T14:00:00+08:00',
    deviceStatus: 'online',
    status: 'warning',
    observedAt: '2026-07-18T14:00:00+08:00',
    latest: {
      temperature: 33.2,
      humidity: 32,
      windSpeed: 11.2,
      precipitation: 2.4,
      soilMoisture: 38,
    },
  },
]

const SAMPLE_WARNINGS: readonly AgriWeatherWarning[] = [
  {
    warningId: 'w-yellow-other',
    areaCode: '640302',
    areaName: '利通区',
    hazardType: 'road_icing',
    severity: 'yellow',
    headline: '利通区发布道路结冰黄色预警',
    content: '预计夜间路表温度低于0℃。',
    issuedAt: '2026-07-18T12:00:00+08:00',
    expiresAt: null,
    sourceKind: 'cma_official',
    isMock: false,
    status: 'active',
  },
  {
    warningId: 'w-orange-other',
    areaCode: '640302',
    areaName: '利通区',
    hazardType: 'high_temperature',
    severity: 'orange',
    headline: '利通区发布高温橙色预警',
    content: '最高气温将升至37℃以上。',
    issuedAt: '2026-07-18T11:00:00+08:00',
    expiresAt: null,
    sourceKind: 'cma_official',
    isMock: false,
    status: 'active',
  },
  {
    warningId: 'w-orange-qtx',
    areaCode: '640381',
    areaName: '青铜峡市',
    hazardType: 'high_temperature',
    severity: 'orange',
    headline: '青铜峡市发布高温橙色预警',
    content: '青铜峡市最高气温可达38℃，正值制种玉米扬花吐丝期，请注意防暑降温。',
    issuedAt: '2026-07-18T10:00:00+08:00',
    expiresAt: null,
    sourceKind: 'cma_official',
    isMock: false,
    status: 'active',
  },
]

function makeProps(overrides: Partial<WeatherMonitorSidebarProps> = {}): WeatherMonitorSidebarProps {
  return {
    t,
    open: true,
    onClose: vi.fn(),
    warningsEnabled: true,
    warnings: SAMPLE_WARNINGS,
    warningsLoading: false,
    warningsFailed: false,
    warningsUpdatedAt: '2026-07-18T14:00:00+08:00',
    warningAiFailed: false,
    onRetryWarnings: vi.fn(),
    onAnalyzeWarning: vi.fn(async () => {}),
    warningAiPendingId: null,
    stations: SAMPLE_STATIONS,
    selectedStationId: '53612',
    onSelectStation: vi.fn(),
    ...overrides,
  }
}

describe('formatHazardLabel', () => {
  it('maps meteorological hazard codes into localized Chinese labels and preserves localized text', () => {
    expect(formatHazardLabel(t, 'road_icing')).toBe('道路结冰')
    expect(formatHazardLabel(t, 'high_temperature')).toBe('高温')
    expect(formatHazardLabel(t, 'gale')).toBe('大风')
    expect(formatHazardLabel(t, '高温')).toBe('高温')
  })
})

describe('WeatherMonitorSidebar', () => {
  it('defaults to 460px width, prioritizes local Qingtongxia warnings, localizes hazard codes, and expands all on demand', () => {
    const onAnalyzeWarning = vi.fn(async () => {})
    const { container } = render(<WeatherMonitorSidebar {...makeProps({ onAnalyzeWarning })} />)

    const aside = container.querySelector<HTMLElement>('[data-weather-monitor-sidebar]')!
    expect(aside.style.width).toBe('460px')

    const cards = [...container.querySelectorAll('article')]
    expect(cards).toHaveLength(2)
    expect(cards[0]?.textContent).toContain('青铜峡市发布高温橙色预警')
    expect(cards[0]?.textContent).toContain('高温 · 橙色')
    expect(cards[1]?.textContent).toContain('利通区发布高温橙色预警')

    fireEvent.click(screen.getByRole('button', { name: '展开全部 3 条' }))
    expect(container.querySelectorAll('article')).toHaveLength(3)
    expect(screen.getByText('道路结冰 · 黄色')).toBeTruthy()

    fireEvent.click(screen.getAllByRole('button', { name: zh['workbench.warningAnalyze'] })[0]!)
    expect(onAnalyzeWarning).toHaveBeenCalledWith(SAMPLE_WARNINGS[2])
  })

  it('orders online stations before offline ones, renders 5 columns including precipitation, and distinguishes row click from chart open', () => {
    const onSelectStation = vi.fn()
    const { container } = render(<WeatherMonitorSidebar {...makeProps({ onSelectStation })} />)

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent)
    expect(headers).toEqual(['站点', '气温℃', '湿度%', '风速m/s', '降水mm'])

    const rows = [...container.querySelectorAll<HTMLTableRowElement>('[data-monitor-station]')]
    expect(rows.map(row => row.dataset.monitorStation)).toEqual(['Y2738', '53612', 'S002'])
    expect(rows[0]?.textContent).toContain('2.4')

    fireEvent.click(rows[0]!)
    expect(onSelectStation).toHaveBeenLastCalledWith('Y2738', false)

    fireEvent.doubleClick(rows[1]!)
    expect(onSelectStation).toHaveBeenLastCalledWith('53612', true)

    fireEvent.click(screen.getByRole('button', { name: `${zh['workbench.monitorOpenChart']} 吴忠国家气象站` }))
    expect(onSelectStation).toHaveBeenLastCalledWith('53612', true)
  })
})
