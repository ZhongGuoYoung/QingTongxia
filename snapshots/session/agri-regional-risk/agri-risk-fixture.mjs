/** Replay captured business API responses without the local weather database. */
import { readFile } from 'node:fs/promises'

export const name = 'agri-risk-fixture'

/** Install captured responses on the test process fetch implementation. */
export async function apply(ctx) {
  const fixture = JSON.parse(await readFile(new URL('./business-responses.json', import.meta.url), 'utf8'))
  ctx.effect(() => {
    const fetchOriginal = globalThis.fetch
    const fetchFixture = (input, init) => {
      const url = input instanceof Request ? new URL(input.url) : new URL(input)
      if (url.origin !== 'http://127.0.0.1:9000') return fetchOriginal(input, init)
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
      const value = url.pathname === '/api/v1/plots' ? fixture.plots
        : url.pathname === '/api/v1/risks/evaluate' ? fixture.assessments[body.plot_id]
        : url.pathname === '/api/v1/maps/render'
          && JSON.stringify(body.assessment_ids) === JSON.stringify(fixture.map.data.assessment_ids) ? fixture.map
        : undefined
      if (value === undefined) throw new Error(`Unexpected agriculture fixture request: ${url.pathname}`)
      return Promise.resolve(Response.json(value))
    }
    globalThis.fetch = fetchFixture
    return () => { globalThis.fetch = fetchOriginal }
  })
}
