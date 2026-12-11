/**
 * JSON-safe agricultural dashboard state shared by Host and Client.
 * @module @deepseek-ai/dsh-agri-dashboard/types
 */

import type { Branded } from '@deepseek-ai/dsh-brand'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'

/** Opaque weather-station identifier. */
export type AgriStationId = Branded<'AgriStationId'>

/** Opaque agricultural-plot identifier. */
export type AgriPlotId = Branded<'AgriPlotId'>

/**
 * Validate and brand a non-empty plot identifier.
 * @param value - Raw plot identifier.
 * @returns The trimmed, upper-case plot identifier.
 */
export function AgriPlotId(value: string): AgriPlotId {
  const normalized = value.trim().toUpperCase()
  if (normalized.length === 0) throw new TypeError('plot id must not be empty')
  return normalized as AgriPlotId
}

/**
 * Validate and brand a non-empty station identifier.
 * @param value - Raw station identifier.
 * @returns The trimmed, upper-case station identifier.
 */
export function AgriStationId(value: string): AgriStationId {
  const normalized = value.trim().toUpperCase()
  if (normalized.length === 0) throw new TypeError('station id must not be empty')
  return normalized as AgriStationId
}

/** Dashboard weather element. */
export type AgriMetric = 'temperature' | 'humidity' | 'windSpeed' | 'precipitation' | 'soilMoisture'

/** Observation or forecast dataset family. */
export type AgriDataKind = 'observation' | 'forecast'

/** Multi-station chart arrangement. */
export type AgriChartLayout = 'overlay' | 'split'

/** Refresh behavior saved with the view. */
export type AgriRefreshMode = 'manual' | 'hourly'

/** Explicit time interval displayed and queried by the dashboard. */
export interface AgriTimeRange {
  /** Inclusive ISO-8601 start time. */
  readonly startTime: string
  /** Inclusive ISO-8601 end time. */
  readonly endTime: string
  /** User-facing preset when one produced the concrete interval. */
  readonly preset: '24h' | '7d' | 'custom'
}

/** One validated Host presentation action. */
export interface AgriDashboardAction {
  /** Action discriminator accepted by the agricultural scene Client. */
  readonly type: string
  /** JSON payload consumed by that action. */
  readonly payload: Readonly<Record<string, JsonValue>>
}

/** Complete controlled presentation paired with query conditions. */
export interface AgriDashboardPresentation {
  /** Summary shown beside the rendered result. */
  readonly message: string
  /** Ordered map/chart/panel actions. */
  readonly actions: AgriDashboardAction[]
  /** Datasets referenced by actions. */
  readonly datasets: Readonly<Record<string, JsonValue>>
}

/** Query and layout settings that form one restorable dashboard view. */
export interface AgriDashboardViewSpec {
  /** Plot selected by the latest map or model interaction, when available. */
  readonly selectedPlotId?: AgriPlotId | undefined
  /** Selected stations in comparison order. */
  readonly stationIds: AgriStationId[]
  /** Active weather elements in display order. */
  readonly metrics: AgriMetric[]
  /** Active data family. */
  readonly dataKind: AgriDataKind
  /** Concrete query interval. */
  readonly timeRange: AgriTimeRange
  /** Required sensor depth for soil moisture, otherwise null. */
  readonly soilDepthCm: number | null
  /** Multi-station presentation arrangement. */
  readonly layout: AgriChartLayout
  /** Saved refresh behavior. */
  readonly refreshMode: AgriRefreshMode
  /** Whether the chart dock is open. */
  readonly panelOpen: boolean
  /** Controlled presentation matching these conditions, or null before the first query. */
  readonly presentation: AgriDashboardPresentation | null
}

/** Current durable dashboard including named saved views. */
export interface AgriDashboardSnapshot extends AgriDashboardViewSpec {
  /** Monotonic compare-and-set revision. */
  readonly revision: number
  /** Last mutation epoch milliseconds. */
  readonly updatedAt: number
  /** Named views available when this Session is reopened. */
  readonly savedViews: Readonly<Record<string, AgriDashboardViewSpec>>
}

/** Client projection of the current dashboard. */
export type AgriDashboardProjection = AgriDashboardSnapshot

/** Exact current revision used by compare-and-set mutations. */
export interface AgriDashboardRef {
  /** Expected current revision. */
  readonly revision: number
}

/** Partial query/layout replacement. At least one field must be present. */
export interface AgriDashboardUpdate {
  readonly selectedPlotId?: AgriPlotId | null
  readonly stationIds?: readonly AgriStationId[]
  readonly metrics?: readonly AgriMetric[]
  readonly dataKind?: AgriDataKind
  readonly timeRange?: AgriTimeRange
  readonly soilDepthCm?: number | null
  readonly layout?: AgriChartLayout
  readonly refreshMode?: AgriRefreshMode
  readonly panelOpen?: boolean
  readonly presentation?: AgriDashboardPresentation | null
}

/** Host projection state with deterministic undo history and replay failure. */
export interface AgriDashboardProjectionState {
  readonly current: AgriDashboardSnapshot
  readonly undo: AgriDashboardViewSpec[]
  readonly failure: string | null
}

/** Station health status returned by the agricultural weather service. */
export type AgriStationHealth = 'normal' | 'warning' | 'danger' | 'offline' | 'no_data'

/** Risk category supported by the deterministic agricultural risk service. */
export type AgriRiskType = 'heat_stress' | 'low_temperature' | 'wind_rain_lodging'

/** Five-element scalar weather readings (individual elements may be null when sensors do not report them). */
export interface AgriMetricReadings {
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
}

/** Traceable evidence entry returned by the agricultural weather service. */
export interface AgriEvidenceItem {
  readonly sourceType: string
  readonly sourceId: string
  readonly description: string
}

/** Plot master record displayed by standalone dashboard and risk views. */
export interface AgriPlotSummary {
  readonly plotId: string
  readonly plotName: string
  readonly town: string
  readonly village: string
  readonly areaMu: number
  readonly cropType: string
  readonly variety: string
  readonly primaryStationId: string
  readonly stationRelationStatus?: 'confirmed' | 'pending'
  readonly enterpriseName: string | null
  readonly sowingDate: string | null
  readonly expectedHarvestDate: string | null
  readonly dataSource: string | null
}

/** Weather station master record and latest snapshot reading. */
export interface AgriStationSummary {
  readonly stationId: string
  readonly stationName: string
  readonly longitude: number
  readonly latitude: number
  readonly snapshotTime: string
  readonly deviceStatus: string | null
  readonly status: AgriStationHealth
  readonly observedAt: string | null
  readonly latest: AgriMetricReadings | null
}

/** GeoJSON polygon feature representing one agricultural plot boundary. */
export interface AgriPlotGeoJsonFeature {
  readonly type: 'Feature'
  readonly geometry: Readonly<{
    readonly type: 'Polygon'
    readonly coordinates: readonly (readonly (readonly [number, number])[])[]
  }>
  readonly properties: Readonly<Record<string, JsonValue>>
}

/** GeoJSON FeatureCollection of plot boundaries returned alongside catalog summaries. */
export interface AgriPlotGeoJsonCollection {
  readonly type: 'FeatureCollection'
  readonly features: readonly AgriPlotGeoJsonFeature[]
}

/** Combined plot and station catalog fetched directly from the business service. */
export interface AgriCatalogData {
  readonly plots: AgriPlotSummary[]
  readonly stations: AgriStationSummary[]
  /** Optional GeoJSON plot boundaries preserved from the plots endpoint for map rendering. */
  readonly plotsGeoJson?: AgriPlotGeoJsonCollection
  readonly sourceKind: 'mock' | 'real'
  readonly datasetVersion: string | null
  readonly traceId: string
}

/** One hourly weather station observation row. */
export interface AgriObservationPoint {
  readonly time: string
  readonly quality: string
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
}

/** Extreme value summary for one element across an observation window. */
export interface AgriMetricExtreme {
  readonly minimum: number
  readonly minimumTime: string
  readonly maximum: number
  readonly maximumTime: string
}

/** Service-calculated statistics over normal-quality observation rows. */
export interface AgriObservationStats {
  readonly stationId: string
  readonly startTime: string | null
  readonly endTime: string | null
  readonly expectedCount: number | null
  readonly observedCount: number
  readonly validCount: number
  readonly complete: boolean
  readonly metrics: Readonly<Record<string, AgriMetricExtreme | null>>
  readonly precipitationSumMm: number | null
}

/** Observation freshness classification for staleness warnings. */
export interface AgriDataFreshness {
  readonly latestTime: string | null
  readonly delayMinutes: number | null
  readonly isStale: boolean
  readonly freshnessLevel: 'fresh' | 'delayed' | 'expired'
}

/** Direct observation and statistics query result for one station. */
export interface AgriObservationQueryResult {
  readonly stationId: string
  readonly startTime: string | null
  readonly endTime: string | null
  readonly rows: AgriObservationPoint[]
  readonly statistics: AgriObservationStats
  readonly freshness?: AgriDataFreshness
  readonly sourceKind: 'mock' | 'real'
  readonly datasetVersion: string | null
  readonly traceId: string
}

/** One station series inside a multi-station comparison query. */
export interface AgriComparisonStationSeries {
  readonly stationId: string
  readonly rows: AgriObservationPoint[]
}

/** Shared-window multi-station observation comparison result. */
export interface AgriComparisonQueryResult {
  readonly startTime: string
  readonly endTime: string
  readonly series: AgriComparisonStationSeries[]
  readonly sourceKind: 'mock' | 'real'
  readonly datasetVersion: string | null
  readonly traceId: string
}

/** Active growth stage record resolved for one plot. */
export interface AgriGrowthStageInfo {
  readonly growthRecordId: string
  readonly plotId: string
  readonly stageCode: string
  readonly stageName: string
  readonly startDate: string
  readonly endDate: string
  readonly effectiveDate: string
}

/** One forecast point (supports nullable values for missing samples). */
export interface AgriForecastPoint {
  readonly time: string
  readonly leadHours: number
  readonly temperature: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly precipitation: number | null
  readonly soilMoisture: number | null
  readonly status: 'ok' | 'missing' | 'suspect'
}

/** Preferred upstream source for plot forecast queries. */
export type AgriForecastSourcePreference = 'auto' | 'grid_forecast' | 'mock'

/** Official meteorological disaster warning signal (distinct from rule-based risk). */
export interface AgriWeatherWarning {
  readonly warningId: string
  readonly hazardType: string
  readonly severity: string
  readonly areaCode: string
  readonly areaName: string | null
  readonly issuedAt: string
  readonly expiresAt: string | null
  readonly status: string
  readonly headline: string
  readonly content: string
  readonly sourceKind: string
  readonly isMock: boolean
}

/** Official meteorological warnings list returned by the business service. */
export interface AgriWarningsResult {
  readonly warnings: AgriWeatherWarning[]
  readonly traceId: string
}

/** Authenticated agricultural service user identity, roles, and data scope. */
export interface AgriAuthUser {
  readonly userId: string
  readonly username: string
  readonly displayName: string
  readonly orgId: string | null
  readonly roleCodes: string[]
  readonly permissions: string[]
  readonly allowedPortals: string[]
  readonly dataScope: {
    readonly isGlobal: boolean
    readonly towns: string[]
    readonly targetIds: string[]
    readonly plotIds: string[]
  }
}

/** Login response returned when authenticating an internal DSH workbench operator. */
export interface AgriAuthLoginResult {
  readonly accessToken: string
  readonly expiresAt: number
  readonly user: AgriAuthUser
}

/** Direct plot forecast query result paired with growth stage metadata. */
export interface AgriForecastQueryResult {
  readonly plotId: string
  readonly stationId: string
  readonly forecastRunId: string
  readonly issueTime: string
  readonly validFrom: string
  readonly validTo: string
  readonly hours: number
  readonly stepHours?: number | null
  readonly productRuns?: Readonly<Record<string, { readonly issueTime: string; readonly stepHours: readonly number[] }>>
  readonly missingProducts?: readonly string[]
  readonly precipitationProduct?: 'pre_ots' | 'pre_ots_12'
  readonly extractionMethod?: string | null
  readonly growthStage: AgriGrowthStageInfo
  readonly rows: AgriForecastPoint[]
  readonly sourceKind: 'mock' | 'real'
  readonly datasetVersion: string | null
  readonly traceId: string
}

/** Threshold predicate returned by the deterministic risk engine. */
export interface AgriThresholdClause {
  readonly key: string
  readonly operator: string
  readonly value: number
}

/** Deterministic risk assessment payload paired with its exact forecast series and evidence. */
export interface AgriRiskAssessmentResult {
  readonly plotId: string
  readonly stationId: string
  readonly growthStage: AgriGrowthStageInfo
  readonly riskType: AgriRiskType
  readonly riskLevel: string
  readonly maxTemperatureC: number
  readonly minTemperatureC: number | null
  readonly maxWindSpeedMs: number | null
  readonly maxHourlyPrecipitationMm: number | null
  readonly thresholdC: number | null
  readonly thresholds: AgriThresholdClause[]
  readonly continuousHours: number
  readonly riskStart: string | null
  readonly riskEnd: string | null
  readonly ruleIds: string[]
  readonly ruleVersion: string | null
  readonly ruleAuthority: string | null
  readonly ruleParameterStatus: string | null
  readonly forecastRunId: string
  readonly datasetRef: string
  readonly reportTemplateId: string
  readonly issueTime: string
  readonly hours: number
  readonly forecastRows: AgriForecastPoint[]
  readonly evidence: AgriEvidenceItem[]
  readonly sourceKind: 'mock' | 'real'
  readonly datasetVersion: string | null
  readonly traceId: string
}

/** Official knowledge categories aligned with the 7-subbase specification. */
export type AgriKnowledgeCategory =
  | 'material'
  | 'rule'
  | 'growth_advice'
  | 'case'
  | 'expert_exp'
  | 'template'
  | 'indicator'

/** Observable processing pipeline state for an uploaded knowledge document. */
export type AgriKnowledgePipelineStatus =
  | 'queued'
  | 'parsing'
  | 'chunking'
  | 'embedding'
  | 'completed'
  | 'failed'

/** Business review state governing whether a document may enter retrieval. */
export type AgriKnowledgeReviewStatus = 'pending_review' | 'approved' | 'rejected'

/** Lifecycle state of a knowledge document. */
export type AgriKnowledgeLifecycleStatus = 'active' | 'disabled' | 'deleted'

/** One knowledge document record returned by the management service. */
export interface AgriKnowledgeDocument {
  readonly documentId: string
  readonly documentVersion: string
  readonly category: AgriKnowledgeCategory | string
  readonly title: string
  readonly originalFilename: string | null
  readonly mimeType: string | null
  readonly fileSizeBytes: number | null
  readonly sourceOrg: string
  readonly authorityNote: string | null
  readonly fileHash: string | null
  readonly areaScope: string[]
  readonly growthScope: string[]
  readonly hazardType: string[]
  readonly validFrom: string | null
  readonly validTo: string | null
  readonly isAuthoritative: boolean
  readonly isMock: boolean
  readonly lifecycleStatus: AgriKnowledgeLifecycleStatus | string
  readonly reviewStatus: AgriKnowledgeReviewStatus | string
  readonly pipelineStatus: AgriKnowledgePipelineStatus | string
  readonly pipelineError: string | null
  readonly chunkCount: number
  readonly activeVectorCount: number
  readonly embeddingModel: string | null
  readonly indexVersion: string
  readonly createdBy: string | null
  readonly createdAt: string | null
  readonly updatedAt: string | null
  readonly disabledAt: string | null
  readonly disabledBy: string | null
  readonly disabledReason: string | null
  readonly duplicateOf: string | null
  readonly sourceKind?: string | null
  readonly extractVerificationStatus?: string | null
  readonly isExpired: boolean
  readonly isSearchable: boolean
}

/** Aggregate statistics displayed at the top of the knowledge management dashboard. */
export interface AgriKnowledgeStats {
  readonly totalDocuments: number
  readonly searchableDocuments: number
  readonly pendingReviewDocuments: number
  readonly processingDocuments: number
  readonly disabledDocuments: number
  readonly expiredDocuments: number
  readonly totalActiveVectors: number
}

/** Paginated knowledge document listing paired with dashboard summary counts. */
export interface AgriKnowledgeListResult {
  readonly items: AgriKnowledgeDocument[]
  readonly total: number
  readonly page: number
  readonly pageSize: number
  readonly stats: AgriKnowledgeStats
}

/** One stage log entry emitted by the observable ingestion pipeline. */
export interface AgriKnowledgeStageLog {
  readonly stage: string
  readonly status: string
  readonly timestamp?: string
  readonly durationMs?: number
  readonly warnings?: string[]
  readonly error?: string
  readonly stats?: Readonly<Record<string, JsonValue>>
  readonly parentCount?: number
  readonly childCount?: number
  readonly vectorCount?: number
  readonly embeddingModel?: string
  readonly dimension?: number
}

/** One observable ingestion / reprocess job record. */
export interface AgriKnowledgeIngestionJob {
  readonly jobId: string
  readonly documentId: string
  readonly jobType: string
  readonly status: string
  readonly currentStage: string
  readonly progressPct: number
  readonly chunkSize: number
  readonly chunkOverlap: number
  readonly stageLogs: AgriKnowledgeStageLog[]
  readonly errorStage: string | null
  readonly errorMessage: string | null
  readonly triggeredBy: string | null
  readonly startedAt: string | null
  readonly finishedAt: string | null
  readonly createdAt: string | null
}

/** One review or lifecycle audit event for a knowledge document. */
export interface AgriKnowledgeReviewLog {
  readonly reviewId: string
  readonly documentId: string
  readonly documentVersion: string
  readonly action: string
  readonly actorId: string
  readonly actorRole: string | null
  readonly comment: string | null
  readonly createdAt: string | null
}

/** Detailed document payload with latest/recent pipeline jobs and review history. */
export interface AgriKnowledgeDocumentDetail {
  readonly document: AgriKnowledgeDocument
  readonly latestJob: AgriKnowledgeIngestionJob | null
  readonly jobs: AgriKnowledgeIngestionJob[]
  readonly reviewLogs: AgriKnowledgeReviewLog[]
  readonly purgeSummary?: {
    readonly purgedVectorCount: number
    readonly preservedChunkCount: number
  }
}

/** One parent or child chunk stored for a knowledge document. */
export interface AgriKnowledgeChunk {
  readonly id: string
  readonly knowledgeId: string
  readonly version: string
  readonly documentId: string
  readonly parentId: string | null
  readonly parentTitlePath: string | null
  readonly parentCharCount: number | null
  readonly chunkIndex: number
  readonly chunkType: string
  readonly titlePath: string | null
  readonly content: string
  readonly charCount: number
  readonly tokenCount: number
  readonly anchor: Readonly<Record<string, JsonValue>>
  readonly reviewStatus: string
  readonly hasVector: boolean
  readonly validFrom: string | null
  readonly validTo: string | null
}

/** Paginated chunk inspection result for a document. */
export interface AgriKnowledgeChunksResult {
  readonly documentId: string
  readonly level: 'child' | 'parent'
  readonly parentCount: number
  readonly total: number
  readonly page: number
  readonly pageSize: number
  readonly items: AgriKnowledgeChunk[]
}

/** Request payload to filter and paginate knowledge documents. */
export interface AgriKnowledgeListQuery {
  readonly category?: string
  readonly lifecycleStatus?: string
  readonly reviewStatus?: string
  readonly pipelineStatus?: string
  readonly expiredOnly?: boolean
  readonly includeMock?: boolean
  readonly search?: string
  readonly page?: number
  readonly pageSize?: number
}

/** Request payload to upload a knowledge file from the browser via Host RPC. */
export interface AgriKnowledgeUploadRequest {
  readonly filename: string
  readonly contentBase64: string
  readonly mimeType?: string
  readonly title?: string
  readonly category?: AgriKnowledgeCategory
  readonly sourceOrg?: string
  readonly authorityNote?: string
  readonly validFrom?: string
  readonly validTo?: string
  readonly areaScope?: readonly string[]
  readonly growthScope?: readonly string[]
  readonly hazardType?: readonly string[]
  readonly isAuthoritative?: boolean
  readonly chunkSize?: number
  readonly chunkOverlap?: number
}

/** Request payload to update knowledge document metadata or validity window. */
export interface AgriKnowledgeUpdateRequest {
  readonly title?: string
  readonly category?: AgriKnowledgeCategory
  readonly sourceOrg?: string
  readonly authorityNote?: string
  readonly validFrom?: string
  readonly validTo?: string
  readonly clearValidFrom?: boolean
  readonly clearValidTo?: boolean
  readonly areaScope?: readonly string[]
  readonly growthScope?: readonly string[]
  readonly hazardType?: readonly string[]
  readonly isAuthoritative?: boolean
}

/** Result of purging active vectors for expired documents. */
export interface AgriKnowledgePurgeExpiredResult {
  readonly purgedDocumentIds: string[]
  readonly purgedVectorCount: number
}

/** Supporting condition or table parent chunk linked to a retrieved hit. */
export interface AgriKnowledgeRelatedContext {
  readonly relation: string
  readonly parentId: string
  readonly content: string
  readonly anchor: Readonly<Record<string, JsonValue>>
}

/** Single ranked hit returned by live knowledge retrieval verification. */
export interface AgriKnowledgeRetrieveHit {
  readonly rank: number
  readonly id: string
  readonly content: string
  readonly documentId: string | null
  readonly documentTitle: string | null
  readonly sourceFile: string | null
  readonly category: string | null
  readonly sourceOrg: string | null
  readonly titlePath: string | null
  readonly chunkType: string | null
  readonly anchor: Readonly<Record<string, JsonValue>>
  readonly parentId: string | null
  readonly parentContent: string | null
  readonly relatedContext?: readonly AgriKnowledgeRelatedContext[]
  readonly sourceKind?: string | null
  readonly extractVerificationStatus?: string | null
  readonly verificationStatus: 'verified' | 'unverified'
  readonly denseScore: number | null
  readonly sparseScore: number | null
  readonly rrfScore: number
  readonly rerankerScore: number
}

/** Live retrieval test result returned by POST /api/v1/knowledge/test-retrieve. */
export interface AgriKnowledgeTestRetrieveResult {
  readonly query: string
  readonly evidence: AgriKnowledgeRetrieveHit[]
  readonly totalRecords: number
  readonly filteredRecords: number
  readonly returned: number
  readonly totalMs: number
  readonly sourceVerificationStatus: 'verified' | 'unverified'
}

/** Six supported Phase-2 agrometeorological hazards. */
export type AgriHazardType =
  | 'heat_stress'
  | 'continuous_rain'
  | 'high_wind'
  | 'heavy_rain'
  | 'drought'
  | 'early_frost'

/** One triggered rule entry in a Phase-2 risk evaluation snapshot. */
export interface AgriTriggeredRuleSummary {
  readonly ruleId: string
  readonly ruleVersion: string
  readonly ruleName: string
  readonly hazard: string
  readonly hazardLabel: string
  readonly riskLevel: string
  readonly matchedStart: string | null
  readonly matchedEnd: string | null
  readonly matchedHours: number
  readonly matchedDays: number
  readonly peakValue: number | null
  readonly peakTime: string | null
  readonly detail: string
  readonly parameterStatus: string
  readonly recommendationCodes: string[]
}

/** Immutable Phase-2 risk evaluation result returned by POST /api/v1/risks/evaluate. */
export interface AgriRiskEvaluationResult {
  readonly assessmentId: string
  readonly plotId: string
  readonly stationId: string | null
  readonly growthRecordId: string | null
  readonly growthStage: string | null
  readonly forecastRunId: string | null
  readonly windowStart: string | null
  readonly windowEnd: string | null
  readonly windowHours: number
  readonly overallStatus: 'evaluated' | 'pending_missing_data' | string
  readonly overallRiskLevel: string
  readonly hasConflict: boolean
  readonly conflictDetails: readonly Readonly<Record<string, JsonValue>>[]
  readonly triggeredRules: readonly AgriTriggeredRuleSummary[]
  readonly missingElements: readonly string[]
  readonly metricsSummary: Readonly<Record<string, JsonValue>>
  readonly parameterStatus: string
  readonly traceId: string
  readonly evidence: readonly AgriEvidenceItem[]
}

/** Saved risk assessments and unresolved plots shown on a regional map. */
export interface AgriRegionalMapSelection {
  readonly assessmentIds: readonly string[]
  readonly unassessedPlotIds: readonly string[]
}

/** Metadata returned by POST /api/v1/maps/render (session-log safe, no raw PNG bytes). */
export interface AgriThematicMapArtifact {
  readonly artifactId: string
  readonly style: 'official_report' | 'enterprise_brief'
  readonly mapType: string
  readonly title: string
  readonly element: string | null
  readonly gridId: string | null
  readonly assessmentId: string | null
  readonly region?: AgriRegionalMapSelection
  readonly validTime: string | null
  readonly issueTime: string | null
  readonly widthPx: number
  readonly heightPx: number
  readonly dpi: number
  readonly boundarySource: string
  readonly fileSha256: string
  readonly fileSizeBytes: number
  readonly imagePath: string
}

/** Host-proxied authenticated PNG payload for browser preview and download. */
export interface AgriThematicMapImageResult {
  readonly artifactId: string
  readonly dataUrl: string
  readonly filename: string
  readonly sha256: string
}

/** Archived forecast grid summary from GET /api/v1/weather/grids. */
export interface AgriForecastGridItem {
  readonly gridId: string
  readonly forecastRunId: string
  readonly productCode: string
  readonly issueTime: string
  readonly validTimes: readonly string[]
  readonly validTimeCount: number
  readonly stepHours: number | null
  readonly stepIntervalsHours?: readonly number[]
}

/** Leaflet EPSG:3857 grid overlay metadata with short-lived signed image URL. */
export interface AgriGridOverlayResult {
  readonly gridId: string
  readonly productCode: string
  readonly validTime: string
  readonly timeIndex: number
  readonly style: string
  readonly cached: boolean
  readonly crs: string
  readonly bbox: readonly [readonly [number, number], readonly [number, number]]
  readonly overlayUrl: string
  readonly expiresAt: string
  readonly legend: Readonly<Record<string, JsonValue>>
}

/** One GRIB-parsed 2D forecast grid slice served directly for client-side Canvas rendering. */
export interface AgriGridSliceResult {
  readonly gridId: string
  readonly forecastRunId: string
  readonly productCode: string
  readonly issueTime: string
  readonly timeIndex: number
  readonly validTime: string
  readonly totalTimes: number
  readonly startLon: number
  readonly startLat: number
  readonly lonStep: number
  readonly latStep: number
  readonly lonCount: number
  readonly latCount: number
  readonly lons: readonly number[]
  readonly lats: readonly number[]
  readonly valueKind: string
  readonly values: readonly (readonly (number | null)[])[]
  readonly u?: readonly (readonly (number | null)[])[]
  readonly v?: readonly (readonly (number | null)[])[]
}

/** One multi-element forecast step sampled at a clicked grid cell. */
export interface AgriGridPointRow {
  readonly time: string
  readonly temperature: number | null
  readonly precipitation: number | null
  readonly humidity: number | null
  readonly windSpeed: number | null
  readonly visibility: number | null
}

/** Multi-element forecast timeseries sampled at one clicked grid cell. */
export interface AgriGridPointSeriesResult {
  readonly lon: number
  readonly lat: number
  readonly gridLon: number
  readonly gridLat: number
  readonly issueTime: string
  /** Native samples for each selected product, without timestamps inserted for other products. */
  readonly series: Readonly<Record<string, readonly { readonly time: string; readonly value: number | null }[]>>
  /** Product-specific source runs and valid timestamps. */
  readonly productRuns: Readonly<Record<string, {
    readonly grid_id: string
    readonly forecast_run_id: string
    readonly issue_time: string
    readonly valid_times: readonly string[]
    readonly step_hours: readonly number[]
    readonly value_type: string
  }>>
  readonly missingProducts: readonly string[]
  readonly rows: readonly AgriGridPointRow[]
}

/** Secondary-authenticated knowledge source anchor returned by GET /api/v1/qa/anchors/{doc}/{chunk}. */
export interface AgriKnowledgeAnchorResult {
  readonly documentId: string
  readonly documentTitle: string
  readonly documentVersion: string
  readonly sourceOrg: string
  readonly isAuthoritative: boolean
  readonly chunkId: string
  readonly titlePath: string | null
  readonly content: string
  readonly verifiedForActor: string
}

/** Result of submitting QA feedback. */
export interface AgriQaFeedbackResult {
  readonly feedbackId: string
  readonly taskId: string
  readonly rating: string
  readonly triageStatus: string
}

/** Result of creating a high-risk manual review handoff ticket. */
export interface AgriQaManualTicketResult {
  readonly ticketId: string
  readonly receiptNo: string
  readonly taskId: string
  readonly riskCategory: string
  readonly status: string
}

/** One service product template from GET /api/v1/templates. */
export interface AgriServiceTemplateItem {
  readonly templateId: string
  readonly version: string
  readonly templateName: string
  readonly reportType: string
  readonly requiredFields: readonly string[]
  readonly variables: Readonly<Record<string, JsonValue>>
  readonly sections: readonly Readonly<Record<string, JsonValue>>[]
  readonly reviewRequired: boolean
  readonly reviewStatus: string
  readonly updatedAt?: string | null
}

/** One structured section definition inside a service product template. */
export interface AgriServiceTemplateSection {
  readonly sectionCode: string
  readonly title: string
  readonly template: string
}

/** Request payload to create a new service product template via POST /api/v1/templates. */
export interface AgriServiceTemplateCreateRequest {
  readonly templateId?: string
  readonly version?: string
  readonly templateName: string
  readonly reportType: string
  readonly sections: readonly Readonly<Record<string, JsonValue>>[]
  readonly variables: Readonly<Record<string, JsonValue>>
  readonly requiredFields: readonly string[]
  readonly reviewStatus?: string
}

/** Request payload to update a service product template via PATCH /api/v1/templates/{id}. */
export interface AgriServiceTemplatePatchRequest {
  readonly templateName?: string
  readonly sections?: readonly Readonly<Record<string, JsonValue>>[]
  readonly variables?: Readonly<Record<string, JsonValue>>
  readonly requiredFields?: readonly string[]
  readonly reviewStatus?: string
}

/** One editable section of a service product. */
export interface AgriProductSection {
  readonly section_code: string
  readonly title: string
  readonly body: string
}

/** One AI-vs-human diff entry for a service product section. */
export interface AgriProductDiffItem {
  readonly sectionCode: string
  readonly title: string
  readonly aiBody: string
  readonly editedBody: string
  readonly changed: boolean
}

/** Versioned content snapshot of a service product. */
export interface AgriProductVersion {
  readonly versionId: string
  readonly versionNo: number
  readonly aiSections: readonly AgriProductSection[]
  readonly editedSections: readonly AgriProductSection[]
  readonly diff: readonly AgriProductDiffItem[]
  readonly factSnapshot: Readonly<Record<string, JsonValue>>
  readonly knowledgeCitations: readonly Readonly<Record<string, JsonValue>>[]
  readonly contentSha256: string
  readonly isFrozen: boolean
  readonly editorId: string
  readonly createdAt: string | null
}

/** One audit log entry for a 6-state product transition. */
export interface AgriProductReviewLog {
  readonly reviewId: string
  readonly versionNo: number
  readonly fromStatus: string
  readonly toStatus: string
  readonly action: string
  readonly comment: string | null
  readonly actorId: string
  readonly createdAt: string | null
}

/** One idempotent publish job receipt. */
export interface AgriPublishJob {
  readonly jobId: string
  readonly idempotencyKey: string
  readonly versionNo: number
  readonly channel: string
  readonly status: string
  readonly receiptId: string | null
  readonly completedAt: string | null
}

/** Six-state agricultural-weather service product. */
export interface AgriServiceProduct {
  readonly productId: string
  readonly templateId: string
  readonly templateVersion?: string | null
  readonly productType: string
  readonly audience: AgriAudience
  readonly sourceProductId?: string | null
  readonly bundleGroupId?: string | null
  readonly title: string
  readonly status: 'draft' | 'pending_review' | 'returned' | 'approved' | 'published' | 'voided' | string
  readonly currentVersionNo: number
  readonly lockVersion: number
  readonly contentSha256: string
  readonly assessmentId: string | null
  readonly mapArtifactIds: readonly string[]
  readonly createdBy: string
  readonly approvedBy: string | null
  readonly approvedAt: string | null
  readonly publishedAt: string | null
  readonly voidReason: string | null
  readonly currentVersion: AgriProductVersion | null
  readonly reviewLogs: readonly AgriProductReviewLog[]
  readonly publishJobs: readonly AgriPublishJob[]
}

/** Host-proxied Word/PDF export payload. */
export interface AgriProductExportResult {
  readonly productId: string
  readonly format: 'docx' | 'pdf'
  readonly filename: string
  readonly dataUrl: string
}

/** One plot row in the growth-stage governance topic. */
export interface AgriGrowthTopicItem {
  readonly plotId: string
  readonly plotName: string
  readonly town: string
  readonly variety: string | null
  readonly enterpriseName: string | null
  readonly sowingDate: string | null
  readonly sowingRatio: string | null
  readonly parentLines: Readonly<Record<string, JsonValue>>
  readonly currentStage: Readonly<Record<string, JsonValue>> | null
  readonly landStatus?: string | null
  readonly stageCount: number
}

/** Aggregated seed-corn growth topic with recent revision audit logs. */
export interface AgriGrowthTopicResult {
  readonly queryDate: string
  readonly plotCount: number
  readonly items: readonly AgriGrowthTopicItem[]
  readonly recentRevisions: readonly Readonly<Record<string, JsonValue>>[]
}

/** One full plot archive record from GET /api/v1/governance/plots. */
export interface AgriGovernancePlot {
  readonly plotId: string
  readonly plotName: string
  readonly town: string
  readonly village: string
  readonly areaMu: number | null
  readonly cropType: string
  readonly variety: string | null
  readonly enterpriseName: string | null
  readonly sowingDate: string | null
  readonly expectedHarvestDate: string | null
  readonly primaryStationId: string | null
  readonly stationRelationStatus: string | null
  readonly sowingRatio: string | null
  readonly parentLines: Readonly<Record<string, JsonValue>>
  readonly status: string
}

/** Request payload to create or update a plot archive via POST /api/v1/governance/plots. */
export interface AgriGovernancePlotUpsertRequest {
  readonly plotId: string
  readonly plotName: string
  readonly town?: string
  readonly village?: string
  readonly areaMu?: number | null
  readonly variety?: string | null
  readonly enterpriseName?: string | null
  readonly sowingDate?: string | null
  readonly expectedHarvestDate?: string | null
  readonly primaryStationId?: string | null
  readonly sowingRatio?: string | null
  readonly parentLines?: Readonly<Record<string, JsonValue>>
}

/** One growth stage schedule entry from GET /api/v1/governance/growth-stages. */
export interface AgriGovernanceGrowthStage {
  readonly growthRecordId: string
  readonly plotId: string
  readonly cropType: string
  readonly stageCode: string
  readonly stageName: string
  readonly startDate: string
  readonly endDate: string
  readonly sourceType: string
  readonly confirmedBy: string | null
}

/** Request payload to create or update a growth stage via POST /api/v1/governance/growth-stages. */
export interface AgriGovernanceGrowthStageUpsertRequest {
  readonly growthRecordId?: string
  readonly plotId: string
  readonly stageCode: string
  readonly stageName: string
  readonly startDate: string
  readonly endDate: string
  readonly sourceType?: string
  readonly reason?: string
}

/** One growth-stage revision audit entry. */
export interface AgriGrowthStageRevision {
  readonly revisionId: string
  readonly growthRecordId: string
  readonly plotId: string
  readonly action: string
  readonly beforeSnapshot: Readonly<Record<string, JsonValue>> | null
  readonly afterSnapshot: Readonly<Record<string, JsonValue>> | null
  readonly reason: string | null
  readonly actorId: string | null
  readonly createdAt: string | null
}

/** Growth stage schedule list paired with revision audit logs from GET /api/v1/governance/growth-stages. */
export interface AgriGovernanceGrowthStagesResult {
  readonly stages: readonly AgriGovernanceGrowthStage[]
  readonly revisions: readonly AgriGrowthStageRevision[]
  readonly returned: number
}

/** Host-proxied Excel template/export download payload. */
export interface AgriArchiveExcelExportResult {
  readonly filename: string
  readonly dataUrl: string
}

/** Row-level validation error returned by Excel batch import. */
export interface AgriArchiveExcelError {
  readonly sheet: string
  readonly row: number
  readonly field: string
  readonly message: string
}

/** Result of POST /api/v1/governance/archive/import-excel. */
export interface AgriArchiveExcelImportResult {
  readonly imported: boolean
  readonly plotsUpserted: number
  readonly stagesUpserted: number
  readonly errors: readonly AgriArchiveExcelError[]
}

/** One six-hazard JSON/DSL rule entry from GET /api/v1/rules. */
export interface AgriRiskRuleItem {
  readonly ruleId: string
  readonly version: string
  readonly ruleName: string
  readonly hazard: string
  readonly hazardLabel: string
  readonly riskLevel: string
  readonly enabled: boolean
  readonly parameterStatus: string
  readonly applicableStages: readonly string[]
  readonly conditions: Readonly<Record<string, JsonValue>>
  readonly priority?: number
  readonly recommendationCodes?: readonly string[]
  readonly thresholdSource?: Readonly<Record<string, JsonValue>>
  readonly reviewStatus?: string
  readonly updatedAt?: string | null
}

/** Request payload to create a new six-hazard rule via POST /api/v1/rules. */
export interface AgriRiskRuleCreateRequest {
  readonly ruleId?: string
  readonly version?: string
  readonly ruleName: string
  readonly hazard: string
  readonly cropType?: string
  readonly applicableStages?: readonly string[]
  readonly conditions: Readonly<Record<string, JsonValue>>
  readonly riskLevel?: string
  readonly recommendationCodes?: readonly string[]
  readonly priority?: number
  readonly parameterStatus?: string
  readonly thresholdSource?: Readonly<Record<string, JsonValue>>
  readonly reviewStatus?: string
  readonly enabled?: boolean
}

/**
 * Mutable fields accepted by `PATCH /api/v1/rules/{rule_id}`. Omitted fields are
 * left unchanged; the backend validates the conditions DSL and risk level.
 */
export interface AgriRiskRulePatch {
  readonly ruleName?: string | undefined
  readonly applicableStages?: readonly string[] | undefined
  readonly conditions?: Readonly<Record<string, JsonValue>> | undefined
  readonly riskLevel?: string | undefined
  readonly recommendationCodes?: readonly string[] | undefined
  readonly priority?: number | undefined
  readonly parameterStatus?: string | undefined
  readonly thresholdSource?: Readonly<Record<string, JsonValue>> | undefined
  readonly reviewStatus?: string | undefined
  readonly enabled?: boolean | undefined
}

/** Result of POST /api/v1/rules/{ruleId}/replay. */
export interface AgriRuleReplayResult {
  readonly ruleId: string
  readonly ruleName: string
  readonly hazard: string
  readonly riskLevel: string
  readonly status: string
  readonly detail: string
}

/** One pgvector knowledge index release record from GET /api/v1/knowledge/index-releases. */
export interface AgriKnowledgeIndexRelease {
  readonly indexVersion: string
  readonly embeddingModel: string
  readonly embeddingProfile: string
  readonly dimension: number
  readonly status: string
  readonly isActive: boolean
  readonly parentIndexVersion: string | null
  readonly vectorCount: number
  readonly documentCount: number
  readonly evalMetrics: Readonly<Record<string, JsonValue>>
  readonly notes: string | null
  readonly createdBy: string | null
  readonly activatedBy: string | null
  readonly activatedAt: string | null
  readonly createdAt: string | null
}

/** Index release list and worker quota statistics from GET /api/v1/knowledge/index-releases. */
export interface AgriKnowledgeIndexReleaseListResult {
  readonly activeIndexVersion: string
  readonly releases: readonly AgriKnowledgeIndexRelease[]
  readonly workerQuota: Readonly<Record<string, JsonValue>> | null
}

/** Canary evaluation result from POST /api/v1/knowledge/index-releases/{version}/canary-eval. */
export interface AgriKnowledgeIndexCanaryResult {
  readonly indexVersion: string
  readonly baselineVersion: string
  readonly metrics: Readonly<Record<string, JsonValue>>
  readonly raw: Readonly<Record<string, JsonValue>>
}

/** Primary agricultural center-pane module identifier. */
export type AgriModuleId = 'weather' | 'growth' | 'disaster' | 'farming' | 'products' | 'config'

/** Target service audience determining product tone, template, and traceability. */
export type AgriAudience = 'meteorology' | 'agriculture' | 'grower'

/** Business entity kind pinned into a workbench task context. */
export type AgriWorkbenchTargetKind = 'plot' | 'station' | 'product' | 'product_section' | 'rule' | 'knowledge_doc'

/** Target kind accepted by AI patch proposals. */
export type AgriWorkbenchProposalTargetKind = 'product_section' | 'rule_dsl' | 'harvest_order' | 'stage_calibration'

/**
 * Five-state lifecycle for an AI-proposed workbench patch:
 * - `pending`: proposed by the model, awaiting operator review
 * - `staged`: adopted into local editor draft, not yet persisted to server
 * - `saved`: persisted to server and linked to the committed product version
 * - `rejected`: explicitly declined by the operator
 * - `stale`: superseded by a newer server version or non-editable status
 */
export type AgriProposalStatus = 'pending' | 'staged' | 'saved' | 'rejected' | 'stale'

/** Server optimistic-lock version metadata anchored to a pinned context or proposal. */
export interface AgriWorkbenchServerVersion {
  readonly lockVersion?: number | undefined
  readonly versionNo?: number | undefined
  readonly contentSha256?: string | undefined
}

/** Task-pinned lightweight business context snapshot stored in the Session log. */
export interface AgriPinnedTaskContext {
  readonly module: AgriModuleId
  readonly subTab?: string | undefined
  readonly targetKind: AgriWorkbenchTargetKind
  readonly targetId: string
  readonly subTargetKey?: string | undefined
  readonly label: string
  readonly serverVersion?: AgriWorkbenchServerVersion | undefined
  readonly localDigest?: string | undefined
  readonly timeWindow?: { readonly startTime: string; readonly endTime: string } | undefined
  readonly dataBatch?: { readonly forecastRunId?: string | undefined; readonly datasetVersion?: string | undefined } | undefined
}

/** Lightweight durable status record for one AI patch proposal (body stays in tool meta). */
export interface AgriProposalStatusRecord {
  readonly proposalId: string
  readonly targetKind: AgriWorkbenchProposalTargetKind
  readonly targetId: string
  readonly subTargetKey?: string | undefined
  readonly baseLockVersion?: number | undefined
  readonly baseLocalDigest?: string | undefined
  readonly status: AgriProposalStatus
  readonly savedVersionNo?: number | undefined
  readonly savedLockVersion?: number | undefined
  readonly updatedAt: number
}

/** Input payload for recording or updating one proposal status without specifying server timestamp. */
export type AgriWorkbenchProposalInput = Omit<AgriProposalStatusRecord, 'updatedAt'>

/** Current durable workbench collaboration state for one Session. */
export interface AgriWorkbenchSnapshot {
  /** Monotonic compare-and-set revision independent from `agriDashboard`. */
  readonly revision: number
  /** Last mutation epoch milliseconds. */
  readonly updatedAt: number
  /** Active service audience for tasks and newly generated products. */
  readonly audience: AgriAudience
  /** Currently pinned task context pointer, or null when unbound. */
  readonly pinnedContext: AgriPinnedTaskContext | null
  /** Full map of lightweight proposal lifecycle records keyed by proposalId (never evicted). */
  readonly proposals: Readonly<Record<string, AgriProposalStatusRecord>>
}

/** Client projection of the durable workbench collaboration state. */
export type AgriWorkbenchProjection = AgriWorkbenchSnapshot

/** Exact workbench revision used by compare-and-set mutations. */
export interface AgriWorkbenchRef {
  readonly revision: number
}

/** Internal projection state stored for `agriWorkbench`. */
export interface AgriWorkbenchProjectionState {
  readonly current: AgriWorkbenchSnapshot
  readonly failure: string | null
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Current durable agricultural dashboard view. */
    agriDashboard: AgriDashboardProjection
    /** Independent agricultural workbench context and proposal lifecycle state. */
    agriWorkbench: AgriWorkbenchProjection
  }
}
