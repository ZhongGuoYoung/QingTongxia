import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { Context } from '@deepseek-ai/cordis'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import { PtcInspectableValue, PtcRuntime, type PtcRunRequest, type PtcRunResult, type PtcRunSpec } from '@deepseek-ai/dsh-ptc-runtime'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolExecutor from '@deepseek-ai/dsh-tool-registry-native'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import ToolRuntime from '@deepseek-ai/dsh-tools'

import * as toolAgriService from '../src/index.ts'

const signal = new AbortController().signal

async function setup(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeToolExecutor)
  ctx.provide('agriDashboard', {
    presentFromModel: () => {}, updateFromModel: () => {}, businessAuthorization: () => 'Bearer test-operator',
  } as never)
  await ctx.plugin(toolAgriService, { baseUrl: 'http://127.0.0.1:8000/business/' })
  return ctx
}

async function callTool(ctx: Context, name: string, args: unknown) {
  return await executeToolFixture(ctx, {
    signal,
    callId: ToolCallId(`${name}-${Math.random()}`),
    name,
    arguments: args,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('dsh-experimental-tool-agri-service', () => {
  it('queries every station over one interval and opens a comparison chart', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async (input) => {
      const station = String(input).includes('/S001/') ? 'S001' : 'S002'
      return new Response(JSON.stringify({ success: true, data: { station_id: station, start_time: '2026-05-01T00:00:00+08:00', end_time: '2026-05-02T00:00:00+08:00', observations: [] }, evidence: [], ui_actions: [], trace_id: `trace-${station}`, error: null, source_kind: 'mock' }), { status: 200 })
    })
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const result = await callTool(ctx, 'compare_station_observations', { station_ids: ['S001', 'S002'], start_time: '2026-05-01T00:00:00+08:00', end_time: '2026-05-02T00:00:00+08:00', metric: 'humidity' })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls.every(call => String(call[0]).includes('start_time=') && String(call[0]).includes('end_time='))).toBe(true)
    expect(result.meta).toMatchObject({ ui_actions: [{ type: 'panel.open' }, { type: 'chart.render', payload: { chartType: 'observation_comparison', metrics: ['humidity'] } }] })
  })
  it('rejects comparison results from a different interval', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async input => new Response(JSON.stringify({
      success: true, data: { station_id: String(input).includes('/S001/') ? 'S001' : 'S002', start_time: '2026-05-01T01:00:00+08:00', end_time: '2026-05-02T00:00:00+08:00', observations: [] }, evidence: [], ui_actions: [], trace_id: 'trace', error: null,
    }), { status: 200 })))
    const ctx = await setup()
    const result = await callTool(ctx, 'compare_station_observations', { station_ids: ['S001', 'S002'], start_time: '2026-05-01T00:00:00+08:00', end_time: '2026-05-02T00:00:00+08:00', metric: 'temperature' })
    expect(result.isError).toBe(true)
  })
  it('reports service statistics and warns that an incomplete sum is partial', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true, data: { statistics: { station_id: 'S002', start_time: '2026-09-11T07:00:00+08:00', end_time: '2026-09-12T07:00:00+08:00', expected_count: 24, observed_count: 23, valid_count: 23, complete: false, metrics: { temperature_c: { minimum: 10, minimum_time: '2026-09-11T08:00:00+08:00', maximum: 20, maximum_time: '2026-09-12T07:00:00+08:00' } }, precipitation_sum_mm: 2 } }, evidence: [], ui_actions: [], trace_id: 'trace', error: null, source_kind: 'mock',
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const result = await callTool(ctx, 'get_station_statistics', { station_id: 'S002' })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('complete=false 时不是完整时段累计') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('2026-09-12T07:00:00+08:00') })
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/v1/weather/observations?station_id=S002')
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('authorization')).toBe('Bearer test-operator')
    expect(result.meta).toMatchObject({ data: { complete: false, metrics: { temperature_c: { minimum: 10 } } } })
  })
  it('queries the service observation window and reports its actual dates and quality', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true, data: { station_id: 'S002', start_time: '2026-05-01T00:00:00+08:00', end_time: '2026-05-02T00:00:00+08:00', observations: [{ station_id: 'S002', observed_at: '2026-05-01T01:00:00+08:00', temperature_c: 20, relative_humidity_pct: 50, wind_speed_ms: 2, precipitation_mm: 0, soil_moisture_pct: 25, quality_flag: 'normal', data_source: 'mock' }] },
      evidence: [], ui_actions: [], trace_id: 'trace', error: null, source_kind: 'mock',
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const result = await callTool(ctx, 'get_station_observations', { station_id: 's002', start_time: '2026-05-01T00:00:00+08:00', end_time: '2026-05-02T00:00:00+08:00' })
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/v1/weather/stations/S002/observations?start_time=')
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('quality_flag') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('2026-05-02T00:00:00+08:00') })
    expect(result.meta).toMatchObject({ ui_actions: [
      { type: 'panel.open' },
      { type: 'chart.render', payload: { chartType: 'observation_timeseries', stationId: 'S002', startTime: '2026-05-01T00:00:00+08:00', endTime: '2026-05-02T00:00:00+08:00' } },
    ] })
  })

  it('accepts null soil moisture from stations without a soil sensor and keeps it missing in the chart rows', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data: { station_id: 'Y2738', start_time: '2026-11-30T14:00:00+08:00', end_time: '2026-12-01T14:00:00+08:00', observations: [{ station_id: 'Y2738', observed_at: '2026-11-30T15:00:00+08:00', temperature_c: 11.4, relative_humidity_pct: 20, wind_speed_ms: 3.6, precipitation_mm: 0, soil_moisture_pct: null, quality_flag: 'normal', data_source: 'tianqing_api' }] },
      evidence: [], ui_actions: [], trace_id: 'trace-soil-null', error: null, source_kind: 'real',
    })))
    const ctx = await setup()
    const result = await callTool(ctx, 'get_station_observations', { station_id: 'Y2738', start_time: '2026-11-30T14:00:00+08:00', end_time: '2026-12-01T14:00:00+08:00', metric: 'humidity' })
    expect(result.isError).not.toBe(true)
    const datasets = (result.meta as { datasets: Record<string, { soilMoisture: number | null }[]> }).datasets
    expect(datasets['observations:trace-soil-null:Y2738']?.[0]?.soilMoisture).toBeNull()
    expect(result.meta).toMatchObject({ ui_actions: [{ type: 'panel.open' }, { type: 'chart.render', payload: { metrics: ['humidity'] } }] })
  })

  it('shows latest station weather when soil moisture is missing without fabricating values', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data: [{
        station_id: '53617', station_name: '青铜峡国家气象站', longitude: 106.0, latitude: 38.0,
        snapshot_time: '2026-12-01T15:00:00+08:00', status: 'normal', observed_at: '2026-12-01T15:00:00+08:00',
        latest: { temperature_c: 10.6, relative_humidity_pct: 40, wind_speed_ms: 1.9, precipitation_mm: 0, soil_moisture_pct: null },
      }],
      evidence: [], ui_actions: [], trace_id: 'trace-station-null', error: null, source_kind: 'real',
    })))
    const ctx = await setup()
    const result = await callTool(ctx, 'show_latest_station_weather', { metric: 'temperature' })
    expect(result.isError).not.toBe(true)
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('有效站 1 个') })
    const datasets = (result.meta as { datasets: Record<string, { latest: { temperature: number; soilMoisture: number | null } }[]> }).datasets
    expect(datasets['latest-stations:trace-station-null:temperature']?.[0]?.latest.temperature).toBe(10.6)
    expect(datasets['latest-stations:trace-station-null:temperature']?.[0]?.latest.soilMoisture).toBeNull()
  })

  it.each([
    ['P023', 'heat_stress'], ['P011', 'early_frost'], ['P035', 'high_wind'],
  ])('evaluates Phase-2 risk for %s (%s) and links map/timeline', async (plot, hazard) => {
    const data = {
      assessment_id: 'RISK-TEST001',
      plot_id: plot,
      station_id: 'S001',
      growth_record_id: 'growth',
      growth_stage: 'tasseling_silking',
      forecast_run_id: 'forecast',
      window_start: '2026-07-18T08:00:00+08:00',
      window_end: '2026-07-21T08:00:00+08:00',
      window_hours: 72,
      overall_status: 'evaluated',
      overall_risk_level: 'high',
      has_conflict: false,
      conflict_details: [],
      triggered_rules: [{
        rule_id: 'RULE-HEAT-HIGH',
        rule_version: 'v2.0',
        rule_name: '高温高风险',
        hazard,
        hazard_label: hazard,
        risk_level: 'high',
        matched_start: '2026-07-18T13:00:00+08:00',
        matched_end: '2026-07-18T17:00:00+08:00',
        matched_hours: 5,
        matched_days: 0,
        peak_value: 37.2,
        peak_time: '2026-07-18T15:00:00+08:00',
        detail: '持续5小时超阈值',
        parameter_status: 'demonstration_unverified',
        recommendation_codes: ['REC-IRR-01'],
      }],
      missing_elements: [],
      metrics_summary: { max_temperature_c: 37.2 },
      parameter_status: 'demonstration_unverified',
    }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true, data, evidence: [], ui_actions: [], trace_id: 'trace', error: null,
      source_kind: 'real', scenario_id: null, dataset_version: '2.0.0',
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const result = await callTool(ctx, 'evaluate_agri_risk', {
      plot_id: plot, hours: 72, hazards: [hazard], trace_id: 'trace',
    })
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/v1/risks/evaluate')
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('综合等级=high') })
    const m = result.meta as { ui_actions: Array<{ type: string }> }
    expect(m.ui_actions.map(a => a.type)).toContain('scene.render_risk_layer')
    expect(m.ui_actions.map(a => a.type)).toContain('scene.set_timeline')
  })
  it('forwards an explicit valid-time window to the risk engine instead of anchoring to the batch start', async () => {
    const data = {
      assessment_id: 'RISK-WIN001', plot_id: 'P011', station_id: '53617', growth_record_id: 'growth',
      growth_stage: 'tasseling_silking', forecast_run_id: 'FC-GRID-20261130080000',
      window_start: '2026-12-01T15:00:00+08:00', window_end: '2026-12-02T15:00:00+08:00', window_hours: 24,
      overall_status: 'evaluated', overall_risk_level: 'low', has_conflict: false, conflict_details: [],
      triggered_rules: [], missing_elements: [], metrics_summary: {}, parameter_status: 'demonstration_unverified',
    }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data, evidence: [], ui_actions: [], trace_id: 'trace-win', error: null, source_kind: 'real',
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const result = await callTool(ctx, 'evaluate_agri_risk', {
      plot_id: 'P011', hours: 24,
      start_time: '2026-12-01T15:00:00+08:00', end_time: '2026-12-02T15:00:00+08:00',
    })
    expect(result.isError).not.toBe(true)
    const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))
    expect(body.start_time).toBe('2026-12-01T15:00:00+08:00')
    expect(body.end_time).toBe('2026-12-02T15:00:00+08:00')
    expect(body.obs_lookback_hours).toBe(0)
  })
  it('defaults obs_lookback_hours to 0 and forwards explicit scenario_id/lookback cleanly', async () => {
    const data = {
      assessment_id: 'RISK-SCEN01', plot_id: 'P023', station_id: '53617', growth_record_id: 'growth',
      growth_stage: 'tasseling_silking', forecast_run_id: 'DEMO-P023-2026071808',
      window_start: '2026-07-18T09:00:00+08:00', window_end: '2026-07-21T08:00:00+08:00', window_hours: 72,
      overall_status: 'evaluated', overall_risk_level: 'high', has_conflict: false, conflict_details: [],
      triggered_rules: [], missing_elements: [], metrics_summary: {}, parameter_status: 'demonstration_unverified',
    }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data, evidence: [], ui_actions: [], trace_id: 'trace-scen', error: null, source_kind: 'mock',
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    await callTool(ctx, 'evaluate_agri_risk', {
      plot_id: 'P023', obs_lookback_hours: 24, scenario_id: 'SCENE-HEAT-P023-001',
    })
    const evalBody = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))
    expect(evalBody.obs_lookback_hours).toBe(24)
    expect(evalBody.scenario_id).toBe('SCENE-HEAT-P023-001')
  })
  it('returns dated parent evidence and approval status for growth prompts', async () => {
    const line = { current: null, upcoming: null, window: { start: '2026-07-01', end: '2026-07-06', start_observed: true, end_observed: false } }
    const data = { growth_record_id: 'g1', plot_id: 'P011', stage_code: 'tasseling_silking', stage_name: '抽雄吐丝期',
      start_date: '2026-06-26', end_date: '2026-07-15', effective_date: '2026-07-02', female: line, male: line,
      diagnosis: { status: 'pending', overlap: 6, difference: 0, suggestion: null } }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data, evidence: [], ui_actions: [], trace_id: 'growth', error: null, source_kind: 'mock',
    }))
    vi.stubGlobal('fetch', fetcher)
    const result = await callTool(await setup(), 'get_growth_stage_topic', { plot_id: 'P011', date: '2026-07-02' })
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('"overlap":6') })
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('authorization')).toBe('Bearer test-operator')
  })

  it('keeps growth-stage query parameters outside the request path', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response('unavailable', { status: 503 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()

    await callTool(ctx, 'get_growth_stage', {
      plot_id: 'P023',
      trace_id: 'trace-scene-heat-p023-001',
    })

    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'http://127.0.0.1:8000/business/api/v1/plots/P023/growth-stage?trace_id=trace-scene-heat-p023-001',
    )
  })

  it('keeps forecast query parameters outside the request path', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response('unavailable', { status: 503 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()

    await callTool(ctx, 'get_weather_forecast', {
      plot_id: 'P023',
      hours: 48,
      trace_id: 'trace-scene-heat-p023-001',
    })

    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'http://127.0.0.1:8000/business/api/v1/weather/forecasts?plot_id=P023&hours=48&source_preference=grid_forecast&trace_id=trace-scene-heat-p023-001',
    )
  })

  it('forwards a 24-hour forecast request', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response('unavailable', { status: 503 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    await callTool(ctx, 'get_weather_forecast', { plot_id: 'P023', hours: 24 })
    expect(String(fetcher.mock.calls[0]?.[0])).toBe('http://127.0.0.1:8000/business/api/v1/weather/forecasts?plot_id=P023&hours=24&source_preference=grid_forecast')
  })

  it('requests 12-hour accumulated precipitation only for an explicit forecast beyond 96 hours', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response('unavailable', { status: 503 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    await callTool(ctx, 'get_weather_forecast', { plot_id: 'P023', hours: 120, precipitation_product: 'pre_ots_12' })
    expect(String(fetcher.mock.calls[0]?.[0])).toBe('http://127.0.0.1:8000/business/api/v1/weather/forecasts?plot_id=P023&hours=120&source_preference=grid_forecast&precipitation_product=pre_ots_12')
    fetcher.mockClear()
    const invalid = await callTool(ctx, 'get_weather_forecast', { plot_id: 'P023', hours: 72, precipitation_product: 'pre_ots_12' })
    expect(invalid.isError).toBe(true)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('reports product-specific issue dates and 12-hour precipitation without fabricating missing values', async () => {
    const row = {
      forecast_id: 'f1', forecast_run_id: 'run', station_id: 'S003',
      issue_time: '2026-11-16T08:00:00+08:00', valid_time: '2026-11-21T08:00:00+08:00',
      lead_hours: 120, temperature_c: null, relative_humidity_pct: 60,
      precipitation_mm: 2.5, wind_speed_ms: null, soil_moisture_pct: null,
    }
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true,
      data: {
        plot_id: 'P023', station_id: 'S003', forecast_run_id: 'run', issue_time: row.issue_time,
        valid_from: row.valid_time, valid_to: row.valid_time, hours: 120, row_count: 1,
        dataset_ref: 'grid-forecast:P023:120h', rows: [row], source_kind: 'grid_forecast',
        precipitation_product: 'pre_ots_12', missing_products: ['sand'],
        product_runs: {
          tem_ots: { issue_time: '2026-11-16T08:00:00+08:00' },
          rhu: { issue_time: '2026-11-17T08:00:00+08:00' },
        },
      },
      evidence: [], ui_actions: [], trace_id: 'trace', error: null, source_kind: 'real',
    }), { status: 200 })))
    const ctx = await setup()
    const result = await callTool(ctx, 'get_weather_forecast', {
      plot_id: 'P023', hours: 120, precipitation_product: 'pre_ots_12',
    })
    expect(result.isError).toBe(false)
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('12 小时累计降水') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('rhu:2026-11-17') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('最高气温 缺测') })
  })

  it('reports the actual forecast dates and simulated source', async () => {
    const row = { forecast_id: 'f1', forecast_run_id: 'run', station_id: 'station', issue_time: '2026-05-05T08:00:00+08:00', valid_time: '2026-05-05T09:00:00+08:00', lead_hours: 1, temperature_c: 20, relative_humidity_pct: 50, precipitation_mm: 0, wind_speed_ms: 2, soil_moisture_pct: 25 }
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true, data: { plot_id: 'P051', station_id: 'station', forecast_run_id: 'run', issue_time: row.issue_time, valid_from: row.valid_time, valid_to: row.valid_time, hours: 24, row_count: 1, dataset_ref: 'dataset', rows: [row], scenario_id: null, source_kind: 'mock', dataset_version: '1.1.0' },
      evidence: [], ui_actions: [], trace_id: 'trace', error: null, source_kind: 'mock', scenario_id: null, dataset_version: '1.1.0',
    }), { status: 200 })))
    const ctx = await setup()
    const result = await callTool(ctx, 'get_weather_forecast', { plot_id: 'P051', hours: 24 })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('2026-05-05T08:00:00+08:00') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('来源=mock') })
  })

  it('renders a thematic map artifact with metadata-only session payload and rejects legacy risk tools', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true,
      data: {
        artifact_id: 'MAP-ABC123456789',
        style: 'official_report',
        map_type: 'risk_distribution',
        title: '青铜峡市制种玉米农业气象灾害风险分布图',
        element: 'tem',
        grid_id: null,
        assessment_id: 'RISK-TEST001',
        valid_time: null,
        issue_time: '2026-07-18 08:00',
        width_px: 2520,
        height_px: 1920,
        dpi: 300,
        boundary_source: 'qingtongxia_bbox_placeholder',
        file_sha256: 'abc123',
        file_size_bytes: 12345,
        image_path: '/api/v1/maps/MAP-ABC123456789/image',
      },
      evidence: [], ui_actions: [], trace_id: 'trace-map-001', error: null,
    }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()

    const legacyRes = await callTool(ctx, 'assess_heat_risk', { plot_id: 'P023' })
    expect(legacyRes.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('unknown tool') })

    const mapRes = await callTool(ctx, 'render_agri_thematic_map', {
      style: 'official_report',
      assessment_id: 'RISK-TEST001',
    })
    const meta = mapRes.meta as { ui_actions: Array<{ type: string; payload: Record<string, unknown> }> }
    expect(mapRes.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('MAP-ABC123456789') })
    expect(meta.ui_actions).toMatchObject([
      { type: 'map_artifact.render', payload: { artifactId: 'MAP-ABC123456789', style: 'official_report' } },
    ])

    const regional = await callTool(ctx, 'render_agri_thematic_map', {
      assessment_ids: ['RISK-TEST001', 'RISK-TEST002'],
      unassessed_plot_ids: ['P035'],
    })
    expect(regional.isError).toBeFalsy()
    const init = fetcher.mock.calls.at(-1)?.[1]
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-operator')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      assessment_ids: ['RISK-TEST001', 'RISK-TEST002'],
      unassessed_plot_ids: ['P035'],
    })
    const conflicting = await callTool(ctx, 'render_agri_thematic_map', {
      assessment_id: 'RISK-TEST001', assessment_ids: ['RISK-TEST002'],
    })
    expect(conflicting.isError).toBeTruthy()
    expect(fetcher).toHaveBeenCalledTimes(2)

    const timeseries = await callTool(ctx, 'render_agri_thematic_map', {
      map_type: 'element_timeseries',
      plot_id: 'P023',
      hours: 72,
      element: 'tem_ots',
      scenario_id: 'SCENE-HEAT-P023-001',
    })
    expect(timeseries.isError).toBeFalsy()
    expect(JSON.parse(String(fetcher.mock.calls.at(-1)?.[1]?.body))).toMatchObject({
      map_type: 'element_timeseries',
      plot_id: 'P023',
      hours: 72,
      element: 'tem_ots',
      scenario_id: 'SCENE-HEAT-P023-001',
    })
  })

  it('generates a restricted service product draft with map attachments and removes legacy report tool', async () => {
    const product = {
      product_id: 'PRD-TEST123456',
      template_id: 'TPL-AGRI-REPORT',
      product_type: 'agri_weather_report',
      title: '农业气象专报（P023）',
      status: 'draft',
      current_version_no: 1,
      lock_version: 1,
      content_sha256: 'abc123',
      map_artifact_ids: ['MAP-ABC123456789'],
    }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true,
      data: product,
      evidence: [{ source_type: 'service_product', source_id: 'PRD-TEST123456', description: '草稿' }],
      ui_actions: [],
      trace_id: 'trace-product-001',
      error: null,
    }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()

    const legacy = await callTool(ctx, 'generate_weather_service_report', { plot_id: 'P023' })
    expect(legacy.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('unknown tool') })

    const result = await callTool(ctx, 'generate_service_product_draft', {
      template_id: 'TPL-AGRI-REPORT',
      variables: {
        plot_name: 'P023',
        growth_stage: '抽雄吐丝期',
        valid_period: '未来72小时',
        risk_summary: '高温高风险',
        farming_advice: '滴灌降温',
      },
      assessment_ids: ['RISK-001', 'RISK-002'],
      unassessed_plot_ids: ['P035'],
      map_artifact_ids: ['MAP-ABC123456789'],
      knowledge_citations: [
        { document_id: 'KDOC-A4D30E5E9D6D', chunk_id: 'KDOC-A4D30E5E9D6D#c0', title: '主要气象灾害防御要点' },
      ],
    })
    const meta = result.meta as { datasets: Record<string, unknown> }
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('PRD-TEST123456') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('引用=1条') })
    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('人工三栏核查') })
    expect(meta.datasets['product:draft']).toEqual(product)
    const sentBody = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))
    expect(sentBody.assessment_ids).toEqual(['RISK-001', 'RISK-002'])
    expect(sentBody.unassessed_plot_ids).toEqual(['P035'])
    expect(sentBody.knowledge_citations).toEqual([
      { document_id: 'KDOC-A4D30E5E9D6D', chunk_id: 'KDOC-A4D30E5E9D6D#c0', title: '主要气象灾害防御要点' },
    ])
  })

  it('exposes document_id and chunk_id in search_agrometeorological_knowledge output', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true,
      data: {
        query: '早霜防御',
        returned: 1,
        results: [{
          knowledge_id: 'KDOC-A4D30E5E9D6D',
          chunk_id: 'KDOC-A4D30E5E9D6D#c0',
          title: '主要气象灾害防御要点',
          content: '遇早霜前及时熏烟或微喷增温。',
          region: '青铜峡',
          growth_stage: 'maturity',
          disaster_type: 'early_frost',
          source_name: '青铜峡市气象局',
          is_mock: false,
        }],
      },
      evidence: [{ source_type: 'knowledge', source_id: 'KDOC-A4D30E5E9D6D', description: '主要气象灾害防御要点' }],
      ui_actions: [],
      trace_id: 'trace-kb-001',
      error: null,
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const res = await callTool(ctx, 'search_agrometeorological_knowledge', {
      query: '早霜防御',
      disaster_types: ['early_frost'],
      trace_id: 'trace-risk-001',
    })
    expect(res.content[0]).toMatchObject({
      type: 'text',
      text: expect.stringContaining('document_id=KDOC-A4D30E5E9D6D | chunk_id=KDOC-A4D30E5E9D6D#c0'),
    })
  })
})

describe('agricultural historical cases', () => {
  const fragment = {
    case_id: 'MOCK-CASE-HT-004', document_id: 'MOCK-DOC-HT-004', chunk_id: 'MOCK-CASE-HT-004-C001',
    section: '背景与生育期', text: '父本正在散粉，母本正在吐丝。', version: 'case-demo-v0.1',
    locator: { kind: 'markdown_anchor', anchor: 'background' }, source_kind: 'mock', is_mock: true, is_authoritative: false,
  }
  function response(data: object): Response {
    return new Response(JSON.stringify({ success: true, data, evidence: [{ source_type: 'case', source_id: 'MOCK-CASE-HT-004', description: '案例' }], ui_actions: [], trace_id: 'trace-cases', error: null, source_kind: 'mock', scenario_id: null, dataset_version: '1.2.0' }), { status: 200 })
  }

  it('removes case tools when their plugin is disposed', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionProjectionRegistry)
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(ToolRuntime)
    await ctx.plugin(NativeToolExecutor)
    ctx.provide('agriDashboard', { presentFromModel: () => {}, updateFromModel: () => {} } as never)
    const fiber = await ctx.plugin(toolAgriService, { baseUrl: 'http://127.0.0.1:9000' })
    expect(ctx.tools.getAll().map(tool => tool.name)).toContain('search_agri_cases')
    await fiber.dispose()
    expect(ctx.tools.getAll().map(tool => tool.name)).not.toContain('search_agri_cases')
    await ctx.fiber.dispose()
  })

  it('passes explicit filters and returns cited fragments and missing fields', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => response({ query: '授粉高温', returned: 1, case_dataset_version: 'case-demo-v0.1', results: [{
      case_id: fragment.case_id, title: '模拟案例', region: '叶盛镇', year: 2025, growth_stage: 'tasseling_silking', disaster_type: 'heat_stress', version: 'case-demo-v0.1', source_kind: 'mock', is_mock: true, is_authoritative: false, matched_filters: ['生育期', '灾种'], missing_fields: ['措施效果验证'], evidence: [fragment],
    }] }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const result = await callTool(ctx, 'search_agri_cases', { query: '授粉高温', stages: ['tasseling_silking'], disaster_types: ['heat_stress'] })
    expect(result.isError).toBe(false)
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/v1/cases/search')
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({ query: '授粉高温', filters: { stages: ['tasseling_silking'], disaster_types: ['heat_stress'] } })
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('MOCK-CASE-HT-004-C001') })
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('措施效果验证') })
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('模拟案例') })
    expect(result.meta).toMatchObject({ datasets: { 'case:search': { results: [{ case_id: fragment.case_id, evidence: [fragment] }] } } })
  })

  it('retains absent effect records and reads the case source on a follow-up', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async url => String(url).includes('/sources/')
      ? response({ case_dataset_version: 'case-demo-v0.1', source: { case_id: fragment.case_id, document_id: fragment.document_id, filename: 'case.md', version: fragment.version, source_kind: 'mock', is_mock: true, is_authoritative: false, content: fragment.text, sections: [fragment] } })
      : response({ case_dataset_version: 'case-demo-v0.1', case: { case_id: fragment.case_id, title: '模拟案例', version: fragment.version, source_kind: 'mock', is_mock: true, is_authoritative: false, context: { parent_stages: { male_parent: null, female_parent: null } }, event: {}, weather: {}, impact: {}, actions: { recommended: ['调查'], executed: [] }, outcome: { status: 'missing', text: '暂无效果记录' }, limitations: [], documents: [{ document_id: fragment.document_id }] } }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const detail = await callTool(ctx, 'get_agri_case', { case_id: 'ht-004' })
    const source = await callTool(ctx, 'get_agri_case_source', { case_id: 'ht-004', document_id: fragment.document_id })
    expect(detail.isError).toBe(false)
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/cases/MOCK-CASE-HT-004')
    expect(detail.content[0]).toMatchObject({ text: expect.stringContaining('暂无效果记录') })
    expect(source.isError).toBe(false)
    expect(source.content[0]).toMatchObject({ text: expect.stringContaining('background') })
    expect(source.content[0]).toMatchObject({ text: expect.stringContaining('case-demo-v0.1') })
    expect(String(fetcher.mock.calls[1]?.[0])).toContain('/cases/MOCK-CASE-HT-004/sources/MOCK-DOC-HT-004')
  })

  it('reports empty results and fails closed for malformed or failed responses', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(response({ query: '冰雹', returned: 0, case_dataset_version: 'case-demo-v0.1', results: [] }))
      .mockResolvedValueOnce(response({ case_dataset_version: 'case-demo-v0.1', case: {} }))
      .mockResolvedValueOnce(new Response('{"error":{"code":"CASE_SOURCE_NOT_FOUND","message":"未找到案例原文"}}', { status: 404 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const empty = await callTool(ctx, 'search_agri_cases', { query: '冰雹', disaster_types: ['hail'] })
    expect(empty.isError).toBe(false)
    expect(empty.content[0]).toMatchObject({ text: expect.stringContaining('信息不足') })
    expect((await callTool(ctx, 'get_agri_case', { case_id: fragment.case_id })).isError).toBe(true)
    expect((await callTool(ctx, 'get_agri_case_source', { case_id: fragment.case_id, document_id: 'NOPE' })).isError).toBe(true)
  })
})

describe('agricultural analysis data access', () => {
  it.each([
    ['get_agri_data_availability', {}, '/api/v1/weather/availability'],
    ['get_official_weather_warnings', { area_code: '640381', active_only: true }, '/api/v1/weather/warnings'],
    ['list_weather_grids', { product_code: 'tem_obs' }, '/api/v1/weather/grids'],
    ['read_grid_point_forecast', { lon: 106, lat: 38, precipitation_product: 'pre_ots_12' }, '/api/v1/weather/grids/point-series'],
  ])('routes %s through the operator-authorized business service', async (name, args, path) => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({
      success: true, data: { values: [null, 3], valid_times: ['2026-11-30T18:00:00+08:00'] },
      evidence: [], ui_actions: [], trace_id: 'data-read', error: null,
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    try {
      const result = await callTool(ctx, name, args)
      expect(result.isError).not.toBe(true)
      const call = fetcher.mock.calls[0]
      if (call === undefined) throw new Error('Expected business request')
      const [input, init] = call
      const url = String(input)
      expect(new URL(url).pathname).toBe('/business' + path)
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-operator')
      if (name === 'read_grid_point_forecast') {
        expect(new URL(url).searchParams.get('precipitation_product')).toBe('pre_ots_12')
      }
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })

  it('rejects short-horizon twelve-hour precipitation before reading data', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'read_forecast', { plot_id: 'P023', hours: 72, precipitation_product: 'pre_ots_12' })
      expect(result.isError).toBe(true)
      expect(fetcher).not.toHaveBeenCalled()
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })
})

describe('analysis presentation', () => {
  const table = {
    title: '乡镇风险', summary: '缺测保留',
    columns: [{ key: 'town', label: '乡镇' }, { key: 'count', label: '地块数' }],
    rows: [{ town: '叶盛镇', count: null }],
  }
  it('persists exportable rows and source notes without changing missing values', async () => {
    const ctx = await setup()
    const result = await callTool(ctx, 'present_agri_analysis', { ...table, chart_kind: 'bar', x_key: 'town', y_keys: ['count'], source_notes: ['RISK-1'] })
    expect(result.isError).not.toBe(true)
    expect(result.meta).toMatchObject({ datasets: { 'analysis:result': { ...table, chart_kind: 'bar', source_notes: ['RISK-1'] } } })
  })
  it.each([
    { ...table, chart_kind: 'bar', x_key: 'town', y_keys: ['missing'] },
    { ...table, rows: [{ town: '叶盛镇', count: { number: 3 } }] },
    { ...table, chart_kind: 'line', x_key: 'town', y_keys: ['count'] },
    { ...table, chart_kind: 'bar', x_key: 'town', y_keys: ['count'], rows: [{ town: '叶盛镇', count: '3' }] },
  ])('rejects unsupported rows and chart axes', async (args) => {
    const ctx = await setup()
    const result = await callTool(ctx, 'present_agri_analysis', args)
    expect(result.isError).toBe(true)
  })
})

describe('analysis script namespace', () => {
  class FixtureRuntime extends PtcRuntime {
    readonly language = 'typescript'
    readonly isolation = 'fixture'
    behavior: (spec: PtcRunSpec) => Promise<PtcRunResult> = async () => ({ output: [] })
    resolve(request: PtcRunRequest): PtcRunSpec {
      return { ...request, cwd: request.cwd ?? process.cwd(), timeoutMs: request.timeoutMs ?? 120_000 }
    }
    run(spec: PtcRunSpec): Promise<PtcRunResult> { return this.behavior(spec) }
  }

  const plotFeature = {
    type: 'Feature', id: 'P023',
    geometry: { type: 'Polygon', coordinates: [[[106.0, 38.0], [106.1, 38.0], [106.1, 38.1], [106.0, 38.0]]] },
    properties: { plot_id: 'P023', plot_name: '测试地块', town: '叶盛镇', village: '测试村', area_mu: 120, crop_type: '制种玉米', variety: '测试品种', primary_station_id: 'S003' },
  }

  it('registers get_plot_details once while mounting the analysis program tool', async () => {
    const ctx = await setup()
    await ctx.plugin(FixtureRuntime)
    const names = ctx.tools.getAll().map(tool => tool.name)
    expect(names.filter(name => name === 'get_plot_details')).toHaveLength(1)
    expect(names).toContain('run_agri_analysis')
  })

  it('routes assess_plot with default obs_lookback_hours=0 and decouples scenario_id from grid_forecast', async () => {
    const data = {
      assessment_id: 'RISK-SCEN02', plot_id: 'P023', station_id: '53617', growth_record_id: 'growth',
      growth_stage: 'tasseling_silking', forecast_run_id: 'DEMO-P023-2026071808',
      window_start: '2026-07-18T09:00:00+08:00', window_end: '2026-07-21T08:00:00+08:00', window_hours: 72,
      overall_status: 'evaluated', overall_risk_level: 'high', has_conflict: false, conflict_details: [],
      triggered_rules: [], missing_elements: [], metrics_summary: {}, parameter_status: 'demonstration_unverified',
    }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data, evidence: [], ui_actions: [], trace_id: 'trace-assess', error: null, source_kind: 'real',
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    await ctx.plugin(FixtureRuntime)
    const runtime = ctx.ptcRuntime as FixtureRuntime
    runtime.behavior = async (spec) => {
      const assessFn = spec.bindings[0]!.functions.assess_plot!
      await assessFn({ plot_id: 'P023' })
      await assessFn({ plot_id: 'P023', scenario_id: 'SCENE-HEAT-P023-001' })
      return { output: [] }
    }
    const analysisRes = await callTool(ctx, 'run_agri_analysis', {
      code: 'await tools.assess_plot({ plot_id: "P023" })',
      description: 'Verify assess_plot default lookback and scenario routing',
    })
    expect(analysisRes.isError).not.toBe(true)
    const realBody = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))
    expect(realBody.obs_lookback_hours).toBe(0)
    expect(realBody.source_preference).toBe('grid_forecast')
    expect(realBody.scenario_id).toBeUndefined()

    const demoBody = JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))
    expect(demoBody.obs_lookback_hours).toBe(0)
    expect(demoBody.scenario_id).toBe('SCENE-HEAT-P023-001')
    expect(demoBody.source_preference).toBeUndefined()
  })

  it('binds get_plot_details for programs and keeps catalog-only tools out of the namespace', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data: plotFeature, evidence: [], ui_actions: [], trace_id: 'trace-plot', error: null,
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    await ctx.plugin(FixtureRuntime)
    const runtime = ctx.ptcRuntime as FixtureRuntime
    runtime.behavior = async (spec) => {
      const functions = spec.bindings[0]!.functions
      expect(Object.keys(functions)).toContain('get_plot_details')
      expect(Object.keys(functions)).not.toContain('get_weather_forecast')
      const value = await functions.get_plot_details!({ plot_id: 'P023' })
      expect(value).toBeInstanceOf(PtcInspectableValue)
      expect((value as PtcInspectableValue).text).toContain('S003')
      return { output: [{ type: 'text', text: 'plot confirmed' }] }
    }
    const result = await callTool(ctx, 'run_agri_analysis', {
      code: 'inspect(await tools.get_plot_details({ plot_id: "P023" }))',
      description: 'Confirm the plot before analysis',
    })
    expect(result.isError).not.toBe(true)
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/business/api/v1/plots/P023')
  })

  it('binds present_agri_analysis once so programs deliver charts without model-written rows', async () => {
    const ctx = await setup()
    await ctx.plugin(FixtureRuntime)
    const names = ctx.tools.getAll().map(tool => tool.name)
    expect(names.filter(name => name === 'present_agri_analysis')).toHaveLength(1)
    const runtime = ctx.ptcRuntime as FixtureRuntime
    runtime.behavior = async (spec) => {
      const functions = spec.bindings[0]!.functions
      expect(Object.keys(functions)).toContain('present_agri_analysis')
      const value = await functions.present_agri_analysis!({
        title: '区域汇总', summary: '三天无降水',
        columns: [{ key: 'plot', label: '地块' }, { key: 'total', label: '累计降水（mm）' }],
        rows: [{ plot: 'P023', total: 0 }],
      })
      expect((value as PtcInspectableValue).text).toContain('已交付分析「区域汇总」，共 1 行。')
      return { output: [{ type: 'text', text: 'delivered' }] }
    }
    const result = await callTool(ctx, 'run_agri_analysis', {
      code: 'await tools.present_agri_analysis({ title: "区域汇总", summary: "三天无降水", columns: [{ key: "plot", label: "地块" }], rows: [{ plot: "P023" }] })',
      description: 'Deliver the chart inside the program',
    })
    expect(result.isError).not.toBe(true)
  })

  it('keeps raw data readers script-only while preserving operator-authorized routing', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data: { rules: [] }, evidence: [], ui_actions: [], trace_id: 'script-only', error: null,
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    await ctx.plugin(FixtureRuntime)
    const names = ctx.tools.getAll().map(tool => tool.name)
    for (const hidden of ['read_weather_grid_slice', 'list_knowledge_documents', 'read_knowledge_document', 'read_knowledge_chunks', 'read_agri_risk_rules', 'read_observations', 'search_knowledge_archive']) {
      expect(names).not.toContain(hidden)
    }
    const runtime = ctx.ptcRuntime as FixtureRuntime
    runtime.behavior = async (spec) => {
      const functions = spec.bindings[0]!.functions
      expect(Object.keys(functions)).toContain('read_agri_risk_rules')
      await functions.read_agri_risk_rules!({ hazard: 'high_wind' })
      return { output: [] }
    }
    const result = await callTool(ctx, 'run_agri_analysis', {
      code: 'await tools.read_agri_risk_rules({ hazard: "high_wind" })',
      description: 'Read risk rules inside the script',
    })
    expect(result.isError).not.toBe(true)
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/v1/rules')
    expect((fetcher.mock.calls[0]?.[1]?.headers as Record<string, string>).authorization).toBe('Bearer test-operator')
  })

  it('accepts signed-zero grid readings without changing missing values or native timestamps', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      '{"success":true,"data":{"series":{"tem_ots":[{"time":"2026-12-01T08:00:00+08:00","value":-0.0},{"time":"2026-12-01T11:00:00+08:00","value":null},{"time":"2026-12-01T14:00:00+08:00","value":-0.01}]},"rows":[{"time":"2026-12-01T08:00:00+08:00","temperature":-0.0}]},"evidence":[],"ui_actions":[],"trace_id":"signed-zero","error":null}',
      { headers: { 'content-type': 'application/json' } },
    )))
    const ctx = await setup()
    await ctx.plugin(FixtureRuntime)
    const runtime = ctx.ptcRuntime as FixtureRuntime
    let captured: unknown
    runtime.behavior = async (spec) => {
      const value = await spec.bindings[0]!.functions.read_grid_point_forecast!({ lon: 106.04189, lat: 37.933434 })
      captured = (value as PtcInspectableValue).value
      return { output: [] }
    }
    const result = await callTool(ctx, 'run_agri_analysis', {
      code: 'inspect(await tools.read_grid_point_forecast({ lon: 106.04189, lat: 37.933434 }))',
      description: 'Read the grid point series',
    })
    expect(result.isError).not.toBe(true)
    const parsed = z.object({
      data: z.object({
        series: z.object({ tem_ots: z.array(z.object({ time: z.string(), value: z.number().nullable() })) }),
        rows: z.array(z.object({ time: z.string(), temperature: z.number() })),
      }),
    }).safeParse(captured)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    const entries = parsed.data.data.series.tem_ots
    expect(entries[0]?.value).toBe(0)
    expect(entries[1]?.value).toBeNull()
    expect(entries[2]?.value).toBe(-0.01)
    expect(entries[1]?.time).toBe('2026-12-01T11:00:00+08:00')
    expect(parsed.data.data.rows[0]?.temperature).toBe(0)
  })
})

describe('bounded model-visible summaries', () => {
  const envelope = (data: unknown) => Response.json({
    success: true, data, evidence: [], ui_actions: [], trace_id: 'trace-summary', error: null,
  })

  it('summarizes availability without dumping every valid time', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => envelope({
      products: [
        { product_code: 'tem_ots', available: true, grids: [{ grid_id: 'G1', issue_time: '2026-11-30T08:00:00+08:00', valid_times: ['2026-11-30T08:00:00+08:00', '2026-11-30T09:00:00+08:00', '2026-11-30T10:00:00+08:00'], valid_time_count: 3, step_hours: 1, is_mock: true }] },
        { product_code: 'pre_ots', available: false, grids: [] },
      ],
      missing_products: ['pre_ots'],
      forecast_batch_rule: 'OTS前一天',
      precipitation_rule: '3小时累计',
    })))
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'get_agri_data_availability', {})
      expect(result.isError).not.toBe(true)
      const text = (result.content[0] as { text: string }).text
      expect(text).toContain('tem_ots：可用，最新批次 2026-11-30T08:00:00+08:00')
      expect(text).toContain('2026-11-30T08:00:00+08:00→2026-11-30T10:00:00+08:00（3 时刻，1h）')
      expect(text).toContain('缺测产品：pre_ots')
      expect(text).toContain('批次规则：OTS前一天')
      expect(text).not.toContain('2026-11-30T09:00:00+08:00')
      expect(text.length).toBeLessThan(8192)
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })

  it('summarizes grid-point series and filters the window outside the business query', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => envelope({
      lon: 106, lat: 38, grid_lon: 106.01, grid_lat: 38.01,
      forecast_run_id: 'FC-1', issue_time: '2026-11-30T08:00:00+08:00', business_day: '2026-12-01',
      precipitation_product: 'pre_ots', missing_products: [],
      rows: [
        { time: '2026-12-01T08:00:00+08:00', temperature: 5, precipitation: 0 },
        { time: '2026-12-02T08:00:00+08:00', temperature: -2, precipitation: null },
        { time: '2026-12-03T08:00:00+08:00', temperature: 3, precipitation: 1 },
      ],
      series: { tem_ots: [
        { time: '2026-12-01T08:00:00+08:00', value: 5 },
        { time: '2026-12-02T08:00:00+08:00', value: -2 },
        { time: '2026-12-03T08:00:00+08:00', value: 3 },
      ] },
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'read_grid_point_forecast', {
        lon: 106, lat: 38, start_time: '2026-12-02T00:00:00+08:00', end_time: '2026-12-02T23:00:00+08:00',
      })
      expect(result.isError).not.toBe(true)
      const url = new URL(String(fetcher.mock.calls[0]?.[0]))
      expect(url.searchParams.get('start_time')).toBeNull()
      expect(url.searchParams.get('end_time')).toBeNull()
      expect(url.searchParams.get('lon')).toBe('106')
      const text = (result.content[0] as { text: string }).text
      expect(text).toContain('格点预报摘要')
      expect(text).toContain('对齐行 1：2026-12-02T08:00:00+08:00→2026-12-02T08:00:00+08:00')
      expect(text).toContain('temperature：1 有效，-2→-2')
      expect(text).not.toContain('2026-12-01T08:00:00+08:00')
      expect(text.length).toBeLessThan(8192)
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })

  it('rejects window bounds without a timezone offset before reading data', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'read_grid_point_forecast', { lon: 106, lat: 38, start_time: '2026-12-02' })
      expect(result.isError).toBe(true)
      expect(fetcher).not.toHaveBeenCalled()
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })

  it('lists the plot catalog directly so programs need no re-fetch round-trip', async () => {
    const feature = (plot_id: string, plot_name: string, town: string) => ({
      type: 'Feature', id: plot_id,
      geometry: { type: 'Polygon', coordinates: [[[106.0, 38.0], [106.1, 38.0], [106.1, 38.1], [106.0, 38.0]]] },
      properties: { plot_id, plot_name, town, village: '测试村', area_mu: 100, crop_type: '制种玉米', variety: '测试品种', primary_station_id: '53617' },
    })
    vi.stubGlobal('fetch', vi.fn(async () => envelope([
      feature('P011', '小坝镇示范田11号', '小坝镇'),
      feature('P023', '叶盛镇示范田23号', '叶盛镇'),
    ])))
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'list_plots', {})
      expect(result.isError).not.toBe(true)
      const text = (result.content[0] as { text: string }).text
      expect(text).toContain('地块目录（2')
      expect(text).toContain('P011 小坝镇示范田11号（小坝镇）')
      expect(text).toContain('P023 叶盛镇示范田23号（叶盛镇）')
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })

  it('summarizes forecast metadata while rows stay in the script return value', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => envelope({
      plot_id: 'P023', station_id: '53617', forecast_run_id: 'FC-1', issue_time: '2026-11-30T08:00:00+08:00',
      valid_from: '2026-12-01T08:00:00+08:00', valid_to: '2026-12-04T08:00:00+08:00',
      hours: 72, row_count: 3, dataset_ref: 'ds',
      rows: [{
        forecast_id: 'F1', forecast_run_id: 'FC-1', station_id: '53617', issue_time: '2026-11-30T08:00:00+08:00',
        valid_time: '2026-12-01T08:00:00+08:00', lead_hours: 24,
        temperature_c: 5, relative_humidity_pct: 40, precipitation_mm: 0, wind_speed_ms: 2, soil_moisture_pct: 30,
      }],
      source_kind: 'grid_forecast', precipitation_product: 'pre_ots', missing_products: [],
    })))
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'read_forecast', { plot_id: 'P023', hours: 72 })
      expect(result.isError).not.toBe(true)
      const text = (result.content[0] as { text: string }).text
      expect(text).toContain('预报摘要')
      expect(text).toContain('有效 2026-12-01T08:00:00+08:00→2026-12-04T08:00:00+08:00')
      expect(text).toContain('72h/3 行')
      expect(text).not.toContain('"rows"')
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })

  it('forwards an explicit valid-time window to the plot forecast query', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => Response.json({
      success: true, data: {
        plot_id: 'P011', station_id: '53617', forecast_run_id: 'FC-1', issue_time: '2026-11-30T08:00:00+08:00',
        valid_from: '2026-12-01T15:00:00+08:00', valid_to: '2026-12-02T15:00:00+08:00', hours: 24, row_count: 1, dataset_ref: 'ds',
        rows: [{ forecast_id: 'F1', forecast_run_id: 'FC-1', station_id: '53617', issue_time: '2026-11-30T08:00:00+08:00', valid_time: '2026-12-01T15:00:00+08:00', lead_hours: 31, temperature_c: 5, relative_humidity_pct: 40, precipitation_mm: 0, wind_speed_ms: 2, soil_moisture_pct: null }],
        source_kind: 'grid_forecast', precipitation_product: 'pre_ots', missing_products: [],
      }, evidence: [], ui_actions: [], trace_id: 'trace-fc-win', error: null,
    }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    try {
      const result = await callTool(ctx, 'read_forecast', {
        plot_id: 'P011', hours: 24, start_time: '2026-12-01T15:00:00+08:00', end_time: '2026-12-02T15:00:00+08:00',
      })
      expect(result.isError).not.toBe(true)
      const url = new URL(String(fetcher.mock.calls[0]?.[0]))
      expect(url.searchParams.get('start_time')).toBe('2026-12-01T15:00:00+08:00')
      expect(url.searchParams.get('end_time')).toBe('2026-12-02T15:00:00+08:00')
    } finally {
      ctx.registry.delete(toolAgriService)
    }
  })
})
