/**
 * Stage one of this package's registration: tab definitions for the center
 * panel (scene map, cited knowledge passages, and the six agricultural
 * business modules).
 */
import type { SidebarRightTabDefinition } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriPlotId } from '@deepseek-ai/dsh-agri-dashboard/client'
import type {} from './locales.ts'

/** Left-sidebar launcher id for module 1: weather dashboard. */
export const AGRI_WORKBENCH_PANEL_ID = 'agri-workbench' as MainPanelId

/** Left-sidebar launcher id for module 2: growth stage monitoring. */
export const AGRI_GROWTH_MONITOR_PANEL_ID = 'agri-growth-monitor' as MainPanelId

/** Left-sidebar launcher id for module 3: disaster monitoring and assessment. */
export const AGRI_DISASTER_ASSESS_PANEL_ID = 'agri-disaster-assess' as MainPanelId

/** Left-sidebar launcher id for module 4: farming operation guidance. */
export const AGRI_FARMING_GUIDE_PANEL_ID = 'agri-farming-guide' as MainPanelId

/** Left-sidebar launcher id for module 5: service product management. */
export const AGRI_PRODUCTS_PANEL_ID = 'agri-products' as MainPanelId

/** Left-sidebar launcher id for module 6: business configuration (archive + knowledge + rules + templates). */
export const AGRI_BUSINESS_CONFIG_PANEL_ID = 'agri-business-config' as MainPanelId

/** Legacy alias preserved for test imports of the merged archive id. */
export const AGRI_ARCHIVE_PANEL_ID = 'agri-archive' as MainPanelId

/** Legacy alias preserved for test imports of the merged knowledge workbench id. */
export const AGRI_KNOWLEDGE_PANEL_ID = 'agri-knowledge' as MainPanelId

/** The scene map tab kind this package owns. */
export const SCENE_KIND = 'scene'

/** Slot registration key for {@link SCENE_KIND}. */
export const SCENE_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene'

/** Address the scene panel claims. */
export const SCENE_ADDRESS = 'scene://panel'

/** Center-pane tab kind for inspecting cited knowledge-base passages. */
export const KNOWLEDGE_SOURCE_KIND = 'agri-knowledge-source'

/** Slot registration key for {@link KNOWLEDGE_SOURCE_KIND}. */
export const KNOWLEDGE_SOURCE_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene/knowledge-source'

/** Center-pane tab kind for module 1: weather dashboard (unified with the session map). */
export const WEATHER_BOARD_KIND = SCENE_KIND

/** Slot registration key for {@link WEATHER_BOARD_KIND}. */
export const WEATHER_BOARD_TAB_ID = SCENE_TAB_ID

/** Center-pane tab kind for module 2: growth stage monitoring. */
export const GROWTH_MONITOR_KIND = 'agri-growth-monitor'

/** Slot registration key for {@link GROWTH_MONITOR_KIND}. */
export const GROWTH_MONITOR_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene/growth-monitor'

/** Center-pane tab kind for module 3: disaster monitoring and assessment. */
export const DISASTER_ASSESS_KIND = 'agri-disaster-assess'

/** Slot registration key for {@link DISASTER_ASSESS_KIND}. */
export const DISASTER_ASSESS_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene/disaster-assess'

/** Center-pane tab kind for module 4: farming operation guidance. */
export const FARMING_GUIDE_KIND = 'agri-farming-guide'

/** Slot registration key for {@link FARMING_GUIDE_KIND}. */
export const FARMING_GUIDE_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene/farming-guide'

/** Center-pane tab kind for module 5: service product management. */
export const SERVICE_PRODUCTS_KIND = 'agri-service-products'

/** Slot registration key for {@link SERVICE_PRODUCTS_KIND}. */
export const SERVICE_PRODUCTS_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene/service-products'

/** Center-pane tab kind for module 6: business configuration. */
export const BUSINESS_CONFIG_KIND = 'agri-business-config'

/** Slot registration key for {@link BUSINESS_CONFIG_KIND}. */
export const BUSINESS_CONFIG_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene/business-config'

import type { AgriModuleId } from '@deepseek-ai/dsh-agri-dashboard/client'

/** Deep-link navigation parameters accepted by module 1 (weather dashboard & map). */
export interface WeatherBoardTabParams {
  readonly mode?: 'observations' | 'forecast' | 'comparison'
  readonly plotId?: string
  readonly stationId?: string
  /** Explicit daily comparison dates supplied by another module; passed together. */
  readonly startDate?: string
  readonly endDate?: string
}

/** Deep-link navigation parameters accepted by module 2 (growth stage monitoring). */
export interface GrowthMonitorTabParams {
  readonly subTab?: string
  readonly plotId?: string
  readonly stageCode?: string
}

/** Deep-link navigation parameters accepted by module 3 (disaster monitoring and assessment). */
export interface DisasterAssessTabParams {
  readonly subTab?: string
  readonly assessmentId?: string
  readonly eventId?: string
  readonly plotId?: AgriPlotId
  readonly stageCode?: string
  readonly startDay?: string
  readonly endDay?: string
  readonly simulated?: boolean
}

/** Deep-link navigation parameters accepted by module 4 (farming operation guidance). */
export interface FarmingGuideTabParams {
  readonly subTab?: string
  readonly plotId?: string
  readonly windowType?: string
}

/** Deep-link navigation parameters accepted by module 5 (service product management). */
export interface ServiceProductsTabParams {
  readonly subTab?: 'review' | 'stage_analysis' | 'material_gen' | 'history_archive' | 'service_stats'
  readonly productId?: string
  readonly sectionCode?: string
  readonly proposalId?: string
}

/** Deep-link navigation parameters accepted by module 6 (business configuration). */
export interface BusinessConfigTabParams {
  readonly subTab?: 'archive' | 'knowledge' | 'rules' | 'templates' | 'annual_plan' | 'service_targets' | 'channels'
  readonly plotId?: string
  readonly documentId?: string
  readonly ruleId?: string
  readonly templateId?: string
}

/** Map a semantic agricultural module id to its center-pane tab kind. */
export function moduleToTabKind(module: AgriModuleId): string {
  switch (module) {
    case 'weather': return WEATHER_BOARD_KIND
    case 'growth': return GROWTH_MONITOR_KIND
    case 'disaster': return DISASTER_ASSESS_KIND
    case 'farming': return FARMING_GUIDE_KIND
    case 'products': return SERVICE_PRODUCTS_KIND
    case 'config': return BUSINESS_CONFIG_KIND
  }
}

/** Map a center-pane tab kind back to its semantic agricultural module id, if applicable. */
export function tabKindToModule(kind: string | undefined): AgriModuleId | null {
  switch (kind) {
    case WEATHER_BOARD_KIND: return 'weather'
    case GROWTH_MONITOR_KIND: return 'growth'
    case DISASTER_ASSESS_KIND: return 'disaster'
    case FARMING_GUIDE_KIND: return 'farming'
    case SERVICE_PRODUCTS_KIND: return 'products'
    case BUSINESS_CONFIG_KIND: return 'config'
    default: return null
  }
}

declare module '@deepseek-ai/dsh-client-ui-sidebar-right/client' {
  interface SidebarRightTabParamsMap {
    'agri-knowledge-source': {
      readonly documentId: string
      readonly chunkId: string
    }
    'scene': WeatherBoardTabParams
    'agri-growth-monitor': GrowthMonitorTabParams
    'agri-disaster-assess': DisasterAssessTabParams
    'agri-farming-guide': FarmingGuideTabParams
    'agri-service-products': ServiceProductsTabParams
    'agri-business-config': BusinessConfigTabParams
  }
}

/**
 * The unified weather-dashboard and session-map tab definition.
 * @param t - Namespace-bound translate helper, read fresh on every label call.
 * @returns The definition to register.
 */
export function sceneTabDefinition(t: TranslateNS<'scene'>): SidebarRightTabDefinition {
  return {
    id: SCENE_TAB_ID,
    kind: SCENE_KIND,
    priority: 'extension',
    keepMounted: true,
    primaryNavigation: true,
    title: () => t('workbench.navTitle'),
    guide: [{
      id: 'default',
      order: 20,
      title: () => t('workbench.navTitle'),
      description: () => t('panel.guideDescription'),
    }],
  }
}

/**
 * Center-pane tab definition for viewing cited knowledge-base source chunks.
 * @param t - Namespace-bound translate helper.
 * @returns The tab definition to register.
 */
export function knowledgeSourceTabDefinition(t: TranslateNS<'scene'>): SidebarRightTabDefinition {
  return {
    id: KNOWLEDGE_SOURCE_TAB_ID,
    kind: KNOWLEDGE_SOURCE_KIND,
    priority: 'extension',
    title: () => t('sourcePanel.title'),
  }
}

/**
 * Center-pane tab definitions for agricultural business modules 2 through 6
 * (module 1 is unified with {@link sceneTabDefinition}).
 * @param t - Namespace-bound translate helper.
 * @returns Ordered definitions for modules 2 through 6.
 */
export function agriBusinessTabDefinitions(t: TranslateNS<'scene'>): readonly SidebarRightTabDefinition[] {
  return [
    {
      id: GROWTH_MONITOR_TAB_ID,
      kind: GROWTH_MONITOR_KIND,
      priority: 'extension',
      keepMounted: true,
      primaryNavigation: true,
      title: () => t('module.growthMonitor.navTitle'),
    },
    {
      id: DISASTER_ASSESS_TAB_ID,
      kind: DISASTER_ASSESS_KIND,
      priority: 'extension',
      keepMounted: true,
      primaryNavigation: true,
      title: () => t('module.disasterAssess.navTitle'),
    },
    {
      id: FARMING_GUIDE_TAB_ID,
      kind: FARMING_GUIDE_KIND,
      priority: 'extension',
      keepMounted: true,
      primaryNavigation: true,
      title: () => t('module.farmingGuide.navTitle'),
    },
    {
      id: SERVICE_PRODUCTS_TAB_ID,
      kind: SERVICE_PRODUCTS_KIND,
      priority: 'extension',
      keepMounted: true,
      primaryNavigation: true,
      title: () => t('products.navTitle'),
    },
    {
      id: BUSINESS_CONFIG_TAB_ID,
      kind: BUSINESS_CONFIG_KIND,
      priority: 'extension',
      keepMounted: true,
      primaryNavigation: true,
      title: () => t('config.navTitle'),
    },
  ]
}
