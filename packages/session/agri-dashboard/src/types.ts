/**
 * JSON-safe agricultural dashboard state shared by Host and Client.
 * @module @deepseek-ai/dsh-agri-dashboard/types
 */

import type { Branded } from '@deepseek-ai/dsh-brand'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { GrowthIntervalSource } from './growth-analysis.ts'
export type * from './growth-analysis.ts'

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

/** Supported agrometeorological hazards aligned with the backend rules engine DSL. */
export type AgriHazardType =
  | 'heat_stress'
  | 'continuous_rain'
  | 'high_wind'
  | 'heavy_rain'
  | 'drought'
  | 'early_frost'
  | 'low_temperature'
  | 'wind_rain_lodging'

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
  /** Restrict rendered levels to this hazard; omission uses the overall reviewed level. */
  readonly hazard?: string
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
  readonly parentRole?: 'female' | 'male' | undefined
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
  readonly parentRole?: 'female' | 'male' | undefined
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
  readonly id?: string
  readonly ruleId: string
  readonly version: string
  readonly supersedesId?: string | null
  readonly ruleName: string
  readonly hazard: string
  readonly hazardLabel: string
  readonly riskLevel: string
  readonly enabled: boolean
  readonly parameterStatus: string
  readonly applicableStages: readonly string[]
  readonly conditions: Readonly<Record<string, JsonValue>>
  readonly approachingSpec?: Readonly<Record<string, JsonValue>> | null
  readonly priority?: number
  readonly recommendationCodes?: readonly string[]
  readonly thresholdSource?: Readonly<Record<string, JsonValue>>
  readonly sourceRef?: Readonly<Record<string, JsonValue>> | null
  readonly assumptionNotes?: readonly (Readonly<Record<string, JsonValue>> | string)[]
  readonly advisoryConditions?: readonly (Readonly<Record<string, JsonValue>> | string)[]
  readonly reviewStatus?: string
  readonly activatedBy?: string | null
  readonly activatedAt?: string | null
  readonly deactivatedBy?: string | null
  readonly deactivatedAt?: string | null
  readonly changeReason?: string | null
  readonly updatedAt?: string | null
}

/** Request payload to create a new rule via POST /api/v1/rules (defaults to pending_review, disabled). */
export interface AgriRiskRuleCreateRequest {
  readonly ruleId?: string
  readonly version?: string
  readonly supersedesId?: string | null
  readonly ruleName: string
  readonly hazard: string
  readonly cropType?: string
  readonly applicableStages?: readonly string[]
  readonly conditions: Readonly<Record<string, JsonValue>>
  readonly approachingSpec?: Readonly<Record<string, JsonValue>> | null
  readonly riskLevel?: string
  readonly recommendationCodes?: readonly string[]
  readonly priority?: number
  readonly parameterStatus?: string
  readonly thresholdSource?: Readonly<Record<string, JsonValue>>
  readonly sourceRef?: Readonly<Record<string, JsonValue>> | null
  readonly assumptionNotes?: readonly (Readonly<Record<string, JsonValue>> | string)[]
  readonly advisoryConditions?: readonly (Readonly<Record<string, JsonValue>> | string)[]
  readonly changeReason?: string | null
  readonly reviewStatus?: string
  readonly enabled?: boolean
}

/** Request payload to create a pending new version of an existing rule via POST /api/v1/rules/{rule_id}/versions. */
export interface AgriRiskRuleVersionCreateRequest {
  readonly version?: string
  readonly supersedesId?: string | null
  readonly ruleName?: string
  readonly hazard?: string
  readonly cropType?: string
  readonly applicableStages?: readonly string[]
  readonly conditions?: Readonly<Record<string, JsonValue>>
  readonly approachingSpec?: Readonly<Record<string, JsonValue>> | null
  readonly riskLevel?: string
  readonly recommendationCodes?: readonly string[]
  readonly priority?: number
  readonly parameterStatus?: string
  readonly thresholdSource?: Readonly<Record<string, JsonValue>>
  readonly sourceRef?: Readonly<Record<string, JsonValue>> | null
  readonly assumptionNotes?: readonly (Readonly<Record<string, JsonValue>> | string)[]
  readonly advisoryConditions?: readonly (Readonly<Record<string, JsonValue>> | string)[]
  readonly changeReason?: string | null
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

/** Archived daily range excluding today's unfinished day; interior gaps remain possible. */
export interface AgriClimateAvailability {
  stationId: string
  sourceKind: 'mock' | 'real'
  start: string | null
  end: string | null
  traceId: string
}

/** A single station and a common calendar interval for the selected references. */
export interface AgriClimateQuery {
  stationId: string
  start: string
  end: string
  normal: boolean
  comparisonYear: number | null
}

/** Daily contributions in degree days, millimeters and threshold-day equivalents. */
export interface AgriClimateValues {
  heat: number
  rain: number
  hot: number
  cold: number
}

/** Only requested references are present. */
export interface AgriClimateDay {
  date: string
  current: AgriClimateValues
  normal: AgriClimateValues | null
  previous: AgriClimateValues | null
}

/** Incomplete requests carry missing dates instead of partial comparison totals. */
export interface AgriClimateResult {
  sourceKind: 'mock' | 'real'
  baselineStationId: string | null
  baselineVersion: string | null
  baselinePeriod: string | null
  expectedDays: number
  missingDates: { current: string[]; normal: string[]; previous: string[] }
  days: AgriClimateDay[]
  traceId: string
}

/** Editable calendar parameters, in days. Null disables automatic overlap suggestions. */
export interface GrowthRules {
  variety?: string | undefined
  kind: 'rules'
  durations: number[]
  male_delay: number
  pollen: number
  silk: number
  window: number
  minimum: number | null
  flower_risk_days_warn?: number | null | undefined
  flower_risk_days_high?: number | null | undefined
  flower_clear_days_min?: number | null | undefined
}

/** Calendar interval with an optional confirmed start. */
export interface GrowthInterval {
  code: string
  start: string
  end: string
  observed: boolean
  source_kind: GrowthIntervalSource
  start_observed: boolean
  end_observed: boolean
  is_reference: boolean
}

/** Structured annual service-plan row for one growth stage. */
export interface AnnualPlanItem {
  stage_code: string
  stage_name: string
  leaf_stage: string
  normal_start: string
  normal_end: string
  normal_window_label: string
  core_risks: string[]
  limits?: Record<string, number | null> | undefined
  threshold_summary: string
  service_focus: string
  required_products: string[]
  target_users: string[]
}

/** A comparison and its measured values or reasons for missing coverage. */
export interface GrowthWeather {
  state: 'risk' | 'watch' | 'unknown' | 'clear'
  summary: string
}

/** Daily records through the selected production day, including partial intervals. */
export interface GrowthStatistics extends GrowthInterval {
  days: number
  covered: number
  heat: number | null
  rain: number | null
  hot: number | null
}

/** Stage and flowering evidence for one parent. */
export interface GrowthLine {
  current: { stage_code: string; stage_name: string; determination_method: string; source: string } | null
  upcoming: GrowthInterval | null
  intervals: GrowthInterval[]
  window: { start: string; end: string; observed: boolean; start_observed: boolean; end_observed: boolean } | null
  handled: boolean
  /** Review identity survives daily playback; changed schedule evidence reopens the task. */
  reminder?: { stage_code: string; onset: string; days_until: number; source_kind: GrowthIntervalSource; basis_revision: number; handled: boolean } | undefined
  basis_revision?: number | undefined
  actual?: GrowthWeather | undefined
  forecast?: GrowthWeather | undefined
  reference?: boolean | undefined
  draft?: string | undefined
  statistics?: GrowthStatistics[] | undefined
  departure_days?: number | null | undefined
}

/** Both parent lines share one plot area. */
export interface GrowthPlot {
  station_id?: AgriStationId | null | undefined
  /** Daily archive attribution; unavailable inputs never become zero-valued statistics. */
  statistics_source?: {
    kind: 'mock' | 'real'
    station_id: AgriStationId | null
    as_of_day: string
    unavailable_reason: 'permission_denied' | 'source_unavailable' | 'source_mismatch' | 'station_unconfirmed' | null
  } | undefined
  weather_source?: string | undefined
  flower_weather?: { start: string; end: string; actual: GrowthWeather | null; forecast: GrowthWeather | null } | undefined
  plot_id: string
  plot_name: string
  town: string
  enterprise: string | null
  variety: string | null
  area_mu: number | null
  mock: boolean
  sowing: string | null
  land_status: { land_status: string } | null
  female: GrowthLine
  male: GrowthLine
  diagnosis: { status: string; difference: number | null; overlap: number | null; suggestion: string | null }
}

/** Dated, versioned monitor projection. */
export interface GrowthMonitor {
  day: string
  version: number
  stages: Record<string, string>
  annual_plan?: AnnualPlanItem[] | undefined
  rules: GrowthRules
  variety_rules?: GrowthRules[] | undefined
  items_by_id: Record<string, GrowthPlot>
  reports: { town: string; planned: number; sown: number; day: string; source: string }[]
  history: Record<string, JsonValue>[]
  permissions: { write: boolean; confirm: boolean; configure: boolean }
  template?: string | undefined
}

/**
 * Commands are conditional on the version seen by the operator.
 */
export type GrowthAction = GrowthRules
  | { kind: 'annual_plan'; items: AnnualPlanItem[] }
  | { kind: 'observation'; plot_id: string; role: string; day: string; mode: string; stage: string; percent: number | null; source: string; note: string; reason: string }
  | { kind: 'decision'; plot_id: string; day: string; verdict: string; reason: string }
  | { kind: 'reminder'; plot_id: string; role: string; day: string; handled: boolean; stage_code?: string | undefined; onset?: string | undefined }
  | { kind: 'report'; town: string; day: string; planned: number; sown: number; source: string; reason: string }
  | { kind: 'excel'; content: string }

/** Evaluation series track separating observed triggers from forecast triggers. */
export type AgriRiskTrack = 'observation' | 'forecast'

/** Seed-corn parent line evaluated independently within a plot. */
export type AgriRiskParentRole = 'female' | 'male'

/** Plot land status distinguishing pre-sowing plots from harvested or fallow plots. */
export type AgriRiskLandStatus = 'sown' | 'not_sown' | 'sowing_unconfirmed' | 'harvested' | 'fallow'

/** Three-valued partial-coverage proof state produced by the restricted DSL. */
export type AgriRiskProofState = 'proven_triggered' | 'proven_not_triggered' | 'insufficient_data'

/** Four-level indicator comparison tier plus missing-data status. */
export type AgriRiskMatchTier = 'exceeded' | 'met' | 'approaching' | 'not_met' | 'insufficient_data'

/** Whether a rule defines an approved approaching-threshold specification. */
export type AgriApproachingStatus = 'evaluated' | 'unconfigured'

/** Execution lifecycle status of a batch risk scan run. */
export type AgriRiskScanStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'timed_out'
  | 'cancelled'

/** Trigger origin of a batch risk scan run. */
export type AgriRiskScanTriggerMode = 'cron' | 'manual'

/** Visibility scope recorded on a batch risk scan run. */
export type AgriRiskScanScopeType = 'global' | 'scoped'

/** Hazard codes supported by the dual-track risk scanner contract (expanded in S1 after migration 0013). */
export type AgriRiskScanHazardType = AgriHazardType | 'low_temperature' | 'wind_rain_lodging'

/** Manual review state on an immutable risk assessment snapshot. */
export type AgriRiskReviewStatus = 'unreviewed' | 'confirmed' | 'overridden' | 'rejected'

/** Normalized risk severity level returned by rule evaluation and town summaries. */
export type AgriRiskSeverityLevel = 'none' | 'low' | 'moderate' | 'high' | 'critical' | 'pending_missing_data' | 'not_applicable'

/** One append-only manual review audit record attached to a risk assessment. */
export interface AgriRiskReviewEntry {
  readonly reviewedBy: string
  readonly reviewedAt: string
  readonly reviewStatus: Exclude<AgriRiskReviewStatus, 'unreviewed'>
  readonly overrideLevel: string | null
  readonly comment: string | null
}

/** Current review summary and append-only audit trail for a risk assessment. */
export interface AgriRiskReviewState {
  readonly reviewStatus: AgriRiskReviewStatus
  readonly reviewedBy: string | null
  readonly reviewedAt: string | null
  readonly overrideLevel: string | null
  readonly comment: string | null
  readonly history: readonly AgriRiskReviewEntry[]
}

/** One rule evaluation entry inside an immutable dual-track risk assessment. */
export interface AgriRiskRuleResult {
  readonly ruleId: string
  readonly ruleVersion: string
  readonly ruleName: string
  readonly hazard: string
  readonly hazardLabel: string
  readonly riskLevel: string
  readonly priority: number
  readonly parameterStatus: string
  readonly status: 'triggered' | 'not_triggered' | 'pending_missing_data' | 'invalid_dsl'
  readonly proofState: AgriRiskProofState
  readonly matchTier: AgriRiskMatchTier
  readonly approachingStatus: AgriApproachingStatus
  readonly missingElements: readonly string[]
  readonly matchedStart: string | null
  readonly matchedEnd: string | null
  readonly matchedHours: number
  readonly matchedDays: number
  readonly peakValue: number | null
  readonly peakTime: string | null
  readonly resolutionNotes: readonly string[]
  readonly recommendationCodes: readonly string[]
  readonly sourceRef: Readonly<Record<string, JsonValue>> | null
  readonly assumptionNotes: readonly JsonValue[]
  readonly advisoryConditions: readonly JsonValue[]
  readonly detail: string
}

/** Frozen plot metadata captured at evaluation time so later archive edits do not alter history. */
export interface AgriRiskPlotSnapshot {
  readonly plotId: string
  readonly plotName: string | null
  readonly town: string | null
  readonly village: string | null
  readonly areaMu: number | null
  readonly cropType: string | null
  readonly variety: string | null
  readonly enterpriseId: string | null
  readonly primaryStationId: string | null
}

/** Immutable weather-input archive reference enabling deterministic historical replay. */
export interface AgriRiskInputRef {
  readonly inputArchiveUri: string | null
  readonly inputArchiveKey: string | null
  readonly inputSha256: string | null
  readonly archiveRetentionPolicy: string | null
  readonly forecastRunId: string | null
  readonly stationId: string | null
  readonly obsTimeRange: readonly [string, string] | null
  readonly forecastTimeRange: readonly [string, string] | null
  readonly obsContextHours: number
}

/** Frozen copy of one rule version evaluated during an assessment. */
export interface AgriRiskRuleSnapshot {
  readonly id: string
  readonly ruleId: string
  readonly version: string
  readonly ruleName: string
  readonly hazard: string
  readonly riskLevel: string
  readonly conditions: Readonly<Record<string, JsonValue>>
  readonly approachingSpec: Readonly<Record<string, JsonValue>> | null
  readonly sourceRef: Readonly<Record<string, JsonValue>> | null
  readonly assumptionNotes: readonly JsonValue[]
  readonly advisoryConditions: readonly JsonValue[]
  readonly parameterStatus: string
}

/** Per-plot failure record stored on a batch risk scan run for targeted retry. */
export interface AgriRiskScanFailureItem {
  readonly plotId: string
  readonly parentRole: AgriRiskParentRole | null
  readonly track: AgriRiskTrack
  readonly errorCode: string
  readonly errorMessage: string
  readonly retryable: boolean
  readonly attempts: number
  readonly lastFailedAt: string
}

/** Plot count and declared area breakdown for one risk level inside a town summary. */
export interface AgriTownRiskLevelBreakdown {
  readonly plotCount: number
  readonly areaMu: number
  readonly areaRatio: number
}

/** Town-level risk aggregation computed from frozen plot snapshots after user-scope filtering. */
export interface AgriTownRiskSummary {
  readonly town: string
  readonly track: AgriRiskTrack
  readonly totalPlotCount: number
  readonly totalAreaMu: number
  readonly highestRiskLevel: AgriRiskSeverityLevel
  readonly byLevel: Readonly<Record<string, AgriTownRiskLevelBreakdown>>
  readonly assessedPlotCount: number
  readonly assessedAreaMu: number
  readonly unassessedPlotCount: number
  readonly unassessedAreaMu: number
  readonly preSowingPlotCount: number
  readonly preSowingAreaMu: number
  readonly notApplicablePlotCount: number
  readonly notApplicableAreaMu: number
  readonly hazards: readonly string[]
  readonly stages: readonly string[]
}

/** Scope-filtered aggregate counters returned alongside a batch risk scan summary or detail. */
export interface AgriRiskScanCounters {
  readonly totalAssessments: number
  readonly triggeredCount: number
  readonly approachingCount: number
  readonly insufficientDataCount: number
  readonly notApplicableCount: number
  readonly preSowingCount: number
  readonly failedCount: number
}

/** Metadata summary of one batch risk scan run. */
export interface AgriRiskScanSummary {
  readonly scanId: string
  readonly idempotencyKey: string
  readonly triggerMode: AgriRiskScanTriggerMode
  readonly scopeType: AgriRiskScanScopeType
  readonly tracks: readonly AgriRiskTrack[]
  readonly anchorTime: string
  readonly obsWindowHours: number | null
  readonly forecastWindowHours: number | null
  readonly obsContextHours: number
  readonly scenarioId: string | null
  readonly sourceKind: string
  readonly datasetVersion: string | null
  readonly status: AgriRiskScanStatus
  readonly startedAt: string | null
  readonly heartbeatAt: string | null
  readonly finishedAt: string | null
  readonly coverageNote: string | null
  readonly errorMessage: string | null
  readonly inputArchiveUri: string | null
  readonly inputSha256: string | null
  readonly archiveRetentionPolicy: string | null
  readonly counters: Readonly<Record<string, AgriRiskScanCounters>>
  readonly createdBy: string
  readonly createdAt: string
}

/** Compact list item returned by GET /api/v1/risks for historical lookup and filtering. */
export interface AgriRiskAssessmentListItem {
  readonly assessmentId: string
  readonly scanId: string | null
  readonly track: AgriRiskTrack
  readonly parentRole: AgriRiskParentRole | null
  readonly plotId: string
  readonly plotSnapshot: AgriRiskPlotSnapshot
  readonly stationId: string | null
  readonly growthStage: string | null
  readonly stageWindowStart: string | null
  readonly stageWindowEnd: string | null
  readonly landStatus: AgriRiskLandStatus | null
  readonly stageSource: string | null
  readonly windowStart: string | null
  readonly windowEnd: string | null
  readonly windowHours: number
  readonly overallStatus: string
  readonly overallRiskLevel: AgriRiskSeverityLevel
  readonly triggeredCount: number
  readonly approachingCount: number
  readonly missingElements: readonly string[]
  readonly parameterStatus: string
  readonly sourceKind: string
  readonly scenarioId: string | null
  readonly reviewStatus: AgriRiskReviewStatus
  readonly overrideLevel: string | null
  readonly createdAt: string
}

/** Full immutable risk assessment snapshot returned by GET /api/v1/risks/{assessment_id}. */
export interface AgriRiskAssessmentDetail extends AgriRiskAssessmentListItem {
  readonly growthRecordId: string | null
  readonly forecastRunId: string | null
  readonly obsLookbackHours: number
  readonly hazardsRequested: readonly string[]
  readonly hasConflict: boolean
  readonly conflictDetails: readonly Readonly<Record<string, JsonValue>>[]
  readonly triggeredRules: readonly AgriRiskRuleResult[]
  readonly approachingRules: readonly AgriRiskRuleResult[]
  readonly allRuleResults: readonly AgriRiskRuleResult[]
  readonly ruleSnapshots: readonly AgriRiskRuleSnapshot[]
  readonly metricsSummary: Readonly<Record<string, JsonValue>>
  readonly resolutionNotes: readonly string[]
  readonly inputRef: AgriRiskInputRef
  readonly evidence: readonly AgriEvidenceItem[]
  readonly datasetVersion: string | null
  readonly traceId: string | null
  readonly createdBy: string | null
  readonly review: AgriRiskReviewState
}

/** One flattened trigger row sorted by severity and onset inside a dual-track scan detail. */
export interface AgriRiskScanTriggerItem {
  readonly assessmentId: string
  readonly scanId: string
  readonly track: AgriRiskTrack
  readonly parentRole: AgriRiskParentRole | null
  readonly plotId: string
  readonly plotName: string | null
  readonly town: string | null
  readonly growthStage: string | null
  readonly stageWindowStart: string | null
  readonly stageWindowEnd: string | null
  readonly landStatus: AgriRiskLandStatus | null
  readonly ruleId: string
  readonly ruleVersion: string
  readonly ruleName: string
  readonly hazard: string
  readonly hazardLabel: string
  /** Effective level after manual review. */
  readonly riskLevel: AgriRiskSeverityLevel
  /** Immutable severity assigned by the matched rule. */
  readonly originalRiskLevel: AgriRiskSeverityLevel
  readonly matchTier: AgriRiskMatchTier
  readonly approachingStatus: AgriApproachingStatus
  readonly proofState: AgriRiskProofState
  readonly peakValue: number | null
  readonly peakTime: string | null
  readonly matchedStart: string | null
  readonly matchedEnd: string | null
  readonly detail: string
  readonly reviewStatus: AgriRiskReviewStatus
  readonly parameterStatus: string
}

/** Plot-level rollup combining female and male parent lines for map rendering in one track. */
export interface AgriRiskScanPlotSummary {
  readonly plotId: string
  readonly track: AgriRiskTrack
  readonly plotSnapshot: AgriRiskPlotSnapshot
  readonly landStatus: AgriRiskLandStatus | null
  readonly overallRiskLevel: AgriRiskSeverityLevel
  readonly overallStatus: string
  readonly triggeredHazardCount: number
  readonly hazards: readonly string[]
  readonly assessmentIds: readonly string[]
  readonly femaleAssessmentIds: readonly string[]
  readonly maleAssessmentIds: readonly string[]
  readonly hasCrossStageSplit: boolean
  readonly missingElements: readonly string[]
  readonly reviewStatus: AgriRiskReviewStatus
}

/** Full scope-filtered response returned by GET /api/v1/risks/scans/{scan_id}. */
export interface AgriRiskScanDetail {
  readonly scan: AgriRiskScanSummary
  readonly observationTriggers: readonly AgriRiskScanTriggerItem[]
  readonly forecastTriggers: readonly AgriRiskScanTriggerItem[]
  readonly plotSummaries: readonly AgriRiskScanPlotSummary[]
  readonly townSummaries: readonly AgriTownRiskSummary[]
  readonly assessments: readonly AgriRiskAssessmentListItem[]
  readonly plotFailures: readonly AgriRiskScanFailureItem[]
}

/** Request payload for POST /api/v1/risks/scans. */
export interface AgriRiskScanRunRequest {
  readonly idempotencyKey?: string
  readonly tracks?: readonly AgriRiskTrack[]
  readonly anchorTime?: string
  readonly obsWindowHours?: number
  readonly forecastWindowHours?: number
  readonly obsContextHours?: number
  readonly plotIds?: readonly string[]
  readonly hazards?: readonly AgriRiskScanHazardType[]
  readonly scenarioId?: string | null
  readonly sourcePreference?: AgriForecastSourcePreference
  readonly traceId?: string
}

/** Query parameters for GET /api/v1/risks/scans. */
export interface AgriRiskScanListQuery {
  readonly track?: AgriRiskTrack
  readonly status?: AgriRiskScanStatus
  readonly scenarioId?: string
  readonly startTime?: string
  readonly endTime?: string
  readonly limit?: number
  readonly offset?: number
}

/** Paginated response for GET /api/v1/risks/scans. */
export interface AgriRiskScanListResult {
  readonly scans: readonly AgriRiskScanSummary[]
  readonly total: number
  readonly returned: number
}

/** Query parameters for GET /api/v1/risks. */
export interface AgriRiskAssessmentListQuery {
  readonly plotId?: string
  readonly scanId?: string
  readonly track?: AgriRiskTrack
  readonly parentRole?: AgriRiskParentRole
  readonly hazard?: string
  readonly riskLevel?: string
  readonly reviewStatus?: AgriRiskReviewStatus
  readonly scenarioId?: string
  readonly startTime?: string
  readonly endTime?: string
  readonly limit?: number
  readonly offset?: number
}

/** Paginated response for GET /api/v1/risks. */
export interface AgriRiskAssessmentListResult {
  readonly assessments: readonly AgriRiskAssessmentListItem[]
  readonly total: number
  readonly returned: number
}

/** Request payload for POST /api/v1/risks/scans/{scan_id}/retry-failed. */
export interface AgriRiskScanRetryRequest {
  readonly plotIds?: readonly string[]
  readonly sourcePreference?: string
  readonly traceId?: string
}

/** Request payload for POST /api/v1/risks/{assessment_id}/review. */
export interface AgriRiskReviewRequest {
  readonly reviewStatus: Exclude<AgriRiskReviewStatus, 'unreviewed'>
  readonly overrideLevel?: string | null
  readonly comment?: string | null
  readonly traceId?: string
}

/** Request payload for POST /api/v1/rules/{rule_id}/versions/{version}/activate. */
export interface AgriRuleVersionActivateRequest {
  readonly reason: string
  readonly traceId?: string
}

/** Response payload returned by POST /api/v1/rules/{rule_id}/versions/{version}/activate. */
export interface AgriRuleVersionActivateResult {
  readonly activated: AgriRiskRuleItem
  readonly deactivated: readonly AgriRiskRuleItem[]
  readonly auditId: string
}

/** Metadata entry describing one selectable risk-monitoring demonstration scenario. */
export interface AgriRiskScenarioOption {
  readonly scenarioId: string
  readonly scenarioName: string
  readonly mockCurrentTime: string
  readonly kind: 'panoramic' | 'single_plot'
  readonly description?: string
  readonly forecastHours?: number
}

/** Lifecycle status of a manually verified disaster event. */
export type AgriDisasterEventStatus =
  | 'pending_verification'
  | 'verifying'
  | 'verified'
  | 'assessed'
  | 'closed'
  | 'dismissed'

/** Origin channel that created a disaster event record. */
export type AgriDisasterEventSourceType = 'scan' | 'warning' | 'manual'

/** Field verification decision recorded for one plot in a disaster event. */
export type AgriDisasterPlotVerificationStatus = 'pending' | 'confirmed_affected' | 'not_affected'

/** Field-verified disaster severity assigned to a confirmed affected plot. */
export type AgriDisasterPlotSeverity = 'light' | 'moderate' | 'severe'

/** One structured section inside a Template B disaster impact assessment draft. */
export interface AgriDisasterImpactSection {
  readonly sectionNo: number
  readonly sectionCode:
    | 'event_overview'
    | 'indicator_comparison'
    | 'stage_impact_analysis'
    | 'yield_quality_impact'
    | 'recovery_measures'
    | 'secondary_risk_outlook'
  readonly title: string
  readonly origin: 'auto' | 'manual' | 'auto_forecast'
  readonly needsReview: boolean
  readonly body: string
}

/** Six-section Template B disaster impact assessment draft attached to an event. */
export interface AgriDisasterImpactDraft {
  readonly templateId: string
  readonly generatedAt: string | null
  readonly forecastScanId: string | null
  readonly sections: readonly AgriDisasterImpactSection[]
}

/** One plot verification record belonging to a disaster event. */
export interface AgriDisasterEventPlotItem {
  readonly id: string
  readonly eventId: string
  readonly plotId: string
  readonly parentRole: AgriRiskParentRole | null
  readonly plotSnapshot: AgriRiskPlotSnapshot
  readonly verificationStatus: AgriDisasterPlotVerificationStatus
  readonly affectedAreaMu: number | null
  readonly severity: AgriDisasterPlotSeverity | null
  readonly stageCode: string | null
  readonly stageName: string | null
  readonly fieldNotes: string | null
  readonly verifiedBy: string | null
  readonly verifiedAt: string | null
  readonly revisionHistory: readonly Readonly<Record<string, JsonValue>>[]
}

/** Scope-filtered disaster event summary returned by GET /api/v1/disaster-events. */
export interface AgriDisasterEventSummary {
  readonly eventId: string
  readonly title: string
  readonly hazard: string
  readonly status: AgriDisasterEventStatus
  readonly sourceType: AgriDisasterEventSourceType
  readonly scanId: string | null
  readonly warningId: string | null
  readonly startedAt: string | null
  readonly endedAt: string | null
  readonly summaryNote: string | null
  readonly productId: string | null
  readonly createdBy: string
  readonly createdAt: string
  readonly updatedAt: string
  readonly totalPlotCount: number
  readonly confirmedPlotCount: number
  readonly notAffectedPlotCount: number
  readonly pendingPlotCount: number
  readonly confirmedAffectedAreaMu: number
  readonly totalPlotAreaMu: number
  readonly towns: readonly string[]
}

/** Full disaster event detail including frozen evidence, Template B draft, and per-plot verifications. */
export interface AgriDisasterEventDetail extends AgriDisasterEventSummary {
  readonly evidenceSnapshot: Readonly<Record<string, JsonValue>>
  readonly impactDraftJson: AgriDisasterImpactDraft | null
  readonly plots: readonly AgriDisasterEventPlotItem[]
}

/** Request payload for POST /api/v1/disaster-events. */
export interface AgriDisasterEventCreateRequest {
  readonly title: string
  readonly hazard: string
  readonly sourceType?: AgriDisasterEventSourceType
  readonly scanId?: string | null
  readonly warningId?: string | null
  readonly startedAt?: string | null
  readonly endedAt?: string | null
  readonly summaryNote?: string | null
  readonly plotIds?: readonly string[]
  readonly assessmentIds?: readonly string[]
  readonly evidenceSnapshot?: Readonly<Record<string, JsonValue>>
}

/** Query parameters for GET /api/v1/disaster-events. */
export interface AgriDisasterEventListQuery {
  readonly status?: AgriDisasterEventStatus
  readonly hazard?: string
  readonly scanId?: string
  readonly limit?: number
}

/** Paginated response returned by GET /api/v1/disaster-events. */
export interface AgriDisasterEventListResult {
  readonly events: readonly AgriDisasterEventSummary[]
  readonly total: number
  readonly returned: number
}

/** Request payload for PATCH /api/v1/disaster-events/{event_id}. */
export interface AgriDisasterEventPatchRequest {
  readonly title?: string
  readonly status?: AgriDisasterEventStatus
  readonly startedAt?: string | null
  readonly endedAt?: string | null
  readonly summaryNote?: string | null
  readonly manualSections?: Readonly<{
    readonly yieldQualityImpact?: string
    readonly recoveryMeasures?: string
  }>
}

/** Request payload for PUT /api/v1/disaster-events/{event_id}/plots/{plot_id}. */
export interface AgriDisasterEventPlotUpsertRequest {
  readonly verificationStatus: AgriDisasterPlotVerificationStatus
  readonly affectedAreaMu?: number | null
  readonly severity?: AgriDisasterPlotSeverity | null
  readonly parentRole?: AgriRiskParentRole | null
  readonly stageCode?: string | null
  readonly stageName?: string | null
  readonly fieldNotes?: string | null
}

/** Request payload for POST /api/v1/disaster-events/{event_id}/draft-impact. */
export interface AgriDisasterImpactDraftRequest {
  readonly forecastScanId?: string | null
  readonly manualSections?: Readonly<{
    readonly yieldQualityImpact?: string
    readonly recoveryMeasures?: string
  }>
}

/** Request payload for POST /api/v1/disaster-events/{event_id}/submit-product. */
export interface AgriDisasterSubmitProductRequest {
  readonly title?: string
  readonly audience?: AgriAudience
  readonly idempotencyKey?: string
}

/** Response returned by POST /api/v1/disaster-events/{event_id}/submit-product. */
export interface AgriDisasterSubmitProductResult {
  readonly event: AgriDisasterEventDetail
  readonly product: Readonly<{
    readonly productId: string
    readonly title: string
    readonly status: string
    readonly templateId: string
    readonly productType?: string | null
    readonly audience?: string | null
  }>
}
