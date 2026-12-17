/** Revision-scoped, in-flight-deduplicated analysis requests independent of daily playback. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  GrowthFloweringQuery, GrowthFloweringResult, GrowthWeatherSeriesQuery, GrowthWeatherSeriesResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'

/** On-demand analysis operations injected by the owning client registration. */
export interface GrowthAnalysisActions {
  fetchGrowthWeatherSeries(this: void, query: GrowthWeatherSeriesQuery): Promise<GrowthWeatherSeriesResult>
  fetchGrowthFloweringAnalysis(this: void, query: GrowthFloweringQuery): Promise<GrowthFloweringResult>
}

/** Query state preserves matching data when a retry fails; other keys never expose stale values. */
export interface GrowthAnalysisQueryState<T> {
  readonly data: T | undefined
  readonly loading: boolean
  readonly error: string
  readonly retry: () => void
}

function useCachedAnalysis<Q, T>(
  query: Q | null,
  generation: string,
  fetch: (query: Q) => Promise<T>,
): GrowthAnalysisQueryState<T> {
  const cache = useMemo(() => new Map<string, Promise<T>>(), [generation])
  const key = query === null ? '' : JSON.stringify(query)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ key: string; data?: T | undefined; loading: boolean; error: string }>({
    key: '', loading: false, error: '',
  })
  useEffect(() => {
    if (query === null) return
    let live = true
    setState(previous => ({
      key, data: previous.key === key ? previous.data : undefined, loading: true, error: '',
    }))
    let pending = cache.get(key)
    if (!pending) {
      pending = fetch(query)
      cache.set(key, pending)
    }
    void pending.then((data) => {
      if (live) setState({ key, data, loading: false, error: '' })
    }, (error: unknown) => {
      if (cache.get(key) === pending) cache.delete(key)
      if (live) setState(previous => ({ ...previous, loading: false, error: String(error) }))
    })
    return () => { live = false }
  }, [attempt, cache, fetch, key, query])
  const retry = useCallback(() => {
    cache.delete(key)
    setAttempt(value => value + 1)
  }, [cache, key])
  if (query === null || state.key !== key) {
    return { data: undefined, loading: query !== null, error: '', retry }
  }
  return { data: state.data, loading: state.loading, error: state.error, retry }
}

/**
 * Load separate weather and flowering projections; production-day changes do not change their baseline.
 * @param actions - Registered analysis operations.
 * @param weatherQuery - Weather target and visible date range, or null when not needed.
 * @param floweringQuery - Plot scope at a fixed baseline, or null outside flowering tasks.
 * @param generation - Baseline/year/monitor revision that invalidates cached and in-flight results.
 * @returns Independent loading, retry, error, and evidence states.
 */
export function useGrowthAnalysis(
  actions: GrowthAnalysisActions,
  weatherQuery: GrowthWeatherSeriesQuery | null,
  floweringQuery: GrowthFloweringQuery | null,
  generation: string,
): {
  readonly weather: GrowthAnalysisQueryState<GrowthWeatherSeriesResult>
  readonly flowering: GrowthAnalysisQueryState<GrowthFloweringResult>
} {
  const weather = useCachedAnalysis(weatherQuery, generation, actions.fetchGrowthWeatherSeries)
  const flowering = useCachedAnalysis(floweringQuery, generation, actions.fetchGrowthFloweringAnalysis)
  return { weather, flowering }
}
