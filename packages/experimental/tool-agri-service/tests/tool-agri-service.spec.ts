import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'

import * as toolAgriService from '../src/index.ts'

const signal = new AbortController().signal

async function setup(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(toolAgriService, { baseUrl: 'http://127.0.0.1:8000/business/' })
  return ctx
}

async function callTool(ctx: Context, name: string, args: unknown) {
  return await ctx.tools.execute({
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
      'http://127.0.0.1:8000/business/api/v1/weather/forecast?plot_id=P023&hours=48&trace_id=trace-scene-heat-p023-001',
    )
  })

  it('accepts a 72-hour risk window and forwards it to FastAPI', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true,
      data: {
        plot_id: 'P023', station_id: 'S003', growth_record_id: 'GP-P023-2026-05',
        growth_stage: 'tasseling_silking', risk_type: 'heat_stress', risk_level: 'high',
        max_temperature_c: 37.2, threshold_c: 35, continuous_hours: 5,
        risk_start: '2026-07-18T13:00:00+08:00', risk_end: '2026-07-18T17:00:00+08:00',
        rule_ids: ['RULE-HT-01'], forecast_run_id: 'FC-S003-2026071808',
        dataset_ref: 'forecast:P023:FC-S003-2026071808:72h', report_template_id: 'REPORT-AGRI-RISK-01',
      },
      evidence: [], ui_actions: [], trace_id: 'trace-scene-heat-p023-001', error: null,
    }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()

    const result = await callTool(ctx, 'assess_heat_risk', {
      plot_id: 'P023', forecast_run_id: 'FC-S003-2026071808',
      growth_record_id: 'GP-P023-2026-05', hours: 72, trace_id: 'trace-scene-heat-p023-001',
    })
    const meta = result.meta as { ui_actions: Array<{ type: string; payload: Record<string, unknown> }> }

    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('风险等级=high') })
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({ hours: 72 })
    expect(meta.ui_actions).toMatchObject([
      { type: 'scene.render_geojson', payload: { layerId: 'risk_zone', datasetRef: 'plot:P023:geojson' } },
      { type: 'panel.open' },
      { type: 'chart.render', payload: { datasetRef: 'forecast:P023:FC-S003-2026071808:72h', thresholds: [{ value: 35 }] } },
    ])
  })

  it('renders the traceable report draft returned by FastAPI', async () => {
    const report = {
      draft_id: 'DRAFT-P023-FC-S003-2026071808-72H', title: 'P023未来三天农业气象风险专报初稿',
      template_id: 'REPORT-AGRI-RISK-01', template_name: '农业气象灾害风险专报',
      plot_id: 'P023', station_id: 'S003', issue_time: '2026-07-18T08:00:00+08:00', forecast_hours: 72,
      sections: [{ section_code: 'summary', title: '一、天气概况', body: '最高气温37.2℃。' }],
      facts: { growth_stage: 'tasseling_silking', growth_stage_name: '抽雄吐丝期', risk_level: 'high', max_temperature_c: 37.2, threshold_c: 35, continuous_hours: 5, forecast_run_id: 'FC-S003-2026071808', rule_ids: ['RULE-HT-01'] },
      sources: [{ source_type: 'rule', source_id: 'RULE-HT-01', description: '演示规则' }],
      is_mock: true, review_required: true, review_status: 'needs_human_review', disclaimer: '模拟数据，发布前需人工审核。',
    }
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      success: true, data: report, evidence: report.sources, ui_actions: [], trace_id: 'trace-scene-heat-p023-001', error: null,
    }), { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()

    const result = await callTool(ctx, 'generate_weather_service_report', {
      plot_id: 'P023', forecast_run_id: 'FC-S003-2026071808', growth_record_id: 'GP-P023-2026-05',
      hours: 72, trace_id: 'trace-scene-heat-p023-001',
    })
    const meta = result.meta as { ui_actions: Array<{ type: string }>; datasets: Record<string, unknown> }

    expect(result.content[0]).toMatchObject({ type: 'text', text: expect.stringContaining('发布前需人工审核') })
    expect(meta.ui_actions.map(action => action.type)).toEqual(['panel.open', 'report.render'])
    expect(meta.datasets['report:DRAFT-P023-FC-S003-2026071808-72H']).toEqual(report)
  })
})
