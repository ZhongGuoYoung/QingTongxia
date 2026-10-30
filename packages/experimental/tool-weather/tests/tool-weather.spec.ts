import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { createToolResultMessage, ToolCallId } from '@deepseek-ai/dsh-llm'
import { Session, SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import type { HourlyRow } from '@deepseek-ai/dsh-experimental-weather-data'
import * as toolScene from '@deepseek-ai/dsh-experimental-tool-scene'

import * as toolWeather from '../src/index.ts'

const signal = new AbortController().signal

async function setup(options: { readonly scene?: boolean } = {}): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  if (options.scene === true) await ctx.plugin(toolScene)
  await ctx.plugin(toolWeather)
  return ctx
}

afterEach(() => {
  vi.useRealTimers()
})

async function callTool(ctx: Context, name: string, args: unknown, agent?: object) {
  return await ctx.tools.execute({
    signal,
    callId: ToolCallId(`${name}-${Math.random()}`),
    name,
    arguments: args,
    ...(agent === undefined ? {} : { agent: agent as never }),
  })
}

function text(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

function weatherSessionWithSuccessfulCall(args: unknown): Session {
  const session = Session.create(SessionId(`weather-follow-up-${Math.random()}`))
  const callId = ToolCallId('weather-context-1')
  const call = session.append('tool/call', {
    turn: 1,
    step: 1,
    callId,
    name: 'weather_query',
    arguments: JSON.stringify(args),
  })
  session.append('tool/result', {
    turn: 1,
    step: 1,
    message: createToolResultMessage({
      callId,
      content: [{ type: 'text', text: 'ok' }],
      isError: false,
    }),
  }, { surfaceOp: 'append', sourceEventSeqs: [call.seq] })
  return session
}

describe('dsh-experimental-tool-weather', () => {
  it('registers only weather_query', async () => {
    const ctx = await setup()
    const names = ctx.tools.schemas().map(item => item.name)
    expect(names).toContain('weather_query')
    expect(names).not.toContain('scene_control')
  })

  it('weather_query timeseries returns a summary and a 24h dataset', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'timeseries', stationId: 'P023', metrics: ['temperature', 'precipitation'] })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    expect(text(result)).toContain('最高气温')
    expect(text(result)).toContain('观测时段')
    expect(text(result)).toContain('过去24小时风险')
    expect(text(result)).toContain('数据来源：模拟气象数据')
    expect(text(result)).toContain('规则版本：demo-rules-1')
    const value = result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[]; datasets: Record<string, unknown> }
    expect(value.ui_actions.map(action => action.type)).toContain('chart.render')
    const series = value.datasets['weather:P023:24h'] as unknown[]
    expect(series.length).toBe(24)
  })

  it('weather_query carries the model annotation onto the chart it renders', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', {
      query: 'timeseries',
      stationId: 'P023',
      metrics: ['temperature'],
      annotation: '  气温高于近24h均值，建议傍晚补灌。  ',
    })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const chart = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] })
      .ui_actions.find(action => action.type === 'chart.render')
    expect(chart?.payload.annotation).toBe('气温高于近24h均值，建议傍晚补灌。')
  })

  it('weather_query omits the annotation when the model sent none', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'timeseries', stationId: 'P031' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const chart = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] })
      .ui_actions.find(action => action.type === 'chart.render')
    expect(chart?.payload).not.toHaveProperty('annotation')
  })

  it('weather_query abnormal lists offline and warning stations', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'abnormal' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    expect(text(result)).toContain('异常')
    const value = result.value as { datasets: Record<string, unknown> }
    const flags = value.datasets['abnormal:flags'] as { stationId: string }[]
    expect(flags.map(flag => flag.stationId)).toContain('P067')
    expect(flags.map(flag => flag.stationId)).toContain('P045')
  })

  it('weather_query abnormal filters one station and exposes the evaluated evidence', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'abnormal', stationId: 'P067' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    expect(text(result)).toContain('P067 设备离线')
    expect(text(result)).toContain('评估时间')
    expect(text(result)).toContain('规则版本：demo-rules-1')
    const flags = (result.value as { datasets: Record<string, unknown> })
      .datasets['abnormal:flags'] as { stationId: string; kind: string; current: unknown }[]
    expect(flags).toEqual([
      expect.objectContaining({ stationId: 'P067', kind: 'offline', current: null }),
    ])
  })

  it('weather_query abnormal rejects an unknown station instead of falling back to the network', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'abnormal', stationId: 'P999' })
    expect(result.isError).toBe(false)
    expect(text(result)).toContain('未找到站点 P999')
    const value = result.value as { ui_actions: unknown[] }
    expect(value.ui_actions).toEqual([])
  })

  it('weather_query latest flies, highlights, opens the chart panel, and emits metric cards', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'latest', stationId: 'P023' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const types = (result.value as { ui_actions: { type: string }[] }).ui_actions.map(action => action.type)
    expect(types[0]).toBe('scene.render_stations')
    expect(types).toContain('scene.fly_to')
    expect(types).toContain('scene.highlight')
    expect(types).toContain('panel.open')
    expect(types).toContain('chart.render')
    const datasets = (result.value as { datasets: Record<string, unknown> }).datasets
    expect(datasets['catalog:stations']).toBeDefined()
    expect(datasets['latest:P023']).not.toBeNull()
    const rows = datasets['weather:P023:24h'] as HourlyRow[]
    expect(text(result)).toContain('P023农田气象站 最新观测：气温')
    expect(text(result)).toContain(`气温 ${rows.at(-1)?.temperature}℃`)
    const chart = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }).ui_actions
      .find(action => action.type === 'chart.render')
    expect(chart?.payload.metrics).toEqual(['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture'])
  })

  it('weather_query latest limits text and metric cards to requested metrics', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'latest', stationId: 'P023', metrics: ['temperature'] })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const rendered = text(result)
    expect(rendered).toContain('P023农田气象站 最新观测：气温')
    expect(rendered).not.toContain('湿度')
    expect(rendered).not.toContain('风速')
    expect(rendered).not.toContain('降水')
    expect(rendered).not.toContain('土壤湿度')
    const chart = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }).ui_actions
      .find(action => action.type === 'chart.render')
    expect(chart?.payload.metrics).toEqual(['temperature'])
  })

  it('keeps one mock weather snapshot across weather calls in the same session', async () => {
    vi.useFakeTimers()
    const ctx = await setup()
    const agent = { session: {} }
    try {
      vi.setSystemTime(new Date(2026, 8, 21, 5, 30, 0))
      const latestResult = await callTool(ctx, 'weather_query', { query: 'latest', stationId: 'P023' }, agent)
      expect(latestResult.isError).toBe(false)
      if (latestResult.isError) throw new Error('expected success')
      const latestDatasets = (latestResult.value as { datasets: Record<string, unknown> }).datasets
      const latestStation = latestDatasets['latest:P023'] as {
        observedAt: string
        latest: Record<string, unknown>
      }

      vi.setSystemTime(new Date(2026, 8, 21, 20, 30, 0))
      const seriesResult = await callTool(ctx, 'weather_query', {
        query: 'timeseries',
        stationId: 'P023',
        metrics: ['temperature', 'precipitation', 'windSpeed'],
      }, agent)
      expect(seriesResult.isError).toBe(false)
      if (seriesResult.isError) throw new Error('expected success')
      const seriesDatasets = (seriesResult.value as { datasets: Record<string, unknown> }).datasets
      const rows = seriesDatasets['weather:P023:24h'] as HourlyRow[]
      const last = rows.at(-1)
      expect(last).toBeDefined()
      if (last === undefined) return
      expect(last.time).toBe(latestStation.observedAt)
      expect(latestStation.latest).toEqual({
        temperature: last.temperature,
        humidity: last.humidity,
        windSpeed: last.windSpeed,
        precipitation: last.precipitation,
        soilMoisture: last.soilMoisture,
      })
      const catalog = seriesDatasets['catalog:stations'] as { stationId: string; latest: unknown }[]
      expect(catalog.find(station => station.stationId === 'P023')?.latest).toEqual(latestStation.latest)
    } finally {
      vi.useRealTimers()
    }
  })

  it('shares one session snapshot with scene_control when both packages are mounted', async () => {
    vi.useFakeTimers()
    const ctx = await setup({ scene: true })
    const agent = { session: {} }
    try {
      vi.setSystemTime(new Date(2026, 8, 21, 5, 30, 0))
      const sceneResult = await callTool(ctx, 'scene_control', { action: 'render_stations' }, agent)
      expect(sceneResult.isError).toBe(false)
      if (sceneResult.isError) throw new Error('expected success')
      const sceneDatasets = (sceneResult.value as { datasets: Record<string, unknown> }).datasets
      const sceneCatalog = sceneDatasets['catalog:stations'] as {
        stationId: string
        observedAt: string
        latest: Record<string, unknown>
      }[]
      const sceneStation = sceneCatalog.find(station => station.stationId === 'P023')
      expect(sceneStation).toBeDefined()
      if (sceneStation === undefined) return

      vi.setSystemTime(new Date(2026, 8, 21, 20, 30, 0))
      const weatherResult = await callTool(ctx, 'weather_query', {
        query: 'timeseries',
        stationId: 'P023',
        metrics: ['temperature', 'precipitation', 'windSpeed'],
      }, agent)
      expect(weatherResult.isError).toBe(false)
      if (weatherResult.isError) throw new Error('expected success')
      const weatherDatasets = (weatherResult.value as { datasets: Record<string, unknown> }).datasets
      const rows = weatherDatasets['weather:P023:24h'] as HourlyRow[]
      const last = rows.at(-1)
      expect(last).toBeDefined()
      if (last === undefined) return
      expect(last.time).toBe(sceneStation.observedAt)
      expect(sceneStation.latest).toEqual({
        temperature: last.temperature,
        humidity: last.humidity,
        windSpeed: last.windSpeed,
        precipitation: last.precipitation,
        soilMoisture: last.soilMoisture,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('weather_query latest reports an offline station instead of stale readings', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'latest', stationId: 'P067' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    expect(text(result)).toContain('设备离线')
    const value = result.value as { ui_actions: { type: string }[]; datasets: Record<string, unknown> }
    const types = value.ui_actions.map(action => action.type)
    expect(types).not.toContain('chart.render')
    expect(types).not.toContain('panel.open')
    expect(value.datasets['latest:P067']).toBeUndefined()
    const catalog = value.datasets['catalog:stations'] as { stationId: string; latest: unknown; observedAt: unknown }[]
    expect(catalog.find(station => station.stationId === 'P067')).toMatchObject({ latest: null, observedAt: null })
    expect(types).toContain('scene.highlight')
    expect(types).toContain('scene.fly_to')
  })

  it('weather_query timeseries tells an offline station apart from an unknown one', async () => {
    const ctx = await setup()
    const offline = await callTool(ctx, 'weather_query', { query: 'timeseries', stationId: 'P067' })
    expect(offline.isError).toBe(false)
    if (offline.isError) throw new Error('expected success')
    expect(text(offline)).toContain('设备离线')
    expect(text(offline)).not.toContain('未找到站点')
    const value = offline.value as { ui_actions: { type: string }[]; datasets: Record<string, unknown> }
    expect(value.ui_actions.map(action => action.type)).not.toContain('chart.render')
    expect(value.datasets['weather:P067:24h']).toBeUndefined()

    const unknown = await callTool(ctx, 'weather_query', { query: 'timeseries', stationId: 'P999' })
    expect(text(unknown)).toContain('未找到站点 P999')
  })

  it('weather_query timeseries accepts wind speed for a follow-up chart', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', {
      query: 'timeseries',
      stationId: 'P023',
      metrics: ['temperature', 'precipitation', 'windSpeed'],
    })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const chart = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }).ui_actions
      .find(action => action.type === 'chart.render')
    expect(chart?.payload.metrics).toEqual(['temperature', 'precipitation', 'windSpeed'])
  })

  it('weather_query timeseries keeps requiring stationId without single-station history', async () => {
    const ctx = await setup()
    const session = Session.create(SessionId('weather-follow-up-empty'))
    const result = await callTool(ctx, 'weather_query', {
      query: 'timeseries',
      metrics: ['temperature', 'precipitation', 'windSpeed'],
    }, { session })
    expect(result.isError).toBe(false)
    expect(text(result)).toContain('timeseries 查询需要指定 stationId')
  })

  it('weather_query timeseries reuses the latest successful single-station weather query', async () => {
    const ctx = await setup()
    const session = weatherSessionWithSuccessfulCall({
      query: 'timeseries',
      stationId: 'P023',
      metrics: ['temperature'],
    })
    const result = await callTool(ctx, 'weather_query', {
      query: 'timeseries',
      metrics: ['temperature', 'precipitation', 'windSpeed'],
    }, { session })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const chart = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }).ui_actions
      .find(action => action.type === 'chart.render')
    expect(chart?.payload.stationId).toBe('P023')
    expect(chart?.payload.datasetRef).toBe('weather:P023:24h')
    expect(chart?.payload.metrics).toEqual(['temperature', 'precipitation', 'windSpeed'])
  })

  it('weather_query compare emits a station_comparison chart', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'compare', stationIds: ['P023', 'P031'], metrics: ['temperature'] })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const payload = (result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }).ui_actions
      .find(action => action.type === 'chart.render')?.payload
    expect(payload?.chartType).toBe('station_comparison')
    expect(payload?.datasetRef).toBe('compare:temperature')
  })

  it('weather_query compare leaves offline stations out of the bars', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', {
      query: 'compare',
      stationIds: ['P023', 'P031', 'P067'],
      metrics: ['temperature'],
    })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const stations = (result.value as { datasets: Record<string, unknown> }).datasets['compare:temperature'] as { stationId: string }[]
    expect(stations.map(station => station.stationId)).toEqual(['P023', 'P031'])
    expect(text(result)).toContain('P067 设备离线，未纳入对比')
    expect(text(result)).not.toContain('P067瞿靖气象站')
  })

  it('weather_query compare says so when every requested station is offline', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'compare', stationIds: ['P067', 'P999'] })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    expect(text(result)).toContain('均已离线')
    const value = result.value as { ui_actions: { type: string }[] }
    expect(value.ui_actions.map(action => action.type)).not.toContain('chart.render')
  })

  it('rejects invalid query types before execution', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'weather_query', { query: 'sunbathe' })
    expect(result.isError).toBe(true)
    expect(text(result)).toContain('must be one of')
  })

  it('keeps the Loader-safe namespace export shape', () => {
    expect('default' in toolWeather).toBe(false)
    expect(toolWeather.name).toBe('tool-weather')
    expect(toolWeather.inject).toEqual(['tools', 'sessionProjections'])

    const loader = Object.create(Loader.prototype) as Loader
    const unwrapped = loader.unwrapExports(toolWeather) as Record<string, unknown>
    expect(unwrapped).toBe(toolWeather)
    expect(typeof unwrapped.apply).toBe('function')
  })
})
