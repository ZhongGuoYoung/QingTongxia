/** Restore agricultural result cards alongside completed replies from recorded metadata. */
import type { ConversationNodeDefinition } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ChatNode, ToolResultNode } from '@deepseek-ai/dsh-client-ui-chat/client'
import { PartialArguments } from '@deepseek-ai/dsh-util-values'
import { isAppendSurfaceEvent } from '@deepseek-ai/dsh-session/surface'
import { isUiActionsMeta, type UiActionsMeta } from './ui-protocol.ts'

type ConversationEvent = Parameters<ConversationNodeDefinition['match']>[0]

/** One analysis result retained for its completed-turn delivery. */
export interface AgriTurnResult {
  readonly callId: string
  readonly block: ToolResultNode
}

declare module '@deepseek-ai/dsh-client-ui-chat/client' {
  interface ChatNodeDataMap {
    /** Recorded agricultural result cards displayed outside folded execution steps. */
    'agri-result': AgriTurnResult
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasAgriResultDataset(meta: UiActionsMeta): boolean {
  const datasets = meta.datasets
  if (datasets === undefined) return false
  return datasets['analysis:result'] !== undefined
    || datasets['map:artifact'] !== undefined
    || datasets['risk:evaluation'] !== undefined
    || datasets['product:draft'] !== undefined
    || datasets['product:status'] !== undefined
    || datasets['product:patch_proposal'] !== undefined
}

function inferAgriToolName(meta: UiActionsMeta): string {
  const datasets = meta.datasets
  if (datasets?.['analysis:result'] !== undefined) return 'present_agri_analysis'
  if (datasets?.['map:artifact'] !== undefined) return 'render_agri_thematic_map'
  if (datasets?.['risk:evaluation'] !== undefined) return 'evaluate_agri_risk'
  if (datasets?.['product:draft'] !== undefined) return 'generate_service_product_draft'
  if (datasets?.['product:patch_proposal'] !== undefined) return 'propose_product_section_patch'
  return 'get_product_status'
}

function extractPtcAgriResult(event: {
  readonly type: string
  readonly seq: number
  readonly time: number
  readonly data: unknown
}): AgriTurnResult | null {
  if (event.type !== 'tool/ptc-dispatch') return null
  if (!isRecord(event.data) || event.data.isError === true) return null
  const callId = event.data.subCallId
  if (typeof callId !== 'string' || callId === '') return null
  if (!isUiActionsMeta(event.data.meta) || !hasAgriResultDataset(event.data.meta)) return null
  const meta = event.data.meta
  const name = typeof event.data.name === 'string' && event.data.name !== ''
    ? event.data.name
    : inferAgriToolName(meta)
  const content = Array.isArray(event.data.content)
    ? event.data.content as ToolResultNode['content']
    : []
  const parentCallId = typeof event.data.parentCallId === 'string' && event.data.parentCallId !== ''
    ? event.data.parentCallId
    : undefined
  const block: ToolResultNode = {
    kind: 'tool-result',
    seq: event.seq,
    time: event.time,
    callId,
    ...(parentCallId === undefined ? {} : { parentCallId }),
    name,
    args: PartialArguments.EMPTY,
    call: { name, argsRaw: '{}' },
    callTime: null,
    content,
    isError: false,
    meta,
    subCalls: [],
  }
  return { callId, block }
}

function extractAgriResult(event: ConversationEvent): AgriTurnResult | null {
  if (event.type === 'tool/result' && isAppendSurfaceEvent(event)) {
    if (event.data.message.isError) return null
    const meta = event.data.meta
    if (!isUiActionsMeta(meta) || !hasAgriResultDataset(meta)) return null
    const callId = String(event.data.message.source.callId)
    const name = inferAgriToolName(meta)
    const block: ToolResultNode = {
      kind: 'tool-result',
      seq: event.seq,
      time: event.time,
      callId,
      name,
      args: PartialArguments.EMPTY,
      call: { name, argsRaw: '{}' },
      callTime: null,
      content: event.data.message.content,
      isError: false,
      meta,
      subCalls: [],
    }
    return { callId, block }
  }
  return extractPtcAgriResult(event)
}

/** Fold saved top-level and PTC agricultural tool results without repeating any business requests. */
export const agriResultsDefinition: ConversationNodeDefinition<AgriTurnResult> = {
  kind: 'agri-result',
  target: 'chat',
  match: (event) => {
    const result = extractAgriResult(event)
    return result === null ? null : { id: result.callId, role: 'start' }
  },
  start: (_context, match) => {
    const result = extractAgriResult(match.event)
    if (result === null) throw new Error('agri-result start requires a settled agricultural tool result')
    return result
  },
  update: context => context.state,
  buildViewNode: (context) => {
    const start = context.start ?? context.matches[0]
    const data = context.state ?? (start === undefined ? null : extractAgriResult(start.event))
    if (data === null || start === undefined) return null
    return {
      key: context.key,
      kind: 'agri-result',
      id: context.id,
      target: 'chat',
      anchorSeq: start.event.seq,
      location: start.location,
      visibility: 'hidden',
      data,
    } satisfies ChatNode<'agri-result'>
  },
}
