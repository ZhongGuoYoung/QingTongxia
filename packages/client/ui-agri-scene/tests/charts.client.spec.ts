import { describe, expect, it } from 'vitest'
import type { HourlyRow } from '../src/client/scene-store.ts'
import { weatherTimeseriesOption, type MetricLabels } from '../src/client/weather/charts.tsx'

const LABELS: MetricLabels = {
  temperature: 'Temperature',
  humidity: 'Humidity',
  windSpeed: 'Wind speed',
  precipitation: 'Precipitation',
  soilMoisture: 'Soil moisture',
}

const ROWS: readonly HourlyRow[] = [
  {
    time: '2026-10-20T08:00:00+08:00',
    temperature: 21,
    humidity: 62,
    windSpeed: 2.5,
    precipitation: 0,
    soilMoisture: 34,
  },
  {
    time: '2026-10-20T09:00:00+08:00',
    temperature: 23,
    humidity: 58,
    windSpeed: 3.2,
    precipitation: 1.4,
    soilMoisture: 35,
  },
]

describe('weatherTimeseriesOption', () => {
  it('gives each metric an aligned grid and value axis', () => {
    const option = weatherTimeseriesOption(ROWS, ['temperature', 'precipitation'], LABELS)

    expect(option.grid).toHaveLength(2)
    expect(option.xAxis).toMatchObject([
      { gridIndex: 0, boundaryGap: false, axisLabel: { show: false } },
      { gridIndex: 1, boundaryGap: true, axisLabel: { show: true } },
    ])
    expect(option.yAxis).toMatchObject([
      { gridIndex: 0, name: 'Temperature\n℃' },
      { gridIndex: 1, name: 'Precipitation\nmm' },
    ])
    expect(option.series).toMatchObject([
      { type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: [21, 23] },
      { type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: [0, 1.4] },
    ])
  })

  it('keeps every time facet linked to the same pointer position', () => {
    const option = weatherTimeseriesOption(ROWS, ['temperature', 'humidity', 'windSpeed'], LABELS)

    expect(option.axisPointer).toEqual({ link: [{ xAxisIndex: 'all' }] })
    expect(option.grid).toHaveLength(3)
  })
})
