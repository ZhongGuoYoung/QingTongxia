import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolExecutor from '@deepseek-ai/dsh-tool-registry-native'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import ToolRuntime from '@deepseek-ai/dsh-tools'

import * as toolAgriService from '../src/index.ts'

const signal = new AbortController().signal

function productEnvelope(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: {
      product_id: 'PRD-TEST-001',
      template_id: 'TPL-AGRI-REPORT',
      template_version: 'v1.0',
      product_type: 'agri_report',
      audience: 'meteorology',
      source_product_id: null,
      bundle_group_id: 'PRD-TEST-001',
      title: '青铜峡高温专报',
      status: 'draft',
      current_version_no: 2,
      lock_version: 3,
      content_sha256: 'sha256-abc',
      map_artifact_ids: ['MAP-001'],
      current_version: {
        version_no: 2,
        edited_content: {
          sections: [
            { section_code: 'sec_01', title: '实况与预报', body: '未来72小时午后气温将超过35℃。' },
            { section_code: 'sec_02', title: '田间防御建议', body: '建议开展灌溉降温。' },
          ],
        },
        fact_snapshot: { source_plot_ids: ['P023'] },
        knowledge_citations: [{ document_id: 'KDOC-1', chunk_id: 'KDOC-1#c0', title: '花期防御规程' }],
      },
      ...overrides,
    },
    evidence: [],
    ui_actions: [],
    trace_id: 'trace-prod-1',
    error: null,
  }
}

async function setup(recordProposal = vi.fn()): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeToolExecutor)
  ctx.provide('agriDashboard', {
    presentFromModel: () => {},
    updateFromModel: () => {},
    recordProposalFromModel: recordProposal,
    businessAuthorization: () => 'Bearer test-operator',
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

describe('product collaboration agent tools (M2)', () => {
  it('reads product metadata and a specific section on demand via get_product_detail', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(productEnvelope()), { status: 200 })))
    const ctx = await setup()
    const res = await callTool(ctx, 'get_product_detail', { product_id: 'PRD-TEST-001', section_code: 'sec_02' })
    expect(res.isError).toBe(false)
    const text = res.content.map(c => (c.type === 'text' ? c.text : '')).join('\n')
    expect(text).toContain('lock_version=3')
    expect(text).toContain('local_digest=')
    expect(text).toContain('建议开展灌溉降温。')
  })

  it('proposes a version-bound patch when lock_version matches and passes through base_local_digest', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify(productEnvelope()), { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const res = await callTool(ctx, 'propose_product_section_patch', {
      product_id: 'PRD-TEST-001',
      section_code: 'sec_02',
      base_lock_version: 3,
      base_local_digest: '0123456789abcdef',
      proposed_body: '明早8点前小水补墒降温，避开午间高温时段田间作业。',
      summary: '改写为种植户可执行口吻并补充作业时间窗口',
      evidence_refs: ['KDOC-1#c0'],
    })
    expect(res.isError).toBe(false)
    // Tool must only GET to verify; never PATCH/POST to mutate DB.
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect((fetcher.mock.calls[0]?.[1] as RequestInit | undefined)?.method ?? 'GET').toBe('GET')
    expect(res.meta).toMatchObject({
      type: 'ui_actions',
      ui_actions: [
        {
          type: 'workbench.propose_patch',
          payload: {
            product_id: 'PRD-TEST-001',
            section_code: 'sec_02',
            base_lock_version: 3,
            base_local_digest: '0123456789abcdef',
          },
        },
        {
          type: 'workbench.navigate',
          payload: { module: 'products', subTab: 'review', intent: 'hint' },
        },
      ],
      datasets: {
        'product:patch_proposal': {
          product_id: 'PRD-TEST-001',
          section_code: 'sec_02',
          base_lock_version: 3,
          base_local_digest: '0123456789abcdef',
        },
      },
    })
  })

  it('rejects propose_product_section_patch when base_local_digest is missing or blank', async () => {
    const fetcher = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify(productEnvelope()), { status: 200 }))
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const missingRes = await callTool(ctx, 'propose_product_section_patch', {
      product_id: 'PRD-TEST-001',
      section_code: 'sec_02',
      base_lock_version: 3,
      proposed_body: '缺少摘要不应放行',
      summary: '验证必填摘要',
    })
    expect(missingRes.isError).toBe(true)

    const blankRes = await callTool(ctx, 'propose_product_section_patch', {
      product_id: 'PRD-TEST-001',
      section_code: 'sec_02',
      base_lock_version: 3,
      base_local_digest: '   ',
      proposed_body: '空白摘要不应放行',
      summary: '验证非空摘要',
    })
    expect(blankRes.isError).toBe(true)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('rejects propose_product_section_patch when server lock_version has moved ahead', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(productEnvelope({ lock_version: 5 })), { status: 200 })))
    const ctx = await setup()
    const res = await callTool(ctx, 'propose_product_section_patch', {
      product_id: 'PRD-TEST-001',
      section_code: 'sec_02',
      base_lock_version: 3,
      base_local_digest: '0123456789abcdef',
      proposed_body: '过期建议正文',
      summary: '测试过期版本拦截',
    })
    expect(res.isError).toBe(true)
    const text = res.content.map(c => (c.type === 'text' ? c.text : '')).join('\n')
    expect(text).toContain('lock_version=5')
    expect(text).toContain('get_product_detail')
  })

  it('rejects propose_product_section_patch for submitted/approved/published products', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(productEnvelope({ status: 'approved' })), { status: 200 })))
    const ctx = await setup()
    const res = await callTool(ctx, 'propose_product_section_patch', {
      product_id: 'PRD-TEST-001',
      section_code: 'sec_02',
      base_lock_version: 3,
      base_local_digest: '0123456789abcdef',
      proposed_body: '已签发不可修改',
      summary: '测试非编辑状态拦截',
    })
    expect(res.isError).toBe(true)
    const text = res.content.map(c => (c.type === 'text' ? c.text : '')).join('\n')
    expect(text).toContain('approved')
  })

  it('passes audience and source_product_id in generate_service_product_draft and emits resource.invalidate', async () => {
    const fetcher = vi.fn(async (_input: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}'))
      return new Response(JSON.stringify(productEnvelope({
        product_id: 'PRD-DERIVED-002',
        audience: body.audience,
        source_product_id: body.source_product_id,
        bundle_group_id: body.source_product_id,
      })), { status: 200 })
    })
    vi.stubGlobal('fetch', fetcher)
    const ctx = await setup()
    const res = await callTool(ctx, 'generate_service_product_draft', {
      template_id: 'TPL-AGRI-REPORT',
      audience: 'grower',
      source_product_id: 'PRD-TEST-001',
      variables: { plot_name: '叶盛基地' },
    })
    expect(res.isError).toBe(false)
    const sentBody = JSON.parse(String((fetcher.mock.calls[0]?.[1] as RequestInit).body))
    expect(sentBody.audience).toBe('grower')
    expect(sentBody.source_product_id).toBe('PRD-TEST-001')
    expect(res.meta).toMatchObject({
      ui_actions: [
        { type: 'resource.invalidate', payload: { resources: ['products'], targetId: 'PRD-DERIVED-002' } },
        { type: 'workbench.navigate', payload: { module: 'products', subTab: 'review', params: { productId: 'PRD-DERIVED-002' }, intent: 'hint' } },
      ],
    })
  })
})
