// @vitest-environment jsdom
import { expect, it, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { SessionId } from '@deepseek-ai/dsh-session'
import { Context } from '@deepseek-ai/cordis'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { createLiveSession } from '@deepseek-ai/dsh-agent-loop-testkit'
import { onTestFinished } from 'vitest'
import { createToolResultMessage, ToolCallId } from '@deepseek-ai/dsh-llm'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import {
  ConversationNodeAssembler,
  type ConversationNodeDefinition, type ConversationViewDefinition,
} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-tool-registry-ptc/client'
import type { SessionLiveEventEntry } from '@deepseek-ai/dsh-api-session-controller/client'
import { chatViewDefinition } from '../../ui-chat/src/client/conversation-nodes/chat-snapshot-builder.ts'
import type { ChatSnapshot } from '../../ui-chat/src/client/contract/snapshot.ts'
import { agriResultsDefinition } from '../src/client/turn-results.ts'
import { AnalysisResultsTail } from '../src/client/AnalysisResultsTail.tsx'
import { zh } from '../src/client/locales.ts'

vi.mock('../src/client/weather/use-echarts.ts', () => ({ useEcharts: () => ({ current: null }) }))
class Definitions {
  entries(): readonly ConversationNodeDefinition[] { return [agriResultsDefinition] }
  fallbackEntry(): ConversationNodeDefinition | undefined { return undefined }
}
class Views {
  entries(): readonly ConversationViewDefinition[] { return [chatViewDefinition] }
}
afterEach(cleanup)

async function liveSession(id: string) {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SessionStore)
  return createLiveSession(ctx, { id: SessionId(id) })
}

function analysisMeta(title: string, summary = '保留缺测') {
  return {
    type: 'ui_actions',
    message: `已交付分析「${title}」`,
    ui_actions: [],
    datasets: {
      'analysis:result': {
        title,
        summary,
        chart_kind: 'table',
        columns: [{ key: 'station', label: '站点' }, { key: 'minimum', label: '最低温℃' }],
        rows: [{ station: '青铜峡', minimum: -3.5 }],
        y_keys: [],
        source_notes: [],
      },
    },
  }
}

function makeRenderProps(snapshot: ChatSnapshot, turnNumber: number, dispatchUiMeta = vi.fn()) {
  const turn = snapshot.timeline.turns.get(turnNumber)
  return {
    turn,
    t: (key: keyof typeof zh) => zh[key],
    dispatchUiMeta,
    useAgriResults: (key: string) => snapshot.nodes.turnDataSource(Number(key), 'agri-result').getSnapshot(),
  } as Parameters<typeof AnalysisResultsTail>[0]
}

it('reconstructs a completed analysis delivery after replacing the entire client history', async () => {
  const session = await liveSession('refresh-delivery')
  const start = session.append('turn/start', { turn: 1 })
  const result = session.append('tool/result', {
    turn: 1, step: 1, message: createToolResultMessage({ callId: ToolCallId('chart-1'), content: [], isError: false }),
    meta: analysisMeta('最低气温对比'),
  }, { surfaceOp: 'append' })
  const end = session.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  const entries: SessionLiveEventEntry[] = [
    { type: 'event', event: start }, { type: 'event', event: result }, { type: 'event', event: end },
  ]
  const assembler = new ConversationNodeAssembler(new Definitions(), new Views())
  assembler.replaceWindow(entries, false)
  assembler.activateTarget('chat')
  const before = assembler.snapshot('chat') as ChatSnapshot
  expect(before.nodes.turnDataSource(1, 'agri-result').getSnapshot()).toHaveLength(1)
  assembler.replaceWindow([], false)
  assembler.replaceWindow(entries, false)
  const after = assembler.snapshot('chat') as ChatSnapshot
  expect(after.nodes.turnDataSource(1, 'agri-result').getSnapshot()).toHaveLength(1)
  const dispatchUiMeta = vi.fn()
  render(<AnalysisResultsTail {...makeRenderProps(after, 1, dispatchUiMeta)} />)
  expect(screen.getByText('最低气温对比')).toBeTruthy()
  expect(screen.getByText('-3.5')).toBeTruthy()
  expect(dispatchUiMeta).not.toHaveBeenCalled()
})

it('reconstructs PTC present_agri_analysis deliveries alongside folded run_agri_analysis steps', async () => {
  const session = await liveSession('ptc-delivery')
  const ptcEvent = (
    name: string,
    subCallId: string,
    options: { readonly isError?: boolean; readonly meta?: Record<string, JsonValue> } = {},
  ): SessionLiveEventEntry => ({
    type: 'event',
    event: session.append('tool/ptc-dispatch', {
      rootCallId: ToolCallId('ptc-root'),
      parentCallId: ToolCallId('ptc-root'),
      subCallId: ToolCallId(subCallId),
      name,
      arguments: {},
      isError: options.isError ?? false,
      content: [],
      ...(options.meta === undefined ? {} : { meta: options.meta }),
    }),
  })

  const tStart = session.append('turn/start', { turn: 2 })
  const sStart = session.append('step/start', { turn: 2, step: 1 })
  const obs = ptcEvent('read_observations', 'ptc-root:ptc:1', { meta: { source: 'obs' } })
  const failedPtc = ptcEvent('present_agri_analysis', 'ptc-root:ptc:2', { isError: true, meta: analysisMeta('失败图表不应展示') })
  const ptc1 = ptcEvent('present_agri_analysis', 'ptc-root:ptc:3', { meta: analysisMeta('青铜峡气温实况') })
  const ptc2 = ptcEvent('present_agri_analysis', 'ptc-root:ptc:4', { meta: analysisMeta('P023气温预报') })
  const direct = session.append('tool/result', {
    turn: 2,
    step: 1,
    message: createToolResultMessage({ callId: ToolCallId('direct-1'), content: [], isError: false }),
    meta: analysisMeta('顶层直出分析'),
  }, { surfaceOp: 'append' })
  const outerResult = session.append('tool/result', {
    turn: 2,
    step: 1,
    message: createToolResultMessage({ callId: ToolCallId('ptc-root'), content: [{ type: 'text', text: 'done' }], isError: false }),
  }, { surfaceOp: 'append' })
  const tEnd = session.append('turn/end', { turn: 2, reason: { kind: 'completed' } })

  const entries: SessionLiveEventEntry[] = [
    { type: 'event', event: tStart },
    { type: 'event', event: sStart },
    obs,
    failedPtc,
    ptc1,
    ptc2,
    { type: 'event', event: direct },
    { type: 'event', event: outerResult },
    { type: 'event', event: tEnd },
  ]

  const assembler = new ConversationNodeAssembler(new Definitions(), new Views())
  assembler.replaceWindow(entries, false)
  assembler.activateTarget('chat')
  const snap = assembler.snapshot('chat') as ChatSnapshot
  const items = snap.nodes.turnDataSource(2, 'agri-result').getSnapshot()
  expect(items.map(item => item.callId)).toEqual(['ptc-root:ptc:3', 'ptc-root:ptc:4', 'direct-1'])

  render(<AnalysisResultsTail {...makeRenderProps(snap, 2)} />)
  expect(screen.queryByText('失败图表不应展示')).toBeNull()
  expect(screen.getByText('青铜峡气温实况')).toBeTruthy()
  expect(screen.getByText('P023气温预报')).toBeTruthy()
  expect(screen.getByText('顶层直出分析')).toBeTruthy()
})
