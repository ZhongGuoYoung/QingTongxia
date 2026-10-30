import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it, vi } from 'vitest'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply, inject } from '../src/client/index.ts'
import { SCENE_KIND, SCENE_TAB_ID } from '../src/client/definition.tsx'
import type { ScenePanelInjected } from '../src/client/ScenePanel.tsx'
import type { SceneToolRowInjected } from '../src/client/ToolRow.tsx'
import type { UiActionsMeta } from '../src/client/ui-protocol.ts'

interface Recorded {
  name: string
  key?: string
  inject?: () => unknown
}

async function boot(options: { readonly conversation?: (text: string) => Promise<void> } = {}) {
  const ctx = new Context()
  const registered: Recorded[] = []
  const slots = {
    inject: vi.fn((_name: string, register: Parameters<SlotRegistry['inject']>[1]) => ctx.effect(register)),
    register: vi.fn((options: Recorded) => {
      registered.push(options)
      return () => { registered.splice(registered.indexOf(options), 1) }
    }),
  }
  const locale = {
    bind: vi.fn(() => (key: string) => key),
    register: vi.fn(() => () => {}),
  }
  const sidebarRightTabs = { register: vi.fn(() => () => {}) }
  const sidebarRight = {
    active: vi.fn<() => { kind: string } | undefined>(() => undefined),
    isExpanded: vi.fn(() => false),
    openTab: vi.fn(),
    toggleExpanded: vi.fn(),
  }
  ctx.provide('slots', slots as never)
  ctx.provide('locale', locale as never)
  ctx.provide('sidebarRightTabs', sidebarRightTabs as never)
  ctx.provide('sidebarRight', sidebarRight as never)
  if (options.conversation !== undefined) {
    const conversation = { send: options.conversation }
    const scoped = { get: (name: string) => (name === 'conversation' ? conversation : undefined) }
    ctx.provide('sessions', { scope: () => scoped } as never)
  }
  const fiber = ctx.plugin({ inject: [...inject], apply })
  await fiber.await()
  const tool = registered.find(entry => entry.name === 'tool.call.toolview')
  if (tool?.inject === undefined) throw new Error('expected scene toolview registration')
  const tab = registered.find(entry => entry.name === 'sidebar.right.pane.tab')
  if (tab?.inject === undefined) throw new Error('expected scene tab body registration')
  return {
    fiber,
    registered,
    sidebarRight,
    injected: tool.inject() as SceneToolRowInjected & { titleKey: string },
    sceneInjected: tab.inject() as ScenePanelInjected,
  }
}

function metaFor(actions: UiActionsMeta['ui_actions']): UiActionsMeta {
  return { type: 'ui_actions', message: 'demo', ui_actions: actions }
}

async function flush(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

describe('ui-agri-scene apply', () => {
  it('declares sidebar services and registers both toolviews plus the tab', async () => {
    const { fiber, registered } = await boot()
    expect(inject).toEqual(['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'])
    expect(registered.map(entry => [entry.name, entry.key])).toEqual([
      ['tool.call.toolview', 'scene_control'],
      ['tool.call.toolview', 'weather_query'],
      ['tool.call.toolview', 'show_agricultural_overview'],
      ['tool.call.toolview', 'get_plot_details'],
      ['tool.call.toolview', 'get_growth_stage'],
      ['tool.call.toolview', 'get_weather_forecast'],
      ['tool.call.toolview', 'assess_heat_risk'],
      ['tool.call.toolview', 'generate_weather_service_report'],
      ['tool.call.toolview', 'search_agrometeorological_knowledge'],
      ['sidebar.right.pane.tab', SCENE_TAB_ID],
      ['sidebar.right.pane.tab.title', SCENE_TAB_ID],
    ])
    await fiber.dispose()
  })

  it('opens the Scene tab when a ui_actions payload drives the scene', async () => {
    const { fiber, sidebarRight, injected } = await boot()
    await flush()
    expect(sidebarRight.openTab).toHaveBeenCalledWith(SCENE_KIND)
    sidebarRight.openTab.mockClear()

    injected.dispatchUiMeta(metaFor([
      { type: 'scene.fly_to', payload: { stationId: 'P023', longitude: 105.95, latitude: 37.88, height: 5000 } },
    ]))
    expect(sidebarRight.openTab).not.toHaveBeenCalled()
    await flush()
    expect(sidebarRight.openTab).toHaveBeenCalledWith(SCENE_KIND)
    await fiber.dispose()
  })

  it('does not collapse the 3D sidebar when only the chart dock closes', async () => {
    const { fiber, sidebarRight, injected } = await boot()
    injected.dispatchUiMeta(metaFor([{ type: 'panel.open', payload: { panel: 'weather_chart' } }]))
    await flush()
    sidebarRight.active.mockReturnValue({ kind: SCENE_KIND })
    sidebarRight.isExpanded.mockReturnValue(true)
    injected.dispatchUiMeta(metaFor([{ type: 'panel.close', payload: { panel: 'weather_chart' } }]))
    await flush()
    expect(sidebarRight.toggleExpanded).not.toHaveBeenCalled()
    await fiber.dispose()
  })

  it('offers the analyze gesture only when the session has a conversation service', async () => {
    const withoutChat = await boot()
    expect(withoutChat.sceneInjected.controller).toBeDefined()
    expect(withoutChat.sceneInjected.sendPrompt).toBeUndefined()
    await withoutChat.fiber.dispose()

    const send = vi.fn(() => Promise.resolve())
    const withChat = await boot({ conversation: send })
    await withChat.sceneInjected.sendPrompt?.('分析 P023。')
    expect(send).toHaveBeenCalledWith('分析 P023。')
    await withChat.fiber.dispose()
  })
})
