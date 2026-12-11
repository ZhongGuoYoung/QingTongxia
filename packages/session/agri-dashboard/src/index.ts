/**
 * Event-sourced agricultural dashboard state and Remote mutation service.
 * @module @deepseek-ai/dsh-agri-dashboard
 */

import { Service, type Context } from '@deepseek-ai/cordis'
import s from '@deepseek-ai/schemastery'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'
import type { ProjectionDefinition, ProjectionHandle } from '@deepseek-ai/dsh-session-projection'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { z } from 'zod'
import type { AgriDashboardChange, AgriDashboardChangeSource, AgriDashboardOperation } from './domain.ts'
import {
  AgriStationId,
  AgriPlotId,
  type AgriArchiveExcelExportResult,
  type AgriArchiveExcelImportResult,
  type AgriAudience,
  type AgriAuthLoginResult,
  type AgriAuthUser,
  type AgriCatalogData,
  type AgriComparisonQueryResult,
  type AgriDashboardPresentation,
  type AgriDashboardProjectionState,
  type AgriDashboardRef,
  type AgriDashboardSnapshot,
  type AgriDashboardUpdate,
  type AgriDashboardViewSpec,
  type AgriForecastGridItem,
  type AgriForecastQueryResult,
  type AgriForecastSourcePreference,
  type AgriGovernanceGrowthStage,
  type AgriGovernanceGrowthStagesResult,
  type AgriGovernanceGrowthStageUpsertRequest,
  type AgriGovernancePlot,
  type AgriGovernancePlotUpsertRequest,
  type AgriGridOverlayResult,
  type AgriGridPointSeriesResult,
  type AgriGridSliceResult,
  type AgriGrowthTopicResult,
  type AgriHazardType,
  type AgriKnowledgeAnchorResult,
  type AgriKnowledgeChunksResult,
  type AgriKnowledgeDocumentDetail,
  type AgriKnowledgeIndexCanaryResult,
  type AgriKnowledgeIndexRelease,
  type AgriKnowledgeIndexReleaseListResult,
  type AgriKnowledgeListQuery,
  type AgriKnowledgeListResult,
  type AgriKnowledgePurgeExpiredResult,
  type AgriKnowledgeTestRetrieveResult,
  type AgriKnowledgeUpdateRequest,
  type AgriKnowledgeUploadRequest,
  type AgriObservationQueryResult,
  type AgriPinnedTaskContext,
  type AgriPlotSummary,
  type AgriProductExportResult,
  type AgriProductSection,
  type AgriProposalStatusRecord,
  type AgriQaFeedbackResult,
  type AgriQaManualTicketResult,
  type AgriRiskAssessmentResult,
  type AgriRiskEvaluationResult,
  type AgriRiskRuleCreateRequest,
  type AgriRiskRuleItem,
  type AgriRiskRulePatch,
  type AgriRiskType,
  type AgriRuleReplayResult,
  type AgriServiceProduct,
  type AgriServiceTemplateCreateRequest,
  type AgriServiceTemplateItem,
  type AgriServiceTemplatePatchRequest,
  type AgriThematicMapArtifact,
  type AgriRegionalMapSelection,
  type AgriThematicMapImageResult,
  type AgriWarningsResult,
  type AgriWorkbenchProjectionState,
  type AgriWorkbenchProposalInput,
  type AgriWorkbenchRef,
  type AgriWorkbenchSnapshot,
} from './types.ts'
import {
  agriWorkbenchProjectionDefinition,
  parseAgriAudience,
  parsePinnedTaskContext,
  parseProposalStatusRecord,
} from './workbench.ts'
import {
  assessAgriPlotRisk,
  createAgriQaManualTicket,
  createAgriRiskRule,
  createAgriServiceTemplate,
  DEFAULT_AGRI_REQUEST_TIMEOUT_MS,
  DEFAULT_AGRI_SERVICE_BASE_URL,
  evaluateAgriPlotRisk,
  exportAgriArchiveExcel,
  exportAgriServiceProduct,
  fetchAgriCatalog,
  fetchAgriCurrentUser,
  fetchAgriGridOverlay,
  fetchAgriGridPointSeries,
  fetchAgriGridSlice,
  fetchAgriGrowthTopic,
  fetchAgriKnowledgeAnchor,
  fetchAgriPlotForecast,
  fetchAgriStationComparison,
  fetchAgriStationObservations,
  fetchAgriThematicMapImage,
  fetchAgriWeatherWarnings,
  getAgriServiceProduct,
  importAgriArchiveExcel,
  listAgriForecastGrids,
  listAgriGovernanceGrowthStages,
  listAgriGovernancePlots,
  listAgriRiskRules,
  listAgriServiceProducts,
  listAgriServiceTemplates,
  loginAgriAgentUser,
  patchAgriRiskRule,
  patchAgriRiskRuleEnabled,
  renderAgriThematicMap,
  replayAgriRiskRule,
  submitAgriQaFeedback,
  transitionAgriServiceProduct,
  updateAgriPlotStationRelation,
  updateAgriServiceProduct,
  updateAgriServiceTemplate,
  upsertAgriGovernanceGrowthStage,
  upsertAgriGovernancePlot,
} from './service-client.ts'
import {
  activateAgriKnowledgeIndexRelease,
  canaryEvalAgriKnowledgeIndexRelease,
  disableAgriKnowledgeDocument,
  getAgriKnowledgeDocumentDetail,
  listAgriKnowledgeChunks,
  listAgriKnowledgeDocuments,
  listAgriKnowledgeIndexReleases,
  purgeExpiredAgriKnowledgeVectors,
  rebuildAgriKnowledgeIndexRelease,
  reprocessAgriKnowledgeDocument,
  reviewAgriKnowledgeDocument,
  rollbackAgriKnowledgeIndexRelease,
  testAgriKnowledgeRetrieve,
  updateAgriKnowledgeDocument,
  uploadAgriKnowledgeDocument,
} from './knowledge-client.ts'

export type * from './types.ts'
export type * from './domain.ts'
export { AgriPlotId, AgriStationId } from './types.ts'
export {
  agriWorkbenchProjectionDefinition,
  applyAgriWorkbenchProjection,
  initialAgriWorkbench,
} from './workbench.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    agriDashboard: AgriDashboardService
  }
}

const timeRangeSchema = z.object({
  startTime: z.iso.datetime({ offset: true }),
  endTime: z.iso.datetime({ offset: true }),
  preset: z.enum(['24h', '7d', 'custom']),
}).strict().refine(value => Date.parse(value.startTime) <= Date.parse(value.endTime), 'startTime must not follow endTime')

const actionSchema = z.object({ type: z.string().min(1), payload: z.record(z.string(), z.json()) }).strict()
const presentationSchema = z.object({
  message: z.string(),
  actions: z.array(actionSchema),
  datasets: z.record(z.string(), z.json()),
}).strict()

const viewSchema = z.object({
  selectedPlotId: z.string().min(1).transform(AgriPlotId).optional(),
  stationIds: z.array(z.string().min(1).transform(AgriStationId)).refine(values => new Set(values).size === values.length, 'stationIds must be unique'),
  metrics: z.array(z.enum(['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture'])).min(1)
    .refine(values => new Set(values).size === values.length, 'metrics must be unique'),
  dataKind: z.enum(['observation', 'forecast']),
  timeRange: timeRangeSchema,
  soilDepthCm: z.number().positive().nullable(),
  layout: z.enum(['overlay', 'split']),
  refreshMode: z.enum(['manual', 'hourly']),
  panelOpen: z.boolean(),
  presentation: presentationSchema.nullable(),
}).strict().superRefine((value, context) => {
  if (value.metrics.includes('soilMoisture') && value.soilDepthCm === null) {
    context.addIssue({ code: 'custom', message: 'soil moisture requires a sensor depth' })
  }
  if (!value.metrics.includes('soilMoisture') && value.soilDepthCm !== null) {
    context.addIssue({ code: 'custom', message: 'sensor depth is only valid for soil moisture' })
  }
})

const snapshotSchema = viewSchema.safeExtend({
  revision: z.number().int().nonnegative(),
  updatedAt: z.number().nonnegative(),
  savedViews: z.record(z.string().min(1), viewSchema),
})

const projectionStateSchema = z.object({
  current: snapshotSchema,
  undo: z.array(viewSchema),
  failure: z.string().min(1).nullable(),
}).strict()

/**
 * Create the default Session dashboard before any gesture or model query.
 * @param now - Initial update timestamp in milliseconds.
 * @returns A new dashboard snapshot at revision zero.
 */
export function initialAgriDashboard(now = 0): AgriDashboardSnapshot {
  return {
    revision: 0,
    updatedAt: now,
    stationIds: [],
    metrics: ['temperature'],
    dataKind: 'observation',
    timeRange: { startTime: '1970-01-01T00:00:00.000Z', endTime: '1970-01-01T00:00:00.000Z', preset: '24h' },
    soilDepthCm: null,
    layout: 'overlay',
    refreshMode: 'manual',
    panelOpen: false,
    presentation: null,
    savedViews: {},
  }
}

/**
 * Copy the restorable portion of a snapshot.
 * @param snapshot - Dashboard snapshot to copy.
 * @returns Query, layout, and presentation fields without revision metadata or saved views.
 */
export function dashboardView(snapshot: AgriDashboardSnapshot): AgriDashboardViewSpec {
  const { revision: _revision, updatedAt: _updatedAt, savedViews: _savedViews, ...view } = snapshot
  return structuredClone(view)
}

/**
 * Strictly fold one durable dashboard change.
 * @param state - Current projection state.
 * @param event - Session event to apply.
 * @returns The updated projection, or the prior state for unrelated events.
 */
export function applyAgriDashboardProjection(
  state: AgriDashboardProjectionState,
  event: SessionEvent,
): AgriDashboardProjectionState {
  if (state.failure !== null || event.type !== 'agri-dashboard/change') return state
  const change = event.data
  try {
    if (change.kind !== 'agri-dashboard/change' || change.version !== 1) throw new Error('unsupported dashboard change')
    const parsed = projectionStateSchema.parse({ current: change.snapshot, undo: change.undo, failure: null })
    if (parsed.current.revision !== state.current.revision + 1) {
      throw new Error(`revision ${parsed.current.revision} does not follow ${state.current.revision}`)
    }
    if (parsed.current.updatedAt < state.current.updatedAt) throw new Error('updatedAt moved backwards')
    return parsed
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return { ...state, failure: `dashboard replay failed at session event ${event.seq}: ${message}` }
  }
}

/** Session projection used by Host tools and Web clients. */
export const agriDashboardProjectionDefinition = {
  key: 'agriDashboard',
  stateVersion: 1,
  stateSchema: projectionStateSchema,
  init: (): AgriDashboardProjectionState => ({ current: initialAgriDashboard(), undo: [], failure: null }),
  apply: applyAgriDashboardProjection,
  wire: { viewSchema: snapshotSchema, view: state => state.current },
} satisfies ProjectionDefinition<'agriDashboard', AgriDashboardProjectionState>

/** Deployment configuration. */
export interface Config {
  /** Maximum number of prior views retained by future changes. */
  maxUndoDepth?: number
  /** Base URL of the agricultural weather FastAPI service for direct standalone queries. */
  serviceBaseUrl?: string
  /** HTTP request timeout in milliseconds for direct agricultural service queries. */
  requestTimeoutMs?: number
  /** Optional Bearer token for authenticated internal workbench sessions. */
  authToken?: string
}

/** Cordis configuration schema. */
export const Config: s<Config> = s.object({
  maxUndoDepth: s.number().step(1).min(1).default(20),
  serviceBaseUrl: s.string().default(DEFAULT_AGRI_SERVICE_BASE_URL),
  requestTimeoutMs: s.number().step(1).min(1).default(DEFAULT_AGRI_REQUEST_TIMEOUT_MS),
  authToken: s.string().default(''),
})

function resolveMaxUndoDepth(value: number): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new AgriDashboardError('maxUndoDepth must be a positive safe integer', 'AGRI_DASHBOARD_INVALID')
  }
  return value
}

/** Stable dashboard-domain failure. */
export class AgriDashboardError extends Error {
  constructor(message: string, readonly code: 'AGRI_DASHBOARD_NOT_LIVE' | 'AGRI_DASHBOARD_STALE' | 'AGRI_DASHBOARD_INVALID' | 'AGRI_DASHBOARD_NO_HISTORY' | 'AGRI_DASHBOARD_VIEW_NOT_FOUND') {
    super(message)
    this.name = 'AgriDashboardError'
  }
}

/** Session-owned agricultural dashboard service and standalone FastAPI query bridge. */
export class AgriDashboardService extends TypertRemoteService {
  static inject = ['agents', 'sessionProjections']
  static Config = Config
  private readonly maxUndoDepth: number
  private readonly serviceBaseUrl: string
  private readonly requestTimeoutMs: number
  private activeAuthToken: string | undefined
  private projectionHandle!: ProjectionHandle<AgriDashboardProjectionState>
  private workbenchProjectionHandle!: ProjectionHandle<AgriWorkbenchProjectionState>

  constructor(ctx: Context, config: Config = {}) {
    super(ctx, 'agriDashboard')
    this.maxUndoDepth = resolveMaxUndoDepth(config.maxUndoDepth ?? 20)
    this.serviceBaseUrl = config.serviceBaseUrl ?? DEFAULT_AGRI_SERVICE_BASE_URL
    this.requestTimeoutMs = config.requestTimeoutMs ?? DEFAULT_AGRI_REQUEST_TIMEOUT_MS
    this.activeAuthToken = config.authToken && config.authToken.trim().length > 0 ? config.authToken.trim() : undefined
  }

  protected async [Service.init](): Promise<void> {
    const [dashboardHandle, workbenchHandle] = await Promise.all([
      this.ctx.sessionProjections.register(agriDashboardProjectionDefinition),
      this.ctx.sessionProjections.register(agriWorkbenchProjectionDefinition),
    ])
    this.projectionHandle = dashboardHandle
    this.workbenchProjectionHandle = workbenchHandle
  }

  /**
   * Authenticate an internal DSH workbench operator (`system_admin` or `business_operator`).
   * Rejects non-internal roles at the backend with `PORTAL_ACCESS_DENIED`.
   * @param username - Account username.
   * @param password - Account password.
   * @returns Access token, expiry timestamp, and resolved user profile.
   */
  @Remote('loginAgentUser')
  async loginAgentUser(username: string, password: string): Promise<AgriAuthLoginResult> {
    const result = await loginAgriAgentUser(this.serviceBaseUrl, this.requestTimeoutMs, username, password)
    this.activeAuthToken = result.accessToken
    return result
  }

  /**
   * Fetch the currently authenticated user profile and RBAC data scope.
   * @returns Authenticated user profile and portal access metadata.
   */
  @Remote('fetchCurrentUser')
  async fetchCurrentUser(): Promise<AgriAuthUser> {
    return fetchAgriCurrentUser(this.serviceBaseUrl, this.requestTimeoutMs, this.activeAuthToken)
  }

  /**
   * Get Host-only authorization for calls to the configured business service.
   * @param baseUrl - Base URL of the service that will receive the request.
   * @returns Bearer authorization for that service, when configured.
   */
  businessAuthorization(baseUrl: string): string | undefined {
    const canonical = (url: string): string => new URL(url).href.replace(/\/+$/u, '')
    if (canonical(baseUrl) !== canonical(this.serviceBaseUrl)) return undefined
    return this.activeAuthToken === undefined ? undefined : `Bearer ${this.activeAuthToken}`
  }

  /**
   * Fetch all plots and weather stations directly from the business service.
   * @returns Combined plot and station catalog with source metadata.
   */
  @Remote('fetchCatalog')
  async fetchCatalog(): Promise<AgriCatalogData> {
    return fetchAgriCatalog(this.serviceBaseUrl, this.requestTimeoutMs, this.activeAuthToken)
  }

  /**
   * Fetch hourly observations and statistics for one station without invoking an LLM.
   * @param stationId - Station identifier.
   * @param windowHours - Optional trailing window length in hours.
   * @param startTime - Optional explicit ISO-8601 start timestamp with timezone.
   * @param endTime - Optional explicit ISO-8601 end timestamp with timezone.
   * @returns Observations and normal-quality statistics.
   */
  @Remote('fetchStationObservations')
  async fetchStationObservations(
    stationId: string,
    windowHours?: number,
    startTime?: string,
    endTime?: string,
  ): Promise<AgriObservationQueryResult> {
    return fetchAgriStationObservations(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      stationId,
      windowHours,
      startTime,
      endTime,
      this.activeAuthToken,
    )
  }

  /**
   * Compare hourly observations across multiple stations over one shared interval.
   * @param stationIds - Two or more station identifiers.
   * @param windowHours - Optional trailing window length in hours.
   * @returns Shared time range and per-station observation series.
   */
  @Remote('fetchStationComparison')
  async fetchStationComparison(stationIds: readonly string[], windowHours?: number): Promise<AgriComparisonQueryResult> {
    return fetchAgriStationComparison(this.serviceBaseUrl, this.requestTimeoutMs, stationIds, windowHours)
  }

  /**
   * Fetch growth stage and forecast time series for one plot directly from the business service.
   * @param plotId - Plot identifier.
   * @param hours - Forecast horizon in hours (1–240 for grid forecasts).
   * @param sourcePreference - Optional preferred source (`auto`, `grid_forecast`, or `mock`).
   * @returns Forecast series paired with current growth stage metadata.
   */
  @Remote('fetchPlotForecast')
  async fetchPlotForecast(
    plotId: string,
    hours?: number,
    sourcePreference?: AgriForecastSourcePreference,
  ): Promise<AgriForecastQueryResult> {
    return fetchAgriPlotForecast(this.serviceBaseUrl, this.requestTimeoutMs, plotId, hours, sourcePreference)
  }

  /**
   * Fetch active official meteorological disaster warning signals.
   * @param areaCode - Optional administrative area code filter.
   * @returns Active official warnings list.
   */
  @Remote('fetchWeatherWarnings')
  async fetchWeatherWarnings(areaCode?: string): Promise<AgriWarningsResult> {
    return fetchAgriWeatherWarnings(this.serviceBaseUrl, this.requestTimeoutMs, areaCode)
  }

  /**
   * Update a plot's representative weather station relation and confirmation state.
   * @param plotId - Plot identifier.
   * @param primaryStationId - Representative station identifier.
   * @param stationRelationStatus - Confirmation state (`confirmed` or `pending`).
   * @returns Updated plot summary.
   */
  @Remote('updatePlotStationRelation')
  async updatePlotStationRelation(
    plotId: string,
    primaryStationId: string,
    stationRelationStatus?: 'confirmed' | 'pending',
  ): Promise<AgriPlotSummary> {
    return updateAgriPlotStationRelation(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      plotId,
      primaryStationId,
      stationRelationStatus ?? 'confirmed',
    )
  }

  /**
   * Execute deterministic agrometeorological risk assessment directly against the rule engine.
   * @param plotId - Plot identifier.
   * @param hours - Forecast window in hours (1–72).
   * @param riskType - Optional explicit disaster type; omit to select by active growth stage.
   * @returns Deterministic risk assessment paired with its exact forecast series and evidence.
   */
  @Remote('assessPlotRisk')
  async assessPlotRisk(plotId: string, hours?: number, riskType?: AgriRiskType): Promise<AgriRiskAssessmentResult> {
    return assessAgriPlotRisk(this.serviceBaseUrl, this.requestTimeoutMs, plotId, hours, riskType)
  }

  /**
   * List knowledge base documents with optional filters and aggregate dashboard statistics.
   * @param query - Optional filter and pagination criteria.
   * @returns Paginated documents and summary metrics.
   */
  @Remote('listKnowledgeDocuments')
  async listKnowledgeDocuments(query?: AgriKnowledgeListQuery): Promise<AgriKnowledgeListResult> {
    return listAgriKnowledgeDocuments(this.serviceBaseUrl, this.requestTimeoutMs, query, this.activeAuthToken)
  }

  /**
   * Upload a knowledge file and enqueue the observable parse-chunk-embed pipeline.
   * @param request - Base64-encoded file bytes and document metadata.
   * @returns Created document detail with initial pipeline job state.
   */
  @Remote('uploadKnowledgeDocument')
  async uploadKnowledgeDocument(request: AgriKnowledgeUploadRequest): Promise<AgriKnowledgeDocumentDetail> {
    return uploadAgriKnowledgeDocument(this.serviceBaseUrl, this.requestTimeoutMs, request, this.activeAuthToken)
  }

  /**
   * Fetch detailed metadata, pipeline job stage logs, and review audit history for one document.
   * @param documentId - Knowledge document identifier.
   * @returns Document detail payload.
   */
  @Remote('getKnowledgeDocumentDetail')
  async getKnowledgeDocumentDetail(documentId: string): Promise<AgriKnowledgeDocumentDetail> {
    return getAgriKnowledgeDocumentDetail(this.serviceBaseUrl, this.requestTimeoutMs, documentId, this.activeAuthToken)
  }

  /**
   * List parent or child chunks generated for a knowledge document.
   * @param documentId - Knowledge document identifier.
   * @param level - Chunk level (`child` or `parent`).
   * @param page - 1-based page number.
   * @param pageSize - Maximum chunks per page.
   * @returns Paginated chunk rows with anchors and vector status.
   */
  @Remote('listKnowledgeChunks')
  async listKnowledgeChunks(
    documentId: string,
    level?: 'child' | 'parent',
    page?: number,
    pageSize?: number,
  ): Promise<AgriKnowledgeChunksResult> {
    return listAgriKnowledgeChunks(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      documentId,
      level ?? 'child',
      page ?? 1,
      pageSize ?? 50,
      this.activeAuthToken,
    )
  }

  /**
   * Update metadata, tags, or validity window for a knowledge document.
   * @param documentId - Knowledge document identifier.
   * @param patch - Fields to update.
   * @returns Updated document detail.
   */
  @Remote('updateKnowledgeDocument')
  async updateKnowledgeDocument(
    documentId: string,
    patch: AgriKnowledgeUpdateRequest,
  ): Promise<AgriKnowledgeDocumentDetail> {
    return updateAgriKnowledgeDocument(this.serviceBaseUrl, this.requestTimeoutMs, documentId, patch, this.activeAuthToken)
  }

  /**
   * Approve or reject a knowledge document so it enters or remains excluded from retrieval.
   * @param documentId - Knowledge document identifier.
   * @param action - Review decision (`approve` or `reject`).
   * @param comment - Optional reviewer remark.
   * @returns Updated document detail.
   */
  @Remote('reviewKnowledgeDocument')
  async reviewKnowledgeDocument(
    documentId: string,
    action: 'approve' | 'reject',
    comment?: string,
  ): Promise<AgriKnowledgeDocumentDetail> {
    return reviewAgriKnowledgeDocument(this.serviceBaseUrl, this.requestTimeoutMs, documentId, action, comment, this.activeAuthToken)
  }

  /**
   * Soft-disable or soft-delete a knowledge document and atomically purge its pgvector embeddings.
   * @param documentId - Knowledge document identifier.
   * @param mode - Lifecycle mode (`disabled` or `deleted`).
   * @param reason - Optional reason recorded in the review audit log.
   * @returns Updated document detail with purge counts.
   */
  @Remote('disableKnowledgeDocument')
  async disableKnowledgeDocument(
    documentId: string,
    mode?: 'disabled' | 'deleted',
    reason?: string,
  ): Promise<AgriKnowledgeDocumentDetail> {
    return disableAgriKnowledgeDocument(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      documentId,
      mode ?? 'disabled',
      reason,
      this.activeAuthToken,
    )
  }

  /**
   * Re-run the parse-chunk-embed pipeline for a document (retry failure, rechunk, or restore).
   * @param documentId - Knowledge document identifier.
   * @param chunkSize - Target child chunk size in characters.
   * @param chunkOverlap - Overlap between adjacent child chunks.
   * @returns Updated document detail with new queued job.
   */
  @Remote('reprocessKnowledgeDocument')
  async reprocessKnowledgeDocument(
    documentId: string,
    chunkSize?: number,
    chunkOverlap?: number,
  ): Promise<AgriKnowledgeDocumentDetail> {
    return reprocessAgriKnowledgeDocument(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      documentId,
      chunkSize ?? 500,
      chunkOverlap ?? 80,
      this.activeAuthToken,
    )
  }

  /**
   * Purge active pgvector rows for all expired knowledge documents.
   * @returns Affected document IDs and count of deleted vectors.
   */
  @Remote('purgeExpiredKnowledgeVectors')
  async purgeExpiredKnowledgeVectors(): Promise<AgriKnowledgePurgeExpiredResult> {
    return purgeExpiredAgriKnowledgeVectors(this.serviceBaseUrl, this.requestTimeoutMs, this.activeAuthToken)
  }

  /**
   * Execute a live pgvector + BM25 + reranker retrieval query for administrator verification.
   * @param query - Search query text.
   * @param topK - Number of ranked hits to return.
   * @param filters - Optional scope filters.
   * @param indexVersion - Optional target index version identifier for canary testing.
   * @returns Ranked child hits with parent context and score breakdown.
   */
  @Remote('testKnowledgeRetrieve')
  async testKnowledgeRetrieve(
    query: string,
    topK?: number,
    filters?: {
      readonly stages?: readonly string[]
      readonly disasterTypes?: readonly string[]
      readonly regions?: readonly string[]
    },
    indexVersion?: string,
  ): Promise<AgriKnowledgeTestRetrieveResult> {
    return testAgriKnowledgeRetrieve(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      query,
      topK ?? 5,
      filters,
      indexVersion,
      this.activeAuthToken,
    )
  }

  /**
   * List pgvector index releases and active embedding worker quota metrics.
   * @returns Active index version, release list, and worker quota statistics.
   */
  @Remote('listKnowledgeIndexReleases')
  async listKnowledgeIndexReleases(): Promise<AgriKnowledgeIndexReleaseListResult> {
    return listAgriKnowledgeIndexReleases(this.serviceBaseUrl, this.requestTimeoutMs, this.activeAuthToken)
  }

  /**
   * Rebuild a new independent pgvector index version without switching the active release.
   * @param targetVersion - Target index version identifier.
   * @param notes - Optional release notes.
   * @returns Newly created index release record.
   */
  @Remote('rebuildKnowledgeIndexRelease')
  async rebuildKnowledgeIndexRelease(targetVersion: string, notes?: string): Promise<AgriKnowledgeIndexRelease> {
    return rebuildAgriKnowledgeIndexRelease(this.serviceBaseUrl, this.requestTimeoutMs, targetVersion, notes, this.activeAuthToken)
  }

  /**
   * Run canary retrieval evaluation for a candidate index release against the active version.
   * @param indexVersion - Candidate index version identifier.
   * @param queries - Evaluation queries.
   * @param topK - Optional hits per query (1–10).
   * @returns Evaluation summary and comparison breakdown.
   */
  @Remote('canaryEvalKnowledgeIndexRelease')
  async canaryEvalKnowledgeIndexRelease(
    indexVersion: string,
    queries: readonly string[],
    topK?: number,
  ): Promise<AgriKnowledgeIndexCanaryResult> {
    return canaryEvalAgriKnowledgeIndexRelease(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      indexVersion,
      queries,
      topK ?? 5,
      this.activeAuthToken,
    )
  }

  /**
   * Activate a candidate pgvector index release as the live version.
   * @param indexVersion - Target index version identifier.
   * @returns Newly activated index release record.
   */
  @Remote('activateKnowledgeIndexRelease')
  async activateKnowledgeIndexRelease(indexVersion: string): Promise<AgriKnowledgeIndexRelease> {
    return activateAgriKnowledgeIndexRelease(this.serviceBaseUrl, this.requestTimeoutMs, indexVersion, this.activeAuthToken)
  }

  /**
   * Roll back the active pgvector index version to its parent or a specified release.
   * @param targetVersion - Optional explicit rollback target version.
   * @returns Reactivated index release record.
   */
  @Remote('rollbackKnowledgeIndexRelease')
  async rollbackKnowledgeIndexRelease(targetVersion?: string): Promise<AgriKnowledgeIndexRelease> {
    return rollbackAgriKnowledgeIndexRelease(this.serviceBaseUrl, this.requestTimeoutMs, targetVersion, this.activeAuthToken)
  }

  @Remote('listForecastGrids')
  listForecastGrids(productCode?: string): Promise<AgriForecastGridItem[]> {
    return listAgriForecastGrids(this.serviceBaseUrl, this.requestTimeoutMs, productCode, this.activeAuthToken)
  }

  /**
   * Fetch Leaflet EPSG:3857 grid overlay bounds and signed image URL.
   * @param gridId - Archived forecast grid id.
   * @param validTime - Optional ISO valid timestamp.
   * @param timeIndex - Fallback time index.
   * @returns Overlay bounds and short-lived signed image URL.
   */
  @Remote('fetchGridOverlay')
  fetchGridOverlay(gridId: string, validTime?: string, timeIndex?: number): Promise<AgriGridOverlayResult> {
    return fetchAgriGridOverlay(this.serviceBaseUrl, this.requestTimeoutMs, gridId, validTime, timeIndex ?? 0, this.activeAuthToken)
  }

  /**
   * Fetch one raw 2D GRIB-parsed forecast grid slice for client Canvas grid/wind rendering.
   * @param gridId - Archived forecast grid id.
   * @param validTime - Optional ISO valid timestamp.
   * @param timeIndex - Fallback time index.
   * @returns 2D matrix slice with coordinates and optional U/V wind components.
   */
  @Remote('fetchGridSlice')
  fetchGridSlice(gridId: string, validTime?: string, timeIndex?: number): Promise<AgriGridSliceResult> {
    return fetchAgriGridSlice(this.serviceBaseUrl, this.requestTimeoutMs, gridId, validTime, timeIndex ?? 0, this.activeAuthToken)
  }

  /**
   * Sample multi-element forecast timeseries at one clicked grid coordinate.
   * @param lon - Clicked longitude.
   * @param lat - Clicked latitude.
   * @param issueTime - Optional anchor forecast issue timestamp.
   * @returns Multi-element forecast series for the nearest grid cell.
   */
  @Remote('fetchGridPointSeries')
  fetchGridPointSeries(lon: number, lat: number, issueTime?: string): Promise<AgriGridPointSeriesResult> {
    return fetchAgriGridPointSeries(this.serviceBaseUrl, this.requestTimeoutMs, lon, lat, issueTime, this.activeAuthToken)
  }

  /**
   * Evaluate six-hazard agricultural risks via the Phase-2 rules engine.
   * @param plotId - Plot identifier.
   * @param hours - Forecast window in hours.
   * @param hazards - Optional hazard subset.
   * @returns Immutable risk evaluation snapshot.
   */
  @Remote('evaluateRisk')
  evaluateRisk(plotId: string, hours?: number, hazards?: readonly AgriHazardType[]): Promise<AgriRiskEvaluationResult> {
    return evaluateAgriPlotRisk(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      { plotId, ...(hours === undefined ? {} : { hours }), ...(hazards === undefined ? {} : { hazards }) },
      this.activeAuthToken,
    )
  }

  /**
   * Render a dual-style 300dpi thematic map artifact.
   * @param style - Map style ('official_report' or 'enterprise_brief').
   * @param assessmentId - Optional linked risk assessment id.
   * @param title - Optional custom title.
   * @param element - Optional meteorological element.
   * @param region - Optional saved selection for a regional risk map.
   * @returns Session-log-safe artifact metadata.
   */
  @Remote('renderThematicMap')
  renderThematicMap(
    style?: 'official_report' | 'enterprise_brief',
    assessmentId?: string,
    title?: string,
    element?: string,
    region?: AgriRegionalMapSelection,
    mapType?: string,
    plotId?: string,
    hours?: number,
  ): Promise<AgriThematicMapArtifact> {
    return renderAgriThematicMap(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      {
        ...(style === undefined ? {} : { style }),
        ...(assessmentId === undefined ? {} : { assessmentId }),
        ...(title === undefined ? {} : { title }),
        ...(element === undefined ? {} : { element }),
        ...(region === undefined ? {} : { region }),
        ...(mapType === undefined ? {} : { mapType }),
        ...(plotId === undefined ? {} : { plotId }),
        ...(hours === undefined ? {} : { hours }),
      },
      this.activeAuthToken,
    )
  }

  /**
   * Proxy an authenticated thematic map PNG through the DSH Host as a data URL.
   * @param artifactId - Map artifact identifier.
   * @returns Base64 PNG data URL and filename for browser preview/download.
   */
  @Remote('fetchThematicMapImage')
  fetchThematicMapImage(artifactId: string): Promise<AgriThematicMapImageResult> {
    return fetchAgriThematicMapImage(this.serviceBaseUrl, this.requestTimeoutMs, artifactId, this.activeAuthToken)
  }

  /**
   * Fetch a secondary-authenticated knowledge source anchor for chat verification.
   * @param documentId - Document id.
   * @param chunkId - Chunk id.
   * @returns Verified source chunk payload.
   */
  @Remote('fetchKnowledgeAnchor')
  fetchKnowledgeAnchor(documentId: string, chunkId: string): Promise<AgriKnowledgeAnchorResult> {
    return fetchAgriKnowledgeAnchor(this.serviceBaseUrl, this.requestTimeoutMs, documentId, chunkId, this.activeAuthToken)
  }

  /**
   * Record user feedback on a QA response.
   * @param taskId - QA task id.
   * @param rating - Feedback classification.
   * @param comment - Optional note.
   * @returns Saved feedback metadata.
   */
  @Remote('submitQaFeedback')
  submitQaFeedback(
    taskId: string,
    rating: 'helpful' | 'inaccurate' | 'missing_evidence' | 'outdated',
    comment?: string,
  ): Promise<AgriQaFeedbackResult> {
    return submitAgriQaFeedback(this.serviceBaseUrl, this.requestTimeoutMs, taskId, rating, comment, this.activeAuthToken)
  }

  /**
   * Escalate a high-risk or low-confidence query to manual expert review.
   * @param query - Query or risk summary.
   * @param riskCategory - Escalation category.
   * @param taskId - Optional linked QA task id.
   * @returns Manual ticket receipt number and status.
   */
  @Remote('createQaManualTicket')
  createQaManualTicket(query: string, riskCategory?: string, taskId?: string): Promise<AgriQaManualTicketResult> {
    return createAgriQaManualTicket(this.serviceBaseUrl, this.requestTimeoutMs, query, riskCategory, taskId, this.activeAuthToken)
  }

  /**
   * List the agricultural-weather service product templates.
   * @returns All configured service product templates.
   */
  @Remote('listServiceTemplates')
  listServiceTemplates(): Promise<AgriServiceTemplateItem[]> {
    return listAgriServiceTemplates(this.serviceBaseUrl, this.requestTimeoutMs, this.activeAuthToken)
  }

  /**
   * Create a new service product template via POST /api/v1/templates.
   * @param payload - Template creation payload.
   * @returns Newly created service product template.
   */
  @Remote('createServiceTemplate')
  createServiceTemplate(payload: AgriServiceTemplateCreateRequest): Promise<AgriServiceTemplateItem> {
    return createAgriServiceTemplate(this.serviceBaseUrl, this.requestTimeoutMs, payload, this.activeAuthToken)
  }

  /**
   * Update an existing service product template via PATCH /api/v1/templates/{templateId}.
   * @param templateId - Target template identifier.
   * @param patch - Mutable template fields to update.
   * @returns Updated service product template.
   */
  @Remote('updateServiceTemplate')
  updateServiceTemplate(templateId: string, patch: AgriServiceTemplatePatchRequest): Promise<AgriServiceTemplateItem> {
    return updateAgriServiceTemplate(this.serviceBaseUrl, this.requestTimeoutMs, templateId, patch, this.activeAuthToken)
  }

  /** List service products across the 6-state review/publish workflow. */
  @Remote('listServiceProducts')
  listServiceProducts(status?: string, audience?: string, bundleGroupId?: string): Promise<AgriServiceProduct[]> {
    return listAgriServiceProducts(this.serviceBaseUrl, this.requestTimeoutMs, status, this.activeAuthToken, audience, bundleGroupId)
  }

  /** Fetch one service product with current version, diff, citations, and review logs. */
  @Remote('getServiceProduct')
  getServiceProduct(productId: string): Promise<AgriServiceProduct> {
    return getAgriServiceProduct(this.serviceBaseUrl, this.requestTimeoutMs, productId, this.activeAuthToken)
  }

  /** Save human edits on a draft or returned product with optimistic locking. */
  @Remote('updateServiceProduct')
  updateServiceProduct(
    productId: string,
    expectedLockVersion: number,
    sections: readonly AgriProductSection[],
    title?: string,
  ): Promise<AgriServiceProduct> {
    return updateAgriServiceProduct(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      productId,
      expectedLockVersion,
      sections,
      title,
      this.activeAuthToken,
    )
  }

  /** Execute a human-only 6-state product lifecycle transition. */
  @Remote('transitionServiceProduct')
  transitionServiceProduct(
    productId: string,
    action: 'submit_review' | 'return' | 'approve' | 'publish' | 'void',
    expectedLockVersion: number,
    expectedContentSha256: string,
    comment?: string,
    channel?: string,
  ): Promise<AgriServiceProduct> {
    return transitionAgriServiceProduct(
      this.serviceBaseUrl,
      this.requestTimeoutMs,
      productId,
      action,
      expectedLockVersion,
      expectedContentSha256,
      comment,
      channel,
      this.activeAuthToken,
    )
  }

  /** Export a service product as Word (.docx) or PDF (.pdf) via Host proxy. */
  @Remote('exportServiceProduct')
  exportServiceProduct(productId: string, format: 'docx' | 'pdf'): Promise<AgriProductExportResult> {
    return exportAgriServiceProduct(this.serviceBaseUrl, this.requestTimeoutMs, productId, format, this.activeAuthToken)
  }

  /** Fetch seed-corn growth-stage governance topic and recent revisions. */
  @Remote('fetchGrowthTopic')
  fetchGrowthTopic(dateValue?: string): Promise<AgriGrowthTopicResult> {
    return fetchAgriGrowthTopic(this.serviceBaseUrl, this.requestTimeoutMs, dateValue, this.activeAuthToken)
  }

  /** Download seed-corn archive Excel template or full export via Host proxy. */
  @Remote('exportArchiveExcel')
  exportArchiveExcel(isTemplate?: boolean): Promise<AgriArchiveExcelExportResult> {
    return exportAgriArchiveExcel(this.serviceBaseUrl, this.requestTimeoutMs, isTemplate === true, this.activeAuthToken)
  }

  /** Upload base64-encoded Excel workbook for validated batch import. */
  @Remote('importArchiveExcel')
  importArchiveExcel(filename: string, base64Content: string): Promise<AgriArchiveExcelImportResult> {
    return importAgriArchiveExcel(this.serviceBaseUrl, this.requestTimeoutMs, filename, base64Content, this.activeAuthToken)
  }

  /**
   * List full seed-corn plot archives from GET /api/v1/governance/plots.
   * @returns All governed plot archive records.
   */
  @Remote('listGovernancePlots')
  listGovernancePlots(): Promise<AgriGovernancePlot[]> {
    return listAgriGovernancePlots(this.serviceBaseUrl, this.requestTimeoutMs, this.activeAuthToken)
  }

  /**
   * Create or update a seed-corn plot archive via POST /api/v1/governance/plots.
   * @param payload - Plot archive fields accepted by PlotUpsertRequest.
   * @returns Saved plot archive record.
   */
  @Remote('upsertGovernancePlot')
  upsertGovernancePlot(payload: AgriGovernancePlotUpsertRequest): Promise<AgriGovernancePlot> {
    return upsertAgriGovernancePlot(this.serviceBaseUrl, this.requestTimeoutMs, payload, this.activeAuthToken)
  }

  /**
   * List growth stage schedules and revision audit logs via GET /api/v1/governance/growth-stages.
   * @param plotId - Optional plot identifier filter.
   * @returns Growth stage schedules and revision audit logs.
   */
  @Remote('listGovernanceGrowthStages')
  listGovernanceGrowthStages(plotId?: string): Promise<AgriGovernanceGrowthStagesResult> {
    return listAgriGovernanceGrowthStages(this.serviceBaseUrl, this.requestTimeoutMs, plotId, this.activeAuthToken)
  }

  /**
   * Create or update a growth stage record via POST /api/v1/governance/growth-stages.
   * @param payload - Growth stage fields accepted by GrowthStageUpsertRequest.
   * @returns Saved growth stage record.
   */
  @Remote('upsertGovernanceGrowthStage')
  upsertGovernanceGrowthStage(payload: AgriGovernanceGrowthStageUpsertRequest): Promise<AgriGovernanceGrowthStage> {
    return upsertAgriGovernanceGrowthStage(this.serviceBaseUrl, this.requestTimeoutMs, payload, this.activeAuthToken)
  }

  /** List six-hazard JSON/DSL risk rules. */
  @Remote('listRiskRules')
  listRiskRules(hazard?: string): Promise<AgriRiskRuleItem[]> {
    return listAgriRiskRules(this.serviceBaseUrl, this.requestTimeoutMs, hazard, this.activeAuthToken)
  }

  /**
   * Create a new six-hazard risk rule via POST /api/v1/rules.
   * @param payload - Rule creation payload.
   * @returns Newly created rule record.
   */
  @Remote('createRiskRule')
  createRiskRule(payload: AgriRiskRuleCreateRequest): Promise<AgriRiskRuleItem> {
    return createAgriRiskRule(this.serviceBaseUrl, this.requestTimeoutMs, payload, this.activeAuthToken)
  }

  /** Toggle a risk rule enabled flag without code changes. */
  @Remote('patchRiskRuleEnabled')
  patchRiskRuleEnabled(ruleId: string, enabled: boolean): Promise<AgriRiskRuleItem> {
    return patchAgriRiskRuleEnabled(this.serviceBaseUrl, this.requestTimeoutMs, ruleId, enabled, this.activeAuthToken)
  }

  /** Update mutable risk rule fields (threshold DSL, parameter status, level) without code changes. */
  @Remote('updateRiskRule')
  updateRiskRule(ruleId: string, patch: AgriRiskRulePatch): Promise<AgriRiskRuleItem> {
    return patchAgriRiskRule(this.serviceBaseUrl, this.requestTimeoutMs, ruleId, patch, this.activeAuthToken)
  }

  /**
   * Replay a risk rule deterministically against weather rows. When
   * `overrideConditions` is given, the proposed DSL is evaluated without
   * persisting it, for before/after threshold comparison.
   */
  @Remote('replayRiskRule')
  replayRiskRule(
    ruleId: string,
    rows: readonly Readonly<Record<string, JsonValue>>[],
    overrideConditions?: Readonly<Record<string, JsonValue>>,
  ): Promise<AgriRuleReplayResult> {
    return replayAgriRiskRule(this.serviceBaseUrl, this.requestTimeoutMs, ruleId, rows, overrideConditions, this.activeAuthToken)
  }

  /**
   * Read the current durable dashboard.
   * @param agent - Live agent whose Session owns the dashboard.
   * @returns A detached copy of the current snapshot.
   */
  @Remote('get')
  get(agent: Agent): AgriDashboardSnapshot {
    this.assertLive(agent)
    return structuredClone(this.state(agent.session).current)
  }

  /**
   * Select exactly one station from a map gesture and clear the current plot.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param ref - Expected dashboard revision.
   * @param stationId - Station selected on the map.
   * @returns The committed dashboard snapshot.
   */
  @Remote('selectStation')
  selectStation(agent: Agent, ref: AgriDashboardRef, stationId: string): AgriDashboardSnapshot {
    const id = AgriStationId(stationId)
    return this.mutate(agent, ref, 'update', 'mouse', { selectedPlotId: null, stationIds: [id], panelOpen: false, presentation: null })
  }

  /**
   * Select one plot and its primary station from a map gesture.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param ref - Expected dashboard revision.
   * @param plotId - Plot selected on the map.
   * @param stationId - Plot's primary weather station.
   * @returns The committed dashboard snapshot.
   */
  @Remote('selectPlot')
  selectPlot(agent: Agent, ref: AgriDashboardRef, plotId: string, stationId: string): AgriDashboardSnapshot {
    return this.mutate(agent, ref, 'update', 'mouse', {
      selectedPlotId: AgriPlotId(plotId),
      stationIds: [AgriStationId(stationId)],
      panelOpen: false,
      presentation: null,
    })
  }

  /**
   * Change the visible metrics from a toolbar gesture.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param ref - Expected dashboard revision.
   * @param metrics - Non-empty metrics to display.
   * @param soilDepthCm - Sensor depth used when soil moisture is selected.
   * @returns The committed dashboard snapshot.
   */
  @Remote('setMetrics')
  setMetrics(agent: Agent, ref: AgriDashboardRef, metrics: NonNullable<AgriDashboardUpdate['metrics']>, soilDepthCm?: number): AgriDashboardSnapshot {
    if (metrics.length === 0) throw new AgriDashboardError('at least one metric is required', 'AGRI_DASHBOARD_INVALID')
    return this.mutate(agent, ref, 'update', 'toolbar', {
      metrics,
      soilDepthCm: metrics.includes('soilMoisture') ? soilDepthCm ?? 20 : null,
    })
  }

  /**
   * Restore the prior query and layout state.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param ref - Expected dashboard revision.
   * @returns The restored dashboard snapshot.
   */
  @Remote('undo')
  undo(agent: Agent, ref: AgriDashboardRef): AgriDashboardSnapshot {
    const state = this.prepare(agent, ref)
    const prior = state.undo[0]
    if (prior === undefined) throw new AgriDashboardError('dashboard has no previous view', 'AGRI_DASHBOARD_NO_HISTORY')
    return this.commit(agent, state, 'undo', 'toolbar', prior, state.undo.slice(1), state.current.savedViews)
  }

  /**
   * Save the current query, layout, presentation, and refresh mode by name.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param ref - Expected dashboard revision.
   * @param name - Non-empty Session-local view name.
   * @returns The dashboard snapshot containing the saved view.
   */
  @Remote('saveView')
  saveView(agent: Agent, ref: AgriDashboardRef, name: string): AgriDashboardSnapshot {
    const state = this.prepare(agent, ref)
    const key = name.trim()
    if (key.length === 0) throw new AgriDashboardError('saved view name must not be empty', 'AGRI_DASHBOARD_INVALID')
    const savedViews = { ...state.current.savedViews, [key]: dashboardView(state.current) }
    return this.commit(agent, state, 'save-view', 'toolbar', dashboardView(state.current), state.undo, savedViews)
  }

  /**
   * Open one named Session view.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param ref - Expected dashboard revision.
   * @param name - Existing Session-local view name.
   * @returns The restored dashboard snapshot.
   */
  @Remote('openView')
  openView(agent: Agent, ref: AgriDashboardRef, name: string): AgriDashboardSnapshot {
    const state = this.prepare(agent, ref)
    const view = state.current.savedViews[name]
    if (view === undefined) throw new AgriDashboardError(`saved view ${JSON.stringify(name)} was not found`, 'AGRI_DASHBOARD_VIEW_NOT_FOUND')
    return this.commit(agent, state, 'open-view', 'toolbar', view, this.nextUndo(state), state.current.savedViews)
  }

  /**
   * Apply one model-requested partial replacement.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param request - Validated fields to replace.
   * @returns The committed dashboard snapshot.
   */
  updateFromModel(agent: Agent, request: AgriDashboardUpdate): AgriDashboardSnapshot {
    const state = this.state(agent.session)
    this.assertLive(agent)
    return this.mutate(agent, { revision: state.current.revision }, 'update', 'model', request)
  }

  /**
   * Apply the exact controlled presentation produced by a model tool.
   * @param agent - Live agent whose Session owns the dashboard.
   * @param request - Query and layout fields paired with the presentation.
   * @param presentation - Controlled actions and datasets to persist.
   * @returns The committed dashboard snapshot with its panel open.
   */
  presentFromModel(agent: Agent, request: AgriDashboardUpdate, presentation: AgriDashboardPresentation): AgriDashboardSnapshot {
    return this.updateFromModel(agent, { ...request, presentation, panelOpen: true })
  }

  private mutate(
    agent: Agent,
    ref: AgriDashboardRef,
    operation: AgriDashboardOperation,
    source: AgriDashboardChangeSource,
    request: AgriDashboardUpdate,
  ): AgriDashboardSnapshot {
    const state = this.prepare(agent, ref)
    if (Object.keys(request).length === 0) throw new AgriDashboardError('dashboard update is empty', 'AGRI_DASHBOARD_INVALID')
    const queryChanged = request.selectedPlotId !== undefined || request.stationIds !== undefined || request.timeRange !== undefined || request.dataKind !== undefined
    const presentation = request.presentation !== undefined
      ? request.presentation
      : queryChanged
        ? null
        : this.rewritePresentation(state.current.presentation, request)
    const { selectedPlotId: _selectedPlotId, ...withoutSelectedPlot } = dashboardView(state.current)
    const base = request.selectedPlotId === null ? withoutSelectedPlot : dashboardView(state.current)
    const { selectedPlotId: _clearedPlotId, ...requestWithoutSelectedPlot } = request
    const normalizedRequest = request.selectedPlotId === null ? requestWithoutSelectedPlot : request
    const view = viewSchema.parse({ ...base, ...normalizedRequest, presentation })
    return this.commit(agent, state, operation, source, view, this.nextUndo(state), state.current.savedViews)
  }

  /** Keep a reusable dataset aligned with toolbar metric/layout/panel changes. */
  private rewritePresentation(
    presentation: AgriDashboardPresentation | null,
    request: AgriDashboardUpdate,
  ): AgriDashboardPresentation | null {
    if (presentation === null) return null
    const actions = presentation.actions.map((item) => {
      if (item.type !== 'chart.render') return item
      return {
        ...item,
        payload: {
          ...item.payload,
          ...(request.metrics === undefined ? {} : { metrics: [...request.metrics] }),
          ...(request.layout === undefined ? {} : { layout: request.layout }),
        },
      }
    })
    return { ...presentation, actions }
  }

  private prepare(agent: Agent, ref: AgriDashboardRef): AgriDashboardProjectionState {
    this.assertLive(agent)
    const state = this.state(agent.session)
    if (ref.revision !== state.current.revision) {
      throw new AgriDashboardError(`stale dashboard revision ${ref.revision}; current is ${state.current.revision}`, 'AGRI_DASHBOARD_STALE')
    }
    return state
  }

  private state(session: Session): AgriDashboardProjectionState {
    const state = this.projectionHandle.stateOf(session)
    if (state.failure !== null) throw new Error(state.failure)
    return state
  }

  private nextUndo(state: AgriDashboardProjectionState): readonly AgriDashboardViewSpec[] {
    return [dashboardView(state.current), ...state.undo].slice(0, this.maxUndoDepth)
  }

  private commit(
    agent: Agent,
    state: AgriDashboardProjectionState,
    operation: AgriDashboardOperation,
    source: AgriDashboardChangeSource,
    view: AgriDashboardViewSpec,
    undo: readonly AgriDashboardViewSpec[],
    savedViews: Readonly<Record<string, AgriDashboardViewSpec>>,
  ): AgriDashboardSnapshot {
    const snapshot = snapshotSchema.parse({
      ...view,
      revision: state.current.revision + 1,
      updatedAt: Math.max(Date.now(), state.current.updatedAt),
      savedViews,
    })
    const change: AgriDashboardChange = {
      kind: 'agri-dashboard/change',
      version: 1,
      operation,
      source,
      snapshot,
      undo: structuredClone([...undo]),
    }
    agent.session.append('agri-dashboard/change', change)
    return structuredClone(this.state(agent.session).current)
  }

  /**
   * Read the current independent workbench collaboration state.
   * @param agent - Live agent whose Session owns the workbench projection.
   * @returns Detached copy of the current workbench snapshot.
   */
  @Remote('getWorkbench')
  getWorkbench(agent: Agent): AgriWorkbenchSnapshot {
    this.assertLive(agent)
    return structuredClone(this.workbenchState(agent.session).current)
  }

  /**
   * Pin or clear the active Session's default task context pointer.
   * @param agent - Live agent whose Session owns the workbench projection.
   * @param ref - Expected workbench revision for compare-and-set.
   * @param pinned - Pinned task context pointer, or null to unbind.
   * @returns Committed workbench snapshot.
   */
  @Remote('pinWorkbenchContext')
  pinWorkbenchContext(agent: Agent, ref: AgriWorkbenchRef, pinned: AgriPinnedTaskContext | null): AgriWorkbenchSnapshot {
    const state = this.prepareWorkbench(agent, ref)
    const normalized = parsePinnedTaskContext(pinned)
    const revision = state.current.revision + 1
    const updatedAt = Math.max(Date.now(), state.current.updatedAt)
    agent.session.append('agri-workbench/context-pinned', {
      kind: 'agri-workbench/context-pinned',
      version: 1,
      revision,
      pinned: normalized,
      updatedAt,
    })
    return structuredClone(this.workbenchState(agent.session).current)
  }

  /**
   * Persist the active Session's target service audience.
   * @param agent - Live agent whose Session owns the workbench projection.
   * @param ref - Expected workbench revision for compare-and-set.
   * @param audience - Target audience (`meteorology`, `agriculture`, or `grower`).
   * @returns Committed workbench snapshot.
   */
  @Remote('setWorkbenchAudience')
  setWorkbenchAudience(agent: Agent, ref: AgriWorkbenchRef, audience: AgriAudience): AgriWorkbenchSnapshot {
    const state = this.prepareWorkbench(agent, ref)
    const normalized = parseAgriAudience(audience)
    const revision = state.current.revision + 1
    const updatedAt = Math.max(Date.now(), state.current.updatedAt)
    agent.session.append('agri-workbench/audience-set', {
      kind: 'agri-workbench/audience-set',
      version: 1,
      revision,
      audience: normalized,
      updatedAt,
    })
    return structuredClone(this.workbenchState(agent.session).current)
  }

  /**
   * Record or transition an AI patch proposal lifecycle state (`pending`, `staged`, `saved`, `rejected`, `stale`).
   * @param agent - Live agent whose Session owns the workbench projection.
   * @param ref - Expected workbench revision for compare-and-set.
   * @param proposal - Lightweight proposal status record without server timestamp.
   * @returns Committed workbench snapshot.
   */
  @Remote('recordWorkbenchProposal')
  recordWorkbenchProposal(agent: Agent, ref: AgriWorkbenchRef, proposal: AgriWorkbenchProposalInput): AgriWorkbenchSnapshot {
    const state = this.prepareWorkbench(agent, ref)
    return this.appendWorkbenchProposal(agent, state, proposal)
  }

  /**
   * Record an initial or updated proposal status directly from a Host model tool.
   * @param agent - Live agent whose Session owns the workbench projection.
   * @param proposal - Lightweight proposal status record without server timestamp.
   * @returns Committed workbench snapshot.
   */
  recordProposalFromModel(agent: Agent, proposal: AgriWorkbenchProposalInput): AgriWorkbenchSnapshot {
    this.assertLive(agent)
    const state = this.workbenchState(agent.session)
    return this.appendWorkbenchProposal(agent, state, proposal)
  }

  private appendWorkbenchProposal(
    agent: Agent,
    state: AgriWorkbenchProjectionState,
    proposal: AgriWorkbenchProposalInput,
  ): AgriWorkbenchSnapshot {
    const revision = state.current.revision + 1
    const updatedAt = Math.max(Date.now(), state.current.updatedAt)
    const record: AgriProposalStatusRecord = parseProposalStatusRecord({
      ...proposal,
      updatedAt,
    })
    agent.session.append('agri-workbench/proposal-status', {
      kind: 'agri-workbench/proposal-status',
      version: 1,
      revision,
      proposal: record,
      updatedAt,
    })
    return structuredClone(this.workbenchState(agent.session).current)
  }

  private prepareWorkbench(agent: Agent, ref: AgriWorkbenchRef): AgriWorkbenchProjectionState {
    this.assertLive(agent)
    const state = this.workbenchState(agent.session)
    if (ref.revision !== state.current.revision) {
      throw new AgriDashboardError(`stale workbench revision ${ref.revision}; current is ${state.current.revision}`, 'AGRI_DASHBOARD_STALE')
    }
    return state
  }

  private workbenchState(session: Session): AgriWorkbenchProjectionState {
    const state = this.workbenchProjectionHandle.stateOf(session)
    if (state.failure !== null) throw new Error(state.failure)
    return state
  }

  private assertLive(agent: Agent): void {
    if (this.ctx.agents.get(agent.id) !== agent) {
      throw new AgriDashboardError(`agent ${JSON.stringify(agent.id)} is not live`, 'AGRI_DASHBOARD_NOT_LIVE')
    }
  }
}

/** Cordis plugin entry. */
export default AgriDashboardService

/**
 * Convert presentation metadata into the dashboard's JSON-safe presentation.
 * @param value - Tool presentation metadata.
 * @returns A dashboard presentation with an explicit dataset registry.
 */
export function dashboardPresentation(value: {
  readonly message: string
  readonly ui_actions: readonly { readonly type: string; readonly payload: Readonly<Record<string, JsonValue>> }[]
  readonly datasets?: Readonly<Record<string, JsonValue>>
}): AgriDashboardPresentation {
  return { message: value.message, actions: [...value.ui_actions], datasets: value.datasets ?? {} }
}
