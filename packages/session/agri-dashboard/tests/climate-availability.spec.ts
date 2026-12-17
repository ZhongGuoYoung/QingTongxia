/** Daily archive metadata is validated before it selects a comparison window. */
import { afterEach, expect, it, vi } from 'vitest'
import { fetchAgriClimateAvailability } from '../src/service-client.ts'

const payload = { station_id: 'S003', source_kind: 'mock', start_date: '2017-01-01', end_date: '2026-12-14' }
function respond(data: object) {
  const fetch = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({
    success: true, data, evidence: [], trace_id: 'climate-archive', error: null,
  }), { status: 200 }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

it('forwards station and authorization and retains archived date endpoints', async () => {
  const fetch = respond(payload)
  expect(await fetchAgriClimateAvailability('http://test', 1000, 'S003', 'test-token')).toEqual({
    stationId: 'S003', sourceKind: 'mock', start: '2017-01-01', end: '2026-12-14', traceId: 'climate-archive',
  })
  expect(fetch.mock.calls[0]?.[0]).toEqual(expect.stringContaining('climate-availability?station_id=S003'))
  expect(fetch.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: 'Bearer test-token' })
})

it.each([
  { station_id: 'S009' }, { start_date: '2027-01-01' }, { end_date: '2026-02-30' }, { start_date: null },
])('rejects mismatched or malformed archive metadata: %j', async (replacement) => {
  respond({ ...payload, ...replacement })
  await expect(fetchAgriClimateAvailability('http://test', 1000, 'S003')).rejects.toThrow('payload validation failed')
})

it('retains an explicitly empty archive instead of inventing current dates', async () => {
  respond({ ...payload, start_date: null, end_date: null })
  expect(await fetchAgriClimateAvailability('http://test', 1000, 'S003')).toMatchObject({ start: null, end: null })
})
