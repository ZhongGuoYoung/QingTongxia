/** @vitest-environment jsdom */
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { GrowthFloweringQuery, GrowthFloweringResult, AgriPlotId, FloweringPlotAnalysis } from '@deepseek-ai/dsh-agri-dashboard/client'
import { useGrowthAnalysis, type GrowthAnalysisActions } from '../src/client/workbench/growth/use-growth-analysis.ts'
import { FloweringEvidence } from '../src/client/workbench/growth/FloweringEvidence.tsx'
import { zh, type SceneKey } from '../src/client/locales.ts'
import type { SceneT } from '../src/client/workbench/knowledge/governance-types.ts'

const t = ((key: SceneKey): string => zh[key]) as SceneT
const id = 'P011' as AgriPlotId
const query: GrowthFloweringQuery = { year: 2026, as_of_day: '2026-07-01', revision: 1, plot_ids: [id] }
const empty: GrowthFloweringResult = { year: 2026, as_of_day: query.as_of_day, version: '1:test', items_by_id: {} }
afterEach(cleanup)

it('deduplicates baseline queries across production playback and invalidates changed revisions', async () => {
  const actions: GrowthAnalysisActions = {
    fetchGrowthWeatherSeries: vi.fn(async () => { throw new Error('unused') }),
    fetchGrowthFloweringAnalysis: vi.fn(async () => empty),
  }
  const { result, rerender } = renderHook(({ baseline, generation }) => useGrowthAnalysis(actions, null, baseline, generation), { initialProps: { baseline: query, generation: '1' } })
  await waitFor(() => expect(result.current.flowering.data).toEqual(empty))
  rerender({ baseline: { ...query, plot_ids: [id] }, generation: '1' })
  await waitFor(() => expect(result.current.flowering.loading).toBe(false))
  expect(actions.fetchGrowthFloweringAnalysis).toHaveBeenCalledTimes(1)
  rerender({ baseline: { ...query, revision: 2 }, generation: '2' })
  await waitFor(() => expect(result.current.flowering.loading).toBe(false))
  expect(actions.fetchGrowthFloweringAnalysis).toHaveBeenCalledTimes(2)
})

it('rejects stale responses from a previous scope and retries failed queries visibly', async () => {
  let finish: ((value: GrowthFloweringResult) => void) | undefined
  const pending = new Promise<GrowthFloweringResult>(resolve => { finish = resolve })
  const actions: GrowthAnalysisActions = {
    fetchGrowthWeatherSeries: vi.fn(async () => { throw new Error('unused') }),
    fetchGrowthFloweringAnalysis: vi.fn().mockReturnValueOnce(pending).mockRejectedValueOnce(new Error('failed')).mockResolvedValue(empty),
  }
  const { result, rerender } = renderHook(({ baseline }) => useGrowthAnalysis(actions, null, baseline, 'generation'), { initialProps: { baseline: query } })
  rerender({ baseline: { ...query, revision: 2 } })
  await waitFor(() => expect(result.current.flowering.error).toContain('failed'))
  await act(async () => { finish?.({ ...empty, version: 'stale' }) })
  expect(result.current.flowering.data).toBeUndefined()
  act(() => { result.current.flowering.retry() })
  await waitFor(() => expect(result.current.flowering.data?.version).toBe('1:test'))
})

it('records missing measurements separately from zero risk days and pending field outcomes', () => {
  const evidence: FloweringPlotAnalysis = {
    plot_id: id, station_id: null, forecast_scope: 'none', overlap_start: '2026-07-01', overlap_end: '2026-07-01',
    overlap_days: 1, risk_days: 0, clear_days: 0, watch_days: 0, missing_days: 1, risk_level: null,
    pollination_outcome: 'pending_field_verification', window_complete: true,
    daily: [{ day: '2026-07-01', source: null, sources: [], state: 'unknown', triggers: [], checks: [], missing_fields: ['wind_max', 'humidity_min'] }],
  }
  const { container } = render(<FloweringEvidence data={evidence} t={t} asOf="2026-07-01" activeDay="2026-07-01" />)
  expect(screen.getByText(/风险分级未配置/)).toBeTruthy()
  expect(screen.getByText(/待田间核实/)).toBeTruthy()
  expect(container.textContent).toMatchSnapshot()
})
