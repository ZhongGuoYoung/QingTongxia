/** Shared Host RPC callback interfaces for the Governance Center sub-views. */
import type {
  AgriArchiveExcelExportResult,
  AgriArchiveExcelImportResult,
  AgriCatalogData,
  AgriGovernanceGrowthStage,
  AgriGovernanceGrowthStagesResult,
  AgriGovernanceGrowthStageUpsertRequest,
  AgriGovernancePlot,
  AgriGovernancePlotUpsertRequest,
  AgriGrowthTopicResult,
  AgriObservationQueryResult,
  AgriRiskRuleCreateRequest,
  AgriRiskRuleItem,
  AgriRiskRulePatch,
  AgriRiskRuleVersionCreateRequest,
  AgriRuleReplayResult,
  AgriRuleVersionActivateRequest,
  AgriRuleVersionActivateResult,
  AgriServiceTemplateCreateRequest,
  AgriServiceTemplateItem,
  AgriServiceTemplatePatchRequest,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'

/** Bound `scene` namespace translation function. */
export type SceneT = TranslateNS<'scene'>

/** Host RPC callbacks for the Governance Center tabs. */
export interface GovernanceTabsActions {
  readonly fetchGrowthTopic?: ((dateValue?: string) => Promise<AgriGrowthTopicResult>) | undefined
  readonly listGovernancePlots?: (() => Promise<readonly AgriGovernancePlot[]>) | undefined
  readonly upsertGovernancePlot?: ((payload: AgriGovernancePlotUpsertRequest) => Promise<AgriGovernancePlot>) | undefined
  readonly listGovernanceGrowthStages?: ((plotId?: string) => Promise<AgriGovernanceGrowthStagesResult>) | undefined
  readonly upsertGovernanceGrowthStage?: (
    (payload: AgriGovernanceGrowthStageUpsertRequest) => Promise<AgriGovernanceGrowthStage>
  ) | undefined
  readonly exportArchiveExcel?: ((isTemplate?: boolean) => Promise<AgriArchiveExcelExportResult>) | undefined
  readonly importArchiveExcel?: ((filename: string, base64Content: string) => Promise<AgriArchiveExcelImportResult>) | undefined
  readonly listRiskRules?: ((hazard?: string) => Promise<AgriRiskRuleItem[]>) | undefined
  readonly createRiskRule?: ((payload: AgriRiskRuleCreateRequest) => Promise<AgriRiskRuleItem>) | undefined
  readonly createRiskRuleVersion?: (
    (ruleId: string, payload: AgriRiskRuleVersionCreateRequest) => Promise<AgriRiskRuleItem>
  ) | undefined
  readonly activateRiskRuleVersion?: (
    (ruleId: string, version: string, request: AgriRuleVersionActivateRequest) => Promise<AgriRuleVersionActivateResult>
  ) | undefined
  readonly patchRiskRuleEnabled?: ((ruleId: string, enabled: boolean) => Promise<AgriRiskRuleItem>) | undefined
  readonly updateRiskRule?: ((ruleId: string, patch: AgriRiskRulePatch) => Promise<AgriRiskRuleItem>) | undefined
  readonly replayRiskRule?: ((
    ruleId: string,
    rows: readonly Readonly<Record<string, JsonValue>>[],
    overrideConditions?: Readonly<Record<string, JsonValue>>,
  ) => Promise<AgriRuleReplayResult>) | undefined
  readonly listServiceTemplates?: (() => Promise<AgriServiceTemplateItem[]>) | undefined
  readonly createServiceTemplate?: (
    (payload: AgriServiceTemplateCreateRequest) => Promise<AgriServiceTemplateItem>
  ) | undefined
  readonly updateServiceTemplate?: (
    (templateId: string, patch: AgriServiceTemplatePatchRequest) => Promise<AgriServiceTemplateItem>
  ) | undefined
  readonly fetchCatalog?: (() => Promise<AgriCatalogData>) | undefined
  readonly fetchStationObservations?: ((
    stationId: string,
    windowHours?: number,
    startTime?: string,
    endTime?: string,
  ) => Promise<AgriObservationQueryResult>) | undefined
}
