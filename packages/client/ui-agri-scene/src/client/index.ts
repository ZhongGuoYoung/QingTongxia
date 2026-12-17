/**
 * Agri-scene plugin, browser half: registers tool rows for scene-aware
 * agricultural tools, a right-Sidebar Scene panel that owns Leaflet, and the
 * bottom-docked ECharts panel. Rows read each settled call's `meta`, confirm
 * the ui_actions envelope, and hand it to one dispatcher. The tool packages
 * never reach Leaflet, ECharts, or the DOM — actions arrive through the session
 * log's presentation metadata.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {
  AgriAudience,
  AgriDashboardProjection,
  AgriModuleId,
  AgriWorkbenchProjection,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { RemoteResult } from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { ChatMarkdownInlineText } from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-tool/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { SceneStore } from './scene-store.ts'
import { ToolRow } from './ToolRow.tsx'
import { AnalysisToolCard } from './AnalysisToolCard.tsx'
import { AnalysisResultsTail } from './AnalysisResultsTail.tsx'
import { agriResultsDefinition } from './turn-results.ts'
import { ServiceProductToolCard } from './ServiceProductToolCard.tsx'
import {
  ProductPatchProposalCard,
  type ProductPatchProposalCardInjected,
} from './ProductPatchProposalCard.tsx'
import { WorkbenchInputDock, type WorkbenchInputDockInjected } from './WorkbenchInputDock.tsx'
import {
  AgriEntityRefRegistry,
  WorkbenchSessionBridge,
  buildSubmitSnapshotFromFocus,
  computeTextDigest,
  createAgriEntityTriggerSource,
  extractPatchProposal,
  focusCandidateKey,
  focusToPinnedContext,
  serializeAgriEntitySnapshot,
  snapshotToPinnedContext,
  type ActivePageFocus,
  type AgriEntitySnapshot,
} from './workbench-bridge.ts'
import { CaseToolRow } from './CaseToolRow.tsx'
import { RiskMapToolCard, type RiskMapToolCardInjected } from './RiskMapToolCard.tsx'
import { SceneTitle } from './SceneTitle.tsx'
import { ShellHeaderBar } from './ShellHeaderBar.tsx'
import {
  KnowledgeSourcePanel,
  renderKnowledgeCitations,
  type KnowledgeSourcePanelInjected,
} from './KnowledgeSourcePanel.tsx'
import {
  AGRI_BUSINESS_CONFIG_PANEL_ID, AGRI_DISASTER_ASSESS_PANEL_ID, AGRI_FARMING_GUIDE_PANEL_ID,
  AGRI_GROWTH_MONITOR_PANEL_ID, AGRI_PRODUCTS_PANEL_ID, AGRI_WORKBENCH_PANEL_ID,
  BUSINESS_CONFIG_KIND, BUSINESS_CONFIG_TAB_ID, DISASTER_ASSESS_KIND, DISASTER_ASSESS_TAB_ID,
  FARMING_GUIDE_KIND, FARMING_GUIDE_TAB_ID, GROWTH_MONITOR_KIND, GROWTH_MONITOR_TAB_ID,
  KNOWLEDGE_SOURCE_KIND, KNOWLEDGE_SOURCE_TAB_ID, SCENE_KIND, SCENE_TAB_ID,
  SERVICE_PRODUCTS_KIND, SERVICE_PRODUCTS_TAB_ID, WEATHER_BOARD_KIND,
  agriBusinessTabDefinitions, knowledgeSourceTabDefinition, moduleToTabKind, sceneTabDefinition,
} from './definition.tsx'
import { AgriWorkbenchPage, type AgriWorkbenchInjected } from './workbench/AgriWorkbenchPage.tsx'
import { AgriWorkbenchIcon } from './workbench/AgriWorkbenchIcon.tsx'
import { GrowthMonitorPage, type GrowthInjected } from './workbench/growth/GrowthMonitorPage.tsx'
import { DisasterAssessPage } from './workbench/disaster/DisasterAssessPage.tsx'
import type { DisasterInjected } from './workbench/disaster/types.ts'
import type { MonitorActions } from './workbench/growth/monitor.ts'
import { BusinessConfigPage, type BusinessConfigInjected } from './workbench/BusinessConfigPage.tsx'
import {
  BusinessConfigIcon,
  DisasterAssessIcon,
  FarmingGuideIcon,
  FarmingGuidePage,
  GrowthMonitorIcon,
} from './workbench/ModuleShellPlaceholder.tsx'
import { ProductWorkbenchIcon } from './workbench/products/ProductWorkbenchIcon.tsx'
import { ProductWorkbenchPage, type ProductWorkbenchInjected } from './workbench/products/ProductWorkbenchPage.tsx'
import { en, NS, zh, type SceneKey } from './locales.ts'
import type { UiActionsMeta } from './ui-protocol.ts'

function unwrapRemote<T>(result: RemoteResult<T>): T {
  if (result.ok) return result.value
  throw new Error(result.error.message)
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Scene tool row and panel copy. */
    scene: SceneKey
  }
}

/**
 * Required services: the slot registry (toolview + sidebar seats), the locale
 * registry, and the right-Sidebar tab type registry.
 */
export const inject = ['slots', 'locale', 'layout', 'uiSidebar', 'sidebarRightTabs', 'sidebarRight', 'sessions', 'remote', 'remote.agriDashboard', 'uiConversation']

/**
 * Client plugin body: register dictionaries, the workspace store, keyed
 * toolviews for scene-aware tools, and the sidebar tab type + body + title.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.uiConversation.events.register(agriResultsDefinition)
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-agri-scene: dictionaries')

  const drivesSceneActions = (actions: readonly { readonly type: string }[]): boolean =>
    actions.some(action =>
      action.type === 'scene.fly_to'
      || action.type === 'scene.render_stations'
      || action.type === 'scene.render_geojson'
      || action.type === 'scene.render_grid_overlay'
      || action.type === 'scene.render_risk_layer'
      || action.type === 'scene.set_timeline'
      || action.type === 'scene.highlight'
      || action.type === 'chart.render'
      || action.type === 'table.render'
      || action.type === 'report.render'
      || action.type === 'panel.open')

  const drivesScene = (meta: UiActionsMeta): boolean => drivesSceneActions(meta.ui_actions)

  let disposed = false
  let scheduled = false
  let pendingOpen: SessionId | undefined
  let lastModuleKind: string = WEATHER_BOARD_KIND
  const BUSINESS_MODULE_KINDS = new Set<string>([
    WEATHER_BOARD_KIND,
    GROWTH_MONITOR_KIND,
    DISASTER_ASSESS_KIND,
    FARMING_GUIDE_KIND,
    SERVICE_PRODUCTS_KIND,
    BUSINESS_CONFIG_KIND,
  ])
  const scheduleOpen = (sessionId: SessionId): void => {
    pendingOpen = sessionId
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      const next = pendingOpen
      pendingOpen = undefined
      if (disposed || next === undefined || ctx.sidebarRight.mounted.getSnapshot() !== next) return
      ctx.sidebarRight.openTab(SCENE_KIND)
    })
  }

  const stores = new Map<SessionId, { readonly store: SceneStore; readonly stopProjection: () => void }>()
  const storeFor = (sessionId: SessionId): SceneStore => {
    let entry = stores.get(sessionId)
    if (entry === undefined) {
      const binding = ctx.sessions.binding(sessionId)
      if (binding === undefined) throw new Error(`ui-agri-scene: session "${sessionId}" is unavailable`)
      const projection = binding.session.projections.faceOf('agriDashboard')
      const runDashboardMutation = async (
        revision: number,
        mutate: (rev: number) => Promise<RemoteResult<AgriDashboardProjection>>,
      ): Promise<boolean> => {
        let currentRevision = revision
        const syncLatestRevision = async (): Promise<number | null> => {
          if (typeof ctx.remote.agriDashboard.get !== 'function') return null
          const latest = await ctx.remote.agriDashboard.get(sessionId)
          if (!latest.ok) return null
          store.syncDashboard(latest.value)
          return latest.value.revision
        }
        if (currentRevision < 0) {
          const synced = await syncLatestRevision()
          if (synced !== null) currentRevision = synced
        }
        const first = await mutate(currentRevision)
        if (first.ok) {
          store.syncDashboard(first.value)
          return true
        }
        const refreshed = await syncLatestRevision()
        if (refreshed === null || refreshed === currentRevision) return false
        const retry = await mutate(refreshed)
        if (retry.ok) {
          store.syncDashboard(retry.value)
          return true
        }
        return false
      }
      const store = new SceneStore({
        selectPlot: (plotId, stationId, revision) => runDashboardMutation(
          revision,
          rev => ctx.remote.agriDashboard.selectPlot(sessionId, { revision: rev }, plotId, stationId),
        ),
        selectStation: (stationId, revision) => runDashboardMutation(
          revision,
          rev => ctx.remote.agriDashboard.selectStation(sessionId, { revision: rev }, stationId),
        ),
        setMetrics: (metrics, revision) => runDashboardMutation(
          revision,
          rev => ctx.remote.agriDashboard.setMetrics(sessionId, { revision: rev }, metrics),
        ),
      }, () => {
        if (ctx.sidebarRight.mounted.getSnapshot() !== sessionId) return
        for (const tab of ctx.sidebarRight.openTabs.getSnapshot()) {
          if (tab.sessionId === sessionId && tab.kind === SCENE_KIND) ctx.sidebarRight.close(tab.tabId)
        }
      })
      let lastSeenRevision = -1
      let initialSync = true
      const sync = (): void => {
        const value = projection.getSnapshot() as AgriDashboardProjection | undefined
        if (value === undefined) return
        const isNewer = value.revision > lastSeenRevision
        lastSeenRevision = Math.max(lastSeenRevision, value.revision)
        store.syncDashboard(value)
        if (
          !initialSync
          && isNewer
          && value.revision > 0
          && value.presentation !== null
          && drivesSceneActions(value.presentation.actions)
        ) {
          scheduleOpen(sessionId)
        }
      }
      sync()
      initialSync = false
      entry = { store, stopProjection: projection.subscribe(sync) }
      stores.set(sessionId, entry)
    }
    return entry.store
  }
  const bridges = new Map<SessionId, { readonly bridge: WorkbenchSessionBridge; readonly stopProjection: () => void }>()
  const entityRegistry = new AgriEntityRefRegistry()
  let triggersAvailable = false

  const openTargetInCenter = (module: AgriModuleId, targetId?: string, subKey?: string): void => {
    lastModuleKind = moduleToTabKind(module)
    ctx.layout.selectPanel(null)
    if (module === 'products') {
      ctx.sidebarRight.openTab(SERVICE_PRODUCTS_KIND, {
        params: {
          subTab: 'review',
          ...(targetId === undefined ? {} : { productId: targetId }),
          ...(subKey === undefined ? {} : { sectionCode: subKey }),
        },
      })
      return
    }
    if (module === 'growth') {
      ctx.sidebarRight.openTab(GROWTH_MONITOR_KIND, {
        params: { ...(targetId ? { plotId: targetId } : {}), ...(subKey ? { subTab: subKey } : {}) },
      })
      return
    }
    if (module === 'weather') {
      ctx.sidebarRight.openTab(SCENE_KIND, {
        params: targetId === undefined ? undefined : { mode: 'forecast', plotId: targetId },
      })
      return
    }
    ctx.sidebarRight.openTab(moduleToTabKind(module))
  }

  ctx.inject(['inputTriggers'], (scope: ClientContext) => {
    triggersAvailable = true
    const unregister = scope.inputTriggers.registerSource(
      createAgriEntityTriggerSource(
        entityRegistry,
        (snapshot) => {
          openTargetInCenter(snapshot.module, snapshot.id, snapshot.subKey)
        },
        {
          resolveSubmitSnapshot: async (stored) => {
            const targetSessionId = (stored.sessionId as SessionId | undefined)
              ?? ctx.sidebarRight.mounted.getSnapshot()
              ?? undefined
            const bridge = targetSessionId === undefined ? undefined : bridges.get(targetSessionId)?.bridge
            if (bridge === undefined) return stored
            const liveFocus = bridge.focus.getSnapshot()
            const liveTarget = liveFocus?.target
            const sameLiveTarget = liveFocus !== null
              && liveTarget !== undefined
              && liveTarget.kind === stored.kind
              && liveTarget.id === stored.id
              && (liveTarget.subKey ?? '') === (stored.subKey ?? '')
            const audience = bridge.workbench.getSnapshot().audience
            const frozen: AgriEntitySnapshot = sameLiveTarget
              ? {
                ref: stored.ref,
                sessionId: String(targetSessionId),
                module: liveFocus.module,
                ...(liveFocus.subTab === undefined ? {} : { subTab: liveFocus.subTab }),
                kind: liveTarget.kind,
                id: liveTarget.id,
                ...(liveTarget.subKey === undefined ? {} : { subKey: liveTarget.subKey }),
                label: liveTarget.label,
                audience,
                ...(liveTarget.serverVersion === undefined ? {} : { serverVersion: liveTarget.serverVersion }),
                ...(liveTarget.localDigest === undefined ? {} : { localDigest: liveTarget.localDigest }),
                localDirty: liveTarget.localDirty === true,
                ...(liveTarget.localDirty === true && liveTarget.unsavedBody !== undefined ? { unsavedBody: liveTarget.unsavedBody } : {}),
                ...(liveTarget.timeWindow === undefined ? {} : { timeWindow: liveTarget.timeWindow }),
                ...(liveTarget.dataBatch === undefined ? {} : { dataBatch: liveTarget.dataBatch }),
              }
              : stored
            if (sameLiveTarget) entityRegistry.updateSnapshot(frozen)
            await bridge.pinContext(snapshotToPinnedContext(frozen))
            return frozen
          },
        },
      ),
    )
    scope.effect(() => () => {
      triggersAvailable = false
      unregister()
    }, 'ui-agri-scene: agri-entity reference source')
  })

  // Pin-on-send: if the user submits directly on turn 0 without clicking bind/AI-polish,
  // freeze the active page candidate (including any live unsaved section draft) and lock it now.
  ctx.on('conversation/prepare-prompt', async (request, next) => {
    const baseText = await next()
    if (baseText.trim() === '' || baseText.includes('[agri-context ')) return baseText
    const bridge = bridges.get(request.sessionId)?.bridge
    if (bridge === undefined) return baseText
    const workbench = bridge.workbench.getSnapshot()
    if (workbench.pinnedContext !== null) return baseText
    const focus = bridge.focus.getSnapshot()
    if (focus?.target === undefined) return baseText
    if (bridge.isCandidateDismissed(focusCandidateKey(focus))) return baseText
    const frozen = buildSubmitSnapshotFromFocus(focus, workbench.audience, String(request.sessionId))
    if (frozen === null) return baseText
    await bridge.pinContext(snapshotToPinnedContext(frozen))
    return `${baseText}\n${serializeAgriEntitySnapshot(frozen)}`
  })

  const bridgeFor = (sessionId: SessionId): WorkbenchSessionBridge => {
    let entry = bridges.get(sessionId)
    if (entry === undefined) {
      const binding = ctx.sessions.binding(sessionId)
      const projection = binding?.session.projections.faceOf('agriWorkbench')
      const remoteApi = ctx.remote.agriDashboard as {
        getWorkbench?: (sid: SessionId) => Promise<RemoteResult<AgriWorkbenchProjection>>
        pinWorkbenchContext?: (sid: SessionId, ref: { revision: number }, pinned: ReturnType<typeof focusToPinnedContext>) => Promise<RemoteResult<AgriWorkbenchProjection>>
        setWorkbenchAudience?: (sid: SessionId, ref: { revision: number }, audience: AgriAudience) => Promise<RemoteResult<AgriWorkbenchProjection>>
        recordWorkbenchProposal?: (sid: SessionId, ref: { revision: number }, proposal: Parameters<WorkbenchSessionBridge['recordProposalStatus']>[0]) => Promise<RemoteResult<AgriWorkbenchProjection>>
      }
      const runWorkbenchMutation = async (
        revision: number,
        mutate: (rev: number) => Promise<RemoteResult<AgriWorkbenchProjection>> | undefined,
      ): Promise<boolean> => {
        let currentRevision = revision
        const syncLatest = async (): Promise<number | null> => {
          if (typeof remoteApi.getWorkbench !== 'function') return null
          const latest = await remoteApi.getWorkbench(sessionId)
          if (!latest.ok) return null
          bridge.syncWorkbench(latest.value)
          return latest.value.revision
        }
        const first = await mutate(currentRevision)
        if (first === undefined) return false
        if (first.ok) {
          bridge.syncWorkbench(first.value)
          return true
        }
        const refreshed = await syncLatest()
        if (refreshed === null || refreshed === currentRevision) return false
        const retry = await mutate(refreshed)
        if (retry !== undefined && retry.ok) {
          bridge.syncWorkbench(retry.value)
          return true
        }
        return false
      }
      const bridge = new WorkbenchSessionBridge(String(sessionId), {
        pinContext: async (pinned, revision) => {
          if (typeof remoteApi.pinWorkbenchContext !== 'function') {
            const cur = bridge.workbench.getSnapshot()
            bridge.syncWorkbench({ ...cur, revision: cur.revision + 1, updatedAt: Date.now(), pinnedContext: pinned })
            return true
          }
          return runWorkbenchMutation(revision, rev => remoteApi.pinWorkbenchContext?.(sessionId, { revision: rev }, pinned))
        },
        setAudience: async (audience, revision) => {
          if (typeof remoteApi.setWorkbenchAudience !== 'function') {
            const cur = bridge.workbench.getSnapshot()
            bridge.syncWorkbench({ ...cur, revision: cur.revision + 1, updatedAt: Date.now(), audience })
            return true
          }
          return runWorkbenchMutation(revision, rev => remoteApi.setWorkbenchAudience?.(sessionId, { revision: rev }, audience))
        },
        recordProposal: async (proposal, revision) => {
          if (typeof remoteApi.recordWorkbenchProposal !== 'function') {
            const cur = bridge.workbench.getSnapshot()
            bridge.syncWorkbench({
              ...cur,
              revision: cur.revision + 1,
              updatedAt: Date.now(),
              proposals: { ...cur.proposals, [proposal.proposalId]: { ...proposal, updatedAt: Date.now() } },
            })
            return true
          }
          return runWorkbenchMutation(revision, rev => remoteApi.recordWorkbenchProposal?.(sessionId, { revision: rev }, proposal))
        },
      })
      const sync = (): void => {
        const value = projection?.getSnapshot() as AgriWorkbenchProjection | undefined
        if (value !== undefined) bridge.syncWorkbench(value)
      }
      sync()
      const stopProjection = projection === undefined ? () => {} : projection.subscribe(sync)
      entry = { bridge, stopProjection }
      bridges.set(sessionId, entry)
    }
    return entry.bridge
  }

  ctx.effect(() => () => {
    for (const { store, stopProjection } of stores.values()) {
      stopProjection()
      store.dispose()
    }
    stores.clear()
    for (const { stopProjection } of bridges.values()) {
      stopProjection()
    }
    bridges.clear()
  }, 'ui-agri-scene: stores')

  /**
   * Non-destructively attach an immutable business entity snapshot chip (plus optional
   * prompt hint) into the Session composer without overwriting existing draft text.
   */
  const attachEntityToComposer = (
    sessionId: SessionId,
    snapshotInput: Omit<AgriEntitySnapshot, 'ref'>,
    promptHint?: string,
  ): void => {
    const actx = ctx.sessions.scope(sessionId)
    const conversation = actx?.get('conversation', false)
    const binding = ctx.sessions.binding(sessionId)
    if (actx === undefined || conversation === undefined) return
    ctx.layout.openAiDrawer?.()
    const refInsert = entityRegistry.createReference({
      ...snapshotInput,
      sessionId: String(sessionId),
    })
    const resolved = entityRegistry.resolve(refInsert.ref)
    const input = typeof conversation.input?.for === 'function' ? conversation.input.for(actx) : undefined
    if (input !== undefined) {
      let inserted = false
      if (triggersAvailable && typeof input.canInsertReferences === 'function' && input.canInsertReferences()) {
        inserted = input.addReferences([refInsert])
      }
      if (!inserted && resolved !== null && typeof input.insertQuote === 'function') {
        input.insertQuote(serializeAgriEntitySnapshot(resolved), {
          label: resolved.label,
          title: resolved.label,
          body: resolved.subKey === undefined ? resolved.id : `${resolved.id} · ${resolved.subKey}`,
        })
      }
      if (
        promptHint !== undefined
        && promptHint.trim().length > 0
        && binding !== undefined
        && typeof conversation.input?.requestDraftInitialization === 'function'
      ) {
        conversation.input.requestDraftInitialization(binding, {
          prompt: promptHint,
          whenDraftExists: 'append',
        })
      }
      if (typeof input.focus === 'function') input.focus()
    } else if (resolved !== null && promptHint !== undefined && promptHint.trim().length > 0) {
      void conversation.send(`${serializeAgriEntitySnapshot(resolved)}\n${promptHint}`)
    }
  }

  /**
   * Arbitrate real-time workbench actions (`workbench.propose_patch`, `resource.invalidate`,
   * `workbench.navigate`) with strict session ownership, replay deduplication, and
   * unsaved-edit protection. Never called for restored history cards (`dispatchInitial={false}`).
   */
  const dispatchWorkbenchMeta = (sessionId: SessionId, meta: UiActionsMeta, callId?: string): void => {
    const bridge = bridgeFor(sessionId)
    const proposal = extractPatchProposal(meta)
    if (proposal !== null) bridge.registerProposalPayload(proposal)
    if (!bridge.claimRealtimeCall(callId)) return
    const mountedSession = ctx.sidebarRight.mounted.getSnapshot()
    if (mountedSession !== sessionId) return

    for (const act of meta.ui_actions) {
      if (act.type === 'resource.invalidate') {
        const rawResources = act.payload.resources
        const resources = Array.isArray(rawResources)
          ? rawResources.filter((item): item is string => typeof item === 'string' && item.length > 0)
          : []
        const targetId = typeof act.payload.targetId === 'string' ? act.payload.targetId : undefined
        bridge.notifyInvalidation(resources, targetId)
      } else if (act.type === 'workbench.navigate') {
        const intent = act.payload.intent
        if (intent !== 'request_switch') continue
        // Never steal the center pane away from a module with unsaved edits.
        if (bridge.focus.getSnapshot()?.dirty === true) continue
        const mod = act.payload.module
        if (
          mod === 'weather' || mod === 'growth' || mod === 'disaster'
          || mod === 'farming' || mod === 'products' || mod === 'config'
        ) {
          const rawParams = typeof act.payload.params === 'object' && act.payload.params !== null && !Array.isArray(act.payload.params)
            ? act.payload.params as Record<string, unknown>
            : undefined
          ctx.layout.selectPanel(null)
          if (mod === 'products' && rawParams !== undefined) {
            ctx.sidebarRight.openTab(SERVICE_PRODUCTS_KIND, {
              params: {
                ...(typeof rawParams.subTab === 'string' ? { subTab: rawParams.subTab as 'review' } : {}),
                ...(typeof rawParams.productId === 'string' ? { productId: rawParams.productId } : {}),
                ...(typeof rawParams.sectionCode === 'string' ? { sectionCode: rawParams.sectionCode } : {}),
                ...(typeof rawParams.proposalId === 'string' ? { proposalId: rawParams.proposalId } : {}),
              },
            })
          } else if (mod === 'weather' && rawParams !== undefined) {
            const rawMode = rawParams.mode
            const weatherMode = rawMode === 'observations' || rawMode === 'forecast' || rawMode === 'comparison'
              ? rawMode
              : undefined
            ctx.sidebarRight.openTab(SCENE_KIND, {
              params: {
                ...(weatherMode === undefined ? {} : { mode: weatherMode }),
                ...(typeof rawParams.plotId === 'string' ? { plotId: rawParams.plotId } : {}),
                ...(typeof rawParams.stationId === 'string' ? { stationId: rawParams.stationId } : {}),
              },
            })
          } else {
            ctx.sidebarRight.openTab(moduleToTabKind(mod))
          }
        }
      }
    }
  }

  const dispatchUiMeta = (sessionId: SessionId, meta: UiActionsMeta, callId?: string): void => {
    storeFor(sessionId).dispatch(meta, callId)
    if (drivesScene(meta)) scheduleOpen(sessionId)
  }
  ctx.effect(() => {
    return () => {
      disposed = true
      pendingOpen = undefined
    }
  }, 'ui-agri-scene: sidebar visibility scheduler')

  type SceneToolName =
    | 'scene_control'
    | 'control_agri_map'
    | 'weather_query'
    | 'show_agricultural_overview'
    | 'show_latest_station_weather'
    | 'show_seed_base_stations'
    | 'find_nearby_stations'
    | 'show_station_data_status'
    | 'compare_station_precipitation_totals'
    | 'update_dashboard_state'
    | 'undo_dashboard_change'
    | 'open_dashboard_view'
    | 'get_plot_details'
    | 'get_growth_stage'
    | 'get_growth_stage_topic'
    | 'get_weather_forecast'
    | 'get_station_observations'
    | 'compare_station_observations'
    | 'list_service_templates'
    | 'generate_service_product_draft'
    | 'get_product_status'
    | 'get_product_detail'
    | 'search_agrometeorological_knowledge'

  // Keyed toolviews replace generic cards and dispatch persisted presentation metadata.
  const registerToolview = (key: SceneToolName, titleKey: 'row.title' | 'row.weatherTitle'): void => {
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
      {
        name: 'tool.call.toolview',
        key,
        locale: NS,
        inject: (sessionId: SessionId) => ({
          dispatchUiMeta: (meta: UiActionsMeta, callId?: string) => { dispatchUiMeta(sessionId, meta, callId) },
          titleKey,
        }),
      },
      ToolRow,
    ))
  }
  registerToolview('control_agri_map', 'row.title')
  registerToolview('show_agricultural_overview', 'row.title')
  registerToolview('show_latest_station_weather', 'row.weatherTitle')
  registerToolview('show_seed_base_stations', 'row.title')
  registerToolview('find_nearby_stations', 'row.weatherTitle')
  registerToolview('show_station_data_status', 'row.weatherTitle')
  registerToolview('compare_station_precipitation_totals', 'row.weatherTitle')
  registerToolview('update_dashboard_state', 'row.weatherTitle')
  registerToolview('undo_dashboard_change', 'row.weatherTitle')
  registerToolview('open_dashboard_view', 'row.weatherTitle')
  registerToolview('get_plot_details', 'row.title')
  registerToolview('get_growth_stage', 'row.weatherTitle')
  registerToolview('get_growth_stage_topic', 'row.weatherTitle')
  registerToolview('get_weather_forecast', 'row.weatherTitle')
  registerToolview('get_station_observations', 'row.weatherTitle')
  registerToolview('compare_station_observations', 'row.weatherTitle')
  registerToolview('list_service_templates', 'row.weatherTitle')
  registerToolview('get_product_detail', 'row.weatherTitle')
  registerToolview('search_agrometeorological_knowledge', 'row.weatherTitle')

  const openCenterModule = (kind: string): void => {
    if (BUSINESS_MODULE_KINDS.has(kind)) lastModuleKind = kind
    ctx.layout.selectPanel(null)
    if (ctx.sidebarRight.mounted.getSnapshot() !== undefined) {
      ctx.sidebarRight.openTab(kind)
      return
    }
    queueMicrotask(() => {
      if (!disposed && ctx.sidebarRight.mounted.getSnapshot() !== undefined) {
        ctx.sidebarRight.openTab(kind)
      }
    })
  }

  const openServiceProduct = (productId: string, sectionCode?: string, proposalId?: string): void => {
    ctx.layout.selectPanel(null)
    const open = (): void => {
      ctx.sidebarRight.openTab(SERVICE_PRODUCTS_KIND, {
        params: {
          subTab: 'review',
          productId,
          ...(sectionCode === undefined ? {} : { sectionCode }),
          ...(proposalId === undefined ? {} : { proposalId }),
        },
      })
    }
    if (ctx.sidebarRight.mounted.getSnapshot() !== undefined) {
      open()
      return
    }
    queueMicrotask(() => {
      if (!disposed && ctx.sidebarRight.mounted.getSnapshot() !== undefined) open()
    })
  }
  const productCardActionsFor = (sessionId: SessionId) => ({
    openServiceProduct: (productId: string) => { openServiceProduct(productId) },
    exportServiceProduct: async (productId: string, format: 'docx' | 'pdf') =>
      unwrapRemote(await ctx.remote.agriDashboard.exportServiceProduct(productId, format)),
    dispatchWorkbenchMeta: (meta: UiActionsMeta, callId?: string) => { dispatchWorkbenchMeta(sessionId, meta, callId) },
  })

  const proposalCardInject = (sessionId: SessionId): ProductPatchProposalCardInjected => {
    const bridge = bridgeFor(sessionId)
    return {
      hooks: { workbench: bridge.workbench },
      registerProposal: (proposal) => { bridge.registerProposalPayload(proposal) },
      openProposalInReview: (productId, sectionCode, proposalId) => {
        openServiceProduct(productId, sectionCode, proposalId)
      },
      recordProposalStatus: async (proposal) => { await bridge.recordProposalStatus(proposal) },
      dispatchWorkbenchMeta: (meta, callId) => { dispatchWorkbenchMeta(sessionId, meta, callId) },
    }
  }

  const riskMapCardInject = (sessionId: SessionId): RiskMapToolCardInjected => {
    const scoped = ctx.get('sessions', false)?.scope(sessionId)
    const conversation = scoped?.get('conversation', false)
    return {
      dispatchUiMeta: (meta: UiActionsMeta, callId?: string) => { dispatchUiMeta(sessionId, meta, callId) },
      fetchThematicMapImage: async (artifactId: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchThematicMapImage(artifactId)),
      renderThematicMap: async (style, assessmentId, title, element, region, mapType, plotId, hours) =>
        unwrapRemote(await ctx.remote.agriDashboard.renderThematicMap(style, assessmentId, title, element, region, mapType, plotId, hours)),
      fetchKnowledgeAnchor: async (documentId: string, chunkId: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchKnowledgeAnchor(documentId, chunkId)),
      submitQaFeedback: async (taskId, rating, comment) =>
        unwrapRemote(await ctx.remote.agriDashboard.submitQaFeedback(taskId, rating, comment)),
      createQaManualTicket: async (query, riskCategory, taskId) =>
        unwrapRemote(await ctx.remote.agriDashboard.createQaManualTicket(query, riskCategory, taskId)),
      ...(conversation === undefined ? {} : {
        sendPrompt: (text: string) => {
          ctx.layout.openAiDrawer?.()
          return conversation.send(text)
        },
      }),
    }
  }


  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview', key: 'present_agri_analysis', locale: NS,
    inject: (sessionId: SessionId) => ({
      dispatchUiMeta: (meta: UiActionsMeta, callId?: string) => dispatchUiMeta(sessionId, meta, callId),
    }),
  }, AnalysisToolCard))

  for (const key of ['generate_service_product_draft', 'get_product_status']) {
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
      name: 'tool.call.toolview', key, locale: NS,
      inject: productCardActionsFor,
    }, ServiceProductToolCard))
  }

  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview',
    key: 'propose_product_section_patch',
    locale: NS,
    inject: proposalCardInject,
  }, ProductPatchProposalCard))

  ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'agri-workbench-dock',
    order: 5,
    locale: NS,
    inject: (sessionId: SessionId): WorkbenchInputDockInjected => {
      const bridge = bridgeFor(sessionId)
      return {
        hooks: {
          focus: bridge.focus,
          workbench: bridge.workbench,
          dismissedCandidateKey: bridge.dismissedCandidateKey,
        },
        setAudience: async (audience) => { await bridge.setAudience(audience) },
        pinCurrentFocus: async (focus: ActivePageFocus) => {
          const pinned = focusToPinnedContext(focus)
          if (pinned !== null) await bridge.pinContext(pinned)
        },
        clearPinnedContext: async () => {
          bridge.dismissCandidate(focusCandidateKey(bridge.focus.getSnapshot()))
          await bridge.pinContext(null)
        },
        dismissCandidate: (key: string | null) => { bridge.dismissCandidate(key) },
        attachFocusChip: (focus: ActivePageFocus, promptHint?: string) => {
          const target = focus.target
          if (target === undefined) return
          const audience = bridge.workbench.getSnapshot().audience
          attachEntityToComposer(sessionId, {
            module: focus.module,
            ...(focus.subTab === undefined ? {} : { subTab: focus.subTab }),
            kind: target.kind,
            id: target.id,
            ...(target.subKey === undefined ? {} : { subKey: target.subKey }),
            label: target.label,
            audience,
            ...(target.serverVersion === undefined ? {} : { serverVersion: target.serverVersion }),
            ...(target.localDigest === undefined ? {} : { localDigest: target.localDigest }),
            localDirty: target.localDirty === true,
            ...(target.localDirty === true && target.unsavedBody !== undefined ? { unsavedBody: target.unsavedBody } : {}),
            ...(target.timeWindow === undefined ? {} : { timeWindow: target.timeWindow }),
            ...(target.dataBatch === undefined ? {} : { dataBatch: target.dataBatch }),
          }, promptHint)
        },
        openTarget: openTargetInCenter,
      }
    },
  }, WorkbenchInputDock))

  ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
    name: 'conversation.chat.turnTail', id: 'agri-analysis-results', locale: NS,
    inject: (sessionId: SessionId) => {
      const binding = ctx.sessions.binding(sessionId)
      if (binding === undefined) throw new Error(`ui-agri-scene: unknown session "${sessionId}"`)
      const chat = ctx.uiConversation.binding(binding).target('chat')
      const proposalInject = proposalCardInject(sessionId)
      return {
        ...riskMapCardInject(sessionId),
        ...productCardActionsFor(sessionId),
        ...proposalInject,
        keyedHooks: {
          agriResults: (turn: string) => {
            const snapshot = chat.getSnapshot()
            if (snapshot === undefined) throw new Error('ui-agri-scene: Chat target is unavailable')
            return snapshot.nodes.turnDataSource(Number(turn), 'agri-result')
          },
        },
      }
    },
  }, AnalysisResultsTail))

  ctx.slots.inject('tool.call.toolview', function* () {
    yield ctx.slots.register({ name: 'tool.call.toolview', key: 'evaluate_agri_risk', locale: NS, inject: riskMapCardInject }, RiskMapToolCard)
    yield ctx.slots.register({ name: 'tool.call.toolview', key: 'render_agri_thematic_map', locale: NS, inject: riskMapCardInject }, RiskMapToolCard)
    yield ctx.slots.register({ name: 'tool.call.toolview', key: 'search_agri_cases', locale: NS }, CaseToolRow)
    yield ctx.slots.register({ name: 'tool.call.toolview', key: 'get_agri_case', locale: NS }, CaseToolRow)
    yield ctx.slots.register({ name: 'tool.call.toolview', key: 'get_agri_case_source', locale: NS }, CaseToolRow)
  })

  // Unified weather dashboard & session map: tab type, body, and chip title.
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.sidebarRightTabs.register(sceneTabDefinition(t)), 'ui-agri-scene: tab type')

  /**
   * Session-bound business face for the unified weather dashboard and map tab.
   * @param sessionId - The session owning this tab, supplied by the session-scoped seat.
   * @returns The shared scene controller, queries, and optional conversation handoff.
   */
  const workbenchInject = (sessionId: SessionId): AgriWorkbenchInjected => {
    const scoped = ctx.get('sessions', false)?.scope(sessionId)
    const conversation = scoped?.get('conversation', false)
    const bridge = bridgeFor(sessionId)
    return {
      controller: storeFor(sessionId),
      ...(conversation === undefined ? {} : {
        sendPrompt: (text: string) => {
          ctx.layout.openAiDrawer?.()
          return conversation.send(text)
        },
      }),
      reportFocus: (focus) => { bridge.reportFocus(focus) },
      listForecastGrids: async productCode => unwrapRemote(await ctx.remote.agriDashboard.listForecastGrids(productCode)),
      fetchGridOverlay: async (gridId, validTime, timeIndex) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchGridOverlay(gridId, validTime, timeIndex)),
      fetchGridSlice: async (gridId, validTime, timeIndex) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchGridSlice(gridId, validTime, timeIndex)),
      fetchGridPointSeries: async (lon, lat, issueTime) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchGridPointSeries(lon, lat, issueTime)),
      fetchCatalog: async () => unwrapRemote(await ctx.remote.agriDashboard.fetchCatalog()),
      fetchStationObservations: async (stationId: string, windowHours?: number, startTime?: string, endTime?: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchStationObservations(stationId, windowHours, startTime, endTime)),
      fetchStationComparison: async (stationIds: readonly string[], windowHours?: number) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchStationComparison([...stationIds], windowHours)),
      fetchPlotForecast: async (plotId: string, hours?: number, sourcePreference?: 'auto' | 'grid_forecast' | 'mock') =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchPlotForecast(plotId, hours, sourcePreference)),
      fetchClimateAvailability: async stationId => unwrapRemote(await ctx.remote.agriDashboard.fetchClimateAvailability(stationId)),
      fetchClimateComparison: async query => unwrapRemote(await ctx.remote.agriDashboard.fetchClimateComparison(query)),
      fetchWeatherWarnings: async (areaCode?: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchWeatherWarnings(areaCode)),
      updatePlotStationRelation: async (plotId: string, primaryStationId: string, status?: 'confirmed' | 'pending') =>
        unwrapRemote(await ctx.remote.agriDashboard.updatePlotStationRelation(plotId, primaryStationId, status)),
      evaluateRisk: async (plotId, hours, hazards) =>
        unwrapRemote(await ctx.remote.agriDashboard.evaluateRisk(plotId, hours, hazards)),
      listRiskRules: async () => unwrapRemote(await ctx.remote.agriDashboard.listRiskRules()),
      fetchGrowthTopic: async () => unwrapRemote(await ctx.remote.agriDashboard.fetchGrowthTopic()),
    }
  }

  ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: SCENE_TAB_ID, locale: NS, inject: workbenchInject },
    AgriWorkbenchPage,
  ))
  ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: SCENE_TAB_ID },
    SceneTitle,
  ))

  ctx.effect(() => ctx.sidebarRightTabs.register(knowledgeSourceTabDefinition(t)), 'ui-agri-scene: knowledge source tab type')
  const knowledgeSourceInject = (): KnowledgeSourcePanelInjected => ({
    fetchKnowledgeAnchor: async (documentId: string, chunkId: string) =>
      unwrapRemote(await ctx.remote.agriDashboard.fetchKnowledgeAnchor(documentId, chunkId)),
  })
  ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: KNOWLEDGE_SOURCE_TAB_ID, locale: NS, inject: knowledgeSourceInject },
    KnowledgeSourcePanel,
  ))
  ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: KNOWLEDGE_SOURCE_TAB_ID },
    SceneTitle,
  ))

  const inlineCitations: ChatMarkdownInlineText = {
    render: text => renderKnowledgeCitations(
      text,
      token => t('sourcePanel.openCitationTitle', { id: token }),
      (ref) => {
        ctx.sidebarRight.openTab(KNOWLEDGE_SOURCE_KIND, {
          params: { documentId: ref.documentId, chunkId: ref.chunkId },
        })
      },
    ),
  }
  ctx.provide('chatMarkdownInlineText', inlineCitations)

  const monitorActions: MonitorActions = {
    fetchGrowthMonitor: async (day, template) => unwrapRemote(await ctx.remote.agriDashboard.fetchGrowthMonitor(day, template)),
    saveGrowthMonitor: async (version, action) => unwrapRemote(await ctx.remote.agriDashboard.saveGrowthMonitor(version, action)),
  }
  const growthInject = (sessionId: SessionId): GrowthInjected => {
    const scope = ctx.get('sessions', false)?.scope(sessionId)
    const input = scope?.get('conversation', false)?.input
    const binding = ctx.get('sessions', false)?.binding(sessionId)
    return {
      ...(binding && input?.requestDraftInitialization ? {
        draft: (prompt: string) => {
          ctx.layout.openAiDrawer?.()
          input.requestDraftInitialization(binding, { prompt, whenDraftExists: 'append' })
        },
      } : {}),
      ...monitorActions,
      fetchGrowthWeatherSeries: async query => unwrapRemote(await ctx.remote.agriDashboard.fetchGrowthWeatherSeries(query)),
      fetchGrowthFloweringAnalysis: async query => unwrapRemote(await ctx.remote.agriDashboard.fetchGrowthFloweringAnalysis(query)),
      fetchCatalog: async () => unwrapRemote(await ctx.remote.agriDashboard.fetchCatalog()),
      reportFocus: focus => { bridgeFor(sessionId).reportFocus(focus) },
      weather: id => { openTargetInCenter('weather', id) },
      disaster: params => { ctx.sidebarRight.openTab(DISASTER_ASSESS_KIND, { params }) },
    }
  }
  const disasterInject = (sessionId: SessionId): DisasterInjected => {
    const scope = ctx.get('sessions', false)?.scope(sessionId)
    const input = scope?.get('conversation', false)?.input
    const binding = ctx.get('sessions', false)?.binding(sessionId)
    return {
      fetchCatalog: async () => unwrapRemote(await ctx.remote.agriDashboard.fetchCatalog()),
      fetchWeatherWarnings: async (areaCode?: string, scenarioId?: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchWeatherWarnings(areaCode, scenarioId)),
      listRiskScenarios: async () => unwrapRemote(await ctx.remote.agriDashboard.listRiskScenarios()),
      ...(binding && input?.requestDraftInitialization ? {
        draftPrompt: (prompt: string) => {
          ctx.layout.openAiDrawer?.()
          input.requestDraftInitialization(binding, { prompt, whenDraftExists: 'append' })
        },
      } : {}),
      runRiskScan: async request => unwrapRemote(await ctx.remote.agriDashboard.runRiskScan(request)),
      listRiskScans: async query => unwrapRemote(await ctx.remote.agriDashboard.listRiskScans(query)),
      getRiskScan: async scanId => unwrapRemote(await ctx.remote.agriDashboard.getRiskScan(scanId)),
      retryRiskScanFailed: async (scanId, request) => unwrapRemote(await ctx.remote.agriDashboard.retryRiskScanFailed(scanId, request)),
      listRiskAssessments: async query => unwrapRemote(await ctx.remote.agriDashboard.listRiskAssessments(query)),
      getRiskAssessment: async assessmentId => unwrapRemote(await ctx.remote.agriDashboard.getRiskAssessment(assessmentId)),
      reviewRiskAssessment: async (assessmentId, request) => unwrapRemote(await ctx.remote.agriDashboard.reviewRiskAssessment(assessmentId, request)),
      exportRiskThematicMap: async (title, region, hours) => {
        const artifact = unwrapRemote(await ctx.remote.agriDashboard.renderThematicMap(
          'official_report',
          undefined,
          title,
          undefined,
          region,
          'risk_distribution',
          undefined,
          hours,
        ))
        return unwrapRemote(await ctx.remote.agriDashboard.fetchThematicMapImage(artifact.artifactId))
      },
      reportFocus: focus => { bridgeFor(sessionId).reportFocus(focus) },
      openGrowth: params => { ctx.sidebarRight.openTab(GROWTH_MONITOR_KIND, { params }) },
      openFarming: params => { ctx.sidebarRight.openTab(FARMING_GUIDE_KIND, { params }) },
      openProducts: productId => {
        if (productId) openServiceProduct(productId)
        else openTargetInCenter('products')
      },
      createDisasterEvent: async request => unwrapRemote(await ctx.remote.agriDashboard.createDisasterEvent(request)),
      listDisasterEvents: async query => unwrapRemote(await ctx.remote.agriDashboard.listDisasterEvents(query)),
      getDisasterEvent: async eventId => unwrapRemote(await ctx.remote.agriDashboard.getDisasterEvent(eventId)),
      updateDisasterEvent: async (eventId, patch) => unwrapRemote(await ctx.remote.agriDashboard.updateDisasterEvent(eventId, patch)),
      upsertDisasterEventPlot: async (eventId, plotId, request) =>
        unwrapRemote(await ctx.remote.agriDashboard.upsertDisasterEventPlot(eventId, plotId, request)),
      deleteDisasterEventPlot: async (eventId, plotId) =>
        unwrapRemote(await ctx.remote.agriDashboard.deleteDisasterEventPlot(eventId, plotId)),
      draftDisasterEventImpact: async (eventId, request) =>
        unwrapRemote(await ctx.remote.agriDashboard.draftDisasterEventImpact(eventId, request)),
      submitDisasterEventProduct: async (eventId, request) =>
        unwrapRemote(await ctx.remote.agriDashboard.submitDisasterEventProduct(eventId, request)),
    }
  }
  const businessConfigInject = (): BusinessConfigInjected => ({
    ...monitorActions,
    listKnowledgeDocuments: async query =>
      unwrapRemote(await ctx.remote.agriDashboard.listKnowledgeDocuments(query)),
    uploadKnowledgeDocument: async request =>
      unwrapRemote(await ctx.remote.agriDashboard.uploadKnowledgeDocument(request)),
    getKnowledgeDocumentDetail: async documentId =>
      unwrapRemote(await ctx.remote.agriDashboard.getKnowledgeDocumentDetail(documentId)),
    listKnowledgeChunks: async (documentId, level, page, pageSize) =>
      unwrapRemote(await ctx.remote.agriDashboard.listKnowledgeChunks(documentId, level, page, pageSize)),
    updateKnowledgeDocument: async (documentId, patch) =>
      unwrapRemote(await ctx.remote.agriDashboard.updateKnowledgeDocument(documentId, patch)),
    reviewKnowledgeDocument: async (documentId, action, comment) =>
      unwrapRemote(await ctx.remote.agriDashboard.reviewKnowledgeDocument(documentId, action, comment)),
    disableKnowledgeDocument: async (documentId, mode, reason) =>
      unwrapRemote(await ctx.remote.agriDashboard.disableKnowledgeDocument(documentId, mode, reason)),
    reprocessKnowledgeDocument: async (documentId, chunkSize, chunkOverlap) =>
      unwrapRemote(await ctx.remote.agriDashboard.reprocessKnowledgeDocument(documentId, chunkSize, chunkOverlap)),
    purgeExpiredKnowledgeVectors: async () =>
      unwrapRemote(await ctx.remote.agriDashboard.purgeExpiredKnowledgeVectors()),
    testKnowledgeRetrieve: async (query, topK, filters, indexVersion) =>
      unwrapRemote(await ctx.remote.agriDashboard.testKnowledgeRetrieve(query, topK, filters, indexVersion)),
    listKnowledgeIndexReleases: async () =>
      unwrapRemote(await ctx.remote.agriDashboard.listKnowledgeIndexReleases()),
    rebuildKnowledgeIndexRelease: async (targetVersion, notes) =>
      unwrapRemote(await ctx.remote.agriDashboard.rebuildKnowledgeIndexRelease(targetVersion, notes)),
    canaryEvalKnowledgeIndexRelease: async (indexVersion, queries, topK) =>
      unwrapRemote(await ctx.remote.agriDashboard.canaryEvalKnowledgeIndexRelease(indexVersion, [...queries], topK)),
    activateKnowledgeIndexRelease: async indexVersion =>
      unwrapRemote(await ctx.remote.agriDashboard.activateKnowledgeIndexRelease(indexVersion)),
    rollbackKnowledgeIndexRelease: async targetVersion =>
      unwrapRemote(await ctx.remote.agriDashboard.rollbackKnowledgeIndexRelease(targetVersion)),
    fetchGrowthTopic: async (dateValue?: string) =>
      unwrapRemote(await ctx.remote.agriDashboard.fetchGrowthTopic(dateValue)),
    listGovernancePlots: async () =>
      unwrapRemote(await ctx.remote.agriDashboard.listGovernancePlots()),
    upsertGovernancePlot: async payload =>
      unwrapRemote(await ctx.remote.agriDashboard.upsertGovernancePlot(payload)),
    listGovernanceGrowthStages: async (plotId?: string) =>
      unwrapRemote(await ctx.remote.agriDashboard.listGovernanceGrowthStages(plotId)),
    upsertGovernanceGrowthStage: async payload =>
      unwrapRemote(await ctx.remote.agriDashboard.upsertGovernanceGrowthStage(payload)),
    exportArchiveExcel: async (isTemplate?: boolean) =>
      unwrapRemote(await ctx.remote.agriDashboard.exportArchiveExcel(isTemplate)),
    importArchiveExcel: async (filename: string, base64Content: string) =>
      unwrapRemote(await ctx.remote.agriDashboard.importArchiveExcel(filename, base64Content)),
    listRiskRules: async (hazard?: string) =>
      unwrapRemote(await ctx.remote.agriDashboard.listRiskRules(hazard)),
    createRiskRule: async payload =>
      unwrapRemote(await ctx.remote.agriDashboard.createRiskRule(payload)),
    createRiskRuleVersion: async (ruleId, payload) =>
      unwrapRemote(await ctx.remote.agriDashboard.createRiskRuleVersion(ruleId, payload)),
    activateRiskRuleVersion: async (ruleId, version, request) =>
      unwrapRemote(await ctx.remote.agriDashboard.activateRiskRuleVersion(ruleId, version, request)),
    patchRiskRuleEnabled: async (ruleId: string, enabled: boolean) =>
      unwrapRemote(await ctx.remote.agriDashboard.patchRiskRuleEnabled(ruleId, enabled)),
    updateRiskRule: async (ruleId: string, patch) =>
      unwrapRemote(await ctx.remote.agriDashboard.updateRiskRule(ruleId, patch)),
    replayRiskRule: async (ruleId: string, rows, overrideConditions) =>
      unwrapRemote(await ctx.remote.agriDashboard.replayRiskRule(ruleId, rows, overrideConditions)),
    listServiceTemplates: async () =>
      unwrapRemote(await ctx.remote.agriDashboard.listServiceTemplates()),
    createServiceTemplate: async payload =>
      unwrapRemote(await ctx.remote.agriDashboard.createServiceTemplate(payload)),
    updateServiceTemplate: async (templateId: string, patch) =>
      unwrapRemote(await ctx.remote.agriDashboard.updateServiceTemplate(templateId, patch)),
    fetchCatalog: async () => unwrapRemote(await ctx.remote.agriDashboard.fetchCatalog()),
    fetchStationObservations: async (stationId: string, windowHours?: number, startTime?: string, endTime?: string) =>
      unwrapRemote(await ctx.remote.agriDashboard.fetchStationObservations(stationId, windowHours, startTime, endTime)),
  })

  const productWorkbenchInject = (sessionId: SessionId): ProductWorkbenchInjected => {
    const bridge = bridgeFor(sessionId)
    const scoped = ctx.get('sessions', false)?.scope(sessionId)
    const conversation = scoped?.get('conversation', false)
    return {
      workbenchSessionId: String(sessionId),
      hooks: {
        workbench: bridge.workbench,
        proposals: bridge.proposalsById,
        invalidation: bridge.invalidation,
      },
      reportFocus: (focus) => { bridge.reportFocus(focus) },
      collaborateOnSection: ({ product, section, serverBody, promptHint, audience }) => {
        const localDigest = computeTextDigest(section.body)
        const localDirty = section.body !== serverBody
        const targetAudience = audience ?? bridge.workbench.getSnapshot().audience
        if (audience !== undefined) void bridge.setAudience(audience)
        attachEntityToComposer(sessionId, {
          module: 'products',
          subTab: 'review',
          kind: 'product_section',
          id: product.productId,
          subKey: section.section_code,
          label: `${product.title} · ${section.title}`,
          audience: targetAudience,
          serverVersion: {
            lockVersion: product.lockVersion,
            versionNo: product.currentVersionNo,
            contentSha256: product.contentSha256,
          },
          localDigest,
          localDirty,
          ...(localDirty ? { unsavedBody: section.body } : {}),
        }, promptHint)
      },
      deriveAudienceEdition: async (product, audience, prompt) => {
        await bridge.setAudience(audience)
        await bridge.pinContext({
          module: 'products',
          subTab: 'review',
          targetKind: 'product',
          targetId: product.productId,
          label: product.title,
          serverVersion: {
            lockVersion: product.lockVersion,
            versionNo: product.currentVersionNo,
            contentSha256: product.contentSha256,
          },
        })
        if (conversation !== undefined) {
          ctx.layout.openAiDrawer?.()
          await conversation.send(prompt)
        }
      },
      recordProposalStatus: async (proposal) => { await bridge.recordProposalStatus(proposal) },
      listServiceProducts: async (status?: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.listServiceProducts(status)),
      getServiceProduct: async (productId: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.getServiceProduct(productId)),
      updateServiceProduct: async (productId, expectedLockVersion, sections, title) =>
        unwrapRemote(await ctx.remote.agriDashboard.updateServiceProduct(productId, expectedLockVersion, [...sections], title)),
      transitionServiceProduct: async (productId, action, expectedLockVersion, expectedContentSha256, comment, channel) =>
        unwrapRemote(await ctx.remote.agriDashboard.transitionServiceProduct(productId, action, expectedLockVersion, expectedContentSha256, comment, channel)),
      exportServiceProduct: async (productId, format) =>
        unwrapRemote(await ctx.remote.agriDashboard.exportServiceProduct(productId, format)),
      fetchThematicMapImage: async (artifactId: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchThematicMapImage(artifactId)),
      fetchKnowledgeAnchor: async (documentId: string, chunkId: string) =>
        unwrapRemote(await ctx.remote.agriDashboard.fetchKnowledgeAnchor(documentId, chunkId)),
    }
  }

  // Register business modules 2 through 6 as center-pane tabs (module 1 shares SCENE_TAB_ID above).
  for (const definition of agriBusinessTabDefinitions(t)) {
    ctx.effect(() => ctx.sidebarRightTabs.register(definition), `ui-agri-scene: tab type ${definition.kind}`)
  }

  ctx.slots.inject('sidebar.right.pane.tab', function* () {
    yield ctx.slots.register({ name: 'sidebar.right.pane.tab', key: GROWTH_MONITOR_TAB_ID, locale: NS, inject: growthInject }, GrowthMonitorPage)
    yield ctx.slots.register({ name: 'sidebar.right.pane.tab', key: DISASTER_ASSESS_TAB_ID, locale: NS, inject: disasterInject }, DisasterAssessPage)
    yield ctx.slots.register({ name: 'sidebar.right.pane.tab', key: FARMING_GUIDE_TAB_ID, locale: NS }, FarmingGuidePage)
    yield ctx.slots.register({ name: 'sidebar.right.pane.tab', key: SERVICE_PRODUCTS_TAB_ID, locale: NS, inject: productWorkbenchInject }, ProductWorkbenchPage)
    yield ctx.slots.register({ name: 'sidebar.right.pane.tab', key: BUSINESS_CONFIG_TAB_ID, locale: NS, inject: businessConfigInject }, BusinessConfigPage)
  })
  ctx.slots.inject('sidebar.right.pane.tab.title', function* () {
    for (const key of [
      GROWTH_MONITOR_TAB_ID,
      DISASTER_ASSESS_TAB_ID,
      FARMING_GUIDE_TAB_ID,
      SERVICE_PRODUCTS_TAB_ID,
      BUSINESS_CONFIG_TAB_ID,
    ]) {
      yield ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key }, SceneTitle)
    }
  })

  ctx.slots.inject('shell.header', () => ctx.slots.register({
    name: 'shell.header',
    locale: NS,
  }, ShellHeaderBar))

  // Six primary business launchers ordered above system entries (plugins=0, schedules=10).
  const registerCenterLauncher = (
    id: string,
    kind: string,
    order: number,
    label: () => string,
    Icon: typeof AgriWorkbenchIcon,
  ): void => {
    const isActive = (): boolean =>
      ctx.layout.panelInfo.getSnapshot().activePanelId === null
      && ctx.sidebarRight.activeTab.getSnapshot()?.kind === kind
    const activeStore = createSnapshotStore<boolean>(isActive())
    const syncActive = (): void => {
      const next = isActive()
      if (activeStore.getSnapshot() !== next) activeStore.set(next)
    }
    ctx.effect(() => {
      const unsubPanel = ctx.layout.panelInfo.subscribe(syncActive)
      const unsubTab = ctx.sidebarRight.activeTab.subscribe(syncActive)
      syncActive()
      return () => {
        unsubPanel()
        unsubTab()
      }
    }, `ui-agri-scene: launcher active ${id}`)
    ctx.effect(
      () => ctx.uiSidebar.registerLauncher(id, {
        onSelect: () => { openCenterModule(kind) },
        active: activeStore,
      }),
      `ui-agri-scene: launcher ${id}`,
    )
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id,
      order,
      label,
      locale: NS,
    }, Icon))
  }

  registerCenterLauncher(AGRI_WORKBENCH_PANEL_ID, WEATHER_BOARD_KIND, -60, () => t('workbench.navTitle'), AgriWorkbenchIcon)
  registerCenterLauncher(AGRI_GROWTH_MONITOR_PANEL_ID, GROWTH_MONITOR_KIND, -50, () => t('module.growthMonitor.navTitle'), GrowthMonitorIcon)
  registerCenterLauncher(AGRI_DISASTER_ASSESS_PANEL_ID, DISASTER_ASSESS_KIND, -40, () => t('module.disasterAssess.navTitle'), DisasterAssessIcon)
  registerCenterLauncher(AGRI_FARMING_GUIDE_PANEL_ID, FARMING_GUIDE_KIND, -30, () => t('module.farmingGuide.navTitle'), FarmingGuideIcon)
  registerCenterLauncher(AGRI_PRODUCTS_PANEL_ID, SERVICE_PRODUCTS_KIND, -20, () => t('products.navTitle'), ProductWorkbenchIcon)
  registerCenterLauncher(AGRI_BUSINESS_CONFIG_PANEL_ID, BUSINESS_CONFIG_KIND, -10, () => t('config.navTitle'), BusinessConfigIcon)

  // In business-first ('main') mode, keep a business module visible in the main
  // workspace on initial load and whenever a new session starts without one.
  ctx.effect(() => {
    const positionSource = (ctx.layout as Partial<typeof ctx.layout>).rightbarPosition
    if (positionSource === undefined) return () => {}
    let autoOpenScheduled = false
    const ensureMainBusinessTab = (): void => {
      const activeKind = ctx.sidebarRight.activeTab.getSnapshot()?.kind
      if (activeKind !== undefined && BUSINESS_MODULE_KINDS.has(activeKind)) {
        lastModuleKind = activeKind
      }
      if (positionSource.getSnapshot() !== 'main') return
      const mountedSession = ctx.sidebarRight.mounted.getSnapshot()
      if (mountedSession === undefined) return
      const sessionTabs = ctx.sidebarRight.openTabs.getSnapshot().filter(tab => tab.sessionId === mountedSession)
      if (sessionTabs.some(tab => tab.kind !== 'guide')) return
      if (autoOpenScheduled) return
      autoOpenScheduled = true
      queueMicrotask(() => {
        autoOpenScheduled = false
        if (disposed) return
        if (positionSource.getSnapshot() !== 'main') return
        const currentSession = ctx.sidebarRight.mounted.getSnapshot()
        if (currentSession === undefined) return
        const currentTabs = ctx.sidebarRight.openTabs.getSnapshot().filter(tab => tab.sessionId === currentSession)
        if (currentTabs.some(tab => tab.kind !== 'guide')) return
        ctx.sidebarRight.openTab(lastModuleKind)
      })
    }
    const unsubMounted = ctx.sidebarRight.mounted.subscribe(ensureMainBusinessTab)
    const unsubTabs = ctx.sidebarRight.openTabs.subscribe(ensureMainBusinessTab)
    const unsubActive = ctx.sidebarRight.activeTab.subscribe(ensureMainBusinessTab)
    const unsubPosition = positionSource.subscribe(ensureMainBusinessTab)
    ensureMainBusinessTab()
    return () => {
      unsubMounted()
      unsubTabs()
      unsubActive()
      unsubPosition()
    }
  }, 'ui-agri-scene: main-mode default business tab')
}
