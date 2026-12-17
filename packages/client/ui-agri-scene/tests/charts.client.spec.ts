import { describe, expect, it } from 'vitest'
import type { HourlyRow } from '../src/client/scene-store.ts'
import {
  forecastTimeseriesOption,
  observationComparisonOption,
  observationOption,
  weatherTimeseriesOption,
  type MetricLabels,
} from '../src/client/weather/charts.tsx'
import { formatMetricValue } from '../src/client/weather/demo-presentation.ts'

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

it('breaks observation lines at missing hours and non-normal quality', () => {
  const option = observationOption([
    { time: '2026-10-20T08:00:00+08:00', quality: 'normal', temperature: 21, humidity: 62, windSpeed: 2, precipitation: 0 },
    { time: '2026-10-20T10:00:00+08:00', quality: 'warning', temperature: 23, humidity: 58, windSpeed: 3, precipitation: 1 },
    { time: '2026-10-20T11:00:00+08:00', quality: 'normal', temperature: 22, humidity: 60, windSpeed: 2, precipitation: 0 },
  ], 'temperature', LABELS)
  expect(option.series).toMatchObject([{ type: 'line', connectNulls: false, data: [
    ['2026-10-20T08:00:00+08:00', 21], ['2026-10-20T01:00:00.000Z', null],
    ['2026-10-20T10:00:00+08:00', null], ['2026-10-20T11:00:00+08:00', 22],
  ] }])
})

it('renders multiple observation metrics in a single coordinate system with legend and unit-grouped axes', () => {
  const option = observationOption([
    { time: '2026-10-20T08:00:00+08:00', quality: 'normal', temperature: 21, humidity: 62, windSpeed: 2, precipitation: 0, soilMoisture: 30 },
    { time: '2026-10-20T09:00:00+08:00', quality: 'normal', temperature: 23, humidity: 58, windSpeed: 3, precipitation: 1.4, soilMoisture: 31 },
  ], ['temperature', 'humidity', 'precipitation', 'soilMoisture'], LABELS)

  expect(option.legend).toMatchObject({ type: 'scroll' })
  expect(option.xAxis).toMatchObject({ type: 'time' })
  // Temperature (℃), humidity/soilMoisture (%) share one %, precipitation (mm) -> 3 unit axes; first two visible.
  expect(option.yAxis).toMatchObject([
    { position: 'left', show: true, name: 'Temperature (℃)' },
    { position: 'right', show: true, name: '%' },
    { position: 'right', show: false, name: 'Precipitation (mm)' },
  ])
  expect(option.series).toMatchObject([
    { type: 'line', yAxisIndex: 0, name: 'Temperature (℃)' },
    { type: 'line', yAxisIndex: 1, name: 'Humidity (%)' },
    { type: 'bar', yAxisIndex: 2, name: 'Precipitation (mm)' },
    { type: 'line', yAxisIndex: 1, name: 'Soil moisture (%)' },
  ])
})

it('plots multiple stations with the same time and unit axes', () => {
  const row = { time: '2026-10-20T08:00:00+08:00', quality: 'normal', temperature: 21, humidity: 62, windSpeed: 2, precipitation: 0 }
  const option = observationComparisonOption([{ stationId: 'S001', rows: [row] }, { stationId: 'S002', rows: [{ ...row, humidity: 55 }] }], 'humidity', LABELS)
  expect(option.xAxis).toMatchObject({ type: 'time' })
  expect(option.yAxis).toMatchObject({ name: 'Humidity (%)' })
  expect(option.series).toMatchObject([{ name: 'S001', data: [[row.time, 62]] }, { name: 'S002', data: [[row.time, 55]] }])
})

describe('weatherTimeseriesOption', () => {
  it('renders multiple metrics in one shared coordinate grid with unit-grouped value axes and legend', () => {
    const option = weatherTimeseriesOption(ROWS, ['temperature', 'humidity', 'precipitation', 'soilMoisture'], LABELS)

    expect(Array.isArray(option.grid)).toBe(false)
    expect(option.legend).toMatchObject({ type: 'scroll' })
    expect(option.xAxis).toMatchObject({
      type: 'category',
      boundaryGap: true,
      data: ['08:00', '09:00'],
    })
    expect(option.yAxis).toMatchObject([
      { position: 'left', show: true, name: 'Temperature (℃)' },
      { position: 'right', show: true, name: '%' },
      { position: 'right', show: false, name: 'Precipitation (mm)' },
    ])
    expect(option.series).toMatchObject([
      { type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: [21, 23] },
      { type: 'line', xAxisIndex: 0, yAxisIndex: 1, data: [62, 58] },
      { type: 'bar', xAxisIndex: 0, yAxisIndex: 2, data: [0, 1.4], itemStyle: { opacity: 0.55 } },
      { type: 'line', xAxisIndex: 0, yAxisIndex: 1, data: [34, 35] },
    ])
  })

  it('omits the legend and uses a single left axis when only one metric is selected', () => {
    const option = weatherTimeseriesOption(ROWS, ['temperature'], LABELS)

    expect(option.legend).toBeUndefined()
    expect(option.xAxis).toMatchObject({ type: 'category', boundaryGap: false })
    expect(option.yAxis).toMatchObject([{ position: 'left', show: true, name: 'Temperature (℃)' }])
  })

  it('includes multi-day date labels and interactive dataZoom for long observation series', () => {
    const startMs = Date.parse('2026-09-05T08:00:00+08:00')
    const longRows: HourlyRow[] = Array.from({ length: 48 }, (_, idx) => ({
      time: new Date(startMs + idx * 3_600_000).toISOString(),
      temperature: 20 + (idx % 6),
      humidity: 55,
      windSpeed: 2.5,
      precipitation: 0,
      soilMoisture: 30,
    }))
    const option = weatherTimeseriesOption(longRows, ['temperature'], LABELS)
    const xAxis = option.xAxis as { readonly data?: readonly string[] }

    expect(xAxis.data?.[0]).toMatch(/^\d{2}-\d{2} \d{2}:00$/)
    expect(option.dataZoom).toHaveLength(2)
    expect(option.dataZoom).toMatchObject([
      { type: 'inside', xAxisIndex: [0] },
      { type: 'slider', xAxisIndex: [0] },
    ])
  })
})

describe('forecastTimeseriesOption', () => {
  it('uses a real time axis, breaks lines on missing points, and draws threshold lines', () => {
    const option = forecastTimeseriesOption([
      { time: '2026-07-20T14:00:00+08:00', temperature: 33, humidity: 45, windSpeed: 2, precipitation: 0, soilMoisture: 22, status: 'ok' },
      { time: '2026-07-21T14:00:00+08:00', temperature: null, humidity: 44, windSpeed: 2, precipitation: 0, soilMoisture: 21, status: 'missing' },
      { time: '2026-07-22T14:00:00+08:00', temperature: 37, humidity: 40, windSpeed: 3, precipitation: 0, soilMoisture: 20, status: 'ok' },
    ], ['temperature'], LABELS, [{ metric: 'temperature', value: 35, operator: '≥', level: 'danger' }])

    expect(option.xAxis).toMatchObject({ type: 'time' })
    expect(option.legend).toMatchObject({ type: 'scroll' })
    expect(option.series).toMatchObject([{
      type: 'line',
      connectNulls: false,
      data: [
        ['2026-07-20T14:00:00+08:00', 33],
        ['2026-07-21T14:00:00+08:00', null],
        ['2026-07-22T14:00:00+08:00', 37],
      ],
      markLine: { data: [{ yAxis: 35 }] },
    }])
  })

  it('keeps mixed-cadence grid elements in a single shared coordinate grid with a legend and unit-grouped axes', () => {
    const option = forecastTimeseriesOption([
      { time: '2026-11-16T08:00:00+08:00', temperature: 6.1, humidity: 52, windSpeed: 2.1, precipitation: null, soilMoisture: null },
      { time: '2026-11-16T09:00:00+08:00', temperature: 7.4, humidity: null, windSpeed: null, precipitation: null, soilMoisture: null },
      { time: '2026-11-16T10:00:00+08:00', temperature: 8.9, humidity: null, windSpeed: null, precipitation: null, soilMoisture: null },
      { time: '2026-11-16T11:00:00+08:00', temperature: 10.2, humidity: 46, windSpeed: 2.8, precipitation: 0.4, soilMoisture: null },
    ], ['temperature', 'humidity', 'precipitation'], LABELS)

    expect(option.legend).toMatchObject({ type: 'scroll' })
    expect(option.xAxis).toMatchObject({
      type: 'time',
      min: Date.parse('2026-11-16T08:00:00+08:00'),
      max: Date.parse('2026-11-16T11:00:00+08:00'),
    })
    expect(option.yAxis).toMatchObject([
      { position: 'left', show: true, name: 'Temperature (℃)' },
      { position: 'right', show: true, name: 'Humidity (%)' },
      { position: 'right', show: false, name: 'Precipitation (mm)' },
    ])
    expect(option.series).toMatchObject([
      {
        type: 'line',
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: [
          ['2026-11-16T08:00:00+08:00', 6.1],
          ['2026-11-16T09:00:00+08:00', 7.4],
          ['2026-11-16T10:00:00+08:00', 8.9],
          ['2026-11-16T11:00:00+08:00', 10.2],
        ],
      },
      {
        type: 'line',
        xAxisIndex: 0,
        yAxisIndex: 1,
        data: [
          ['2026-11-16T08:00:00+08:00', 52],
          ['2026-11-16T11:00:00+08:00', 46],
        ],
      },
      {
        type: 'bar',
        xAxisIndex: 0,
        yAxisIndex: 2,
        data: [
          ['2026-11-16T11:00:00+08:00', 0.4],
        ],
      },
    ])
  })

  it('connects lines across 1h-to-6h cadence transitions when intervening ok rows carry null for coarser metrics', () => {
    const option = forecastTimeseriesOption([
      { time: '2026-12-16T22:00:00+08:00', temperature: -3.2, humidity: null, windSpeed: null, precipitation: null, soilMoisture: null, status: 'ok' },
      { time: '2026-12-16T23:00:00+08:00', temperature: -3.8, humidity: 60, windSpeed: 1.5, precipitation: null, soilMoisture: null, status: 'ok' },
      { time: '2026-12-17T02:00:00+08:00', temperature: -4.5, humidity: 62, windSpeed: 1.8, precipitation: null, soilMoisture: null, status: 'ok' },
      { time: '2026-12-17T05:00:00+08:00', temperature: null, humidity: 65, windSpeed: 2.1, precipitation: null, soilMoisture: null, status: 'ok' },
      { time: '2026-12-17T08:00:00+08:00', temperature: -5.1, humidity: 68, windSpeed: 2.0, precipitation: 0.2, soilMoisture: null, status: 'ok' },
      { time: '2026-12-17T11:00:00+08:00', temperature: null, humidity: 58, windSpeed: 2.4, precipitation: null, soilMoisture: null, status: 'ok' },
      { time: '2026-12-17T14:00:00+08:00', temperature: 1.4, humidity: 42, windSpeed: 3.0, precipitation: null, soilMoisture: null, status: 'ok' },
    ], ['temperature', 'humidity'], LABELS)

    expect(option.series).toMatchObject([
      {
        type: 'line',
        data: [
          ['2026-12-16T22:00:00+08:00', -3.2],
          ['2026-12-16T23:00:00+08:00', -3.8],
          ['2026-12-17T02:00:00+08:00', -4.5],
          ['2026-12-17T08:00:00+08:00', -5.1],
          ['2026-12-17T14:00:00+08:00', 1.4],
        ],
      },
      {
        type: 'line',
        data: [
          ['2026-12-16T23:00:00+08:00', 60],
          ['2026-12-17T02:00:00+08:00', 62],
          ['2026-12-17T05:00:00+08:00', 65],
          ['2026-12-17T08:00:00+08:00', 68],
          ['2026-12-17T11:00:00+08:00', 58],
          ['2026-12-17T14:00:00+08:00', 42],
        ],
      },
    ])
  })

  it('caps precipitation axis floor, draws freezing line and active timeline cursor, and supports hiding the bottom slider', () => {
    const startMs = Date.parse('2026-12-15T00:00:00+08:00')
    const winterRows = Array.from({ length: 30 }, (_, idx) => ({
      time: new Date(startMs + idx * 3_600_000).toISOString(),
      temperature: -5 + (idx % 5),
      humidity: 70,
      windSpeed: 2.2,
      precipitation: idx === 10 ? 0.6 : 0,
      soilMoisture: null,
      status: 'ok' as const,
    }))
    const option = forecastTimeseriesOption(
      winterRows,
      ['temperature', 'precipitation'],
      LABELS,
      undefined,
      { activeTime: winterRows[10]!.time, hideSlider: true },
    )

    const yAxes = option.yAxis as readonly { readonly max?: (extent: { readonly max: number }) => number }[]
    expect(yAxes[1]?.max?.({ max: 0.6 })).toBe(5)
    expect(yAxes[1]?.max?.({ max: 8.2 })).toBe(19)
    expect(option.dataZoom).toEqual([{ type: 'inside', xAxisIndex: [0], filterMode: 'none' }])
    expect(option.series).toMatchObject([
      {
        type: 'line',
        markLine: {
          data: [
            { yAxis: 0, name: '0℃' },
            { xAxis: winterRows[10]!.time },
          ],
        },
      },
      { type: 'bar' },
    ])
  })

  it('rounds forecast windSpeed values to one decimal place and formats tooltip with one decimal', () => {
    const option = forecastTimeseriesOption(
      [
        {
          time: '2026-12-16T08:00:00+08:00',
          temperature: -2.4,
          humidity: 65,
          windSpeed: 2.3489,
          precipitation: 0,
          soilMoisture: null,
          status: 'ok',
        },
        {
          time: '2026-12-16T11:00:00+08:00',
          temperature: -1.1,
          humidity: 60,
          windSpeed: 3,
          precipitation: 0,
          soilMoisture: null,
          status: 'ok',
        },
      ],
      ['windSpeed'],
      LABELS,
    )
    const series = option.series as readonly {
      readonly data: readonly [string, number | null][]
      readonly tooltip?: { readonly valueFormatter?: (val: unknown) => string }
    }[]
    expect(series[0]?.data).toEqual([
      ['2026-12-16T08:00:00+08:00', 2.3],
      ['2026-12-16T11:00:00+08:00', 3],
    ])
    expect(series[0]?.tooltip?.valueFormatter?.(3)).toBe('3.0')
    expect(series[0]?.tooltip?.valueFormatter?.(2.3489)).toBe('2.3')
    expect(formatMetricValue('windSpeed', 2.3489)).toBe('2.3')
    expect(formatMetricValue('windSpeed', 3)).toBe('3.0')
    expect(formatMetricValue('windSpeed', null)).toBe('—')
  })
})
