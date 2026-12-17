/**
 * Shared client types for module 3 (disaster monitoring and assessment).
 * @module @deepseek-ai/dsh-client-ui-agri-scene/workbench/disaster/types
 */
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type {
  AgriCatalogData,
  AgriDisasterEventCreateRequest,
  AgriDisasterEventDetail,
  AgriDisasterEventListQuery,
  AgriDisasterEventListResult,
  AgriDisasterEventPatchRequest,
  AgriDisasterEventPlotUpsertRequest,
  AgriDisasterImpactDraftRequest,
  AgriDisasterSubmitProductRequest,
  AgriDisasterSubmitProductResult,
  AgriRegionalMapSelection,
  AgriRiskAssessmentDetail,
  AgriRiskAssessmentListQuery,
  AgriRiskAssessmentListResult,
  AgriRiskReviewRequest,
  AgriRiskScanDetail,
  AgriRiskScanListQuery,
  AgriRiskScanListResult,
  AgriRiskScanRetryRequest,
  AgriRiskScanRunRequest,
  AgriRiskScenarioOption,
  AgriRiskTrack,
  AgriThematicMapImageResult,
  AgriWarningsResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { FarmingGuideTabParams, GrowthMonitorTabParams } from '../../definition.tsx'
import type { ActivePageFocus } from '../../workbench-bridge.ts'

/** Active top-level workspace tab in the disaster monitoring module. */
export type DisasterWorkspaceTab = 'monitoring' | 'events'

/** Active primary view inside the risk monitoring workspace. */
export type DisasterMonitorView = 'map' | 'list' | 'towns'

/** Track filter allowing both tracks together or a single isolated track. */
export type DisasterTrackFilter = 'all' | AgriRiskTrack

/** Client-side filter state applied to the active scan detail. */
export interface DisasterFilters {
  readonly track: DisasterTrackFilter
  readonly hazard: string
  readonly town: string
  readonly level: string
  readonly landStatus: string
  readonly forecastHours: 72 | 168 | 360
  readonly obsHours: 24 | 72 | 168
  readonly scenarioId: string
}

/** Localized translator narrowed to the agricultural scene namespace. */
export type DisasterT = TranslateNS<'scene'>

/** Host-injected RPC actions and navigation callbacks for {@link DisasterAssessPage}. */
export interface DisasterInjected {
  readonly fetchCatalog?: (() => Promise<AgriCatalogData>) | undefined
  readonly runRiskScan?: ((request?: AgriRiskScanRunRequest) => Promise<AgriRiskScanDetail>) | undefined
  readonly listRiskScans?: ((query?: AgriRiskScanListQuery) => Promise<AgriRiskScanListResult>) | undefined
  readonly getRiskScan?: ((scanId: string) => Promise<AgriRiskScanDetail>) | undefined
  readonly retryRiskScanFailed?: ((scanId: string, request?: AgriRiskScanRetryRequest) => Promise<AgriRiskScanDetail>) | undefined
  readonly listRiskAssessments?: ((query?: AgriRiskAssessmentListQuery) => Promise<AgriRiskAssessmentListResult>) | undefined
  readonly getRiskAssessment?: ((assessmentId: string) => Promise<AgriRiskAssessmentDetail>) | undefined
  readonly reviewRiskAssessment?: ((assessmentId: string, request: AgriRiskReviewRequest) => Promise<AgriRiskAssessmentDetail>) | undefined
  readonly exportRiskThematicMap?: ((title: string, region: AgriRegionalMapSelection, hours?: number) => Promise<AgriThematicMapImageResult>) | undefined
  readonly fetchWeatherWarnings?: ((areaCode?: string, scenarioId?: string) => Promise<AgriWarningsResult>) | undefined
  readonly listRiskScenarios?: (() => Promise<readonly AgriRiskScenarioOption[]>) | undefined
  readonly draftPrompt?: ((prompt: string) => void) | undefined
  readonly reportFocus?: ((focus: ActivePageFocus) => void) | undefined
  readonly openGrowth?: ((params?: GrowthMonitorTabParams) => void) | undefined
  readonly openFarming?: ((params?: FarmingGuideTabParams) => void) | undefined
  readonly openProducts?: ((productId?: string) => void) | undefined
  readonly createDisasterEvent?: ((request: AgriDisasterEventCreateRequest) => Promise<AgriDisasterEventDetail>) | undefined
  readonly listDisasterEvents?: ((query?: AgriDisasterEventListQuery) => Promise<AgriDisasterEventListResult>) | undefined
  readonly getDisasterEvent?: ((eventId: string) => Promise<AgriDisasterEventDetail>) | undefined
  readonly updateDisasterEvent?: ((eventId: string, patch: AgriDisasterEventPatchRequest) => Promise<AgriDisasterEventDetail>) | undefined
  readonly upsertDisasterEventPlot?: ((eventId: string, plotId: string, request: AgriDisasterEventPlotUpsertRequest) => Promise<AgriDisasterEventDetail>) | undefined
  readonly deleteDisasterEventPlot?: ((eventId: string, plotId: string) => Promise<AgriDisasterEventDetail>) | undefined
  readonly draftDisasterEventImpact?: ((eventId: string, request?: AgriDisasterImpactDraftRequest) => Promise<AgriDisasterEventDetail>) | undefined
  readonly submitDisasterEventProduct?: ((eventId: string, request?: AgriDisasterSubmitProductRequest) => Promise<AgriDisasterSubmitProductResult>) | undefined
}

/** Severity display order used for legend and sorting (highest first). */
export const DISASTER_LEVEL_ORDER: readonly string[] = [
  'critical',
  'high',
  'moderate',
  'low',
  'pending_missing_data',
  'not_sown',
  'none',
  'not_applicable',
]

/** Supported hazard filter values aligned with the backend rules engine. */
export const DISASTER_HAZARD_CODES: readonly string[] = [
  'heat_stress',
  'low_temperature',
  'early_frost',
  'continuous_rain',
  'heavy_rain',
  'high_wind',
  'wind_rain_lodging',
  'drought',
]
