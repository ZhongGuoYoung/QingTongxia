/**
 * Agri-scene plugin, browser half: registers tool rows for scene-aware
 * agricultural tools, a right-Sidebar Scene panel that owns Cesium, and the
 * bottom-docked ECharts panel. Rows read each settled call's `meta`, confirm
 * the ui_actions envelope, and hand it to one dispatcher. The tool packages
 * never reach Cesium, ECharts, or the DOM — actions arrive through the session
 * log's presentation metadata.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-tool/client'
import { SceneStore } from './scene-store.ts'
import { ToolRow } from './ToolRow.tsx'
import { ScenePanel, type ScenePanelInjected } from './ScenePanel.tsx'
import { SceneTitle } from './SceneTitle.tsx'
import { SCENE_KIND, SCENE_TAB_ID, sceneTabDefinition } from './definition.tsx'
import { en, NS, zh, type SceneKey } from './locales.ts'
import type { UiActionsMeta } from './ui-protocol.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Scene tool row and panel copy. */
    scene: SceneKey
  }
}

/**
 * Required services: the slot registry (toolview + sidebar seats), the locale
 * registry, and the right-Sidebar tab type registry.
 */
export const inject = ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight']

/**
 * Client plugin body: register dictionaries, the workspace store, keyed
 * toolviews for scene-aware tools, and the sidebar tab type + body + title.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-agri-scene: dictionaries')

  const store = new SceneStore()
  ctx.effect(() => () => { store.dispose() }, 'ui-agri-scene: store')

  let disposed = false
  let scheduled = false
  let pendingOpen = false
  const scheduleOpen = (): void => {
    pendingOpen = true
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      const next = pendingOpen
      pendingOpen = false
      if (disposed || !next) return
      ctx.sidebarRight.openTab(SCENE_KIND)
    })
  }

  const drivesScene = (meta: UiActionsMeta): boolean =>
    meta.ui_actions.some(action =>
      action.type === 'scene.fly_to'
      || action.type === 'scene.render_stations'
      || action.type === 'scene.render_geojson'
      || action.type === 'scene.highlight'
      || action.type === 'report.render'
      || action.type === 'panel.open')

  const dispatchUiMeta = (meta: UiActionsMeta): void => {
    store.dispatch(meta)
    if (drivesScene(meta)) scheduleOpen()
  }
  ctx.effect(() => {
    return () => {
      disposed = true
      pendingOpen = false
    }
  }, 'ui-agri-scene: sidebar visibility scheduler')

  type SceneToolName =
    | 'scene_control'
    | 'weather_query'
    | 'show_agricultural_overview'
    | 'get_plot_details'
    | 'get_growth_stage'
    | 'get_weather_forecast'
    | 'assess_heat_risk'
    | 'generate_weather_service_report'
    | 'search_agrometeorological_knowledge'

  // Keyed toolviews replace generic cards and dispatch persisted presentation metadata.
  const registerToolview = (key: SceneToolName, titleKey: 'row.title' | 'row.weatherTitle'): void => {
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
      {
        name: 'tool.call.toolview',
        key,
        locale: NS,
        inject: () => ({ dispatchUiMeta, titleKey }),
      },
      ToolRow,
    ))
  }
  registerToolview('scene_control', 'row.title')
  registerToolview('weather_query', 'row.weatherTitle')
  registerToolview('show_agricultural_overview', 'row.title')
  registerToolview('get_plot_details', 'row.title')
  registerToolview('get_growth_stage', 'row.weatherTitle')
  registerToolview('get_weather_forecast', 'row.weatherTitle')
  registerToolview('assess_heat_risk', 'row.weatherTitle')
  registerToolview('generate_weather_service_report', 'row.weatherTitle')
  registerToolview('search_agrometeorological_knowledge', 'row.weatherTitle')

  // Sidebar Scene panel: tab type, body, and chip title.
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.sidebarRightTabs.register(sceneTabDefinition(t)), 'ui-agri-scene: tab type')

  /**
   * The tab body's business face. The conversation service is resolved
   * optionally rather than declared as a plugin dependency: without a chat
   * surface there is still a scene to show, just no analyze button.
   * @param sessionId - the session owning this tab, supplied by the session-scoped seat.
   * @returns the injected face for the panel.
   */
  const scenePanelInject = (sessionId: SessionId): ScenePanelInjected => {
    const scoped = ctx.get('sessions', false)?.scope(sessionId)
    const conversation = scoped?.get('conversation', false)
    if (conversation === undefined) return { controller: store }
    return { controller: store, sendPrompt: text => conversation.send(text) }
  }

  ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: SCENE_TAB_ID, locale: NS, inject: scenePanelInject },
    ScenePanel,
  ))
  ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: SCENE_TAB_ID },
    SceneTitle,
  ))

  scheduleOpen()
}
