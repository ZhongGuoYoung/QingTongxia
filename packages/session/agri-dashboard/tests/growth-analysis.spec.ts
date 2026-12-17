/** Wire responses must retain the requested target, baseline and daily count partitions. */
import { afterEach, expect, it, vi } from 'vitest'
import { AgriPlotId, type GrowthFloweringQuery, type GrowthWeatherSeriesQuery } from '../src/types.ts'
import { readGrowthFloweringAnalysis, readGrowthWeatherSeries, readGrowthMonitor, readGrowthStageWeatherWatch } from '../src/service-client.ts'

const id = AgriPlotId('P011')
const query: GrowthFloweringQuery = { year: 2026, as_of_day: '2026-07-01', revision: 7, plot_ids: [id] }
const day = { day: query.as_of_day, source: null, sources: [], state: 'unknown', triggers: [], checks: [], missing_fields: ['wind_max'] }
const plot = { plot_id: id, station_id: null, forecast_scope: 'none', overlap_start: day.day, overlap_end: day.day,
  overlap_days: 1, risk_days: 0, clear_days: 0, watch_days: 0, missing_days: 1, risk_level: null,
  pollination_outcome: 'pending_field_verification', window_complete: true, daily: [day] }
function respond(data: object) {
  const fetch = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({ success: true, data, evidence: [], trace_id: 'test', error: null }), { status: 200 }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

it('forwards baseline, revision and exact plot scope without a mutation body', async () => {
  const fetch = respond({ year: 2026, as_of_day: query.as_of_day, version: '7:test', items_by_id: { P011: plot } })
  const result = await readGrowthFloweringAnalysis('http://test', 1000, query)
  expect(result.items_by_id[id]?.risk_level).toBeNull()
  expect(String(fetch.mock.calls[0]?.[0])).toContain('revision=7')
  expect(String(fetch.mock.calls[0]?.[0])).toContain('plot_ids=P011')
})

it.each([
  { year: 2027 }, { as_of_day: '2026-07-02' }, { items_by_id: {} },
  { items_by_id: { P011: { ...plot, risk_days: 1, missing_days: 0 } } },
])('rejects an unrelated or inconsistent flowering response: %j', async (replacement) => {
  respond({ year: 2026, as_of_day: query.as_of_day, version: '7:test', items_by_id: { P011: plot }, ...replacement })
  await expect(readGrowthFloweringAnalysis('http://test', 1000, query)).rejects.toThrow('payload validation failed')
})

it('rejects grid forecasts for another plot and unrelated weather ranges', async () => {
  const weatherQuery: GrowthWeatherSeriesQuery = { ...query, start_day: '2026-01-01', end_day: '2026-12-31', target_type: 'plot', target_id: id }
  const result = { year: 2026, start_day: weatherQuery.start_day, end_day: weatherQuery.end_day, as_of_day: query.as_of_day,
    version: '7:test', target_type: 'plot', target_id: id, station_id: null, station_name: null, coverage_plot_ids: [id],
    forecast_scope: 'plot_grid', is_mock: true, available_elements: [], missing_elements: [], archive_unavailable_elements: [], plot_details: {},
    series: [{ source: 'plot_grid_forecast', source_id: 'P023', issued_at: null, points: [] }] }
  respond(result)
  await expect(readGrowthWeatherSeries('http://test', 1000, weatherQuery)).rejects.toThrow('payload validation failed')
  respond({ ...result, series: [], start_day: '2026-06-01' })
  await expect(readGrowthWeatherSeries('http://test', 1000, weatherQuery)).rejects.toThrow('payload validation failed')
  respond({ ...result, series: [] })
  expect((await readGrowthWeatherSeries('http://test', 1000, weatherQuery)).target_id).toBe(id)
})

it('retains interval evidence and station association through the lightweight monitor decoder', async () => {
  const interval = { code: 'jointing', start: '2026-06-01', end: '2026-06-20', observed: true,
    source_kind: 'onset_confirmed', start_observed: true, end_observed: false, is_reference: false }
  const line = { current: null, upcoming: null, intervals: [interval], window: null, handled: false }
  const payload = { day: query.as_of_day, version: 7, stages: {},
    rules: { kind: 'rules', durations: [5, 5, 21, 36, 20, 47, 15], male_delay: 0, pollen: 4, silk: 6, window: 7, minimum: null },
    reports: [], history: [], permissions: { write: false, configure: false, confirm: false },
    items_by_id: { P011: { plot_id: id, plot_name: 'Plot', station_id: '53617', statistics_source: { kind: 'mock', station_id: '53617', as_of_day: query.as_of_day, unavailable_reason: null }, town: 'Town', enterprise: null,
      variety: null, area_mu: 1, mock: true, sowing: null, land_status: null, female: line, male: line,
      diagnosis: { status: 'missing', difference: null, overlap: null, suggestion: null } } } }
  const fetch = respond(payload)
  const result = await readGrowthMonitor('http://test', 1000, query.as_of_day, false)
  expect(result.items_by_id.P011?.station_id).toBe('53617')
  expect(result.items_by_id.P011?.female.intervals[0]).toEqual(interval)
  expect(String(fetch.mock.calls[0]?.[0])).toContain('with_weather=false')
  expect(String(fetch.mock.calls[0]?.[0])).toContain('with_statistics=true')
  expect(result.items_by_id.P011?.statistics_source?.kind).toBe('mock')
  respond({ ...payload, day: '2026-07-02' })
  await expect(readGrowthMonitor('http://test', 1000, query.as_of_day, false)).rejects.toThrow('payload validation failed')
  payload.items_by_id.P011.statistics_source.as_of_day = '2026-07-02'
  respond(payload)
  await expect(readGrowthMonitor('http://test', 1000, query.as_of_day, false)).rejects.toThrow('payload validation failed')
})

it('validates stage weather watch payload and rejects mismatched day responses', async () => {
  const watchLine = {
    role: 'female' as const,
    stage_code: 'tasseling_silking',
    stage_name: '抽雄吐丝期',
    stage_source_label: '田间观测',
    window_hours: 72,
    focus_items: ['高温', '大风'],
    status: 'adverse' as const,
    status_summary: '命中 1 项阶段气象规则：抽雄吐丝期持续高温高风险',
    triggered_rules: [{
      rule_id: 'RULE-HEAT-HIGH',
      rule_version: 'v2.0',
      rule_name: '抽雄吐丝期持续高温高风险',
      hazard: 'heat_stress',
      hazard_label: '高温热害',
      risk_level: 'high',
      parameter_status: 'demonstration_unverified',
      matched_start: '2026-07-01T12:00:00+08:00',
      matched_end: '2026-07-01T16:00:00+08:00',
      matched_hours: 5,
      matched_days: 1,
      peak_value: 36.2,
      peak_time: '2026-07-01T14:00:00+08:00',
      detail: '连续5小时气温 ≥ 35℃',
    }],
    rule_checks: [],
    available_basis: ['未来72小时气温 21～36.2℃'],
    missing_reasons: [],
    forecast_source: 'station_forecast' as const,
    issued_at: '2026-07-01T08:00:00+08:00',
    valid_start: '2026-07-01T00:00:00+08:00',
    valid_end: '2026-07-03T23:00:00+08:00',
    rule_versions: [{
      rule_id: 'RULE-HEAT-HIGH',
      version: 'v2.0',
      rule_name: '抽雄吐丝期持续高温高风险',
      hazard: 'heat_stress',
      hazard_label: '高温热害',
      parameter_status: 'demonstration_unverified',
    }],
    parameter_status: 'demonstration_unverified',
  }
  const watchPayload = {
    day: '2026-07-01',
    window_hours: 72,
    version: '7:abc123',
    is_mock: true,
    items_by_id: {
      P011: {
        plot_id: 'P011',
        station_id: '53617',
        plot_status: 'adverse' as const,
        female: watchLine,
        male: { ...watchLine, role: 'male' as const, status: 'clear' as const, triggered_rules: [] },
      },
    },
  }
  const fetch = respond(watchPayload)
  const res = await readGrowthStageWeatherWatch('http://test', 1000, { day: '2026-07-01', window_hours: 72, revision: 7 })
  expect(res.items_by_id.P011?.plot_status).toBe('adverse')
  expect(String(fetch.mock.calls[0]?.[0])).toContain('/api/v1/topics/growth/stage-weather-watch')
  expect(String(fetch.mock.calls[0]?.[0])).toContain('window_hours=72')

  respond({ ...watchPayload, day: '2026-07-02' })
  await expect(readGrowthStageWeatherWatch('http://test', 1000, { day: '2026-07-01' })).rejects.toThrow('payload validation failed')
})
