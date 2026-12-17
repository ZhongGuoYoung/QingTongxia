import { expect, it } from 'vitest'
import { ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import type {} from '@deepseek-ai/dsh-agent-default-model'
import { assembleContextFor } from '@deepseek-ai/dsh-agent'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { launchWebScaffold } from './scaffold.ts'

/** Heuristic budgets matching `@deepseek-ai/dsh-token-meter/estimate` (4 chars/token + framing). */
const BUDGETS = {
  default: { system: 1_550, tools: 13_200 },
  minimal: { system: 150, tools: 400 },
  standard: { system: 1_550, tools: 13_200 },
  ptc: { system: 14_200, tools: 1_300 },
  cordis: { system: 1_650, tools: 7_800 },
} as const

it('keeps each shipped preset prompt and tool catalog within budget', async () => {
  const scaffold = await launchWebScaffold({ deepSeekMissingCredential: true })
  try {
    const ctx = scaffold.ctx
    for (const preset of [undefined, 'minimal', 'standard', 'ptc', 'cordis'] as const) {
      const handle = await ctx.agents.create({
        sessionId: brandString<SessionId>(`prompt-budget-${preset ?? 'default'}`),
        setup: agentCtx => ctx.agentPresets.mount(agentCtx, preset).then(() => undefined),
      })
      try {
        const selection = ctx.agentDefaultModel.currentSelection()
        const signal = new AbortController().signal
        const toolStep = ToolStep.capture(ctx.tools, handle.agent)
        const assembly = await ctx.systemPrompt.assemble({
          ...assembleContextFor(handle.agent, signal),
          modelSelection: selection,
          toolStep,
        })
        const systemText = assembly.sections.map(section => section.text).filter(Boolean).join('\n\n')
        const systemTokens = systemText.length === 0 ? 0 : Math.ceil(systemText.length / 4) + 4
        const toolsTokens = Math.ceil(JSON.stringify(assembly.tools).length / 4) + 4
        const budget = BUDGETS[preset ?? 'default']
        expect(systemTokens, `${preset ?? 'default'} system tokens`).toBeLessThanOrEqual(budget.system)
        expect(toolsTokens, `${preset ?? 'default'} tool tokens`).toBeLessThanOrEqual(budget.tools)
      } finally {
        await handle.dispose()
      }
    }
  } finally {
    await scaffold.close()
  }
}, 180_000)