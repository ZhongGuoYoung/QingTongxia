import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import type { HourlyRow } from '@deepseek-ai/dsh-experimental-weather-data'

import * as toolScene from '../src/index.ts'

const signal = new AbortController().signal

async function setup(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(toolScene)
  return ctx
}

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

describe('dsh-experimental-tool-scene', () => {
  it('registers only scene_control', async () => {
    const ctx = await setup()
    const names = ctx.tools.schemas().map(item => item.name)
    expect(names).toContain('scene_control')
    expect(names).not.toContain('weather_query')
  })

  it('scene_control render_stations emits ui_actions with the station catalog', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'render_stations' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { type: string; ui_actions: { type: string }[]; datasets: Record<string, unknown> }
    expect(value.type).toBe('ui_actions')
    expect(value.ui_actions[0]?.type).toBe('scene.render_stations')
    expect(value.ui_actions.map(action => action.type)).toContain('scene.fly_to')
    const catalog = value.datasets['catalog:stations'] as { length: number }
    expect(catalog.length).toBe(5)
    expect(text(result)).toContain('气象站')
  })

  it('scene_control render_stations ships the series of every station that reports', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'render_stations' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { datasets: Record<string, unknown> }
    const catalog = value.datasets['catalog:stations'] as {
      stationId: string
      status: string
      observedAt: string
      latest: Record<string, unknown>
    }[]
    expect(catalog).toHaveLength(5)
    for (const station of catalog) {
      if (station.status === 'offline') continue
      const rows = value.datasets[`weather:${station.stationId}:24h`] as HourlyRow[]
      expect(rows).toHaveLength(24)
      const latest = rows.at(-1)
      expect(latest).toBeDefined()
      if (latest === undefined) continue
      expect(station.observedAt).toBe(latest.time)
      expect(station.latest).toEqual({
        temperature: latest.temperature,
        humidity: latest.humidity,
        windSpeed: latest.windSpeed,
        precipitation: latest.precipitation,
        soilMoisture: latest.soilMoisture,
      })
    }
    expect(catalog.map(station => station.stationId)).toContain('P067')
    expect(value.datasets['weather:P067:24h']).toBeUndefined()
  })

  it('scene_control highlight_abnormal renders stations before highlighting abnormal stations', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'highlight_abnormal' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[]; datasets: Record<string, unknown> }
    expect(value.ui_actions.map(action => action.type)).toEqual(['scene.render_stations', 'scene.fly_to', 'scene.highlight'])
    expect(value.ui_actions[2]?.payload.objectIds).toContain('P045')
    expect(value.ui_actions[2]?.payload.objectIds).toContain('P067')
    expect(value.datasets['catalog:stations']).toBeDefined()
  })

  it('scene_control fly_to resolves a known station and rejects unknown ones', async () => {
    const ctx = await setup()
    const known = await callTool(ctx, 'scene_control', { action: 'fly_to', target: 'p023' })
    expect(known.isError).toBe(false)
    if (known.isError) throw new Error('expected success')
    const knownMeta = known.meta as { ui_actions: { type: string; payload: Record<string, unknown> }[] }
    expect(knownMeta.ui_actions.map(action => action.type)).toContain('scene.fly_to')
    expect(knownMeta.ui_actions[0]?.payload).toMatchObject({ stationId: 'P023', longitude: 105.95, latitude: 37.88 })

    const unknown = await callTool(ctx, 'scene_control', { action: 'fly_to', target: 'P999' })
    expect(unknown.isError).toBe(false)
    expect(text(unknown)).toContain('未找到站点 P999')
  })

  it('keeps the Loader-safe namespace export shape', () => {
    expect('default' in toolScene).toBe(false)
    expect(toolScene.name).toBe('tool-scene')
    expect(toolScene.inject).toEqual(['tools'])

    const loader = Object.create(Loader.prototype) as Loader
    const unwrapped = loader.unwrapExports(toolScene) as Record<string, unknown>
    expect(unwrapped).toBe(toolScene)
    expect(typeof unwrapped.apply).toBe('function')
  })

  it('scene_control render_geojson ships a FeatureCollection for a known layer', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'render_geojson', layer: 'parcels' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[]; datasets: Record<string, unknown> }
    expect(value.ui_actions[0]?.type).toBe('scene.render_geojson')
    expect(value.ui_actions[0]?.payload).toMatchObject({
      layerId: 'parcels',
      datasetRef: 'geojson:parcels',
      visible: true,
    })
    const fc = value.datasets['geojson:parcels'] as { type: string; features: unknown[] }
    expect(fc.type).toBe('FeatureCollection')
    expect(fc.features.length).toBe(4)
    expect(text(result)).toContain('地块')
  })

  it('scene_control fly_to locates parcel targets through GeoJSON', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'fly_to', target: '地块B', targetType: 'parcel' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[]; datasets: Record<string, unknown> }
    expect(value.ui_actions.map(action => action.type)).toEqual(['scene.render_geojson', 'scene.fly_to'])
    expect(value.ui_actions[0]?.payload).toMatchObject({
      layerId: 'parcels',
      datasetRef: 'geojson:parcels',
      visible: true,
    })
    expect(value.datasets['geojson:parcels']).toBeDefined()

    const fly = value.ui_actions[1]?.payload
    expect(fly).toMatchObject({
      targetType: 'parcel',
      layerId: 'parcels',
      featureName: '地块B',
      height: 5000,
    })
    const longitude = fly?.longitude
    const latitude = fly?.latitude
    if (typeof longitude !== 'number' || typeof latitude !== 'number') throw new Error('expected numeric parcel center')
    expect(longitude).toBeCloseTo(106.49203420639706)
    expect(latitude).toBeCloseTo(38.562826356154386)
  })

  it('scene_control fly_to falls back to parcel names when targetType is omitted', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'fly_to', target: 'A' })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }
    expect(value.ui_actions.map(action => action.type)).toEqual(['scene.render_geojson', 'scene.fly_to'])
    expect(value.ui_actions[1]?.payload).toMatchObject({ targetType: 'parcel', featureName: '地块A' })
  })

  it('scene_control render_geojson rejects empty and unknown layers', async () => {
    const ctx = await setup()
    const unknown = await callTool(ctx, 'scene_control', { action: 'render_geojson', layer: 'roads' })
    expect(unknown.isError).toBe(false)
    expect(text(unknown)).toContain('未知图层 roads')
    expect(text(unknown)).toContain('parcels、risk_zone')
    expect((unknown.value as { ui_actions: unknown[] }).ui_actions).toEqual([])

    const missing = await callTool(ctx, 'scene_control', { action: 'render_geojson' })
    expect(missing.isError).toBe(false)
    expect(text(missing)).toContain('未知图层')
  })

  it('scene_control set_layer_visibility toggles a known layer', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', {
      action: 'set_layer_visibility',
      layer: 'risk_zone',
      visible: false,
    })
    expect(result.isError).toBe(false)
    if (result.isError) throw new Error('expected success')
    const value = result.value as { ui_actions: { type: string; payload: Record<string, unknown> }[] }
    expect(value.ui_actions[0]?.payload).toMatchObject({ layerId: 'risk_zone', visible: false })
    expect(text(result)).toContain('隐藏')
  })

  it('scene_control set_layer_visibility rejects unknown layers', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'scene_control', { action: 'set_layer_visibility', layer: 'nope', visible: true })
    expect(result.isError).toBe(false)
    expect(text(result)).toContain('未知图层 nope')
  })
})
