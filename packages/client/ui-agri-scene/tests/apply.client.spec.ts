/** @vitest-environment jsdom */
import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply, inject } from '../src/client/index.ts'
import {
  AGRI_BUSINESS_CONFIG_PANEL_ID, AGRI_DISASTER_ASSESS_PANEL_ID, AGRI_FARMING_GUIDE_PANEL_ID,
  AGRI_GROWTH_MONITOR_PANEL_ID, AGRI_PRODUCTS_PANEL_ID, AGRI_WORKBENCH_PANEL_ID,
  BUSINESS_CONFIG_KIND, BUSINESS_CONFIG_TAB_ID, DISASTER_ASSESS_TAB_ID,
  FARMING_GUIDE_TAB_ID, GROWTH_MONITOR_TAB_ID, KNOWLEDGE_SOURCE_KIND, KNOWLEDGE_SOURCE_TAB_ID,
  SCENE_KIND, SCENE_TAB_ID, SERVICE_PRODUCTS_TAB_ID, WEATHER_BOARD_KIND,
} from '../src/client/definition.tsx'
import type { ScenePanelInjected } from '../src/client/ScenePanel.tsx'
import type { SceneToolRowInjected } from '../src/client/ToolRow.tsx'
import type { UiActionsMeta } from '../src/client/ui-protocol.ts'

interface Recorded {
  name: string
  key?: string
  id?: string
  order?: number
  inject?: (sessionId: never) => unknown
}

async function boot(options: {
  readonly conversation?: (text: string) => Promise<void>
  readonly rightbarPosition?: 'right' | 'center' | 'main'
  readonly initialOpenTabs?: readonly { sessionId: string; tabId: string; kind: string; contentId: string }[]
} = {}) {
  const ctx = new Context()
  ctx.provide('uiConversation', { events: { register: vi.fn(() => () => {}) } } as never)
  const registered: Recorded[] = []
  const slots = {
    inject: vi.fn((_name: string, register: Parameters<SlotRegistry['inject']>[1]) => ctx.effect(register)),
    register: vi.fn((options: Recorded) => {
      registered.push(options)
      return () => { registered.splice(registered.indexOf(options), 1) }
    }),
  }
  const locale = {
    bind: vi.fn(() => (key: string, params?: Readonly<Record<string, string | number>>) => (
      params?.id === undefined ? key : `${key}:${String(params.id)}`
    )),
    register: vi.fn(() => () => {}),
  }
  const sidebarRightTabs = { register: vi.fn(() => () => {}) }
  const sidebarRight = {
    mounted: { getSnapshot: vi.fn(() => 'session-a'), subscribe: vi.fn(() => () => {}) },
    activeTab: { getSnapshot: vi.fn(() => undefined as { kind: string } | undefined), subscribe: vi.fn(() => () => {}) },
    openTabs: {
      getSnapshot: vi.fn(() => options.initialOpenTabs ?? [{ sessionId: 'session-a', tabId: 'scene-tab', kind: SCENE_KIND, contentId: 'scene://panel' }]),
      subscribe: vi.fn(() => () => {}),
    },
    active: vi.fn<() => { kind: string } | undefined>(() => undefined),
    isExpanded: vi.fn(() => false),
    openTab: vi.fn(),
    close: vi.fn(),
    toggleExpanded: vi.fn(),
  }
  const launchers = new Map<string, { onSelect: () => void; active?: { getSnapshot: () => boolean } }>()
  const uiSidebar = {
    registerLauncher: vi.fn((id: string, launcher: { onSelect: () => void; active?: { getSnapshot: () => boolean } }) => {
      launchers.set(id, launcher)
      return () => { launchers.delete(id) }
    }),
  }
  const layout = {
    selectPanel: vi.fn(),
    openAiDrawer: vi.fn(),
    closeAiDrawer: vi.fn(),
    rightbarPosition: { getSnapshot: vi.fn(() => options.rightbarPosition ?? 'right'), subscribe: vi.fn(() => () => {}) },
    panelInfo: { getSnapshot: vi.fn(() => ({ activePanelId: null as string | null })), subscribe: vi.fn(() => () => {}) },
  }
  ctx.provide('slots', slots as never)
  ctx.provide('locale', locale as never)
  ctx.provide('layout', layout as never)
  ctx.provide('uiSidebar', uiSidebar as never)
  ctx.provide('sidebarRightTabs', sidebarRightTabs as never)
  ctx.provide('sidebarRight', sidebarRight as never)
  const conversation = options.conversation === undefined ? undefined : { send: options.conversation }
  const scoped = { get: (name: string) => (name === 'conversation' ? conversation : undefined) }
  const projection = { getSnapshot: () => undefined, subscribe: () => () => {} }
  ctx.provide('sessions', { scope: () => scoped, binding: () => ({ session: { projections: { faceOf: () => projection } } }) } as never)
  ctx.provide('remote', { agriDashboard: {} } as never)
  ctx.provide('remote.agriDashboard', {} as never)
  const fiber = ctx.plugin({ inject: [...inject], apply })
  await fiber.await()
  const tool = registered.find(entry => entry.name === 'tool.call.toolview')
  if (tool?.inject === undefined) throw new Error('expected scene toolview registration')
  const tab = registered.find(entry => entry.name === 'sidebar.right.pane.tab')
  if (tab?.inject === undefined) throw new Error('expected scene tab body registration')
  return {
    ctx,
    fiber,
    registered,
    sidebarRight,
    layout,
    launchers,
    injected: tool.inject('session-a' as never) as SceneToolRowInjected & { titleKey: string },
    sceneInjected: tab.inject('session-a' as never) as ScenePanelInjected,
  }
}

function metaFor(actions: UiActionsMeta['ui_actions']): UiActionsMeta {
  return { type: 'ui_actions', message: 'demo', ui_actions: actions }
}

async function flush(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

afterEach(cleanup)

describe('ui-agri-scene apply', () => {
  it('keeps chart actions isolated between sessions', async () => {
    const { fiber, registered } = await boot()
    const tool = registered.find(entry => entry.name === 'tool.call.toolview')
    const tab = registered.find(entry => entry.name === 'sidebar.right.pane.tab')
    if (tool?.inject === undefined || tab?.inject === undefined) throw new Error('expected session-scoped registrations')
    const first = tool.inject('session-a' as never) as SceneToolRowInjected
    const firstPanel = tab.inject('session-a' as never) as ScenePanelInjected
    const secondPanel = tab.inject('session-b' as never) as ScenePanelInjected
    first.dispatchUiMeta(metaFor([{ type: 'panel.open', payload: {} }]))
    expect(firstPanel.controller.state.getSnapshot().activePanel).toBe('weather_chart')
    expect(secondPanel.controller.state.getSnapshot().activePanel).toBeNull()
    await fiber.dispose()
  })

  it('does not open a chart in a different session after a scheduled update', async () => {
    const { fiber, sidebarRight, injected } = await boot()
    injected.dispatchUiMeta(metaFor([{ type: 'panel.open', payload: {} }]))
    sidebarRight.mounted.getSnapshot.mockReturnValue('session-b')
    await flush()
    expect(sidebarRight.openTab).not.toHaveBeenCalled()
    await fiber.dispose()
  })
  it('declares sidebar services and registers six center-pane business modules above system panels', async () => {
    const { fiber, registered, layout, sidebarRight, launchers } = await boot()
    expect(inject).toEqual(['slots', 'locale', 'layout', 'uiSidebar', 'sidebarRightTabs', 'sidebarRight', 'sessions', 'remote', 'remote.agriDashboard', 'uiConversation'])
    expect(registered.map(entry => [entry.name, entry.key ?? entry.id])).toEqual([
      ['tool.call.toolview', 'control_agri_map'],
      ['tool.call.toolview', 'show_agricultural_overview'],
      ['tool.call.toolview', 'show_latest_station_weather'],
      ['tool.call.toolview', 'show_seed_base_stations'],
      ['tool.call.toolview', 'find_nearby_stations'],
      ['tool.call.toolview', 'show_station_data_status'],
      ['tool.call.toolview', 'compare_station_precipitation_totals'],
      ['tool.call.toolview', 'update_dashboard_state'],
      ['tool.call.toolview', 'undo_dashboard_change'],
      ['tool.call.toolview', 'open_dashboard_view'],
      ['tool.call.toolview', 'get_plot_details'],
      ['tool.call.toolview', 'get_growth_stage'],
      ['tool.call.toolview', 'get_growth_stage_topic'],
      ['tool.call.toolview', 'get_weather_forecast'],
      ['tool.call.toolview', 'get_station_observations'],
      ['tool.call.toolview', 'compare_station_observations'],
      ['tool.call.toolview', 'list_service_templates'],
      ['tool.call.toolview', 'get_product_detail'],
      ['tool.call.toolview', 'search_agrometeorological_knowledge'],
      ['tool.call.toolview', 'present_agri_analysis'],
      ['tool.call.toolview', 'generate_service_product_draft'],
      ['tool.call.toolview', 'get_product_status'],
      ['tool.call.toolview', 'propose_product_section_patch'],
      ['conversation.input.dock', 'agri-workbench-dock'],
      ['conversation.chat.turnTail', 'agri-analysis-results'],
      ['tool.call.toolview', 'evaluate_agri_risk'],
      ['tool.call.toolview', 'render_agri_thematic_map'],
      ['tool.call.toolview', 'search_agri_cases'],
      ['tool.call.toolview', 'get_agri_case'],
      ['tool.call.toolview', 'get_agri_case_source'],
      ['sidebar.right.pane.tab', SCENE_TAB_ID],
      ['sidebar.right.pane.tab.title', SCENE_TAB_ID],
      ['sidebar.right.pane.tab', KNOWLEDGE_SOURCE_TAB_ID],
      ['sidebar.right.pane.tab.title', KNOWLEDGE_SOURCE_TAB_ID],
      ['sidebar.right.pane.tab', GROWTH_MONITOR_TAB_ID],
      ['sidebar.right.pane.tab', DISASTER_ASSESS_TAB_ID],
      ['sidebar.right.pane.tab', FARMING_GUIDE_TAB_ID],
      ['sidebar.right.pane.tab', SERVICE_PRODUCTS_TAB_ID],
      ['sidebar.right.pane.tab', BUSINESS_CONFIG_TAB_ID],
      ['sidebar.right.pane.tab.title', GROWTH_MONITOR_TAB_ID],
      ['sidebar.right.pane.tab.title', DISASTER_ASSESS_TAB_ID],
      ['sidebar.right.pane.tab.title', FARMING_GUIDE_TAB_ID],
      ['sidebar.right.pane.tab.title', SERVICE_PRODUCTS_TAB_ID],
      ['sidebar.right.pane.tab.title', BUSINESS_CONFIG_TAB_ID],
      ['shell.header', undefined],
      ['sidebar.panellist', AGRI_WORKBENCH_PANEL_ID],
      ['sidebar.panellist', AGRI_GROWTH_MONITOR_PANEL_ID],
      ['sidebar.panellist', AGRI_DISASTER_ASSESS_PANEL_ID],
      ['sidebar.panellist', AGRI_FARMING_GUIDE_PANEL_ID],
      ['sidebar.panellist', AGRI_PRODUCTS_PANEL_ID],
      ['sidebar.panellist', AGRI_BUSINESS_CONFIG_PANEL_ID],
    ])
    const sidebarItems = registered.filter(entry => entry.name === 'sidebar.panellist')
    expect(sidebarItems.map(item => item.order)).toEqual([-60, -50, -40, -30, -20, -10])
    expect(WEATHER_BOARD_KIND).toBe(SCENE_KIND)

    // Clicking the weather board launcher opens the unified map+dashboard tab.
    launchers.get(AGRI_WORKBENCH_PANEL_ID)?.onSelect()
    expect(layout.selectPanel).toHaveBeenCalledWith(null)
    expect(sidebarRight.openTab).toHaveBeenCalledWith(SCENE_KIND)

    launchers.get(AGRI_BUSINESS_CONFIG_PANEL_ID)?.onSelect()
    expect(sidebarRight.openTab).toHaveBeenCalledWith(BUSINESS_CONFIG_KIND)

    await fiber.dispose()
  })

  it('opens the Scene tab when a ui_actions payload drives the scene', async () => {
    const { fiber, sidebarRight, injected } = await boot()
    await flush()
    expect(sidebarRight.openTab).not.toHaveBeenCalled()

    injected.dispatchUiMeta(metaFor([
      { type: 'scene.fly_to', payload: { stationId: 'P023', longitude: 105.95, latitude: 37.88, height: 5000 } },
    ]))
    expect(sidebarRight.openTab).not.toHaveBeenCalled()
    await flush()
    expect(sidebarRight.openTab).toHaveBeenCalledWith(SCENE_KIND)
    await fiber.dispose()
  })

  it('does not collapse the map sidebar when only the chart dock closes', async () => {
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

  it('closes the scene tab once for a conversational close action', async () => {
    const { fiber, sidebarRight, injected } = await boot()
    const close = metaFor([{ type: 'panel.close', payload: { panel: 'scene' } }])
    injected.dispatchUiMeta(close, 'close-1')
    injected.dispatchUiMeta(close, 'close-1')
    await flush()
    expect(sidebarRight.close).toHaveBeenCalledExactlyOnceWith('scene-tab')
    expect(sidebarRight.openTab).not.toHaveBeenCalled()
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
    expect(withChat.layout.openAiDrawer).toHaveBeenCalledOnce()
    await withChat.fiber.dispose()
  })

  it('auto-opens Module 1 in main mode when a mounted session has no business tab', async () => {
    const { fiber, sidebarRight, layout } = await boot({ rightbarPosition: 'main', initialOpenTabs: [] })
    await flush()
    expect(sidebarRight.openTab).toHaveBeenCalledWith(WEATHER_BOARD_KIND)
    expect(layout.openAiDrawer).not.toHaveBeenCalled()
    await fiber.dispose()
  })

  it('decorates inline KDOC citations and opens the knowledge source sidebar tab on click', async () => {
    const { ctx, fiber, sidebarRight } = await boot()
    const decorator = ctx.get('chatMarkdownInlineText')
    expect(decorator).toBeDefined()

    const rendered = decorator!.render('提高花粉活力与结实率（KDOC-1E2CE3ADFE76#c0）；安排现场调查。', 'session-a' as never)
    render(createElement('div', null, rendered))

    const button = screen.getByRole('button', { name: 'sourcePanel.openCitationTitle:KDOC-1E2CE3ADFE76#c0' })
    expect(button.textContent).toBe('KDOC-1E2CE3ADFE76#c0')
    fireEvent.click(button)
    expect(sidebarRight.openTab).toHaveBeenCalledWith(KNOWLEDGE_SOURCE_KIND, {
      params: {
        documentId: 'KDOC-1E2CE3ADFE76',
        chunkId: 'KDOC-1E2CE3ADFE76#c0',
      },
    })
    await fiber.dispose()
  })
})
