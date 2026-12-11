/** Deterministic retrieval responses through the real rag_search HTTP client and Native renderer. */
import { readFile } from 'node:fs/promises'
import * as RagSearch from '@deepseek-ai/dsh-experimental-tool-rag-search'
import { applyLoopbackServerEffect } from '../loopback-fixture-server.mjs'

/** Cordis plugin name. */
export const name = 'rag-parent-context-fixture'

/** Registry used by the production retrieval Tool. */
export const inject = ['tools']

/**
 * Mount the retrieval Tool against an ephemeral local service owned by this fiber.
 * @param ctx - Cordis context that owns the Tool and HTTP listener.
 */
export async function apply(ctx) {
  const body = await readFile(new URL('./retrieval-response.json', import.meta.url), 'utf8')
  let baseUrl
  await applyLoopbackServerEffect(ctx, {
    label: name,
    requestListener: (request, response) => {
      request.resume()
      if (request.method !== 'POST' || request.url !== '/v1/retrieve') {
        response.writeHead(404).end()
        return
      }
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
      response.end(body)
    },
    onListening: (address) => { baseUrl = `http://127.0.0.1:${address.port}` },
    onCleanup: () => {},
  })
  await ctx.plugin(RagSearch, { baseUrl })
}
