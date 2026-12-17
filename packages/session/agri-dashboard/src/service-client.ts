/**
 * Host-side HTTP client for direct deterministic queries against the
 * agricultural weather FastAPI service (bypassing the LLM loop).
 *
 * @module @deepseek-ai/dsh-agri-dashboard/service-client
 */
import { randomUUID } from 'node:crypto'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { z } from 'zod'
import { AgriPlotId, AgriStationId } from './types.ts'
import type {
  AgriArchiveExcelExportResult,
  AgriArchiveExcelImportResult,
  AgriAuthLoginResult,
  AgriAuthUser,
  AgriCatalogData,
  AgriClimateAvailability,
  AgriClimateQuery,
  AgriClimateResult,
  AgriComparisonQueryResult,
  AgriDataFreshness,
  AgriDisasterEventCreateRequest,
  AgriDisasterEventDetail,
  AgriDisasterEventListQuery,
  AgriDisasterEventListResult,
  AgriDisasterEventPatchRequest,
  AgriDisasterEventPlotItem,
  AgriDisasterEventPlotUpsertRequest,
  AgriDisasterEventSummary,
  AgriDisasterImpactDraft,
  AgriDisasterImpactDraftRequest,
  AgriDisasterSubmitProductRequest,
  AgriDisasterSubmitProductResult,
  AgriEvidenceItem,
  AgriForecastGridItem,
  AgriForecastPoint,
  AgriForecastQueryResult,
  AgriForecastSourcePreference,
  AgriGovernanceGrowthStage,
  AgriGovernanceGrowthStagesResult,
  AgriGovernanceGrowthStageUpsertRequest,
  AgriGovernancePlot,
  AgriGovernancePlotUpsertRequest,
  AgriGridOverlayResult,
  AgriGridPointSeriesResult,
  AgriGridSliceResult,
  AgriGrowthStageInfo,
  AgriGrowthTopicResult,
  GrowthAction, GrowthMonitor, GrowthWeatherSeriesQuery, GrowthWeatherSeriesResult, GrowthFloweringQuery, GrowthFloweringResult,
  StageWeatherWatchQuery, StageWeatherWatchResult,
  AgriHazardType,
  AgriKnowledgeAnchorResult,
  AgriObservationPoint,
  AgriObservationQueryResult,
  AgriObservationStats,
  AgriPlotGeoJsonFeature,
  AgriPlotSummary,
  AgriProductExportResult,
  AgriProductSection,
  AgriQaFeedbackResult,
  AgriQaManualTicketResult,
  AgriRiskAssessmentDetail,
  AgriRiskAssessmentListQuery,
  AgriRiskAssessmentListResult,
  AgriRiskAssessmentResult,
  AgriRiskEvaluationResult,
  AgriRiskReviewRequest,
  AgriRiskRuleCreateRequest,
  AgriRiskRuleItem,
  AgriRiskRulePatch,
  AgriRiskRuleVersionCreateRequest,
  AgriRiskScanDetail,
  AgriRiskScanListQuery,
  AgriRiskScanListResult,
  AgriRiskScanRetryRequest,
  AgriRiskScanRunRequest,
  AgriRiskScanSummary,
  AgriRiskScenarioOption,
  AgriRiskType,
  AgriRuleReplayResult,
  AgriRuleVersionActivateRequest,
  AgriRuleVersionActivateResult,
  AgriServiceProduct,
  AgriServiceTemplateCreateRequest,
  AgriServiceTemplateItem,
  AgriServiceTemplatePatchRequest,
  AgriStationSummary,
  AgriThematicMapArtifact,
  AgriRegionalMapSelection,
  AgriThematicMapImageResult,
  AgriWarningsResult,
  AgriWeatherWarning,
} from './types.ts'

/** Default base URL for the local agricultural weather FastAPI service. */
export const DEFAULT_AGRI_SERVICE_BASE_URL = 'http://127.0.0.1:9000'

/** Default HTTP request timeout in milliseconds. */
export const DEFAULT_AGRI_REQUEST_TIMEOUT_MS = 30_000

const evidenceSchema = z.object({
  source_type: z.string().min(1),
  source_id: z.string().min(1),
  description: z.string().min(1),
}).passthrough()

const envelopeSchema = <T extends z.ZodType>(data: T) => z.object({
  success: z.literal(true),
  data,
  evidence: z.array(evidenceSchema),
  trace_id: z.string().min(1),
  error: z.null(),
  source_kind: z.enum(['mock', 'real']).optional(),
  dataset_version: z.string().nullable().optional(),
}).passthrough()

const plotSchema = z.object({
  type: z.literal('Feature'),
  geometry: z.object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))),
  }).loose().optional(),
  properties: z.object({
    plot_id: z.string().min(1),
    plot_name: z.string().min(1),
    town: z.string(),
    village: z.string(),
    area_mu: z.number(),
    crop_type: z.string(),
    variety: z.string(),
    primary_station_id: z.string().min(1),
    station_relation_status: z.enum(['confirmed', 'pending']).optional(),
    enterprise_name: z.string().nullable().optional(),
    sowing_date: z.string().nullable().optional(),
    expected_harvest_date: z.string().nullable().optional(),
    data_source: z.string().nullable().optional(),
  }).passthrough(),
}).passthrough()

const stationLatestSchema = z.object({
  temperature_c: z.number().nullable(),
  relative_humidity_pct: z.number().nullable(),
  wind_speed_ms: z.number().nullable(),
  precipitation_mm: z.number().nullable(),
  soil_moisture_pct: z.number().nullable(),
}).passthrough()

const reportingStationSchema = z.object({
  station_id: z.string().min(1),
  station_name: z.string().min(1),
  longitude: z.number(),
  latitude: z.number(),
  snapshot_time: z.string(),
  device_status: z.string().nullable().optional(),
  status: z.enum(['normal', 'warning', 'danger']),
  observed_at: z.string(),
  latest: stationLatestSchema,
}).passthrough()

const offlineStationSchema = z.object({
  station_id: z.string().min(1),
  station_name: z.string().min(1),
  longitude: z.number(),
  latitude: z.number(),
  snapshot_time: z.string(),
  device_status: z.string().nullable().optional(),
  status: z.enum(['offline', 'no_data']),
  observed_at: z.null(),
  latest: z.null(),
}).passthrough()

const stationSchema = z.union([reportingStationSchema, offlineStationSchema])

const observationRowSchema = z.object({
  observed_at: z.string(),
  temperature_c: z.number().nullable(),
  relative_humidity_pct: z.number().nullable(),
  wind_speed_ms: z.number().nullable(),
  precipitation_mm: z.number().nullable(),
  soil_moisture_pct: z.number().nullable(),
  quality_flag: z.string(),
}).passthrough()

const observationsSchema = z.object({
  station_id: z.string().min(1),
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  observations: z.array(observationRowSchema),
}).passthrough()

const extremeSchema = z.object({
  minimum: z.number(),
  minimum_time: z.string(),
  maximum: z.number(),
  maximum_time: z.string(),
}).passthrough()

const statisticsSchema = z.object({
  station_id: z.string().min(1),
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  expected_count: z.number().int().nullable(),
  observed_count: z.number().int(),
  valid_count: z.number().int(),
  complete: z.boolean(),
  metrics: z.record(z.string(), extremeSchema.nullable()),
  precipitation_sum_mm: z.number().nullable(),
}).passthrough()

const growthStageSchema = z.object({
  growth_record_id: z.string().min(1),
  plot_id: z.string().min(1),
  stage_code: z.string().min(1),
  stage_name: z.string().min(1),
  start_date: z.string(),
  end_date: z.string(),
  effective_date: z.string(),
}).passthrough()

const forecastRowSchema = z.object({
  valid_time: z.string(),
  lead_hours: z.number().int(),
  temperature_c: z.number().nullable(),
  relative_humidity_pct: z.number().nullable().optional(),
  wind_speed_ms: z.number().nullable().optional(),
  precipitation_mm: z.number().nullable().optional(),
  soil_moisture_pct: z.number().nullable().optional(),
  status: z.enum(['ok', 'missing', 'suspect']).optional(),
}).passthrough()

const forecastSchema = z.object({
  plot_id: z.string().min(1),
  station_id: z.string().min(1),
  forecast_run_id: z.string().min(1),
  issue_time: z.string(),
  valid_from: z.string(),
  valid_to: z.string(),
  hours: z.number().int(),
  product_runs: z.record(z.string(), z.object({
    issue_time: z.string(),
    step_hours: z.array(z.number()),
  }).loose()).optional(),
  missing_products: z.array(z.string()).optional(),
  precipitation_product: z.enum(['pre_ots', 'pre_ots_12']).optional(),
  rows: z.array(forecastRowSchema),
}).passthrough()

function encoded(segment: string): string {
  const normalized = segment.trim().toUpperCase()
  if (normalized.length === 0) throw new Error('identifier must not be empty')
  return encodeURIComponent(normalized)
}

function normalizeBaseUrl(raw: string): string {
  const parsed = new URL(raw)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`unsupported agricultural service URL protocol: ${parsed.protocol}`)
  }
  return parsed.toString().replace(/\/+$/, '')
}

function buildServiceHeaders(hasBody: boolean, authToken?: string): Record<string, string> {
  return {
    Accept: 'application/json',
    'X-Request-ID': `req-${randomUUID().replace(/-/g, '').slice(0, 16)}`,
    'X-QTX-Portal': 'agent_workbench',
    ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    ...(authToken && authToken.trim().length > 0 ? { Authorization: `Bearer ${authToken.trim()}` } : {}),
  }
}

function extractResponseErrorMessage(parsedBody: unknown, status: number): string {
  const errorRecord = typeof parsedBody === 'object' && parsedBody !== null && 'error' in parsedBody
    ? (parsedBody as { error?: { message?: unknown } }).error
    : undefined
  return typeof errorRecord?.message === 'string' && errorRecord.message.length > 0
    ? errorRecord.message
    : `HTTP ${status}`
}

async function requestMethodJson<T>(
  baseUrl: string,
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  timeoutMs: number,
  schema: z.ZodType<T>,
  body?: Record<string, unknown>,
  authToken?: string,
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  let response: Response
  try {
    response = await fetch(`${normalizeBaseUrl(baseUrl)}${path}`, {
      method,
      headers: buildServiceHeaders(body !== undefined, authToken),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: controller.signal,
    })
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`Agricultural weather service request failed (${path}): ${detail}`)
  } finally {
    clearTimeout(timer)
  }

  let parsedBody: unknown
  try {
    parsedBody = await response.json()
  } catch {
    throw new Error(`Agricultural weather service returned invalid JSON (HTTP ${response.status})`)
  }

  if (!response.ok) {
    throw new Error(`Agricultural weather service error: ${extractResponseErrorMessage(parsedBody, response.status)}`)
  }

  const parsed = schema.safeParse(parsedBody)
  if (!parsed.success) {
    throw new Error(`Agricultural weather service payload validation failed (${path})`)
  }
  return parsed.data
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  timeoutMs: number,
  schema: z.ZodType<T>,
  body?: Record<string, unknown>,
  authToken?: string,
): Promise<T> {
  return requestMethodJson(baseUrl, path, body === undefined ? 'GET' : 'POST', timeoutMs, schema, body, authToken)
}

function mapEvidence(items: readonly z.infer<typeof evidenceSchema>[]): AgriEvidenceItem[] {
  return items.map(item => ({
    sourceType: item.source_type,
    sourceId: item.source_id,
    description: item.description,
  }))
}

function mapGrowthStage(stage: z.infer<typeof growthStageSchema>): AgriGrowthStageInfo {
  return {
    growthRecordId: stage.growth_record_id,
    plotId: stage.plot_id,
    stageCode: stage.stage_code,
    stageName: stage.stage_name,
    startDate: stage.start_date,
    endDate: stage.end_date,
    effectiveDate: stage.effective_date,
  }
}

function mapObservationRows(rows: readonly z.infer<typeof observationRowSchema>[]): AgriObservationPoint[] {
  return rows.map(row => ({
    time: row.observed_at,
    quality: row.quality_flag,
    temperature: row.temperature_c,
    humidity: row.relative_humidity_pct,
    windSpeed: row.wind_speed_ms,
    precipitation: row.precipitation_mm,
    soilMoisture: row.soil_moisture_pct,
  }))
}

function mapForecastRows(rows: readonly z.infer<typeof forecastRowSchema>[]): AgriForecastPoint[] {
  return rows.map(row => ({
    time: row.valid_time,
    leadHours: row.lead_hours,
    temperature: row.temperature_c,
    humidity: row.relative_humidity_pct ?? null,
    windSpeed: row.wind_speed_ms ?? null,
    precipitation: row.precipitation_mm ?? null,
    soilMoisture: row.soil_moisture_pct ?? null,
    status: row.status ?? (row.temperature_c === null ? 'missing' : 'ok'),
  }))
}

function mapStatistics(stats: z.infer<typeof statisticsSchema>): AgriObservationStats {
  const metrics: Record<string, { minimum: number; minimumTime: string; maximum: number; maximumTime: string } | null> = {}
  for (const [key, value] of Object.entries(stats.metrics)) {
    metrics[key] = value === null ? null : {
      minimum: value.minimum,
      minimumTime: value.minimum_time,
      maximum: value.maximum,
      maximumTime: value.maximum_time,
    }
  }
  return {
    stationId: stats.station_id,
    startTime: stats.start_time,
    endTime: stats.end_time,
    expectedCount: stats.expected_count,
    observedCount: stats.observed_count,
    validCount: stats.valid_count,
    complete: stats.complete,
    metrics,
    precipitationSumMm: stats.precipitation_sum_mm,
  }
}

function shiftIsoHours(iso: string, deltaHours: number): string {
  const parsed = Date.parse(iso)
  if (!Number.isFinite(parsed)) throw new Error(`invalid ISO timestamp: ${iso}`)
  const shifted = new Date(parsed + deltaHours * 3_600_000)
  const match = /([+-]\d{2}:\d{2}|Z)$/.exec(iso)
  const offset = match?.[1]
  if (offset === undefined || offset === 'Z') return shifted.toISOString()
  const sign = offset[0] === '-' ? -1 : 1
  const hours = Number(offset.slice(1, 3))
  const minutes = Number(offset.slice(4, 6))
  const local = new Date(shifted.getTime() + sign * (hours * 60 + minutes) * 60_000)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}${offset}`
}

/**
 * Fetch the full plot and station catalog directly from the business service.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns Validated plots, stations, and source metadata.
 */
export async function fetchAgriCatalog(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriCatalogData> {
  const [plotsEnv, stationsEnv] = await Promise.all([
    requestJson(baseUrl, '/api/v1/plots', timeoutMs, envelopeSchema(z.array(plotSchema)), undefined, authToken),
    requestJson(baseUrl, '/api/v1/weather/stations', timeoutMs, envelopeSchema(z.array(stationSchema)), undefined, authToken),
  ])
  const plots: AgriPlotSummary[] = plotsEnv.data.map(feature => ({
    plotId: feature.properties.plot_id,
    plotName: feature.properties.plot_name,
    town: feature.properties.town,
    village: feature.properties.village,
    areaMu: feature.properties.area_mu,
    cropType: feature.properties.crop_type,
    variety: feature.properties.variety,
    primaryStationId: feature.properties.primary_station_id,
    ...(feature.properties.station_relation_status === undefined
      ? {}
      : { stationRelationStatus: feature.properties.station_relation_status }),
    enterpriseName: feature.properties.enterprise_name ?? null,
    sowingDate: feature.properties.sowing_date ?? null,
    expectedHarvestDate: feature.properties.expected_harvest_date ?? null,
    dataSource: feature.properties.data_source ?? null,
  }))
  const stations: AgriStationSummary[] = stationsEnv.data.map(station => ({
    stationId: station.station_id,
    stationName: station.station_name,
    longitude: station.longitude,
    latitude: station.latitude,
    snapshotTime: station.snapshot_time,
    deviceStatus: station.device_status ?? null,
    status: station.status,
    observedAt: station.observed_at,
    latest: station.latest === null ? null : {
      temperature: station.latest.temperature_c,
      humidity: station.latest.relative_humidity_pct,
      windSpeed: station.latest.wind_speed_ms,
      precipitation: station.latest.precipitation_mm,
      soilMoisture: station.latest.soil_moisture_pct,
    },
  }))
  const geoFeatures: AgriPlotGeoJsonFeature[] = []
  for (const feature of plotsEnv.data) {
    if (feature.geometry === undefined) continue
    const props = z.record(z.string(), z.json()).safeParse(feature.properties)
    if (!props.success) continue
    geoFeatures.push({
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: feature.geometry.coordinates,
      },
      properties: props.data,
    })
  }
  return {
    plots,
    stations,
    ...(geoFeatures.length === 0 ? {} : { plotsGeoJson: { type: 'FeatureCollection', features: geoFeatures } }),
    sourceKind: stationsEnv.source_kind ?? plotsEnv.source_kind ?? 'mock',
    datasetVersion: stationsEnv.dataset_version ?? plotsEnv.dataset_version ?? null,
    traceId: stationsEnv.trace_id,
  }
}

function computeClientFreshness(latestTime: string | null): AgriDataFreshness {
  if (latestTime === null) {
    return { latestTime: null, delayMinutes: null, isStale: true, freshnessLevel: 'expired' }
  }
  const parsed = Date.parse(latestTime)
  if (!Number.isFinite(parsed)) {
    return { latestTime, delayMinutes: null, isStale: true, freshnessLevel: 'expired' }
  }
  const delayMinutes = Math.max(0, Math.floor((Date.now() - parsed) / 60_000))
  const freshnessLevel = delayMinutes >= 240 ? 'expired' : delayMinutes >= 90 ? 'delayed' : 'fresh'
  return { latestTime, delayMinutes, isStale: freshnessLevel !== 'fresh', freshnessLevel }
}

const warningSchema = z.object({
  warning_id: z.string().min(1),
  hazard_type: z.string().min(1),
  severity: z.string().min(1),
  area_code: z.string(),
  area_name: z.string().nullable().optional(),
  issued_at: z.string(),
  expires_at: z.string().nullable().optional(),
  status: z.string(),
  headline: z.string(),
  content: z.string(),
  source_kind: z.string().optional(),
  is_mock: z.boolean().optional(),
}).passthrough()

const warningsListSchema = z.object({
  warnings: z.array(warningSchema),
}).passthrough()

/**
 * Fetch hourly observations and service statistics for one station.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param stationId - Station identifier.
 * @param windowHours - Optional trailing window length in hours (defaults to service default 24h).
 * @param customStartTime - Optional explicit ISO-8601 start timestamp with timezone.
 * @param customEndTime - Optional explicit ISO-8601 end timestamp with timezone.
 * @param authToken - Optional Bearer access token.
 * @returns Observations, freshness classification, and matching normal-quality statistics.
 */
export async function fetchAgriStationObservations(
  baseUrl: string,
  timeoutMs: number,
  stationId: string,
  windowHours?: number,
  customStartTime?: string,
  customEndTime?: string,
  authToken?: string,
): Promise<AgriObservationQueryResult> {
  const id = encoded(stationId)
  let obsEnv: z.infer<ReturnType<typeof envelopeSchema<typeof observationsSchema>>>
  let startTime: string | null
  let endTime: string | null

  if (customStartTime !== undefined && customEndTime !== undefined) {
    const query = new URLSearchParams({ start_time: customStartTime, end_time: customEndTime }).toString()
    obsEnv = await requestJson(
      baseUrl,
      `/api/v1/weather/stations/${id}/observations?${query}`,
      timeoutMs,
      envelopeSchema(observationsSchema),
      undefined,
      authToken,
    )
    startTime = obsEnv.data.start_time
    endTime = obsEnv.data.end_time
  } else {
    const initial = await requestJson(
      baseUrl,
      `/api/v1/weather/stations/${id}/observations`,
      timeoutMs,
      envelopeSchema(observationsSchema),
      undefined,
      authToken,
    )
    startTime = initial.data.start_time
    endTime = initial.data.end_time
    obsEnv = initial

    if (windowHours !== undefined && Number.isInteger(windowHours) && windowHours >= 1 && endTime !== null) {
      const requestedStart = shiftIsoHours(endTime, -windowHours)
      if (requestedStart !== startTime) {
        const query = new URLSearchParams({ start_time: requestedStart, end_time: endTime }).toString()
        obsEnv = await requestJson(
          baseUrl,
          `/api/v1/weather/stations/${id}/observations?${query}`,
          timeoutMs,
          envelopeSchema(observationsSchema),
          undefined,
          authToken,
        )
        startTime = obsEnv.data.start_time
        endTime = obsEnv.data.end_time
      }
    }
  }

  const statsQuery = startTime !== null && endTime !== null
    ? `?${new URLSearchParams({ start_time: startTime, end_time: endTime }).toString()}`
    : ''
  const statsEnv = await requestJson(
    baseUrl,
    `/api/v1/weather/stations/${id}/statistics${statsQuery}`,
    timeoutMs,
    envelopeSchema(statisticsSchema),
    undefined,
    authToken,
  )

  const rows = mapObservationRows(obsEnv.data.observations)
  const latestObsTime = rows.length > 0 ? rows[rows.length - 1]!.time : endTime

  return {
    stationId: obsEnv.data.station_id,
    startTime,
    endTime,
    rows,
    statistics: mapStatistics(statsEnv.data),
    freshness: computeClientFreshness(latestObsTime),
    sourceKind: obsEnv.source_kind ?? 'mock',
    datasetVersion: obsEnv.dataset_version ?? null,
    traceId: obsEnv.trace_id,
  }
}

/**
 * Fetch observations for multiple stations over one shared time interval.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param stationIds - At least two distinct station identifiers.
 * @param windowHours - Trailing window length in hours (defaults to 24h).
 * @returns Shared interval and per-station observation series.
 */
export async function fetchAgriStationComparison(
  baseUrl: string,
  timeoutMs: number,
  stationIds: readonly string[],
  windowHours = 24,
): Promise<AgriComparisonQueryResult> {
  const uniqueIds = [...new Set(stationIds.map(item => item.trim().toUpperCase()).filter(item => item.length > 0))]
  if (uniqueIds.length < 2) throw new Error('at least two distinct stations are required for comparison')
  const hours = Number.isInteger(windowHours) && windowHours >= 1 ? windowHours : 24

  const defaults = await Promise.all(uniqueIds.map(id =>
    requestJson(
      baseUrl,
      `/api/v1/weather/stations/${encoded(id)}/observations`,
      timeoutMs,
      envelopeSchema(observationsSchema),
    ),
  ))
  const endTimes = defaults.map(item => item.data.end_time).filter((value): value is string => value !== null)
  if (endTimes.length === 0) throw new Error('selected stations have no observation window to compare')
  endTimes.sort((a, b) => Date.parse(a) - Date.parse(b))
  const endTime = endTimes[0]!
  const startTime = shiftIsoHours(endTime, -hours)
  const query = new URLSearchParams({ start_time: startTime, end_time: endTime }).toString()

  const results = await Promise.all(uniqueIds.map(id =>
    requestJson(
      baseUrl,
      `/api/v1/weather/stations/${encoded(id)}/observations?${query}`,
      timeoutMs,
      envelopeSchema(observationsSchema),
    ),
  ))

  return {
    startTime,
    endTime,
    series: results.map(item => ({
      stationId: item.data.station_id,
      rows: mapObservationRows(item.data.observations),
    })),
    sourceKind: results[0]?.source_kind ?? 'mock',
    datasetVersion: results[0]?.dataset_version ?? null,
    traceId: results[0]?.trace_id ?? 'trace-compare',
  }
}

/**
 * Fetch plot growth stage and forecast time series directly from the business service.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param plotId - Plot identifier.
 * @param hours - Forecast horizon in hours (1–240 for grid forecasts, defaults to 72).
 * @param sourcePreference - Optional preferred forecast source (`auto`, `grid_forecast`, or `mock`).
 * @returns Validated forecast series paired with growth stage metadata.
 */
export async function fetchAgriPlotForecast(
  baseUrl: string,
  timeoutMs: number,
  plotId: string,
  hours = 72,
  sourcePreference?: AgriForecastSourcePreference,
): Promise<AgriForecastQueryResult> {
  const id = encoded(plotId)
  const useUnified = sourcePreference === 'grid_forecast' || sourcePreference === 'auto'
  const clampedHours = Math.max(1, Math.min(useUnified ? 240 : 72, Math.trunc(hours)))
  const precipParam = useUnified && clampedHours > 96 ? '&precipitation_product=pre_ots_12' : ''
  const forecastPath = useUnified
    ? `/api/v1/weather/forecasts?plot_id=${id}&hours=${clampedHours}&source_preference=${sourcePreference}${precipParam}`
    : `/api/v1/weather/forecast?plot_id=${id}&hours=${clampedHours}`

  const [stageEnv, forecastEnv] = await Promise.all([
    requestJson(baseUrl, `/api/v1/plots/${id}/growth-stage`, timeoutMs, envelopeSchema(growthStageSchema)),
    requestJson(baseUrl, forecastPath, timeoutMs, envelopeSchema(forecastSchema)),
  ])
  const rawForecast = forecastEnv.data as Record<string, unknown>
  return {
    plotId: forecastEnv.data.plot_id,
    stationId: forecastEnv.data.station_id,
    forecastRunId: forecastEnv.data.forecast_run_id,
    issueTime: forecastEnv.data.issue_time,
    validFrom: forecastEnv.data.valid_from,
    validTo: forecastEnv.data.valid_to,
    hours: forecastEnv.data.hours,
    stepHours: typeof rawForecast.step_hours === 'number' ? rawForecast.step_hours : null,
    ...(forecastEnv.data.product_runs === undefined ? {} : {
      productRuns: Object.fromEntries(Object.entries(forecastEnv.data.product_runs).map(([code, run]) => [code, {
        issueTime: run.issue_time,
        stepHours: run.step_hours,
      }])),
    }),
    ...(forecastEnv.data.missing_products === undefined ? {} : { missingProducts: forecastEnv.data.missing_products }),
    ...(forecastEnv.data.precipitation_product === undefined ? {} : { precipitationProduct: forecastEnv.data.precipitation_product }),
    extractionMethod: typeof rawForecast.extraction_method === 'string' ? rawForecast.extraction_method : null,
    growthStage: mapGrowthStage(stageEnv.data),
    rows: mapForecastRows(forecastEnv.data.rows),
    sourceKind: forecastEnv.source_kind ?? 'mock',
    datasetVersion: forecastEnv.dataset_version ?? null,
    traceId: forecastEnv.trace_id,
  }
}

/**
 * Fetch active official meteorological disaster warning signals, or scenario-scoped mock warnings.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param areaCode - Optional administrative area code filter.
 * @param scenarioId - Optional demonstration scenario identifier for mock warnings.
 * @returns Active official or scenario mock warnings and trace metadata.
 */
export async function fetchAgriWeatherWarnings(
  baseUrl: string,
  timeoutMs: number,
  areaCode?: string,
  scenarioId?: string,
): Promise<AgriWarningsResult> {
  const params = new URLSearchParams()
  if (areaCode !== undefined && areaCode.trim() !== '') params.set('area_code', areaCode.trim())
  if (scenarioId !== undefined && scenarioId.trim() !== '') params.set('scenario_id', scenarioId.trim())
  const qs = params.toString()
  const query = qs !== '' ? `?${qs}` : ''
  const env = await requestJson(
    baseUrl,
    `/api/v1/weather/warnings${query}`,
    timeoutMs,
    envelopeSchema(warningsListSchema),
  )
  const warnings: AgriWeatherWarning[] = env.data.warnings.map(item => ({
    warningId: item.warning_id,
    hazardType: item.hazard_type,
    severity: item.severity,
    areaCode: item.area_code,
    areaName: item.area_name ?? null,
    issuedAt: item.issued_at,
    expiresAt: item.expires_at ?? null,
    status: item.status,
    headline: item.headline,
    content: item.content,
    sourceKind: item.source_kind ?? 'mock',
    isMock: item.is_mock ?? true,
  }))
  return { warnings, traceId: env.trace_id }
}

/**
 * Update a plot's representative weather station relation and confirmation status.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param plotId - Plot identifier.
 * @param primaryStationId - Representative station identifier.
 * @param stationRelationStatus - Confirmation state (`confirmed` or `pending`).
 * @returns Updated plot summary.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 */
export async function updateAgriPlotStationRelation(
  baseUrl: string,
  timeoutMs: number,
  plotId: string,
  primaryStationId: string,
  stationRelationStatus: 'confirmed' | 'pending' = 'confirmed',
  authToken?: string,
): Promise<AgriPlotSummary> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  const path = `/api/v1/plots/${encoded(plotId)}/station-relation`
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      method: 'PATCH',
      headers: buildServiceHeaders(true, authToken),
      body: JSON.stringify({
        primary_station_id: primaryStationId,
        station_relation_status: stationRelationStatus,
      }),
      signal: controller.signal,
    })
    if (!response.ok) {
      throw new Error(`Agricultural weather service request failed (${response.status} ${path})`)
    }
    const json: unknown = await response.json()
    const parsed = envelopeSchema(plotSchema).safeParse(json)
    if (!parsed.success) {
      throw new Error(`Agricultural weather service payload validation failed (${path})`)
    }
    const props = parsed.data.data.properties
    return {
      plotId: props.plot_id,
      plotName: props.plot_name,
      town: props.town,
      village: props.village,
      areaMu: props.area_mu,
      cropType: props.crop_type,
      variety: props.variety,
      primaryStationId: props.primary_station_id,
      ...(props.station_relation_status === undefined ? {} : { stationRelationStatus: props.station_relation_status }),
      enterpriseName: props.enterprise_name ?? null,
      sowingDate: props.sowing_date ?? null,
      expectedHarvestDate: props.expected_harvest_date ?? null,
      dataSource: props.data_source ?? null,
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Run deterministic agrometeorological risk assessment directly against the rule engine.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param plotId - Plot identifier.
 * @param hours - Forecast window in hours (1–72, defaults to 72).
 * @param riskType - Optional explicit disaster type; omit to select by active growth stage.
 * @returns Deterministic rule result paired with the exact forecast run and evidence.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 */
export async function assessAgriPlotRisk(
  baseUrl: string,
  timeoutMs: number,
  plotId: string,
  hours = 72,
  riskType?: AgriRiskType,
  authToken?: string,
): Promise<AgriRiskAssessmentResult> {
  const forecast = await fetchAgriPlotForecast(baseUrl, timeoutMs, plotId, hours)
  const hazardMap: Record<string, AgriHazardType[]> = {
    heat_stress: ['heat_stress'],
    low_temperature: ['early_frost'],
    wind_rain_lodging: ['high_wind', 'heavy_rain'],
  }
  const hazards = riskType === undefined ? undefined : hazardMap[riskType]
  const evaluated = await evaluateAgriPlotRisk(baseUrl, timeoutMs, {
    plotId: forecast.plotId,
    hours: forecast.hours,
    growthRecordId: forecast.growthStage.growthRecordId,
    growthStage: forecast.growthStage.stageCode,
    forecastRunId: forecast.forecastRunId,
    ...(hazards === undefined ? {} : { hazards }),
    traceId: forecast.traceId,
  }, authToken)
  const primary = evaluated.triggeredRules[0]
  const metrics = evaluated.metricsSummary
  const levelMap: Record<string, 'none' | 'moderate' | 'high'> = {
    critical: 'high',
    high: 'high',
    moderate: 'moderate',
    low: 'moderate',
    none: 'none',
    pending_missing_data: 'none',
  }
  return {
    plotId: evaluated.plotId,
    stationId: evaluated.stationId ?? forecast.stationId,
    growthStage: forecast.growthStage,
    riskType: riskType ?? (primary?.hazard === 'early_frost' ? 'low_temperature' : primary?.hazard === 'high_wind' ? 'wind_rain_lodging' : 'heat_stress'),
    riskLevel: levelMap[evaluated.overallRiskLevel] ?? 'none',
    maxTemperatureC: typeof metrics.max_temperature_c === 'number' ? metrics.max_temperature_c : 0,
    minTemperatureC: typeof metrics.min_temperature_c === 'number' ? metrics.min_temperature_c : null,
    maxWindSpeedMs: typeof metrics.max_wind_speed_ms === 'number' ? metrics.max_wind_speed_ms : null,
    maxHourlyPrecipitationMm: typeof metrics.max_hourly_precipitation_mm === 'number' ? metrics.max_hourly_precipitation_mm : null,
    thresholdC: null,
    thresholds: [],
    continuousHours: primary?.matchedHours ?? 0,
    riskStart: primary?.matchedStart ?? null,
    riskEnd: primary?.matchedEnd ?? null,
    ruleIds: evaluated.triggeredRules.map(rule => rule.ruleId),
    ruleVersion: primary?.ruleVersion ?? null,
    ruleAuthority: 'demonstration',
    ruleParameterStatus: evaluated.parameterStatus,
    forecastRunId: evaluated.forecastRunId ?? forecast.forecastRunId,
    datasetRef: `forecast:${evaluated.plotId}:${evaluated.forecastRunId ?? forecast.forecastRunId}:${forecast.hours}h`,
    reportTemplateId: 'TPL-QTX-AGRI-01',
    issueTime: forecast.issueTime,
    hours: forecast.hours,
    forecastRows: forecast.rows,
    evidence: [...evaluated.evidence],
    sourceKind: forecast.sourceKind,
    datasetVersion: forecast.datasetVersion,
    traceId: evaluated.traceId,
  }
}

const authUserSchema = z.object({
  user_id: z.string().min(1),
  username: z.string().min(1),
  display_name: z.string(),
  org_id: z.string().nullable(),
  role_codes: z.array(z.string()),
  permissions: z.array(z.string()),
  allowed_portals: z.array(z.string()),
  data_scope: z.object({
    is_global: z.boolean(),
    towns: z.array(z.string()),
    target_ids: z.array(z.string()),
    plot_ids: z.array(z.string()),
  }),
}).passthrough()

const authLoginSchema = z.object({
  access_token: z.string().min(1),
  expires_at: z.number(),
  user: authUserSchema,
}).passthrough()

function mapAuthUser(raw: z.infer<typeof authUserSchema>): AgriAuthUser {
  return {
    userId: raw.user_id,
    username: raw.username,
    displayName: raw.display_name,
    orgId: raw.org_id,
    roleCodes: raw.role_codes,
    permissions: raw.permissions,
    allowedPortals: raw.allowed_portals,
    dataScope: {
      isGlobal: raw.data_scope.is_global,
      towns: raw.data_scope.towns,
      targetIds: raw.data_scope.target_ids,
      plotIds: raw.data_scope.plot_ids,
    },
  }
}

/**
 * Authenticate an internal DSH workbench operator (`system_admin` or `business_operator`).
 * Non-internal roles are rejected by the backend with `PORTAL_ACCESS_DENIED`.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param username - Account username.
 * @param password - Account password.
 * @returns Access token, expiry timestamp, and resolved user profile.
 */
export async function loginAgriAgentUser(
  baseUrl: string,
  timeoutMs: number,
  username: string,
  password: string,
): Promise<AgriAuthLoginResult> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/auth/login',
    timeoutMs,
    envelopeSchema(authLoginSchema),
    { username, password, portal: 'agent_workbench' },
  )
  return {
    accessToken: env.data.access_token,
    expiresAt: env.data.expires_at,
    user: mapAuthUser(env.data.user),
  }
}

/**
 * Fetch the currently authenticated user profile and RBAC data scope.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns Authenticated user profile and portal access metadata.
 */
export async function fetchAgriCurrentUser(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriAuthUser> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/auth/me',
    timeoutMs,
    envelopeSchema(authUserSchema),
    undefined,
    authToken,
  )
  return mapAuthUser(env.data)
}

const triggeredRuleSchema = z.object({
  rule_id: z.string(),
  rule_version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  risk_level: z.string(),
  matched_start: z.string().nullable(),
  matched_end: z.string().nullable(),
  matched_hours: z.number(),
  matched_days: z.number(),
  peak_value: z.number().nullable(),
  peak_time: z.string().nullable(),
  detail: z.string(),
  parameter_status: z.string(),
  recommendation_codes: z.array(z.string()),
}).passthrough()

const riskEvaluationSchema = z.object({
  assessment_id: z.string(),
  plot_id: z.string(),
  station_id: z.string().nullable(),
  growth_record_id: z.string().nullable(),
  growth_stage: z.string().nullable(),
  forecast_run_id: z.string().nullable(),
  window_start: z.string().nullable(),
  window_end: z.string().nullable(),
  window_hours: z.number(),
  overall_status: z.string(),
  overall_risk_level: z.string(),
  has_conflict: z.boolean(),
  conflict_details: z.array(z.record(z.string(), z.json())),
  triggered_rules: z.array(triggeredRuleSchema),
  missing_elements: z.array(z.string()),
  metrics_summary: z.record(z.string(), z.json()),
  parameter_status: z.string(),
}).passthrough()

/**
 * Evaluate 6-hazard agricultural risks via POST /api/v1/risks/evaluate.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param params - Evaluation scope and optional hazard filter.
 * @param authToken - Optional Bearer access token.
 * @returns Immutable Phase-2 risk assessment snapshot.
 */
export async function evaluateAgriPlotRisk(
  baseUrl: string,
  timeoutMs: number,
  params: {
    readonly plotId: string
    readonly hours?: number
    readonly obsLookbackHours?: number
    readonly hazards?: readonly AgriHazardType[]
    readonly forecastRunId?: string
    readonly growthRecordId?: string
    readonly growthStage?: string
    readonly traceId?: string
  },
  authToken?: string,
): Promise<AgriRiskEvaluationResult> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/risks/evaluate',
    timeoutMs,
    envelopeSchema(riskEvaluationSchema),
    {
      plot_id: params.plotId,
      hours: params.hours ?? 72,
      obs_lookback_hours: params.obsLookbackHours ?? 24,
      ...(params.hazards === undefined ? {} : { hazards: [...params.hazards] }),
      ...(params.forecastRunId === undefined ? {} : { forecast_run_id: params.forecastRunId }),
      ...(params.growthRecordId === undefined ? {} : { growth_record_id: params.growthRecordId }),
      ...(params.growthStage === undefined ? {} : { growth_stage: params.growthStage }),
      ...(params.traceId === undefined ? {} : { trace_id: params.traceId }),
    },
    authToken,
  )
  const d = env.data
  return {
    assessmentId: d.assessment_id,
    plotId: d.plot_id,
    stationId: d.station_id,
    growthRecordId: d.growth_record_id,
    growthStage: d.growth_stage,
    forecastRunId: d.forecast_run_id,
    windowStart: d.window_start,
    windowEnd: d.window_end,
    windowHours: d.window_hours,
    overallStatus: d.overall_status,
    overallRiskLevel: d.overall_risk_level,
    hasConflict: d.has_conflict,
    conflictDetails: d.conflict_details,
    triggeredRules: d.triggered_rules.map(rule => ({
      ruleId: rule.rule_id,
      ruleVersion: rule.rule_version,
      ruleName: rule.rule_name,
      hazard: rule.hazard,
      hazardLabel: rule.hazard_label,
      riskLevel: rule.risk_level,
      matchedStart: rule.matched_start,
      matchedEnd: rule.matched_end,
      matchedHours: rule.matched_hours,
      matchedDays: rule.matched_days,
      peakValue: rule.peak_value,
      peakTime: rule.peak_time,
      detail: rule.detail,
      parameterStatus: rule.parameter_status,
      recommendationCodes: rule.recommendation_codes,
    })),
    missingElements: d.missing_elements,
    metricsSummary: d.metrics_summary,
    parameterStatus: d.parameter_status,
    traceId: env.trace_id,
    evidence: mapEvidence(env.evidence),
  }
}

const mapArtifactSchema = z.object({
  artifact_id: z.string(),
  style: z.enum(['official_report', 'enterprise_brief']),
  map_type: z.string(),
  title: z.string(),
  element: z.string().nullable(),
  grid_id: z.string().nullable(),
  assessment_id: z.string().nullable(),
  assessment_ids: z.array(z.string()).optional(),
  unassessed_plot_ids: z.array(z.string()).optional(),
  valid_time: z.string().nullable(),
  issue_time: z.string().nullable(),
  width_px: z.number(),
  height_px: z.number(),
  dpi: z.number(),
  boundary_source: z.string(),
  file_sha256: z.string(),
  file_size_bytes: z.number(),
  image_path: z.string(),
}).passthrough()

/**
 * Render a dual-style 300dpi thematic map via POST /api/v1/maps/render.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param params - Map rendering parameters.
 * @param authToken - Optional Bearer access token.
 * @returns Session-log-safe thematic map metadata.
 */
export async function renderAgriThematicMap(
  baseUrl: string,
  timeoutMs: number,
  params: {
    readonly style?: 'official_report' | 'enterprise_brief'
    readonly title?: string
    readonly element?: string
    readonly gridId?: string
    readonly assessmentId?: string
    readonly region?: AgriRegionalMapSelection
    readonly validPeriod?: string
    readonly mapType?: string
    readonly plotId?: string
    readonly hours?: number
    readonly plotRisks?: Readonly<Record<string, { readonly risk_level: string; readonly stage_name?: string }>>
  },
  authToken?: string,
): Promise<AgriThematicMapArtifact> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/maps/render',
    timeoutMs,
    envelopeSchema(mapArtifactSchema),
    {
      style: params.style ?? 'official_report',
      ...(params.title === undefined ? {} : { title: params.title }),
      ...(params.element === undefined ? {} : { element: params.element }),
      ...(params.gridId === undefined ? {} : { grid_id: params.gridId }),
      ...(params.mapType === undefined ? {} : { map_type: params.mapType }),
      ...(params.plotId === undefined ? {} : { plot_id: params.plotId }),
      ...(params.hours === undefined ? {} : { hours: params.hours }),
      ...(params.assessmentId === undefined ? {} : { assessment_id: params.assessmentId }),
      ...(params.region === undefined ? {} : {
        ...(params.region.hazard ? { hazard: params.region.hazard } : {}),
        assessment_ids: params.region.assessmentIds,
        unassessed_plot_ids: params.region.unassessedPlotIds,
      }),
      ...(params.validPeriod === undefined ? {} : { valid_period: params.validPeriod }),
      ...(params.plotRisks === undefined ? {} : { plot_risks: params.plotRisks }),
    },
    authToken,
  )
  const d = env.data
  return {
    artifactId: d.artifact_id,
    style: d.style,
    mapType: d.map_type,
    title: d.title,
    element: d.element,
    gridId: d.grid_id,
    assessmentId: d.assessment_id,
    ...(d.map_type === 'regional_risk' ? {
      region: { assessmentIds: d.assessment_ids ?? [], unassessedPlotIds: d.unassessed_plot_ids ?? [] },
    } : {}),
    validTime: d.valid_time,
    issueTime: d.issue_time,
    widthPx: d.width_px,
    heightPx: d.height_px,
    dpi: d.dpi,
    boundarySource: d.boundary_source,
    fileSha256: d.file_sha256,
    fileSizeBytes: d.file_size_bytes,
    imagePath: d.image_path,
  }
}

/**
 * Host-proxied authenticated fetch of a thematic map PNG, returned as a browser-ready data URL.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param artifactId - Map artifact identifier.
 * @param authToken - Optional Bearer access token.
 * @returns PNG data URL, download filename, and integrity hash.
 */
export async function fetchAgriThematicMapImage(
  baseUrl: string,
  timeoutMs: number,
  artifactId: string,
  authToken?: string,
): Promise<AgriThematicMapImageResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  const url = `${baseUrl.replace(/\/$/, '')}/api/v1/maps/${encodeURIComponent(artifactId)}/image`
  try {
    const headers: Record<string, string> = { 'X-QTX-Portal': 'agent_workbench' }
    if (authToken !== undefined && authToken.length > 0) headers.Authorization = `Bearer ${authToken}`
    const response = await fetch(url, { method: 'GET', headers, signal: controller.signal })
    if (!response.ok) {
      throw new Error(`Thematic map image fetch failed (${response.status})`)
    }
    const bytes = new Uint8Array(await response.arrayBuffer())
    const base64 = Buffer.from(bytes).toString('base64')
    const sha256 = response.headers.get('X-Artifact-SHA256') ?? ''
    return {
      artifactId,
      dataUrl: `data:image/png;base64,${base64}`,
      filename: `${artifactId}.png`,
      sha256,
    }
  } finally {
    clearTimeout(timer)
  }
}

const forecastGridCatalogSchema = z.object({
  grids: z.array(z.object({
    grid_id: z.string(),
    forecast_run_id: z.string(),
    product_code: z.string(),
    issue_time: z.string(),
    valid_times: z.array(z.string()),
    valid_time_count: z.number(),
    step_hours: z.number().nullable(),
    step_intervals_hours: z.array(z.number()).optional(),
  }).passthrough()),
}).passthrough()

/**
 * List archived forecast grids for Leaflet overlay selection.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param productCode - Optional element code (tem/pre/win/rhu).
 * @param authToken - Optional Bearer access token.
 * @returns Available forecast grid runs with valid timestamps.
 */
export async function listAgriForecastGrids(
  baseUrl: string,
  timeoutMs: number,
  productCode?: string,
  authToken?: string,
): Promise<AgriForecastGridItem[]> {
  const query = productCode === undefined ? '?limit=10' : `?product_code=${encodeURIComponent(productCode)}&limit=${productCode.endsWith('_obs') ? 168 : 10}`
  const env = await requestJson(
    baseUrl,
    `/api/v1/weather/grids${query}`,
    timeoutMs,
    envelopeSchema(forecastGridCatalogSchema),
    undefined,
    authToken,
  )
  return env.data.grids.map(g => ({
    gridId: g.grid_id,
    forecastRunId: g.forecast_run_id,
    productCode: g.product_code,
    issueTime: g.issue_time,
    validTimes: g.valid_times,
    validTimeCount: g.valid_time_count,
    stepHours: g.step_hours,
    ...(g.step_intervals_hours === undefined ? {} : { stepIntervalsHours: g.step_intervals_hours }),
  }))
}

const gridOverlaySchema = z.object({
  grid_id: z.string(),
  product_code: z.string(),
  valid_time: z.string(),
  time_index: z.number(),
  style: z.string(),
  cached: z.boolean(),
  crs: z.string(),
  bbox: z.tuple([z.tuple([z.number(), z.number()]), z.tuple([z.number(), z.number()])]),
  overlay_url: z.string(),
  expires_at: z.string(),
  legend: z.record(z.string(), z.json()),
}).passthrough()

async function proxyOverlayImageDataUrl(
  resolvedUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<string> {
  const imgController = new AbortController()
  const imgTimer = setTimeout(() => { imgController.abort() }, timeoutMs)
  try {
    const imgResponse = await fetch(resolvedUrl, {
      method: 'GET',
      headers: buildServiceHeaders(false, authToken),
      signal: imgController.signal,
    })
    const contentType = imgResponse.headers.get('content-type') ?? ''
    if (imgResponse.ok && contentType.toLowerCase().startsWith('image/')) {
      const mime = contentType.split(';')[0]?.trim() || 'image/png'
      const bytes = Buffer.from(await imgResponse.arrayBuffer())
      if (bytes.byteLength > 0) return `data:${mime};base64,${bytes.toString('base64')}`
    }
    return resolvedUrl
  } catch {
    return resolvedUrl
  } finally {
    clearTimeout(imgTimer)
  }
}

/**
 * Fetch Leaflet EPSG:3857 grid overlay bounds and short-lived signed image URL.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param gridId - Forecast grid identifier.
 * @param validTime - Optional ISO valid timestamp.
 * @param timeIndex - Fallback time index when validTime is omitted.
 * @param authToken - Optional Bearer access token.
 * @returns Overlay metadata with resolved or Host-proxied data URL.
 */
export async function fetchAgriGridOverlay(
  baseUrl: string,
  timeoutMs: number,
  gridId: string,
  validTime?: string,
  timeIndex = 0,
  authToken?: string,
): Promise<AgriGridOverlayResult> {
  const params = new URLSearchParams()
  if (validTime !== undefined && validTime.length > 0) params.set('valid_time', validTime)
  else params.set('time_index', String(timeIndex))
  const env = await requestJson(
    baseUrl,
    `/api/v1/weather/grids/${encodeURIComponent(gridId)}/overlay?${params.toString()}`,
    timeoutMs,
    envelopeSchema(gridOverlaySchema),
    undefined,
    authToken,
  )
  const d = env.data
  const resolvedUrl = d.overlay_url.startsWith('http')
    ? d.overlay_url
    : `${baseUrl.replace(/\/$/, '')}${d.overlay_url}`
  const overlayUrl = await proxyOverlayImageDataUrl(resolvedUrl, timeoutMs, authToken)
  return {
    gridId: d.grid_id,
    productCode: d.product_code,
    validTime: d.valid_time,
    timeIndex: d.time_index,
    style: d.style,
    cached: d.cached,
    crs: d.crs,
    bbox: d.bbox,
    overlayUrl,
    expiresAt: d.expires_at,
    legend: d.legend,
  }
}

const nullableGrid2dSchema = z.array(z.array(z.number().nullable()))

const gridSliceSchema = z.object({
  grid_id: z.string(),
  forecast_run_id: z.string(),
  product_code: z.string(),
  issue_time: z.string(),
  time_index: z.number(),
  valid_time: z.string(),
  total_times: z.number(),
  start_lon: z.number(),
  start_lat: z.number(),
  lon_step: z.number(),
  lat_step: z.number(),
  lon_count: z.number(),
  lat_count: z.number(),
  lons: z.array(z.number()),
  lats: z.array(z.number()),
  value_kind: z.string(),
  values: nullableGrid2dSchema,
  u: nullableGrid2dSchema.optional(),
  v: nullableGrid2dSchema.optional(),
}).loose()

const gridPointSeriesSchema = z.object({
  lon: z.number(),
  lat: z.number(),
  grid_lon: z.number(),
  grid_lat: z.number(),
  issue_time: z.string(),
  series: z.record(z.string(), z.array(z.object({ time: z.string(), value: z.number().nullable() }))),
  product_runs: z.record(z.string(), z.object({
    grid_id: z.string(),
    forecast_run_id: z.string(),
    issue_time: z.string(),
    valid_times: z.array(z.string()),
    step_hours: z.array(z.number()),
    value_type: z.string(),
  })),
  missing_products: z.array(z.string()),
  rows: z.array(z.object({
    time: z.string(),
    temperature: z.number().nullable(),
    precipitation: z.number().nullable(),
    humidity: z.number().nullable(),
    windSpeed: z.number().nullable(),
    visibility: z.number().nullable(),
  }).loose()),
}).loose()

/**
 * Fetch one 2D GRIB-parsed forecast grid slice (plus U/V components for wind) for client Canvas rendering.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param gridId - Forecast grid identifier.
 * @param validTime - Optional ISO valid timestamp.
 * @param timeIndex - Fallback time index when validTime is omitted.
 * @param authToken - Optional Bearer access token.
 * @returns Validated 2D grid slice with coordinates and matrix values.
 */
export async function fetchAgriGridSlice(
  baseUrl: string,
  timeoutMs: number,
  gridId: string,
  validTime?: string,
  timeIndex = 0,
  authToken?: string,
): Promise<AgriGridSliceResult> {
  const params = new URLSearchParams()
  if (validTime !== undefined && validTime.length > 0) params.set('valid_time', validTime)
  else params.set('time_index', String(timeIndex))
  const env = await requestJson(
    baseUrl,
    `/api/v1/weather/grids/${encodeURIComponent(gridId)}/slice?${params.toString()}`,
    timeoutMs,
    envelopeSchema(gridSliceSchema),
    undefined,
    authToken,
  )
  const d = env.data
  return {
    gridId: d.grid_id,
    forecastRunId: d.forecast_run_id,
    productCode: d.product_code,
    issueTime: d.issue_time,
    timeIndex: d.time_index,
    validTime: d.valid_time,
    totalTimes: d.total_times,
    startLon: d.start_lon,
    startLat: d.start_lat,
    lonStep: d.lon_step,
    latStep: d.lat_step,
    lonCount: d.lon_count,
    latCount: d.lat_count,
    lons: d.lons,
    lats: d.lats,
    valueKind: d.value_kind,
    values: d.values,
    ...(d.u === undefined ? {} : { u: d.u }),
    ...(d.v === undefined ? {} : { v: d.v }),
  }
}

/**
 * Sample multi-element forecast timeseries at one clicked map coordinate from archived GRIB JSON grids.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param lon - Clicked longitude.
 * @param lat - Clicked latitude.
 * @param issueTime - Optional anchor forecast issue timestamp.
 * @param authToken - Optional Bearer access token.
 * @returns Nearest grid cell coordinates and multi-element forecast series.
 */
export async function fetchAgriGridPointSeries(
  baseUrl: string,
  timeoutMs: number,
  lon: number,
  lat: number,
  issueTime?: string,
  authToken?: string,
): Promise<AgriGridPointSeriesResult> {
  const params = new URLSearchParams({
    lon: String(lon),
    lat: String(lat),
  })
  if (issueTime !== undefined && issueTime.length > 0) params.set('issue_time', issueTime)
  const env = await requestJson(
    baseUrl,
    `/api/v1/weather/grids/point-series?${params.toString()}`,
    timeoutMs,
    envelopeSchema(gridPointSeriesSchema),
    undefined,
    authToken,
  )
  const d = env.data
  return {
    lon: d.lon,
    lat: d.lat,
    gridLon: d.grid_lon,
    gridLat: d.grid_lat,
    issueTime: d.issue_time,
    series: d.series,
    productRuns: d.product_runs,
    missingProducts: d.missing_products,
    rows: d.rows,
  }
}

const knowledgeAnchorSchema = z.object({
  document_id: z.string(),
  document_title: z.string(),
  document_version: z.string(),
  source_org: z.string(),
  is_authoritative: z.boolean(),
  chunk_id: z.string(),
  title_path: z.string().nullable(),
  content: z.string(),
  verified_for_actor: z.string(),
}).passthrough()

/**
 * Fetch secondary-authenticated knowledge source anchor for chat modal verification.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param chunkId - Knowledge chunk identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Verified source chunk payload.
 */
export async function fetchAgriKnowledgeAnchor(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  chunkId: string,
  authToken?: string,
): Promise<AgriKnowledgeAnchorResult> {
  const env = await requestJson(
    baseUrl,
    `/api/v1/qa/anchors/${encodeURIComponent(documentId)}/${encodeURIComponent(chunkId)}`,
    timeoutMs,
    envelopeSchema(knowledgeAnchorSchema),
    undefined,
    authToken,
  )
  const d = env.data
  return {
    documentId: d.document_id,
    documentTitle: d.document_title,
    documentVersion: d.document_version,
    sourceOrg: d.source_org,
    isAuthoritative: d.is_authoritative,
    chunkId: d.chunk_id,
    titlePath: d.title_path,
    content: d.content,
    verifiedForActor: d.verified_for_actor,
  }
}

const qaFeedbackSchema = z.object({
  feedback_id: z.string(),
  task_id: z.string(),
  rating: z.string(),
  triage_status: z.string(),
}).passthrough()

/**
 * Record user feedback for a QA response (T3-04 feedback loop).
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param taskId - QA task identifier.
 * @param rating - Feedback classification.
 * @param comment - Optional user note.
 * @param authToken - Optional Bearer access token.
 * @returns Recorded feedback metadata.
 */
export async function submitAgriQaFeedback(
  baseUrl: string,
  timeoutMs: number,
  taskId: string,
  rating: 'helpful' | 'inaccurate' | 'missing_evidence' | 'outdated',
  comment?: string,
  authToken?: string,
): Promise<AgriQaFeedbackResult> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/qa/feedback',
    timeoutMs,
    envelopeSchema(qaFeedbackSchema),
    { task_id: taskId, rating, ...(comment === undefined ? {} : { comment }) },
    authToken,
  )
  return {
    feedbackId: env.data.feedback_id,
    taskId: env.data.task_id,
    rating: env.data.rating,
    triageStatus: env.data.triage_status,
  }
}

const qaTicketSchema = z.object({
  ticket_id: z.string(),
  receipt_no: z.string(),
  task_id: z.string(),
  risk_category: z.string(),
  status: z.string(),
}).passthrough()

/**
 * Escalate a high-risk or low-confidence question to a manual review ticket (T3-04).
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Original user question or risk summary.
 * @param riskCategory - Escalation category.
 * @param taskId - Optional linked QA task id.
 * @param authToken - Optional Bearer access token.
 * @returns Ticket receipt number and status.
 */
export async function createAgriQaManualTicket(
  baseUrl: string,
  timeoutMs: number,
  query: string,
  riskCategory = 'high_risk_agri_weather',
  taskId?: string,
  authToken?: string,
): Promise<AgriQaManualTicketResult> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/qa/manual-tickets',
    timeoutMs,
    envelopeSchema(qaTicketSchema),
    {
      query,
      risk_category: riskCategory,
      ...(taskId === undefined ? {} : { task_id: taskId }),
    },
    authToken,
  )
  return {
    ticketId: env.data.ticket_id,
    receiptNo: env.data.receipt_no,
    taskId: env.data.task_id,
    riskCategory: env.data.risk_category,
    status: env.data.status,
  }
}

const serviceTemplateSchema = z.object({
  template_id: z.string(),
  version: z.string(),
  template_name: z.string(),
  report_type: z.string(),
  required_fields: z.array(z.string()),
  variables: z.record(z.string(), z.json()),
  sections: z.array(z.record(z.string(), z.json())),
  review_required: z.boolean(),
  review_status: z.string(),
  updated_at: z.string().nullable().optional(),
}).passthrough()

const serviceTemplateListSchema = z.object({
  templates: z.array(serviceTemplateSchema),
}).passthrough()

const productSectionSchema = z.object({
  section_code: z.string(),
  title: z.string(),
  body: z.string(),
}).passthrough()

const serviceProductSchema = z.object({
  product_id: z.string(),
  template_id: z.string(),
  product_type: z.string(),
  title: z.string(),
  status: z.string(),
  template_version: z.string().nullable().optional(),
  audience: z.enum(['meteorology', 'agriculture', 'grower']).optional(),
  source_product_id: z.string().nullable().optional(),
  bundle_group_id: z.string().nullable().optional(),
  current_version_no: z.number(),
  lock_version: z.number(),
  content_sha256: z.string().nullable(),
  assessment_id: z.string().nullable(),
  map_artifact_ids: z.array(z.string()),
  created_by: z.string(),
  approved_by: z.string().nullable(),
  approved_at: z.string().nullable(),
  published_at: z.string().nullable(),
  void_reason: z.string().nullable(),
  current_version: z.object({
    version_id: z.string(),
    version_no: z.number(),
    ai_content: z.object({ sections: z.array(productSectionSchema).optional() }).passthrough(),
    edited_content: z.object({ sections: z.array(productSectionSchema).optional() }).passthrough(),
    diff_json: z.array(z.object({
      section_code: z.string(),
      title: z.string(),
      ai_body: z.string(),
      edited_body: z.string(),
      changed: z.boolean(),
    }).passthrough()),
    fact_snapshot: z.record(z.string(), z.json()),
    knowledge_citations: z.array(z.record(z.string(), z.json())),
    content_sha256: z.string(),
    is_frozen: z.boolean(),
    editor_id: z.string(),
    created_at: z.string().nullable(),
  }).passthrough().nullable(),
  review_logs: z.array(z.object({
    review_id: z.string(),
    version_no: z.number(),
    from_status: z.string(),
    to_status: z.string(),
    action: z.string(),
    comment: z.string().nullable(),
    actor_id: z.string(),
    created_at: z.string().nullable(),
  }).passthrough()),
  publish_jobs: z.array(z.object({
    job_id: z.string(),
    idempotency_key: z.string(),
    version_no: z.number(),
    channel: z.string(),
    status: z.string(),
    receipt_payload: z.record(z.string(), z.json()),
    completed_at: z.string().nullable(),
  }).passthrough()),
}).passthrough()

const serviceProductListSchema = z.object({
  products: z.array(serviceProductSchema),
}).passthrough()

function mapServiceProduct(raw: z.infer<typeof serviceProductSchema>): AgriServiceProduct {
  return {
    productId: raw.product_id,
    templateId: raw.template_id,
    ...(raw.template_version === undefined ? {} : { templateVersion: raw.template_version }),
    productType: raw.product_type,
    audience: raw.audience ?? 'meteorology',
    ...(raw.source_product_id === undefined ? {} : { sourceProductId: raw.source_product_id }),
    ...(raw.bundle_group_id === undefined ? {} : { bundleGroupId: raw.bundle_group_id }),
    title: raw.title,
    status: raw.status,
    currentVersionNo: raw.current_version_no,
    lockVersion: raw.lock_version,
    contentSha256: raw.content_sha256 ?? '',
    assessmentId: raw.assessment_id,
    mapArtifactIds: raw.map_artifact_ids,
    createdBy: raw.created_by,
    approvedBy: raw.approved_by,
    approvedAt: raw.approved_at,
    publishedAt: raw.published_at,
    voidReason: raw.void_reason,
    currentVersion: raw.current_version === null ? null : {
      versionId: raw.current_version.version_id,
      versionNo: raw.current_version.version_no,
      aiSections: raw.current_version.ai_content.sections ?? [],
      editedSections: raw.current_version.edited_content.sections ?? [],
      diff: raw.current_version.diff_json.map(d => ({
        sectionCode: d.section_code,
        title: d.title,
        aiBody: d.ai_body,
        editedBody: d.edited_body,
        changed: d.changed,
      })),
      factSnapshot: raw.current_version.fact_snapshot,
      knowledgeCitations: raw.current_version.knowledge_citations,
      contentSha256: raw.current_version.content_sha256,
      isFrozen: raw.current_version.is_frozen,
      editorId: raw.current_version.editor_id,
      createdAt: raw.current_version.created_at,
    },
    reviewLogs: raw.review_logs.map(r => ({
      reviewId: r.review_id,
      versionNo: r.version_no,
      fromStatus: r.from_status,
      toStatus: r.to_status,
      action: r.action,
      comment: r.comment,
      actorId: r.actor_id,
      createdAt: r.created_at,
    })),
    publishJobs: raw.publish_jobs.map(j => ({
      jobId: j.job_id,
      idempotencyKey: j.idempotency_key,
      versionNo: j.version_no,
      channel: j.channel,
      status: j.status,
      receiptId: typeof j.receipt_payload.receipt_id === 'string' ? j.receipt_payload.receipt_id : null,
      completedAt: j.completed_at,
    })),
  }
}

function mapServiceTemplate(t: z.infer<typeof serviceTemplateSchema>): AgriServiceTemplateItem {
  return {
    templateId: t.template_id,
    version: t.version,
    templateName: t.template_name,
    reportType: t.report_type,
    requiredFields: t.required_fields,
    variables: t.variables,
    sections: t.sections,
    reviewRequired: t.review_required,
    reviewStatus: t.review_status,
    ...(t.updated_at === undefined ? {} : { updatedAt: t.updated_at }),
  }
}

/**
 * List the agricultural-weather service product templates.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns List of configured service product templates.
 */
export async function listAgriServiceTemplates(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriServiceTemplateItem[]> {
  const env = await requestJson(baseUrl, '/api/v1/templates', timeoutMs, envelopeSchema(serviceTemplateListSchema), undefined, authToken)
  return env.data.templates.map(mapServiceTemplate)
}

/**
 * Create a new service product template via POST /api/v1/templates.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param payload - Template definition fields.
 * @param authToken - Optional Bearer access token.
 * @returns Newly created service product template.
 */
export async function createAgriServiceTemplate(
  baseUrl: string,
  timeoutMs: number,
  payload: AgriServiceTemplateCreateRequest,
  authToken?: string,
): Promise<AgriServiceTemplateItem> {
  const body: Record<string, unknown> = {
    template_name: payload.templateName,
    report_type: payload.reportType,
    sections: payload.sections.map(sec => ({ ...sec })),
    variables: { ...payload.variables },
    required_fields: [...payload.requiredFields],
  }
  if (payload.templateId !== undefined && payload.templateId.trim().length > 0) body.template_id = payload.templateId.trim()
  if (payload.version !== undefined && payload.version.trim().length > 0) body.version = payload.version.trim()
  if (payload.reviewStatus !== undefined) body.review_status = payload.reviewStatus
  const env = await requestMethodJson(
    baseUrl,
    '/api/v1/templates',
    'POST',
    timeoutMs,
    envelopeSchema(serviceTemplateSchema),
    body,
    authToken,
  )
  return mapServiceTemplate(env.data)
}

/**
 * Update an existing service product template via PATCH /api/v1/templates/{templateId}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param templateId - Target template identifier.
 * @param patch - Mutable template fields to update.
 * @param authToken - Optional Bearer access token.
 * @returns Updated service product template.
 */
export async function updateAgriServiceTemplate(
  baseUrl: string,
  timeoutMs: number,
  templateId: string,
  patch: AgriServiceTemplatePatchRequest,
  authToken?: string,
): Promise<AgriServiceTemplateItem> {
  const body: Record<string, unknown> = {}
  if (patch.templateName !== undefined) body.template_name = patch.templateName
  if (patch.sections !== undefined) body.sections = patch.sections.map(sec => ({ ...sec }))
  if (patch.variables !== undefined) body.variables = { ...patch.variables }
  if (patch.requiredFields !== undefined) body.required_fields = [...patch.requiredFields]
  if (patch.reviewStatus !== undefined) body.review_status = patch.reviewStatus
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/templates/${encodeURIComponent(templateId)}`,
    'PATCH',
    timeoutMs,
    envelopeSchema(serviceTemplateSchema),
    body,
    authToken,
  )
  return mapServiceTemplate(env.data)
}

/**
 * List service products across the 6-state review/publish lifecycle.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param status - Optional product lifecycle status filter.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @param audience - Target service audience; omitted to include every audience.
 * @param bundleGroupId - Optional production batch identifier.
 * @returns Products matching the supplied filters.
 */
export async function listAgriServiceProducts(
  baseUrl: string,
  timeoutMs: number,
  status?: string,
  authToken?: string,
  audience?: string,
  bundleGroupId?: string,
): Promise<AgriServiceProduct[]> {
  const params = new URLSearchParams()
  if (status !== undefined && status.length > 0) params.set('status', status)
  if (audience !== undefined && audience.length > 0) params.set('audience', audience)
  if (bundleGroupId !== undefined && bundleGroupId.length > 0) params.set('bundle_group_id', bundleGroupId)
  const query = params.toString()
  const q = query.length === 0 ? '' : `?${query}`
  const env = await requestJson(baseUrl, `/api/v1/products${q}`, timeoutMs, envelopeSchema(serviceProductListSchema), undefined, authToken)
  return env.data.products.map(mapServiceProduct)
}

/**
 * Fetch one service product with its current version, diff, citations, and audit logs.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param productId - Service product identifier.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Current product with its version, citations, and review history.
 */
export async function getAgriServiceProduct(
  baseUrl: string,
  timeoutMs: number,
  productId: string,
  authToken?: string,
): Promise<AgriServiceProduct> {
  const env = await requestJson(
    baseUrl,
    `/api/v1/products/${encodeURIComponent(productId)}`,
    timeoutMs,
    envelopeSchema(serviceProductSchema),
    undefined,
    authToken,
  )
  return mapServiceProduct(env.data)
}

/**
 * Save human edits on a draft or returned product with optimistic locking.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param productId - Service product identifier.
 * @param expectedLockVersion - Server lock version the edit is based on.
 * @param sections - Replacement product sections.
 * @param title - Optional replacement product title.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Saved product with its new lock version.
 */
export async function updateAgriServiceProduct(
  baseUrl: string,
  timeoutMs: number,
  productId: string,
  expectedLockVersion: number,
  sections: readonly AgriProductSection[],
  title?: string,
  authToken?: string,
): Promise<AgriServiceProduct> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  const url = `${baseUrl.replace(/\/$/, '')}/api/v1/products/${encodeURIComponent(productId)}`
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-QTX-Portal': 'agent_workbench',
    }
    if (authToken !== undefined && authToken.length > 0) headers.Authorization = `Bearer ${authToken}`
    const response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        expected_lock_version: expectedLockVersion,
        sections,
        ...(title === undefined ? {} : { title }),
      }),
      signal: controller.signal,
    })
    const json = await response.json() as unknown
    if (!response.ok) {
      const msg = typeof json === 'object' && json !== null && 'error' in json
        ? String((json as { error?: { message?: string } }).error?.message ?? response.status)
        : `HTTP ${response.status}`
      throw new Error(msg)
    }
    const parsed = envelopeSchema(serviceProductSchema).parse(json)
    return mapServiceProduct(parsed.data)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Execute a human-only 6-state lifecycle transition with lock version and SHA-256 verification.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param productId - Service product identifier.
 * @param action - Human review or publication transition to request.
 * @param expectedLockVersion - Server lock version the edit is based on.
 * @param expectedContentSha256 - Content hash the lifecycle transition must match.
 * @param comment - Optional human review comment.
 * @param channel - Optional publication channel.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Product after the requested lifecycle transition.
 */
export async function transitionAgriServiceProduct(
  baseUrl: string,
  timeoutMs: number,
  productId: string,
  action: 'submit_review' | 'return' | 'approve' | 'publish' | 'void',
  expectedLockVersion: number,
  expectedContentSha256: string,
  comment?: string,
  channel?: string,
  authToken?: string,
): Promise<AgriServiceProduct> {
  const env = await requestJson(
    baseUrl,
    `/api/v1/products/${encodeURIComponent(productId)}/transition`,
    timeoutMs,
    envelopeSchema(serviceProductSchema),
    {
      action,
      expected_lock_version: expectedLockVersion,
      expected_content_sha256: expectedContentSha256,
      ...(comment === undefined ? {} : { comment }),
      ...(channel === undefined ? {} : { channel }),
    },
    authToken,
  )
  return mapServiceProduct(env.data)
}

/**
 * Export a product as Word (.docx) or PDF (.pdf) through the DSH Host proxy.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param productId - Service product identifier.
 * @param format - Requested document export format.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Export filename, media type, and encoded file content.
 */
export async function exportAgriServiceProduct(
  baseUrl: string,
  timeoutMs: number,
  productId: string,
  format: 'docx' | 'pdf',
  authToken?: string,
): Promise<AgriProductExportResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  const url = `${baseUrl.replace(/\/$/, '')}/api/v1/products/${encodeURIComponent(productId)}/export?format=${format}`
  try {
    const headers: Record<string, string> = { 'X-QTX-Portal': 'agent_workbench' }
    if (authToken !== undefined && authToken.length > 0) headers.Authorization = `Bearer ${authToken}`
    const response = await fetch(url, { method: 'GET', headers, signal: controller.signal })
    if (!response.ok) throw new Error(`Product export failed (${response.status})`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    const mime = format === 'pdf'
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    const disposition = response.headers.get('Content-Disposition') ?? ''
    const match = /filename="([^"]+)"/.exec(disposition)
    return {
      productId,
      format,
      filename: match?.[1] ?? `${productId}.${format}`,
      dataUrl: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

const growthTopicSchema = z.object({
  query_date: z.string(),
  plot_count: z.number(),
  items: z.array(z.object({
    plot_id: z.string(),
    plot_name: z.string(),
    town: z.string(),
    variety: z.string().nullable(),
    enterprise_name: z.string().nullable(),
    sowing_date: z.string().nullable(),
    sowing_ratio: z.string().nullable(),
    parent_lines: z.record(z.string(), z.json()),
    current_stage: z.record(z.string(), z.json()).nullable(),
    land_status: z.union([z.string(), z.object({ land_status: z.string() }).transform(state => state.land_status)]).nullable().optional(),
    stage_count: z.number(),
  }).passthrough()),
  recent_revisions: z.array(z.record(z.string(), z.json())),
}).passthrough()

/**
 * Fetch aggregated seed-corn growth-stage topic and recent revision audit logs.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param dateValue - Optional YYYY-MM-DD query date.
 * @param authToken - Optional Bearer access token.
 * @returns Growth topic items and recent revision logs.
 */
export async function fetchAgriGrowthTopic(
  baseUrl: string,
  timeoutMs: number,
  dateValue?: string,
  authToken?: string,
): Promise<AgriGrowthTopicResult> {
  const q = dateValue === undefined || dateValue.length === 0 ? '' : `?date=${encodeURIComponent(dateValue)}`
  const env = await requestJson(baseUrl, `/api/v1/topics/growth${q}`, timeoutMs, envelopeSchema(growthTopicSchema), undefined, authToken)
  return {
    queryDate: env.data.query_date,
    plotCount: env.data.plot_count,
    items: env.data.items.map(i => ({
      plotId: i.plot_id,
      plotName: i.plot_name,
      town: i.town,
      variety: i.variety,
      enterpriseName: i.enterprise_name,
      sowingDate: i.sowing_date,
      sowingRatio: i.sowing_ratio,
      parentLines: i.parent_lines,
      currentStage: i.current_stage,
      ...(i.land_status === undefined ? {} : { landStatus: i.land_status }),
      stageCount: i.stage_count,
    })),
    recentRevisions: env.data.recent_revisions,
  }
}

const governancePlotSchema = z.object({
  plot_id: z.string(),
  plot_name: z.string(),
  town: z.string(),
  village: z.string(),
  area_mu: z.number().nullable(),
  crop_type: z.string(),
  variety: z.string().nullable(),
  enterprise_name: z.string().nullable(),
  sowing_date: z.string().nullable(),
  expected_harvest_date: z.string().nullable(),
  primary_station_id: z.string().nullable(),
  station_relation_status: z.string().nullable().optional(),
  sowing_ratio: z.string().nullable(),
  parent_lines: z.record(z.string(), z.json()),
  status: z.string(),
}).passthrough()

const governancePlotListSchema = z.object({
  plots: z.array(governancePlotSchema),
}).passthrough()

function mapGovernancePlot(p: z.infer<typeof governancePlotSchema>): AgriGovernancePlot {
  return {
    plotId: p.plot_id,
    plotName: p.plot_name,
    town: p.town,
    village: p.village,
    areaMu: p.area_mu,
    cropType: p.crop_type,
    variety: p.variety,
    enterpriseName: p.enterprise_name,
    sowingDate: p.sowing_date,
    expectedHarvestDate: p.expected_harvest_date,
    primaryStationId: p.primary_station_id,
    stationRelationStatus: p.station_relation_status ?? null,
    sowingRatio: p.sowing_ratio,
    parentLines: p.parent_lines,
    status: p.status,
  }
}

/**
 * List full seed-corn plot archives from GET /api/v1/governance/plots.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns All governed plot archive records.
 */
export async function listAgriGovernancePlots(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriGovernancePlot[]> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/governance/plots',
    timeoutMs,
    envelopeSchema(governancePlotListSchema),
    undefined,
    authToken,
  )
  return env.data.plots.map(mapGovernancePlot)
}

/**
 * Create or update a seed-corn plot archive via POST /api/v1/governance/plots.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param payload - Plot archive fields accepted by PlotUpsertRequest.
 * @param authToken - Optional Bearer access token.
 * @returns Saved plot archive record.
 */
export async function upsertAgriGovernancePlot(
  baseUrl: string,
  timeoutMs: number,
  payload: AgriGovernancePlotUpsertRequest,
  authToken?: string,
): Promise<AgriGovernancePlot> {
  const body: Record<string, unknown> = {
    plot_id: payload.plotId,
    plot_name: payload.plotName,
  }
  if (payload.town !== undefined) body.town = payload.town
  if (payload.village !== undefined) body.village = payload.village
  if (payload.areaMu !== undefined) body.area_mu = payload.areaMu
  if (payload.variety !== undefined) body.variety = payload.variety
  if (payload.enterpriseName !== undefined) body.enterprise_name = payload.enterpriseName
  if (payload.sowingDate !== undefined) body.sowing_date = payload.sowingDate
  if (payload.expectedHarvestDate !== undefined) body.expected_harvest_date = payload.expectedHarvestDate
  if (payload.primaryStationId !== undefined) body.primary_station_id = payload.primaryStationId
  if (payload.sowingRatio !== undefined) body.sowing_ratio = payload.sowingRatio
  if (payload.parentLines !== undefined) body.parent_lines = { ...payload.parentLines }
  const env = await requestMethodJson(
    baseUrl,
    '/api/v1/governance/plots',
    'POST',
    timeoutMs,
    envelopeSchema(governancePlotSchema),
    body,
    authToken,
  )
  return mapGovernancePlot(env.data)
}

const governanceStageSchema = z.object({
  parent_role: z.enum(['female','male']).nullish(),
  growth_record_id: z.string(),
  plot_id: z.string(),
  crop_type: z.string(),
  stage_code: z.string(),
  stage_name: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  source_type: z.string(),
  confirmed_by: z.string().nullable(),
}).passthrough()

const governanceRevisionSchema = z.object({
  revision_id: z.string(),
  growth_record_id: z.string(),
  plot_id: z.string(),
  action: z.string(),
  before_snapshot: z.record(z.string(), z.json()).nullable(),
  after_snapshot: z.record(z.string(), z.json()).nullable(),
  reason: z.string().nullable(),
  actor_id: z.string().nullable(),
  created_at: z.string().nullable(),
}).passthrough()

const governanceStageListSchema = z.object({
  stages: z.array(governanceStageSchema),
  revisions: z.array(governanceRevisionSchema),
  returned: z.number(),
}).passthrough()

function mapGovernanceStage(s: z.infer<typeof governanceStageSchema>): AgriGovernanceGrowthStage {
  return {
    growthRecordId: s.growth_record_id,
    ...(s.parent_role ? { parentRole: s.parent_role } : {}),
    plotId: s.plot_id,
    cropType: s.crop_type,
    stageCode: s.stage_code,
    stageName: s.stage_name,
    startDate: s.start_date,
    endDate: s.end_date,
    sourceType: s.source_type,
    confirmedBy: s.confirmed_by,
  }
}

/**
 * List growth stage schedules and revision audit logs via GET /api/v1/governance/growth-stages.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param plotId - Optional plot identifier filter.
 * @param authToken - Optional Bearer access token.
 * @returns Growth stages and associated revision logs.
 */
export async function listAgriGovernanceGrowthStages(
  baseUrl: string,
  timeoutMs: number,
  plotId?: string,
  authToken?: string,
): Promise<AgriGovernanceGrowthStagesResult> {
  const q = plotId !== undefined && plotId.trim().length > 0 ? `?plot_id=${encodeURIComponent(plotId.trim())}` : ''
  const env = await requestJson(
    baseUrl,
    `/api/v1/governance/growth-stages${q}`,
    timeoutMs,
    envelopeSchema(governanceStageListSchema),
    undefined,
    authToken,
  )
  return {
    stages: env.data.stages.map(mapGovernanceStage),
    revisions: env.data.revisions.map(r => ({
      revisionId: r.revision_id,
      growthRecordId: r.growth_record_id,
      plotId: r.plot_id,
      action: r.action,
      beforeSnapshot: r.before_snapshot,
      afterSnapshot: r.after_snapshot,
      reason: r.reason,
      actorId: r.actor_id,
      createdAt: r.created_at,
    })),
    returned: env.data.returned,
  }
}

/**
 * Create or update a growth stage record via POST /api/v1/governance/growth-stages.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param payload - Growth stage fields accepted by GrowthStageUpsertRequest.
 * @param authToken - Optional Bearer access token.
 * @returns Saved growth stage record.
 */
export async function upsertAgriGovernanceGrowthStage(
  baseUrl: string,
  timeoutMs: number,
  payload: AgriGovernanceGrowthStageUpsertRequest,
  authToken?: string,
): Promise<AgriGovernanceGrowthStage> {
  const body: Record<string, unknown> = {
    plot_id: payload.plotId,
    stage_code: payload.stageCode,
    stage_name: payload.stageName,
    start_date: payload.startDate,
    end_date: payload.endDate,
  }
  if (payload.growthRecordId !== undefined && payload.growthRecordId.trim().length > 0) {
    body.growth_record_id = payload.growthRecordId.trim()
  }
  if (payload.parentRole !== undefined) body.parent_role = payload.parentRole
  if (payload.sourceType !== undefined) body.source_type = payload.sourceType
  if (payload.reason !== undefined) body.reason = payload.reason
  const env = await requestMethodJson(
    baseUrl,
    '/api/v1/governance/growth-stages',
    'POST',
    timeoutMs,
    envelopeSchema(governanceStageSchema),
    body,
    authToken,
  )
  return mapGovernanceStage(env.data)
}

/**
 * Download seed-corn archive Excel template or current archive export via Host proxy.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param isTemplate - True to download the blank import template; otherwise export stored archives.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Excel file metadata and encoded workbook.
 */
export async function exportAgriArchiveExcel(
  baseUrl: string,
  timeoutMs: number,
  isTemplate: boolean,
  authToken?: string,
): Promise<AgriArchiveExcelExportResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  const path = isTemplate ? '/api/v1/governance/archive/excel-template' : '/api/v1/governance/archive/export-excel'
  const url = `${baseUrl.replace(/\/$/, '')}${path}`
  try {
    const headers: Record<string, string> = { 'X-QTX-Portal': 'agent_workbench' }
    if (authToken !== undefined && authToken.length > 0) headers.Authorization = `Bearer ${authToken}`
    const response = await fetch(url, { method: 'GET', headers, signal: controller.signal })
    if (!response.ok) throw new Error(`Archive Excel download failed (${response.status})`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    return {
      filename: isTemplate ? 'qtx_seed_corn_archive_template.xlsx' : 'qtx_seed_corn_archive_export.xlsx',
      dataUrl: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

const excelImportSchema = z.object({
  imported: z.boolean(),
  plots_upserted: z.number(),
  stages_upserted: z.number(),
  errors: z.array(z.object({
    sheet: z.string(),
    row: z.number(),
    field: z.string(),
    message: z.string(),
  })),
}).passthrough()

/**
 * Upload a base64-encoded .xlsx workbook for validated batch import.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param filename - Original Excel workbook filename.
 * @param base64Content - Base64-encoded Excel workbook bytes.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Import counts and validation details.
 */
export async function importAgriArchiveExcel(
  baseUrl: string,
  timeoutMs: number,
  filename: string,
  base64Content: string,
  authToken?: string,
): Promise<AgriArchiveExcelImportResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  const url = `${baseUrl.replace(/\/$/, '')}/api/v1/governance/archive/import-excel`
  try {
    const rawBytes = Buffer.from(base64Content, 'base64')
    const form = new FormData()
    form.append('file', new Blob([rawBytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename)
    const headers: Record<string, string> = { 'X-QTX-Portal': 'agent_workbench' }
    if (authToken !== undefined && authToken.length > 0) headers.Authorization = `Bearer ${authToken}`
    const response = await fetch(url, { method: 'POST', headers, body: form, signal: controller.signal })
    let json: unknown = null
    try {
      json = await response.json() as unknown
    } catch {
      throw new Error(`Archive Excel import failed (HTTP ${response.status})`)
    }
    if (!response.ok) {
      throw new Error(`Archive Excel import failed: ${extractResponseErrorMessage(json, response.status)}`)
    }
    const parsed = envelopeSchema(excelImportSchema).parse(json)
    return {
      imported: parsed.data.imported,
      plotsUpserted: parsed.data.plots_upserted,
      stagesUpserted: parsed.data.stages_upserted,
      errors: parsed.data.errors,
    }
  } finally {
    clearTimeout(timer)
  }
}

const ruleNoteSchema = z.union([z.string(), z.record(z.string(), z.json())])

const ruleItemSchema = z.object({
  id: z.string().optional(),
  rule_id: z.string(),
  version: z.string(),
  supersedes_id: z.string().nullable().optional(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  risk_level: z.string(),
  enabled: z.boolean(),
  parameter_status: z.string(),
  applicable_stages: z.array(z.string()),
  conditions: z.record(z.string(), z.json()),
  approaching_spec: z.record(z.string(), z.json()).nullable().optional(),
  priority: z.number().optional(),
  recommendation_codes: z.array(z.string()).optional(),
  threshold_source: z.record(z.string(), z.json()).optional(),
  source_ref: z.record(z.string(), z.json()).nullable().optional(),
  assumption_notes: z.array(ruleNoteSchema).optional(),
  advisory_conditions: z.array(ruleNoteSchema).optional(),
  review_status: z.string().optional(),
  activated_by: z.string().nullable().optional(),
  activated_at: z.string().nullable().optional(),
  deactivated_by: z.string().nullable().optional(),
  deactivated_at: z.string().nullable().optional(),
  change_reason: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
}).passthrough()

const ruleListSchema = z.object({
  rules: z.array(ruleItemSchema),
}).passthrough()

const ruleActivateResultSchema = z.object({
  activated: ruleItemSchema,
  deactivated: z.array(ruleItemSchema),
  audit_id: z.string(),
}).passthrough()

const riskScenarioListSchema = z.object({
  scenarios: z.array(z.object({
    scenario_id: z.string(),
    scenario_name: z.string(),
    mock_current_time: z.string(),
    kind: z.enum(['panoramic', 'single_plot']),
    description: z.string().optional(),
    forecast_hours: z.number().optional(),
  }).passthrough()),
}).passthrough()

function mapRiskRule(r: z.infer<typeof ruleItemSchema>): AgriRiskRuleItem {
  return {
    ...(r.id === undefined ? {} : { id: r.id }),
    ruleId: r.rule_id,
    version: r.version,
    ...(r.supersedes_id === undefined ? {} : { supersedesId: r.supersedes_id }),
    ruleName: r.rule_name,
    hazard: r.hazard,
    hazardLabel: r.hazard_label,
    riskLevel: r.risk_level,
    enabled: r.enabled,
    parameterStatus: r.parameter_status,
    applicableStages: r.applicable_stages,
    conditions: r.conditions,
    ...(r.approaching_spec === undefined ? {} : { approachingSpec: r.approaching_spec }),
    ...(r.priority === undefined ? {} : { priority: r.priority }),
    ...(r.recommendation_codes === undefined ? {} : { recommendationCodes: r.recommendation_codes }),
    ...(r.threshold_source === undefined ? {} : { thresholdSource: r.threshold_source }),
    ...(r.source_ref === undefined ? {} : { sourceRef: r.source_ref }),
    ...(r.assumption_notes === undefined ? {} : { assumptionNotes: r.assumption_notes }),
    ...(r.advisory_conditions === undefined ? {} : { advisoryConditions: r.advisory_conditions }),
    ...(r.review_status === undefined ? {} : { reviewStatus: r.review_status }),
    ...(r.activated_by === undefined ? {} : { activatedBy: r.activated_by }),
    ...(r.activated_at === undefined ? {} : { activatedAt: r.activated_at }),
    ...(r.deactivated_by === undefined ? {} : { deactivatedBy: r.deactivated_by }),
    ...(r.deactivated_at === undefined ? {} : { deactivatedAt: r.deactivated_at }),
    ...(r.change_reason === undefined ? {} : { changeReason: r.change_reason }),
    ...(r.updated_at === undefined ? {} : { updatedAt: r.updated_at }),
  }
}

/**
 * List six-hazard JSON/DSL rules for no-code toggle and replay.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param hazard - Optional hazard code filter.
 * @param authToken - Optional Bearer access token.
 * @returns Matching risk rules.
 */
export async function listAgriRiskRules(
  baseUrl: string,
  timeoutMs: number,
  hazard?: string,
  authToken?: string,
): Promise<AgriRiskRuleItem[]> {
  const q = hazard === undefined || hazard.length === 0 ? '' : `?hazard=${encodeURIComponent(hazard)}`
  const env = await requestJson(baseUrl, `/api/v1/rules${q}`, timeoutMs, envelopeSchema(ruleListSchema), undefined, authToken)
  return env.data.rules.map(mapRiskRule)
}

/**
 * Create a new six-hazard rule via POST /api/v1/rules.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param payload - New rule definition accepted by RuleCreateRequest.
 * @param authToken - Optional Bearer access token.
 * @returns Newly created rule record.
 */
export async function createAgriRiskRule(
  baseUrl: string,
  timeoutMs: number,
  payload: AgriRiskRuleCreateRequest,
  authToken?: string,
): Promise<AgriRiskRuleItem> {
  const body: Record<string, unknown> = {
    rule_name: payload.ruleName,
    hazard: payload.hazard,
    conditions: { ...payload.conditions },
  }
  if (payload.ruleId !== undefined && payload.ruleId.trim().length > 0) body.rule_id = payload.ruleId.trim()
  if (payload.version !== undefined) body.version = payload.version
  if (payload.supersedesId !== undefined) body.supersedes_id = payload.supersedesId
  if (payload.cropType !== undefined) body.crop_type = payload.cropType
  if (payload.applicableStages !== undefined) body.applicable_stages = [...payload.applicableStages]
  if (payload.approachingSpec !== undefined) body.approaching_spec = payload.approachingSpec
  if (payload.riskLevel !== undefined) body.risk_level = payload.riskLevel
  if (payload.recommendationCodes !== undefined) body.recommendation_codes = [...payload.recommendationCodes]
  if (payload.priority !== undefined) body.priority = payload.priority
  if (payload.parameterStatus !== undefined) body.parameter_status = payload.parameterStatus
  if (payload.thresholdSource !== undefined) body.threshold_source = { ...payload.thresholdSource }
  if (payload.sourceRef !== undefined) body.source_ref = payload.sourceRef
  if (payload.assumptionNotes !== undefined) body.assumption_notes = [...payload.assumptionNotes]
  if (payload.advisoryConditions !== undefined) body.advisory_conditions = [...payload.advisoryConditions]
  if (payload.changeReason !== undefined) body.change_reason = payload.changeReason
  if (payload.reviewStatus !== undefined) body.review_status = payload.reviewStatus
  if (payload.enabled !== undefined) body.enabled = payload.enabled
  const env = await requestMethodJson(
    baseUrl,
    '/api/v1/rules',
    'POST',
    timeoutMs,
    envelopeSchema(ruleItemSchema),
    body,
    authToken,
  )
  return mapRiskRule(env.data)
}

/**
 * Create a new pending, disabled version of an existing rule without disabling the active version.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param ruleId - Target rule identifier.
 * @param payload - Override fields and optional version label / change reason.
 * @param authToken - Optional Bearer access token.
 * @returns Newly created pending rule version.
 */
export async function createAgriRiskRuleVersion(
  baseUrl: string,
  timeoutMs: number,
  ruleId: string,
  payload: AgriRiskRuleVersionCreateRequest,
  authToken?: string,
): Promise<AgriRiskRuleItem> {
  const body: Record<string, unknown> = {}
  if (payload.version !== undefined && payload.version.trim() !== '') body.version = payload.version.trim()
  if (payload.supersedesId !== undefined) body.supersedes_id = payload.supersedesId
  if (payload.ruleName !== undefined) body.rule_name = payload.ruleName
  if (payload.hazard !== undefined) body.hazard = payload.hazard
  if (payload.cropType !== undefined) body.crop_type = payload.cropType
  if (payload.applicableStages !== undefined) body.applicable_stages = [...payload.applicableStages]
  if (payload.conditions !== undefined) body.conditions = { ...payload.conditions }
  if (payload.approachingSpec !== undefined) body.approaching_spec = payload.approachingSpec
  if (payload.riskLevel !== undefined) body.risk_level = payload.riskLevel
  if (payload.recommendationCodes !== undefined) body.recommendation_codes = [...payload.recommendationCodes]
  if (payload.priority !== undefined) body.priority = payload.priority
  if (payload.parameterStatus !== undefined) body.parameter_status = payload.parameterStatus
  if (payload.thresholdSource !== undefined) body.threshold_source = { ...payload.thresholdSource }
  if (payload.sourceRef !== undefined) body.source_ref = payload.sourceRef
  if (payload.assumptionNotes !== undefined) body.assumption_notes = [...payload.assumptionNotes]
  if (payload.advisoryConditions !== undefined) body.advisory_conditions = [...payload.advisoryConditions]
  if (payload.changeReason !== undefined) body.change_reason = payload.changeReason
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/rules/${encodeURIComponent(ruleId)}/versions`,
    'POST',
    timeoutMs,
    envelopeSchema(ruleItemSchema),
    body,
    authToken,
  )
  return mapRiskRule(env.data)
}

/**
 * Atomically approve and activate one rule version while disabling previously enabled versions.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param ruleId - Target rule identifier.
 * @param version - Target version label to activate.
 * @param request - Activation reason and optional trace identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Activated rule, deactivated prior rules, and audit log identifier.
 */
export async function activateAgriRiskRuleVersion(
  baseUrl: string,
  timeoutMs: number,
  ruleId: string,
  version: string,
  request: AgriRuleVersionActivateRequest,
  authToken?: string,
): Promise<AgriRuleVersionActivateResult> {
  const body: Record<string, unknown> = { reason: request.reason }
  if (request.traceId !== undefined) body.trace_id = request.traceId
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/rules/${encodeURIComponent(ruleId)}/versions/${encodeURIComponent(version)}/activate`,
    'POST',
    timeoutMs,
    envelopeSchema(ruleActivateResultSchema),
    body,
    authToken,
  )
  return {
    activated: mapRiskRule(env.data.activated),
    deactivated: env.data.deactivated.map(mapRiskRule),
    auditId: env.data.audit_id,
  }
}

/**
 * List selectable risk-monitoring demonstration scenarios (panoramic and legacy single-plot).
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns Available scenario metadata options.
 */
export async function listAgriRiskScenarios(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriRiskScenarioOption[]> {
  const env = await requestJson(
    baseUrl,
    '/api/v1/risks/scenarios',
    timeoutMs,
    envelopeSchema(riskScenarioListSchema),
    undefined,
    authToken,
  )
  return env.data.scenarios.map(item => ({
    scenarioId: item.scenario_id,
    scenarioName: item.scenario_name,
    mockCurrentTime: item.mock_current_time,
    kind: item.kind,
    ...(item.description === undefined ? {} : { description: item.description }),
    ...(item.forecast_hours === undefined ? {} : { forecastHours: item.forecast_hours }),
  }))
}

/**
 * Update mutable rule fields (threshold DSL, parameter status, risk level, …)
 * without code changes. Only defined fields are sent; the backend validates the
 * conditions DSL and risk level and returns the full updated rule.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param ruleId - Target rule identifier.
 * @param patch - Mutable fields to update.
 * @param authToken - Optional Bearer access token.
 * @returns Updated rule record.
 */
export async function patchAgriRiskRule(
  baseUrl: string,
  timeoutMs: number,
  ruleId: string,
  patch: AgriRiskRulePatch,
  authToken?: string,
): Promise<AgriRiskRuleItem> {
  const body: Record<string, JsonValue> = {}
  if (patch.ruleName !== undefined) body.rule_name = patch.ruleName
  if (patch.applicableStages !== undefined) body.applicable_stages = [...patch.applicableStages]
  if (patch.conditions !== undefined) body.conditions = { ...patch.conditions }
  if (patch.riskLevel !== undefined) body.risk_level = patch.riskLevel
  if (patch.recommendationCodes !== undefined) body.recommendation_codes = [...patch.recommendationCodes]
  if (patch.priority !== undefined) body.priority = patch.priority
  if (patch.parameterStatus !== undefined) body.parameter_status = patch.parameterStatus
  if (patch.thresholdSource !== undefined) body.threshold_source = { ...patch.thresholdSource }
  if (patch.reviewStatus !== undefined) body.review_status = patch.reviewStatus
  if (patch.enabled !== undefined) body.enabled = patch.enabled
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/rules/${encodeURIComponent(ruleId)}`,
    'PATCH',
    timeoutMs,
    envelopeSchema(ruleItemSchema),
    body,
    authToken,
  )
  return mapRiskRule(env.data)
}

/**
 * Toggle a rule's enabled flag without code changes.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param ruleId - Risk rule identifier.
 * @param enabled - Whether the rule participates in evaluations.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Rule after updating its enabled state.
 */
export async function patchAgriRiskRuleEnabled(
  baseUrl: string,
  timeoutMs: number,
  ruleId: string,
  enabled: boolean,
  authToken?: string,
): Promise<AgriRiskRuleItem> {
  return patchAgriRiskRule(baseUrl, timeoutMs, ruleId, { enabled }, authToken)
}

const ruleReplaySchema = z.object({
  rule_id: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  risk_level: z.string(),
  outcome: z.object({
    status: z.string(),
    detail: z.string(),
  }).passthrough(),
}).passthrough()

/**
 * Replay a rule deterministically against weather rows. When `overrideConditions`
 * is given, the proposed DSL is evaluated without persisting it, so callers can
 * compare a rule before and after a threshold edit.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request timeout in milliseconds.
 * @param ruleId - Risk rule identifier.
 * @param rows - Weather rows to evaluate without persisting an assessment.
 * @param overrideConditions - Optional conditions used instead of the saved rule conditions.
 * @param authToken - Bearer authorization header; omitted for unauthenticated requests.
 * @returns Evaluation results for the supplied weather rows.
 */
export async function replayAgriRiskRule(
  baseUrl: string,
  timeoutMs: number,
  ruleId: string,
  rows: readonly Readonly<Record<string, JsonValue>>[],
  overrideConditions?: Readonly<Record<string, JsonValue>>,
  authToken?: string,
): Promise<AgriRuleReplayResult> {
  const env = await requestJson(
    baseUrl,
    `/api/v1/rules/${encodeURIComponent(ruleId)}/replay`,
    timeoutMs,
    envelopeSchema(ruleReplaySchema),
    overrideConditions === undefined
      ? { rows: [...rows] }
      : { rows: [...rows], override_conditions: { ...overrideConditions } },
    authToken,
  )
  return {
    ruleId: env.data.rule_id,
    ruleName: env.data.rule_name,
    hazard: env.data.hazard,
    riskLevel: env.data.risk_level,
    status: env.data.outcome.status,
    detail: env.data.outcome.detail,
  }
}

/**
 * Read archived daily dates without substituting hourly observations or simulated data.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param stationId - Station whose archived daily range is requested.
 * @param authToken - Active agricultural service credential when configured.
 * @returns Date endpoints or two null endpoints when no complete daily archive exists.
 */
export async function fetchAgriClimateAvailability(
  baseUrl: string, timeoutMs: number, stationId: string, authToken?: string,
): Promise<AgriClimateAvailability> {
  const schema = z.object({
    station_id: z.literal(stationId),
    source_kind: z.enum(['mock', 'real']),
    start_date: z.iso.date().nullable(),
    end_date: z.iso.date().nullable(),
  }).refine(data => (data.start_date === null && data.end_date === null)
    || (data.start_date !== null && data.end_date !== null && data.start_date <= data.end_date))
  const params = new URLSearchParams({ station_id: stationId })
  const env = await requestJson(baseUrl, `/api/v1/weather/climate-availability?${params}`,
    timeoutMs, envelopeSchema(schema), undefined, authToken)
  return { stationId, sourceKind: env.data.source_kind, start: env.data.start_date, end: env.data.end_date, traceId: env.trace_id }
}

const climateValues = z.object({
  heat: z.number().nonnegative(), rain: z.number().nonnegative(),
  hot: z.number().min(0).max(1), cold: z.number().min(0).max(1),
})

/**
 * Fetch aligned daily climate comparison data for a station against climate normals or a prior year.
 * @param baseUrl - Agricultural service URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Station, dates and selected reference series.
 * @param authToken - Active agricultural service credential when configured.
 * @returns A complete set of aligned days or explicit missing dates.
 */
export async function fetchAgriClimateComparison(
  baseUrl: string, timeoutMs: number, query: AgriClimateQuery, authToken?: string,
): Promise<AgriClimateResult> {
  const params = new URLSearchParams({
    station_id: query.stationId, start_date: query.start, end_date: query.end, use_normal: String(query.normal),
  })
  if (query.comparisonYear !== null) params.set('comparison_year', String(query.comparisonYear))
  const schema = z.object({
    source_kind: z.enum(['mock', 'real']),
    station_id: z.literal(query.stationId),
    baseline_station_id: z.string().nullable(),
    baseline_period: z.string().nullable(),
    baseline_version: z.string().nullable(),
    comparison_year: z.number().int().nullable(),
    expected_days: z.number().int().min(1).max(366),
    missing_dates: z.object({ current: z.array(z.string()), normal: z.array(z.string()), previous: z.array(z.string()) }),
    days: z.array(z.object({
      date: z.string(), current: climateValues, normal: climateValues.optional(), previous: climateValues.optional(),
    })),
  }).refine((data) => {
    if (data.comparison_year !== query.comparisonYear) return false
    if (Object.values(data.missing_dates).some(dates => dates.length > 0)) return data.days.length === 0
    if (query.normal && (!data.baseline_station_id || !data.baseline_period || !data.baseline_version)) return false
    return data.days.length === data.expected_days && data.days.every((row, index) =>
      row.date >= query.start && row.date <= query.end && row.date > (data.days[index - 1]?.date ?? '')
      && (row.normal !== undefined) === query.normal
      && (row.previous !== undefined) === (query.comparisonYear !== null))
  })
  const env = await requestJson(baseUrl, `/api/v1/weather/climate-comparison?${params}`, timeoutMs, envelopeSchema(schema), undefined, authToken)
  const data = env.data
  return {
    sourceKind: data.source_kind, baselineStationId: data.baseline_station_id,
    baselineVersion: data.baseline_version, baselinePeriod: data.baseline_period,
    expectedDays: data.expected_days, missingDates: data.missing_dates, traceId: env.trace_id,
    days: data.days.map(day => ({ ...day, normal: day.normal ?? null, previous: day.previous ?? null })),
  }
}

const intervalSchema = z.object({
  code: z.string(), start: z.string(), end: z.string(), observed: z.boolean(),
  source_kind: z.enum(['field_observed', 'manual_verified', 'onset_confirmed', 'calendar_estimated', 'annual_plan_reference', 'missing']),
  start_observed: z.boolean(), end_observed: z.boolean(), is_reference: z.boolean(),
})
const annualPlanItemSchema = z.object({
  stage_code: z.string(),
  stage_name: z.string(),
  leaf_stage: z.string(),
  normal_start: z.string(),
  normal_end: z.string(),
  normal_window_label: z.string(),
  core_risks: z.array(z.string()),
  limits: z.record(z.string(), z.number().nullable()).optional(),
  threshold_summary: z.string(),
  service_focus: z.string(),
  required_products: z.array(z.string()),
  target_users: z.array(z.string()),
})
const weatherCheckSchema = z.object({
  state: z.enum(['risk', 'watch', 'unknown', 'clear']), summary: z.string(),
})
const lineSchema = z.object({
  basis_revision: z.number().int().nonnegative().optional(),
  reminder: z.object({
    stage_code: z.string(), onset: z.iso.date(), days_until: z.number().int().min(0).max(5),
    source_kind: intervalSchema.shape.source_kind, basis_revision: z.number().int().nonnegative(), handled: z.boolean(),
  }).optional(),
  reference: z.boolean().optional(),
  actual: weatherCheckSchema.optional(), forecast: weatherCheckSchema.optional(), draft: z.string().optional(),
  statistics: z.array(intervalSchema.extend({
    days: z.number().int().positive(), covered: z.number().int().nonnegative(),
    heat: z.number().nullable(), rain: z.number().nullable(), hot: z.number().nullable(),
  })).optional(),
  current: z.object({ stage_code: z.string(), stage_name: z.string(), determination_method: z.string(), source: z.string() }).nullable(),
  upcoming: intervalSchema.nullable(), intervals: z.array(intervalSchema), handled: z.boolean(),
  window: z.object({ start: z.string(), end: z.string(), observed: z.boolean(), start_observed: z.boolean(), end_observed: z.boolean() }).nullable(),
  departure_days: z.number().nullable().optional(),
})
const growthRulesSchema = z.object({
  kind: z.literal('rules'), durations: z.array(z.number()).min(7).max(8), male_delay: z.number(), pollen: z.number(),
  silk: z.number(), window: z.number(), minimum: z.number().nullable(),
  flower_risk_days_warn: z.number().int().min(1).max(366).nullable().optional(),
  flower_risk_days_high: z.number().int().min(1).max(366).nullable().optional(),
  flower_clear_days_min: z.number().int().min(1).max(366).nullable().optional(),
})
const monitorSchema = z.object({
  day: z.string(), version: z.number().int(), stages: z.record(z.string(), z.string()),
  annual_plan: z.array(annualPlanItemSchema).optional(),
  rules: growthRulesSchema,
  variety_rules: z.array(growthRulesSchema.extend({ variety: z.string() })).optional(),
  items_by_id: z.record(z.string(), z.object({
    statistics_source: z.object({
      kind: z.enum(['mock', 'real']), station_id: z.string().transform(AgriStationId).nullable(), as_of_day: z.iso.date(),
      unavailable_reason: z.enum(['permission_denied', 'source_unavailable', 'source_mismatch', 'station_unconfirmed']).nullable(),
    }).optional(),
    station_id: z.string().min(1).transform(AgriStationId).nullable().optional(),
    weather_source: z.string().optional(),
    flower_weather: z.object({
      start: z.string(), end: z.string(), actual: weatherCheckSchema.nullable(), forecast: weatherCheckSchema.nullable(),
    }).optional(),
    plot_id: z.string(), plot_name: z.string(), town: z.string(), enterprise: z.string().nullable(),
    variety: z.string().nullable(), area_mu: z.number().nullable(), mock: z.boolean(), sowing: z.string().nullable(),
    land_status: z.object({ land_status: z.string() }).nullable(), female: lineSchema, male: lineSchema,
    diagnosis: z.object({ status: z.string(), difference: z.number().nullable(), overlap: z.number().nullable(), suggestion: z.string().nullable() }),
  })),
  reports: z.array(z.object({ town: z.string(), planned: z.number(), sown: z.number(), day: z.string(), source: z.string() })),
  history: z.array(z.record(z.string(), z.json())), template: z.string().optional(),
  permissions: z.object({ write: z.boolean(), confirm: z.boolean(), configure: z.boolean() }),
})

/**
 * Read both parent lines and their evidence.
 * @param url - Service URL.
 * @param timeout - Request limit in milliseconds.
 * @param day - Local production date.
 * @param template - Include the blank observation workbook.
 * @param token - Operator credentials.
 * @returns Scoped stages and daily archive statistics with explicit unavailable sources.
 */
export async function readGrowthMonitor(url: string, timeout: number, day: string, template: boolean, token?: string): Promise<GrowthMonitor> {
  const path = `/api/v1/topics/growth/monitor?day=${encodeURIComponent(day)}&with_template=${template}&with_weather=false&with_statistics=true`
  const schema = monitorSchema.refine(value => value.day === day
    && (template || Object.values(value.items_by_id).every(plot => plot.statistics_source?.as_of_day === day)))
  return (await requestJson(url, path, timeout, envelopeSchema(schema), undefined, token)).data
}

/**
 * Append a revision or an atomic batch.
 * @param url - Service URL.
 * @param timeout - Request limit in milliseconds.
 * @param version - Last displayed revision.
 * @param action - Requested change.
 * @param token - Operator credentials.
 * @returns Committed version.
 */
export async function writeGrowthMonitor(url: string, timeout: number, version: number, action: GrowthAction, token?: string): Promise<number> {
  const schema = envelopeSchema(z.object({ version: z.number().int() }))
  return (await requestJson(url, '/api/v1/governance/growth-monitor', timeout, schema, { version, action }, token)).data.version
}

const seriesSourceSchema = z.enum(['station_daily_archive', 'station_hourly_obs', 'station_forecast', 'plot_grid_forecast'])
const seriesPointSchema = z.object({
  day: z.string(), tmean: z.number().nullable(), tmax: z.number().nullable(), tmin: z.number().nullable(),
  precipitation: z.number().nullable(), wind_max: z.number().nullable(), humidity_min: z.number().nullable(),
  soil_moisture_min: z.number().nullable(), soil_moisture_max: z.number().nullable(),
  active_accumulated_temp_10c: z.number().nullable(), missing_elements: z.array(z.string()),
  element_issued_at: z.record(z.string(), z.string()),
})
const weatherTrackSchema = z.object({
  source: seriesSourceSchema, source_id: z.string().min(1), issued_at: z.string().nullable(), points: z.array(seriesPointSchema),
}).transform((value) => {
  if (value.source === 'plot_grid_forecast') return { ...value, source_id: AgriPlotId(value.source_id) }
  return { ...value, source_id: AgriStationId(value.source_id) }
})
const detailsSchema = z.object({
  female: lineSchema, male: lineSchema, weather_source: z.string(),
  flower_weather: z.object({
    start: z.string(), end: z.string(), actual: weatherCheckSchema.nullable(), forecast: weatherCheckSchema.nullable(),
  }).optional(),
})
const seriesResultSchema = z.object({
  year: z.number().int(), start_day: z.string(), end_day: z.string(), as_of_day: z.string(), version: z.string(),
  target_type: z.enum(['station', 'plot']), target_id: z.string().min(1),
  station_id: z.string().min(1).transform(AgriStationId).nullable(), station_name: z.string().nullable(),
  coverage_plot_ids: z.array(z.string().min(1).transform(AgriPlotId)), forecast_scope: z.enum(['plot_grid', 'station', 'none']),
  is_mock: z.boolean(), available_elements: z.array(z.string()), missing_elements: z.array(z.string()),
  archive_unavailable_elements: z.array(z.string()), series: z.array(weatherTrackSchema),
  plot_details: z.record(z.string().min(1).transform(AgriPlotId), detailsSchema),
}).transform((value) => {
  if (value.target_type === 'plot') return { ...value, target_id: AgriPlotId(value.target_id) }
  return { ...value, target_id: AgriStationId(value.target_id) }
})
const flowerCheckSchema = z.object({
  key: z.string(), label: z.string(), value: z.number(), limit: z.number(), unit: z.string(), operator: z.string(),
  triggered: z.boolean(), source: seriesSourceSchema.nullable(), source_id: z.string().min(1).nullable(), issued_at: z.string().nullable(),
}).transform((value) => {
  let sourceId: AgriPlotId | AgriStationId | null = null
  if (value.source_id !== null) {
    if (value.source === 'plot_grid_forecast') sourceId = AgriPlotId(value.source_id)
    else sourceId = AgriStationId(value.source_id)
  }
  return { ...value, source_id: sourceId }
})
const flowerDailySchema = z.object({
  day: z.string(), source: seriesSourceSchema.nullable(), sources: z.array(seriesSourceSchema),
  state: z.enum(['risk', 'watch', 'clear', 'unknown']), triggers: z.array(flowerCheckSchema), checks: z.array(flowerCheckSchema),
  missing_fields: z.array(z.string()),
})
const floweringPlotSchema = z.object({
  plot_id: z.string().min(1).transform(AgriPlotId), station_id: z.string().min(1).transform(AgriStationId).nullable(),
  forecast_scope: z.enum(['plot_grid', 'station', 'none']), overlap_start: z.string().nullable(), overlap_end: z.string().nullable(),
  overlap_days: z.number().int().nonnegative(), risk_days: z.number().int().nonnegative(), clear_days: z.number().int().nonnegative(),
  watch_days: z.number().int().nonnegative(), missing_days: z.number().int().nonnegative(),
  risk_level: z.enum(['high', 'watch', 'clear']).nullable(), pollination_outcome: z.literal('pending_field_verification'),
  window_complete: z.boolean(), daily: z.array(flowerDailySchema),
}).refine(value => value.overlap_days === value.risk_days + value.clear_days + value.missing_days
  && value.watch_days <= value.clear_days && value.daily.length === value.overlap_days
  && value.daily.filter(day => day.state === 'risk').length === value.risk_days
  && value.daily.filter(day => day.state === 'unknown').length === value.missing_days
  && value.daily.filter(day => day.state === 'watch').length === value.watch_days
  && new Set(value.daily.map(day => day.day)).size === value.daily.length,
{ message: 'Flowering daily counts do not match overlap coverage' })
const floweringResultSchema = z.object({
  year: z.number().int(), as_of_day: z.string(), version: z.string(),
  items_by_id: z.record(z.string().min(1).transform(AgriPlotId), floweringPlotSchema),
})

/**
 * Read independently indexed weather tracks at a fixed forecast baseline.
 * @param url - Service base URL.
 * @param timeout - HTTP timeout in milliseconds.
 * @param query - Target, date range, baseline, and monitor revision.
 * @param token - Optional operator credentials.
 * @returns Validated source tracks and coverage metadata.
 */
export async function readGrowthWeatherSeries(
  url: string, timeout: number, query: GrowthWeatherSeriesQuery, token?: string,
): Promise<GrowthWeatherSeriesResult> {
  const params = new URLSearchParams({
    year: String(query.year), start_day: query.start_day, end_day: query.end_day, as_of_day: query.as_of_day,
    revision: String(query.revision),
  })
  params.set(`${query.target_type}_id`, query.target_id)
  return (await requestJson(url, `/api/v1/topics/growth/weather-series?${params}`, timeout,
    envelopeSchema(seriesResultSchema.refine(value => value.year === query.year
      && value.start_day === query.start_day && value.end_day === query.end_day && value.as_of_day === query.as_of_day
      && value.target_type === query.target_type && value.target_id === query.target_id
      && value.series.every(track => track.source !== 'plot_grid_forecast' || (query.target_type === 'plot' && track.source_id === query.target_id)),
    { message: 'Weather response does not match requested scope' })), undefined, token)).data
}

/**
 * Read daily flowering checks without coupling them to production-day playback.
 * @param url - Service base URL.
 * @param timeout - HTTP timeout in milliseconds.
 * @param query - Explicit plot scope, forecast baseline, and monitor revision.
 * @param token - Optional operator credentials.
 * @returns Validated daily checks and count invariants.
 */
export async function readGrowthFloweringAnalysis(
  url: string, timeout: number, query: GrowthFloweringQuery, token?: string,
): Promise<GrowthFloweringResult> {
  const params = new URLSearchParams({ year: String(query.year), as_of_day: query.as_of_day, revision: String(query.revision) })
  for (const id of query.plot_ids) params.append('plot_ids', id)
  return (await requestJson(url, `/api/v1/topics/growth/flowering-analysis?${params}`, timeout,
    envelopeSchema(floweringResultSchema.refine(value => value.year === query.year && value.as_of_day === query.as_of_day
      && Object.keys(value.items_by_id).length === query.plot_ids.length
      && query.plot_ids.every(id => value.items_by_id[id]?.plot_id === id),
    { message: 'Flowering response does not match requested scope' })), undefined, token)).data
}

const stageWatchStatusSchema = z.enum(['adverse', 'clear', 'insufficient_data', 'not_applicable'])
const stageWatchTriggerSchema = z.object({
  rule_id: z.string(),
  rule_version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  risk_level: z.string(),
  parameter_status: z.string(),
  matched_start: z.string().nullable(),
  matched_end: z.string().nullable(),
  matched_hours: z.number(),
  matched_days: z.number(),
  peak_value: z.number().nullable(),
  peak_time: z.string().nullable(),
  detail: z.string(),
})
const stageWatchCheckSchema = z.object({
  rule_id: z.string(),
  rule_version: z.string(),
  rule_name: z.string(),
  hazard_label: z.string(),
  status: z.string(),
  detail: z.string(),
})
const stageWatchRuleVersionSchema = z.object({
  rule_id: z.string(),
  version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  parameter_status: z.string(),
})
const stageWatchLineSchema = z.object({
  role: z.enum(['female', 'male']),
  stage_code: z.string().nullable(),
  stage_name: z.string().nullable(),
  stage_source_label: z.string().nullable(),
  window_hours: z.number().int(),
  focus_items: z.array(z.string()),
  status: stageWatchStatusSchema,
  status_summary: z.string(),
  triggered_rules: z.array(stageWatchTriggerSchema),
  rule_checks: z.array(stageWatchCheckSchema),
  available_basis: z.array(z.string()),
  missing_reasons: z.array(z.string()),
  forecast_source: z.enum(['plot_grid_forecast', 'station_forecast', 'none']),
  issued_at: z.string().nullable(),
  valid_start: z.string().nullable(),
  valid_end: z.string().nullable(),
  rule_versions: z.array(stageWatchRuleVersionSchema),
  parameter_status: z.string(),
})
const stageWatchPlotSchema = z.object({
  plot_id: z.string(),
  station_id: z.string().min(1).transform(AgriStationId).nullable(),
  plot_status: stageWatchStatusSchema,
  female: stageWatchLineSchema,
  male: stageWatchLineSchema,
})
const stageWatchResultSchema = z.object({
  day: z.string(),
  window_hours: z.number().int(),
  version: z.string(),
  is_mock: z.boolean(),
  items_by_id: z.record(z.string(), stageWatchPlotSchema),
})

/**
 * Read read-only stage weather watch judgments for visible plots in one batch.
 * @param url - Service base URL.
 * @param timeout - HTTP timeout in milliseconds.
 * @param query - Production date, lookahead hours, optional revision and plot filter.
 * @param token - Optional operator credentials.
 * @returns Batch stage weather watch judgments keyed by plot id.
 */
export async function readGrowthStageWeatherWatch(
  url: string, timeout: number, query: StageWeatherWatchQuery, token?: string,
): Promise<StageWeatherWatchResult> {
  const params = new URLSearchParams({ day: query.day })
  if (query.window_hours !== undefined) params.set('window_hours', String(query.window_hours))
  if (query.revision !== undefined) params.set('revision', String(query.revision))
  if (query.plot_id !== undefined) params.set('plot_id', query.plot_id)
  return (await requestJson(url, `/api/v1/topics/growth/stage-weather-watch?${params}`, timeout,
    envelopeSchema(stageWatchResultSchema.refine(value => value.day === query.day,
      { message: 'Stage weather watch response day does not match request' })), undefined, token)).data
}

const riskTrackSchema = z.enum(['observation', 'forecast'])
const riskParentRoleSchema = z.enum(['female', 'male'])
const riskLandStatusSchema = z.enum(['sown', 'not_sown', 'sowing_unconfirmed', 'harvested', 'fallow'])
const riskProofStateSchema = z.enum(['proven_triggered', 'proven_not_triggered', 'insufficient_data'])
const riskMatchTierSchema = z.enum(['exceeded', 'met', 'approaching', 'not_met', 'insufficient_data'])
const approachingStatusSchema = z.enum(['evaluated', 'unconfigured'])
const riskScanStatusSchema = z.enum(['pending', 'running', 'completed', 'partial', 'failed', 'timed_out', 'cancelled'])
const riskReviewStatusSchema = z.enum(['unreviewed', 'confirmed', 'overridden', 'rejected'])
const riskSeverityLevelSchema = z.enum(['none', 'low', 'moderate', 'high', 'critical', 'pending_missing_data', 'not_applicable'])

const riskScanCountersSchema = z.object({
  total_assessments: z.number().int(),
  triggered_count: z.number().int(),
  approaching_count: z.number().int(),
  insufficient_data_count: z.number().int(),
  not_applicable_count: z.number().int(),
  pre_sowing_count: z.number().int(),
  failed_count: z.number().int(),
})

const riskScanSummarySchema = z.object({
  scan_id: z.string(),
  idempotency_key: z.string(),
  trigger_mode: z.enum(['cron', 'manual']),
  scope_type: z.enum(['global', 'scoped']),
  tracks: z.array(riskTrackSchema),
  anchor_time: z.string(),
  obs_window_hours: z.number().int().nullable(),
  forecast_window_hours: z.number().int().nullable(),
  obs_context_hours: z.number().int(),
  scenario_id: z.string().nullable(),
  source_kind: z.string(),
  dataset_version: z.string().nullable(),
  status: riskScanStatusSchema,
  started_at: z.string().nullable(),
  heartbeat_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  coverage_note: z.string().nullable(),
  error_message: z.string().nullable(),
  input_archive_uri: z.string().nullable(),
  input_sha256: z.string().nullable(),
  archive_retention_policy: z.string().nullable(),
  counters: z.record(z.string(), riskScanCountersSchema),
  created_by: z.string(),
  created_at: z.string(),
})

const riskPlotSnapshotSchema = z.object({
  plot_id: z.string().optional(),
  plot_name: z.string().nullable().optional(),
  town: z.string().nullable().optional(),
  village: z.string().nullable().optional(),
  area_mu: z.number().nullable().optional(),
  crop_type: z.string().nullable().optional(),
  variety: z.string().nullable().optional(),
  enterprise_id: z.string().nullable().optional(),
  primary_station_id: z.string().nullable().optional(),
  station_id: z.string().nullable().optional(),
}).passthrough()

const riskScanTriggerSchema = z.object({
  assessment_id: z.string(),
  scan_id: z.string(),
  track: riskTrackSchema,
  parent_role: riskParentRoleSchema.nullable(),
  plot_id: z.string(),
  plot_name: z.string().nullable(),
  town: z.string().nullable(),
  growth_stage: z.string().nullable(),
  stage_window_start: z.string().nullable(),
  stage_window_end: z.string().nullable(),
  land_status: riskLandStatusSchema.nullable(),
  rule_id: z.string(),
  rule_version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  risk_level: riskSeverityLevelSchema,
  original_risk_level: riskSeverityLevelSchema.optional(),
  match_tier: riskMatchTierSchema,
  approaching_status: approachingStatusSchema,
  proof_state: riskProofStateSchema,
  peak_value: z.number().nullable(),
  peak_time: z.string().nullable(),
  matched_start: z.string().nullable(),
  matched_end: z.string().nullable(),
  detail: z.string(),
  review_status: riskReviewStatusSchema,
  parameter_status: z.string(),
})

const riskScanPlotSummarySchema = z.object({
  plot_id: z.string(),
  track: riskTrackSchema,
  plot_snapshot: riskPlotSnapshotSchema,
  land_status: riskLandStatusSchema.nullable(),
  overall_risk_level: riskSeverityLevelSchema,
  overall_status: z.string(),
  triggered_hazard_count: z.number().int(),
  hazards: z.array(z.string()),
  assessment_ids: z.array(z.string()),
  female_assessment_ids: z.array(z.string()),
  male_assessment_ids: z.array(z.string()),
  has_cross_stage_split: z.boolean(),
  missing_elements: z.array(z.string()),
  review_status: riskReviewStatusSchema,
})

const townRiskLevelBreakdownSchema = z.object({
  plot_count: z.number().int(),
  area_mu: z.number(),
  area_ratio: z.number(),
})

const townRiskSummarySchema = z.object({
  town: z.string(),
  track: riskTrackSchema,
  total_plot_count: z.number().int(),
  total_area_mu: z.number(),
  highest_risk_level: riskSeverityLevelSchema,
  by_level: z.record(z.string(), townRiskLevelBreakdownSchema),
  assessed_plot_count: z.number().int(),
  assessed_area_mu: z.number(),
  unassessed_plot_count: z.number().int(),
  unassessed_area_mu: z.number(),
  pre_sowing_plot_count: z.number().int(),
  pre_sowing_area_mu: z.number(),
  not_applicable_plot_count: z.number().int(),
  not_applicable_area_mu: z.number(),
  hazards: z.array(z.string()),
  stages: z.array(z.string()),
})

const riskAssessmentListItemSchema = z.object({
  assessment_id: z.string(),
  scan_id: z.string().nullable(),
  track: riskTrackSchema,
  parent_role: riskParentRoleSchema.nullable(),
  plot_id: z.string(),
  plot_snapshot: riskPlotSnapshotSchema,
  station_id: z.string().nullable(),
  growth_stage: z.string().nullable(),
  stage_window_start: z.string().nullable(),
  stage_window_end: z.string().nullable(),
  land_status: riskLandStatusSchema.nullable(),
  stage_source: z.string().nullable(),
  window_start: z.string().nullable(),
  window_end: z.string().nullable(),
  window_hours: z.number().int(),
  overall_status: z.string(),
  overall_risk_level: riskSeverityLevelSchema,
  triggered_count: z.number().int(),
  approaching_count: z.number().int(),
  missing_elements: z.array(z.string()),
  parameter_status: z.string(),
  source_kind: z.string(),
  scenario_id: z.string().nullable(),
  review_status: riskReviewStatusSchema,
  override_level: z.string().nullable(),
  created_at: z.string(),
})

const riskScanFailureSchema = z.object({
  plot_id: z.string(),
  parent_role: riskParentRoleSchema.nullable(),
  track: riskTrackSchema,
  error_code: z.string(),
  error_message: z.string(),
  retryable: z.boolean(),
  attempts: z.number().int(),
  last_failed_at: z.string(),
})

const riskScanDetailSchema = z.object({
  scan: riskScanSummarySchema,
  observation_triggers: z.array(riskScanTriggerSchema),
  forecast_triggers: z.array(riskScanTriggerSchema),
  plot_summaries: z.array(riskScanPlotSummarySchema),
  town_summaries: z.array(townRiskSummarySchema),
  assessments: z.array(riskAssessmentListItemSchema),
  plot_failures: z.array(riskScanFailureSchema),
})

const riskScanListResultSchema = z.object({
  scans: z.array(riskScanSummarySchema),
  total: z.number().int(),
  returned: z.number().int(),
})

function mapPlotSnapshot(raw: z.infer<typeof riskPlotSnapshotSchema>, fallbackPlotId = '') {
  return {
    plotId: raw.plot_id ?? fallbackPlotId,
    plotName: raw.plot_name ?? null,
    town: raw.town ?? null,
    village: raw.village ?? null,
    areaMu: raw.area_mu ?? null,
    cropType: raw.crop_type ?? null,
    variety: raw.variety ?? null,
    enterpriseId: raw.enterprise_id ?? null,
    primaryStationId: raw.primary_station_id ?? raw.station_id ?? null,
  }
}

function mapScanSummary(raw: z.infer<typeof riskScanSummarySchema>): AgriRiskScanSummary {
  return {
    scanId: raw.scan_id,
    idempotencyKey: raw.idempotency_key,
    triggerMode: raw.trigger_mode,
    scopeType: raw.scope_type,
    tracks: raw.tracks,
    anchorTime: raw.anchor_time,
    obsWindowHours: raw.obs_window_hours,
    forecastWindowHours: raw.forecast_window_hours,
    obsContextHours: raw.obs_context_hours,
    scenarioId: raw.scenario_id,
    sourceKind: raw.source_kind,
    datasetVersion: raw.dataset_version,
    status: raw.status,
    startedAt: raw.started_at,
    heartbeatAt: raw.heartbeat_at,
    finishedAt: raw.finished_at,
    coverageNote: raw.coverage_note,
    errorMessage: raw.error_message,
    inputArchiveUri: raw.input_archive_uri,
    inputSha256: raw.input_sha256,
    archiveRetentionPolicy: raw.archive_retention_policy,
    counters: Object.fromEntries(
      Object.entries(raw.counters).map(([track, c]) => [track, {
        totalAssessments: c.total_assessments,
        triggeredCount: c.triggered_count,
        approachingCount: c.approaching_count,
        insufficientDataCount: c.insufficient_data_count,
        notApplicableCount: c.not_applicable_count,
        preSowingCount: c.pre_sowing_count,
        failedCount: c.failed_count,
      }]),
    ),
    createdBy: raw.created_by,
    createdAt: raw.created_at,
  }
}

function mapTriggerItem(raw: z.infer<typeof riskScanTriggerSchema>) {
  return {
    assessmentId: raw.assessment_id,
    scanId: raw.scan_id,
    track: raw.track,
    parentRole: raw.parent_role,
    plotId: raw.plot_id,
    plotName: raw.plot_name,
    town: raw.town,
    growthStage: raw.growth_stage,
    stageWindowStart: raw.stage_window_start,
    stageWindowEnd: raw.stage_window_end,
    landStatus: raw.land_status,
    ruleId: raw.rule_id,
    ruleVersion: raw.rule_version,
    ruleName: raw.rule_name,
    hazard: raw.hazard,
    hazardLabel: raw.hazard_label,
    riskLevel: raw.risk_level,
    originalRiskLevel: raw.original_risk_level ?? raw.risk_level,
    matchTier: raw.match_tier,
    approachingStatus: raw.approaching_status,
    proofState: raw.proof_state,
    peakValue: raw.peak_value,
    peakTime: raw.peak_time,
    matchedStart: raw.matched_start,
    matchedEnd: raw.matched_end,
    detail: raw.detail,
    reviewStatus: raw.review_status,
    parameterStatus: raw.parameter_status,
  }
}

function mapScanDetail(raw: z.infer<typeof riskScanDetailSchema>): AgriRiskScanDetail {
  return {
    scan: mapScanSummary(raw.scan),
    observationTriggers: raw.observation_triggers.map(mapTriggerItem),
    forecastTriggers: raw.forecast_triggers.map(mapTriggerItem),
    plotSummaries: raw.plot_summaries.map(ps => ({
      plotId: ps.plot_id,
      track: ps.track,
      plotSnapshot: mapPlotSnapshot(ps.plot_snapshot, ps.plot_id),
      landStatus: ps.land_status,
      overallRiskLevel: ps.overall_risk_level,
      overallStatus: ps.overall_status,
      triggeredHazardCount: ps.triggered_hazard_count,
      hazards: ps.hazards,
      assessmentIds: ps.assessment_ids,
      femaleAssessmentIds: ps.female_assessment_ids,
      maleAssessmentIds: ps.male_assessment_ids,
      hasCrossStageSplit: ps.has_cross_stage_split,
      missingElements: ps.missing_elements,
      reviewStatus: ps.review_status,
    })),
    townSummaries: raw.town_summaries.map(ts => ({
      town: ts.town,
      track: ts.track,
      totalPlotCount: ts.total_plot_count,
      totalAreaMu: ts.total_area_mu,
      highestRiskLevel: ts.highest_risk_level,
      byLevel: Object.fromEntries(
        Object.entries(ts.by_level).map(([lvl, b]) => [lvl, {
          plotCount: b.plot_count,
          areaMu: b.area_mu,
          areaRatio: b.area_ratio,
        }]),
      ),
      assessedPlotCount: ts.assessed_plot_count,
      assessedAreaMu: ts.assessed_area_mu,
      unassessedPlotCount: ts.unassessed_plot_count,
      unassessedAreaMu: ts.unassessed_area_mu,
      preSowingPlotCount: ts.pre_sowing_plot_count,
      preSowingAreaMu: ts.pre_sowing_area_mu,
      notApplicablePlotCount: ts.not_applicable_plot_count,
      notApplicableAreaMu: ts.not_applicable_area_mu,
      hazards: ts.hazards,
      stages: ts.stages,
    })),
    assessments: raw.assessments.map(a => ({
      assessmentId: a.assessment_id,
      scanId: a.scan_id,
      track: a.track,
      parentRole: a.parent_role,
      plotId: a.plot_id,
      plotSnapshot: mapPlotSnapshot(a.plot_snapshot, a.plot_id),
      stationId: a.station_id,
      growthStage: a.growth_stage,
      stageWindowStart: a.stage_window_start,
      stageWindowEnd: a.stage_window_end,
      landStatus: a.land_status,
      stageSource: a.stage_source,
      windowStart: a.window_start,
      windowEnd: a.window_end,
      windowHours: a.window_hours,
      overallStatus: a.overall_status,
      overallRiskLevel: a.overall_risk_level,
      triggeredCount: a.triggered_count,
      approachingCount: a.approaching_count,
      missingElements: a.missing_elements,
      parameterStatus: a.parameter_status,
      sourceKind: a.source_kind,
      scenarioId: a.scenario_id,
      reviewStatus: a.review_status,
      overrideLevel: a.override_level,
      createdAt: a.created_at,
    })),
    plotFailures: raw.plot_failures.map(f => ({
      plotId: f.plot_id,
      parentRole: f.parent_role,
      track: f.track,
      errorCode: f.error_code,
      errorMessage: f.error_message,
      retryable: f.retryable,
      attempts: f.attempts,
      lastFailedAt: f.last_failed_at,
    })),
  }
}

/**
 * Trigger or replay an idempotent dual-track batch risk scan via POST /api/v1/risks/scans.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param request - Scan windows, tracks, optional scenario, and idempotency key.
 * @param authToken - Optional Bearer access token.
 * @returns Scope-filtered scan detail including dual-track triggers and town rollups.
 */
export async function runAgriRiskScan(
  baseUrl: string,
  timeoutMs: number,
  request: AgriRiskScanRunRequest = {},
  authToken?: string,
): Promise<AgriRiskScanDetail> {
  const body: Record<string, unknown> = {
    ...(request.idempotencyKey === undefined ? {} : { idempotency_key: request.idempotencyKey }),
    ...(request.tracks === undefined ? {} : { tracks: [...request.tracks] }),
    ...(request.anchorTime === undefined ? {} : { anchor_time: request.anchorTime }),
    ...(request.obsWindowHours === undefined ? {} : { obs_window_hours: request.obsWindowHours }),
    ...(request.forecastWindowHours === undefined ? {} : { forecast_window_hours: request.forecastWindowHours }),
    ...(request.obsContextHours === undefined ? {} : { obs_context_hours: request.obsContextHours }),
    ...(request.plotIds === undefined ? {} : { plot_ids: [...request.plotIds] }),
    ...(request.hazards === undefined ? {} : { hazards: [...request.hazards] }),
    ...(request.scenarioId === undefined ? {} : { scenario_id: request.scenarioId }),
    ...(request.sourcePreference === undefined ? {} : { source_preference: request.sourcePreference }),
    ...(request.traceId === undefined ? {} : { trace_id: request.traceId }),
  }
  const env = await requestJson(
    baseUrl,
    '/api/v1/risks/scans',
    timeoutMs,
    envelopeSchema(riskScanDetailSchema),
    body,
    authToken,
  )
  return mapScanDetail(env.data)
}
/**
 * List historical batch risk scans via GET /api/v1/risks/scans.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Optional track, status, scenario, time window, and pagination filters.
 * @param authToken - Optional Bearer access token.
 * @returns Scope-filtered paginated scan summaries.
 */
export async function listAgriRiskScans(
  baseUrl: string,
  timeoutMs: number,
  query: AgriRiskScanListQuery = {},
  authToken?: string,
): Promise<AgriRiskScanListResult> {
  const params = new URLSearchParams()
  if (query.track !== undefined) params.set('track', query.track)
  if (query.status !== undefined) params.set('status', query.status)
  if (query.scenarioId !== undefined) params.set('scenario_id', query.scenarioId)
  if (query.startTime !== undefined) params.set('start_time', query.startTime)
  if (query.endTime !== undefined) params.set('end_time', query.endTime)
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  if (query.offset !== undefined) params.set('offset', String(query.offset))
  const qs = params.toString()
  const env = await requestJson(
    baseUrl,
    qs ? `/api/v1/risks/scans?${qs}` : '/api/v1/risks/scans',
    timeoutMs,
    envelopeSchema(riskScanListResultSchema),
    undefined,
    authToken,
  )
  return {
    scans: env.data.scans.map(mapScanSummary),
    total: env.data.total,
    returned: env.data.returned,
  }
}

/**
 * Read one batch risk scan detail via GET /api/v1/risks/scans/{scan_id}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param scanId - Target scan identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Scope-filtered scan detail including dual-track triggers, plot summaries, and town rollups.
 */
export async function getAgriRiskScan(
  baseUrl: string,
  timeoutMs: number,
  scanId: string,
  authToken?: string,
): Promise<AgriRiskScanDetail> {
  const env = await requestJson(
    baseUrl,
    `/api/v1/risks/scans/${encodeURIComponent(scanId)}`,
    timeoutMs,
    envelopeSchema(riskScanDetailSchema),
    undefined,
    authToken,
  )
  return mapScanDetail(env.data)
}

const riskReviewDecisionSchema = z.enum(['confirmed', 'overridden', 'rejected'])

const riskReviewEntrySchema = z.object({
  reviewed_by: z.string(),
  reviewed_at: z.string(),
  review_status: riskReviewDecisionSchema,
  override_level: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
})

const riskReviewStateSchema = z.object({
  review_status: riskReviewStatusSchema,
  reviewed_by: z.string().nullable().optional(),
  reviewed_at: z.string().nullable().optional(),
  override_level: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
  history: z.array(riskReviewEntrySchema).optional(),
})

const riskRuleResultSchema = z.object({
  rule_id: z.string(),
  rule_version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  risk_level: z.string(),
  priority: z.number(),
  parameter_status: z.string(),
  status: z.enum(['triggered', 'not_triggered', 'pending_missing_data', 'invalid_dsl']),
  proof_state: riskProofStateSchema.optional(),
  match_tier: riskMatchTierSchema.optional(),
  approaching_status: approachingStatusSchema.optional(),
  missing_elements: z.array(z.string()).optional(),
  matched_start: z.string().nullable().optional(),
  matched_end: z.string().nullable().optional(),
  matched_hours: z.number().optional(),
  matched_days: z.number().optional(),
  peak_value: z.number().nullable().optional(),
  peak_time: z.string().nullable().optional(),
  resolution_notes: z.array(z.string()).optional(),
  recommendation_codes: z.array(z.string()).optional(),
  source_ref: z.record(z.string(), z.json()).nullable().optional(),
  assumption_notes: z.array(z.json()).optional(),
  advisory_conditions: z.array(z.json()).optional(),
  detail: z.string(),
})

const riskRuleSnapshotSchema = z.object({
  id: z.string(),
  rule_id: z.string(),
  version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  risk_level: z.string(),
  conditions: z.record(z.string(), z.json()),
  approaching_spec: z.record(z.string(), z.json()).nullable().optional(),
  source_ref: z.record(z.string(), z.json()).nullable().optional(),
  assumption_notes: z.array(z.json()).optional(),
  advisory_conditions: z.array(z.json()).optional(),
  parameter_status: z.string(),
})

const riskInputRefSchema = z.object({
  input_archive_uri: z.string().nullable().optional(),
  input_archive_key: z.string().nullable().optional(),
  input_sha256: z.string().nullable().optional(),
  archive_retention_policy: z.string().nullable().optional(),
  forecast_run_id: z.string().nullable().optional(),
  station_id: z.string().nullable().optional(),
  obs_time_range: z.tuple([z.string(), z.string()]).nullable().optional(),
  forecast_time_range: z.tuple([z.string(), z.string()]).nullable().optional(),
  obs_context_hours: z.number().optional(),
}).passthrough()

const riskAssessmentDetailSchema = z.object({
  assessment_id: z.string(),
  scan_id: z.string().nullable().optional(),
  track: riskTrackSchema.optional(),
  parent_role: riskParentRoleSchema.nullable().optional(),
  plot_id: z.string(),
  plot_snapshot: riskPlotSnapshotSchema.optional(),
  station_id: z.string().nullable().optional(),
  growth_record_id: z.string().nullable().optional(),
  growth_stage: z.string().nullable().optional(),
  stage_window_start: z.string().nullable().optional(),
  stage_window_end: z.string().nullable().optional(),
  land_status: riskLandStatusSchema.nullable().optional(),
  stage_source: z.string().nullable().optional(),
  forecast_run_id: z.string().nullable().optional(),
  window_start: z.string().nullable().optional(),
  window_end: z.string().nullable().optional(),
  window_hours: z.number().int(),
  obs_lookback_hours: z.number().int().optional(),
  hazards_requested: z.array(z.string()).optional(),
  overall_status: z.string(),
  overall_risk_level: riskSeverityLevelSchema,
  has_conflict: z.boolean().optional(),
  conflict_details: z.array(z.record(z.string(), z.json())).optional(),
  triggered_rules: z.array(riskRuleResultSchema),
  approaching_rules: z.array(riskRuleResultSchema).optional(),
  all_rule_results: z.array(riskRuleResultSchema),
  rule_snapshots: z.array(riskRuleSnapshotSchema).optional(),
  missing_elements: z.array(z.string()).optional(),
  metrics_summary: z.record(z.string(), z.json()).optional(),
  resolution_notes: z.array(z.string()).optional(),
  input_ref: riskInputRefSchema.optional(),
  evidence: z.array(evidenceSchema).optional(),
  parameter_status: z.string(),
  source_kind: z.string(),
  scenario_id: z.string().nullable().optional(),
  dataset_version: z.string().nullable().optional(),
  trace_id: z.string().nullable().optional(),
  created_by: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  review: riskReviewStateSchema,
})

const riskAssessmentListResultSchema = z.object({
  assessments: z.array(riskAssessmentListItemSchema),
  total: z.number().int(),
  returned: z.number().int(),
})

function mapRuleResult(raw: z.infer<typeof riskRuleResultSchema>) {
  const defaultTier = raw.status === 'triggered'
    ? 'met' as const
    : raw.status === 'pending_missing_data'
      ? 'insufficient_data' as const
      : 'not_met' as const
  const defaultProof = raw.status === 'triggered'
    ? 'proven_triggered' as const
    : raw.status === 'pending_missing_data'
      ? 'insufficient_data' as const
      : 'proven_not_triggered' as const
  return {
    ruleId: raw.rule_id,
    ruleVersion: raw.rule_version,
    ruleName: raw.rule_name,
    hazard: raw.hazard,
    hazardLabel: raw.hazard_label,
    riskLevel: raw.risk_level,
    priority: raw.priority,
    parameterStatus: raw.parameter_status,
    status: raw.status,
    proofState: raw.proof_state ?? defaultProof,
    matchTier: raw.match_tier ?? defaultTier,
    approachingStatus: raw.approaching_status ?? 'unconfigured',
    missingElements: raw.missing_elements ?? [],
    matchedStart: raw.matched_start ?? null,
    matchedEnd: raw.matched_end ?? null,
    matchedHours: raw.matched_hours ?? 0,
    matchedDays: raw.matched_days ?? 0,
    peakValue: raw.peak_value ?? null,
    peakTime: raw.peak_time ?? null,
    resolutionNotes: raw.resolution_notes ?? [],
    recommendationCodes: raw.recommendation_codes ?? [],
    sourceRef: raw.source_ref ?? null,
    assumptionNotes: raw.assumption_notes ?? [],
    advisoryConditions: raw.advisory_conditions ?? [],
    detail: raw.detail,
  }
}

function mapAssessmentDetail(raw: z.infer<typeof riskAssessmentDetailSchema>): AgriRiskAssessmentDetail {
  const triggeredRules = raw.triggered_rules.map(mapRuleResult)
  const approachingRules = (raw.approaching_rules ?? []).map(mapRuleResult)
  const ref = raw.input_ref ?? {}
  return {
    assessmentId: raw.assessment_id,
    scanId: raw.scan_id ?? null,
    track: raw.track ?? 'forecast',
    parentRole: raw.parent_role ?? null,
    plotId: raw.plot_id,
    plotSnapshot: mapPlotSnapshot(raw.plot_snapshot ?? {}, raw.plot_id),
    stationId: raw.station_id ?? null,
    growthRecordId: raw.growth_record_id ?? null,
    growthStage: raw.growth_stage ?? null,
    stageWindowStart: raw.stage_window_start ?? null,
    stageWindowEnd: raw.stage_window_end ?? null,
    landStatus: raw.land_status ?? null,
    stageSource: raw.stage_source ?? null,
    forecastRunId: raw.forecast_run_id ?? null,
    windowStart: raw.window_start ?? null,
    windowEnd: raw.window_end ?? null,
    windowHours: raw.window_hours,
    obsLookbackHours: raw.obs_lookback_hours ?? 0,
    hazardsRequested: raw.hazards_requested ?? [],
    overallStatus: raw.overall_status,
    overallRiskLevel: raw.overall_risk_level,
    triggeredCount: triggeredRules.length,
    approachingCount: approachingRules.length,
    hasConflict: raw.has_conflict ?? false,
    conflictDetails: raw.conflict_details ?? [],
    triggeredRules,
    approachingRules,
    allRuleResults: raw.all_rule_results.map(mapRuleResult),
    ruleSnapshots: (raw.rule_snapshots ?? []).map(s => ({
      id: s.id,
      ruleId: s.rule_id,
      version: s.version,
      ruleName: s.rule_name,
      hazard: s.hazard,
      riskLevel: s.risk_level,
      conditions: s.conditions,
      approachingSpec: s.approaching_spec ?? null,
      sourceRef: s.source_ref ?? null,
      assumptionNotes: s.assumption_notes ?? [],
      advisoryConditions: s.advisory_conditions ?? [],
      parameterStatus: s.parameter_status,
    })),
    missingElements: raw.missing_elements ?? [],
    metricsSummary: raw.metrics_summary ?? {},
    resolutionNotes: raw.resolution_notes ?? [],
    inputRef: {
      inputArchiveUri: ref.input_archive_uri ?? null,
      inputArchiveKey: ref.input_archive_key ?? null,
      inputSha256: ref.input_sha256 ?? null,
      archiveRetentionPolicy: ref.archive_retention_policy ?? null,
      forecastRunId: ref.forecast_run_id ?? null,
      stationId: ref.station_id ?? null,
      obsTimeRange: ref.obs_time_range ?? null,
      forecastTimeRange: ref.forecast_time_range ?? null,
      obsContextHours: ref.obs_context_hours ?? 0,
    },
    evidence: mapEvidence(raw.evidence ?? []),
    parameterStatus: raw.parameter_status,
    sourceKind: raw.source_kind,
    scenarioId: raw.scenario_id ?? null,
    datasetVersion: raw.dataset_version ?? null,
    traceId: raw.trace_id ?? null,
    createdBy: raw.created_by ?? null,
    createdAt: raw.created_at ?? '',
    reviewStatus: raw.review.review_status,
    overrideLevel: raw.review.override_level ?? null,
    review: {
      reviewStatus: raw.review.review_status,
      reviewedBy: raw.review.reviewed_by ?? null,
      reviewedAt: raw.review.reviewed_at ?? null,
      overrideLevel: raw.review.override_level ?? null,
      comment: raw.review.comment ?? null,
      history: (raw.review.history ?? []).map(h => ({
        reviewedBy: h.reviewed_by,
        reviewedAt: h.reviewed_at,
        reviewStatus: h.review_status,
        overrideLevel: h.override_level ?? null,
        comment: h.comment ?? null,
      })),
    },
  }
}

/**
 * Retry visible retryable plot failures for a partial/failed/timed_out scan via POST /api/v1/risks/scans/{scan_id}/retry-failed.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param scanId - Target scan identifier.
 * @param request - Optional subset of plot ids and forecast source preference.
 * @param authToken - Optional Bearer access token.
 * @returns Updated scope-filtered scan detail after targeted retry.
 */
export async function retryAgriRiskScanFailed(
  baseUrl: string,
  timeoutMs: number,
  scanId: string,
  request: AgriRiskScanRetryRequest = {},
  authToken?: string,
): Promise<AgriRiskScanDetail> {
  const body: Record<string, unknown> = {
    ...(request.plotIds === undefined ? {} : { plot_ids: [...request.plotIds] }),
    ...(request.sourcePreference === undefined ? {} : { source_preference: request.sourcePreference }),
    ...(request.traceId === undefined ? {} : { trace_id: request.traceId }),
  }
  const env = await requestJson(
    baseUrl,
    `/api/v1/risks/scans/${encodeURIComponent(scanId)}/retry-failed`,
    timeoutMs,
    envelopeSchema(riskScanDetailSchema),
    body,
    authToken,
  )
  return mapScanDetail(env.data)
}

/**
 * List historical immutable risk assessments via GET /api/v1/risks with scope filtering.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Optional plot, scan, track, parent role, hazard, level, review, and time filters.
 * @param authToken - Optional Bearer access token.
 * @returns Paginated compact risk assessment list items.
 */
export async function listAgriRiskAssessments(
  baseUrl: string,
  timeoutMs: number,
  query: AgriRiskAssessmentListQuery = {},
  authToken?: string,
): Promise<AgriRiskAssessmentListResult> {
  const params = new URLSearchParams()
  if (query.plotId !== undefined) params.set('plot_id', query.plotId)
  if (query.scanId !== undefined) params.set('scan_id', query.scanId)
  if (query.track !== undefined) params.set('track', query.track)
  if (query.parentRole !== undefined) params.set('parent_role', query.parentRole)
  if (query.hazard !== undefined) params.set('hazard', query.hazard)
  if (query.riskLevel !== undefined) params.set('risk_level', query.riskLevel)
  if (query.reviewStatus !== undefined) params.set('review_status', query.reviewStatus)
  if (query.scenarioId !== undefined) params.set('scenario_id', query.scenarioId)
  if (query.startTime !== undefined) params.set('start_time', query.startTime)
  if (query.endTime !== undefined) params.set('end_time', query.endTime)
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  if (query.offset !== undefined) params.set('offset', String(query.offset))
  const qs = params.toString()
  const env = await requestJson(
    baseUrl,
    qs ? `/api/v1/risks?${qs}` : '/api/v1/risks',
    timeoutMs,
    envelopeSchema(riskAssessmentListResultSchema),
    undefined,
    authToken,
  )
  return {
    assessments: env.data.assessments.map(a => ({
      assessmentId: a.assessment_id,
      scanId: a.scan_id,
      track: a.track,
      parentRole: a.parent_role,
      plotId: a.plot_id,
      plotSnapshot: mapPlotSnapshot(a.plot_snapshot, a.plot_id),
      stationId: a.station_id,
      growthStage: a.growth_stage,
      stageWindowStart: a.stage_window_start,
      stageWindowEnd: a.stage_window_end,
      landStatus: a.land_status,
      stageSource: a.stage_source,
      windowStart: a.window_start,
      windowEnd: a.window_end,
      windowHours: a.window_hours,
      overallStatus: a.overall_status,
      overallRiskLevel: a.overall_risk_level,
      triggeredCount: a.triggered_count,
      approachingCount: a.approaching_count,
      missingElements: a.missing_elements,
      parameterStatus: a.parameter_status,
      sourceKind: a.source_kind,
      scenarioId: a.scenario_id,
      reviewStatus: a.review_status,
      overrideLevel: a.override_level,
      createdAt: a.created_at,
    })),
    total: env.data.total,
    returned: env.data.returned,
  }
}

/**
 * Fetch one full immutable risk assessment snapshot via GET /api/v1/risks/{assessment_id}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param assessmentId - Target assessment snapshot identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Full immutable snapshot including rule comparisons, archive ref, and review history.
 */
export async function getAgriRiskAssessment(
  baseUrl: string,
  timeoutMs: number,
  assessmentId: string,
  authToken?: string,
): Promise<AgriRiskAssessmentDetail> {
  const env = await requestJson(
    baseUrl,
    `/api/v1/risks/${encodeURIComponent(assessmentId)}`,
    timeoutMs,
    envelopeSchema(riskAssessmentDetailSchema),
    undefined,
    authToken,
  )
  return mapAssessmentDetail(env.data)
}

/**
 * Record an append-only manual review entry via POST /api/v1/risks/{assessment_id}/review.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param assessmentId - Target assessment snapshot identifier.
 * @param request - Review decision, optional override level, and operator comment.
 * @param authToken - Optional Bearer access token.
 * @returns Updated assessment detail containing the appended review entry.
 */
export async function reviewAgriRiskAssessment(
  baseUrl: string,
  timeoutMs: number,
  assessmentId: string,
  request: AgriRiskReviewRequest,
  authToken?: string,
): Promise<AgriRiskAssessmentDetail> {
  const body: Record<string, unknown> = {
    review_status: request.reviewStatus,
    ...(request.overrideLevel === undefined ? {} : { override_level: request.overrideLevel }),
    ...(request.comment === undefined ? {} : { comment: request.comment }),
    ...(request.traceId === undefined ? {} : { trace_id: request.traceId }),
  }
  const env = await requestJson(
    baseUrl,
    `/api/v1/risks/${encodeURIComponent(assessmentId)}/review`,
    timeoutMs,
    envelopeSchema(riskAssessmentDetailSchema),
    body,
    authToken,
  )
  return mapAssessmentDetail(env.data)
}

const disasterEventStatusSchema = z.enum([
  'pending_verification',
  'verifying',
  'verified',
  'assessed',
  'closed',
  'dismissed',
])

const disasterEventSourceTypeSchema = z.enum(['scan', 'warning', 'manual'])

const disasterPlotVerificationStatusSchema = z.enum([
  'pending',
  'confirmed_affected',
  'not_affected',
])

const disasterPlotSeveritySchema = z.enum(['light', 'moderate', 'severe'])

const disasterImpactSectionCodeSchema = z.enum([
  'event_overview',
  'indicator_comparison',
  'stage_impact_analysis',
  'yield_quality_impact',
  'recovery_measures',
  'secondary_risk_outlook',
])

const disasterImpactSectionSchema = z.object({
  section_no: z.number().int(),
  section_code: disasterImpactSectionCodeSchema,
  title: z.string(),
  origin: z.enum(['auto', 'manual', 'auto_forecast']),
  needs_review: z.boolean(),
  body: z.string(),
}).passthrough()

const disasterImpactDraftSchema = z.object({
  template_id: z.string(),
  generated_at: z.string().nullable().optional(),
  forecast_scan_id: z.string().nullable().optional(),
  sections: z.array(disasterImpactSectionSchema),
}).passthrough()

const disasterEventPlotSchema = z.object({
  id: z.string(),
  event_id: z.string(),
  plot_id: z.string(),
  parent_role: riskParentRoleSchema.nullable().optional(),
  plot_snapshot: riskPlotSnapshotSchema.optional(),
  verification_status: disasterPlotVerificationStatusSchema,
  affected_area_mu: z.number().nullable().optional(),
  severity: disasterPlotSeveritySchema.nullable().optional(),
  stage_code: z.string().nullable().optional(),
  stage_name: z.string().nullable().optional(),
  field_notes: z.string().nullable().optional(),
  verified_by: z.string().nullable().optional(),
  verified_at: z.string().nullable().optional(),
  revision_history: z.array(z.record(z.string(), z.json())).optional(),
}).passthrough()

const disasterEventSummarySchema = z.object({
  event_id: z.string(),
  title: z.string(),
  hazard: z.string(),
  status: disasterEventStatusSchema,
  source_type: disasterEventSourceTypeSchema,
  scan_id: z.string().nullable().optional(),
  warning_id: z.string().nullable().optional(),
  started_at: z.string().nullable().optional(),
  ended_at: z.string().nullable().optional(),
  summary_note: z.string().nullable().optional(),
  product_id: z.string().nullable().optional(),
  created_by: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  total_plot_count: z.number().int(),
  confirmed_plot_count: z.number().int(),
  not_affected_plot_count: z.number().int(),
  pending_plot_count: z.number().int(),
  confirmed_affected_area_mu: z.number(),
  total_plot_area_mu: z.number(),
  towns: z.array(z.string()),
}).passthrough()

const disasterEventDetailSchema = disasterEventSummarySchema.extend({
  evidence_snapshot: z.record(z.string(), z.json()).optional(),
  impact_draft_json: disasterImpactDraftSchema.nullable().optional(),
  plots: z.array(disasterEventPlotSchema).optional(),
}).passthrough()

const disasterEventListResultSchema = z.object({
  events: z.array(disasterEventSummarySchema),
  total: z.number().int(),
  returned: z.number().int(),
}).passthrough()

const disasterSubmitProductResultSchema = z.object({
  event: disasterEventDetailSchema,
  product: z.object({
    product_id: z.string(),
    title: z.string(),
    status: z.string(),
    template_id: z.string(),
    product_type: z.string().nullable().optional(),
    audience: z.string().nullable().optional(),
  }).passthrough(),
}).passthrough()

function mapDisasterImpactDraft(raw: z.infer<typeof disasterImpactDraftSchema>): AgriDisasterImpactDraft {
  return {
    templateId: raw.template_id,
    generatedAt: raw.generated_at ?? null,
    forecastScanId: raw.forecast_scan_id ?? null,
    sections: raw.sections.map(s => ({
      sectionNo: s.section_no,
      sectionCode: s.section_code,
      title: s.title,
      origin: s.origin,
      needsReview: s.needs_review,
      body: s.body,
    })),
  }
}

function mapDisasterEventPlot(raw: z.infer<typeof disasterEventPlotSchema>): AgriDisasterEventPlotItem {
  return {
    id: raw.id,
    eventId: raw.event_id,
    plotId: raw.plot_id,
    parentRole: raw.parent_role ?? null,
    plotSnapshot: mapPlotSnapshot(raw.plot_snapshot ?? {}, raw.plot_id),
    verificationStatus: raw.verification_status,
    affectedAreaMu: raw.affected_area_mu ?? null,
    severity: raw.severity ?? null,
    stageCode: raw.stage_code ?? null,
    stageName: raw.stage_name ?? null,
    fieldNotes: raw.field_notes ?? null,
    verifiedBy: raw.verified_by ?? null,
    verifiedAt: raw.verified_at ?? null,
    revisionHistory: raw.revision_history ?? [],
  }
}

function mapDisasterEventSummary(raw: z.infer<typeof disasterEventSummarySchema>): AgriDisasterEventSummary {
  return {
    eventId: raw.event_id,
    title: raw.title,
    hazard: raw.hazard,
    status: raw.status,
    sourceType: raw.source_type,
    scanId: raw.scan_id ?? null,
    warningId: raw.warning_id ?? null,
    startedAt: raw.started_at ?? null,
    endedAt: raw.ended_at ?? null,
    summaryNote: raw.summary_note ?? null,
    productId: raw.product_id ?? null,
    createdBy: raw.created_by,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    totalPlotCount: raw.total_plot_count,
    confirmedPlotCount: raw.confirmed_plot_count,
    notAffectedPlotCount: raw.not_affected_plot_count,
    pendingPlotCount: raw.pending_plot_count,
    confirmedAffectedAreaMu: raw.confirmed_affected_area_mu,
    totalPlotAreaMu: raw.total_plot_area_mu,
    towns: raw.towns,
  }
}

function mapDisasterEventDetail(raw: z.infer<typeof disasterEventDetailSchema>): AgriDisasterEventDetail {
  return {
    ...mapDisasterEventSummary(raw),
    evidenceSnapshot: raw.evidence_snapshot ?? {},
    impactDraftJson: raw.impact_draft_json ? mapDisasterImpactDraft(raw.impact_draft_json) : null,
    plots: (raw.plots ?? []).map(mapDisasterEventPlot),
  }
}

function encodeManualSections(
  manualSections?: Readonly<{ readonly yieldQualityImpact?: string; readonly recoveryMeasures?: string }>,
): Record<string, string> | undefined {
  if (manualSections === undefined) return undefined
  const out: Record<string, string> = {}
  if (manualSections.yieldQualityImpact !== undefined) out.yield_quality_impact = manualSections.yieldQualityImpact
  if (manualSections.recoveryMeasures !== undefined) out.recovery_measures = manualSections.recoveryMeasures
  return out
}

/**
 * Create a new disaster verification event via POST /api/v1/disaster-events.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param request - Event title, hazard, optional source references, plot ids, and frozen evidence.
 * @param authToken - Optional Bearer access token.
 * @returns Created disaster event detail with frozen plot snapshots.
 */
export async function createAgriDisasterEvent(
  baseUrl: string,
  timeoutMs: number,
  request: AgriDisasterEventCreateRequest,
  authToken?: string,
): Promise<AgriDisasterEventDetail> {
  const body: Record<string, unknown> = {
    title: request.title,
    hazard: request.hazard,
    ...(request.sourceType === undefined ? {} : { source_type: request.sourceType }),
    ...(request.scanId === undefined ? {} : { scan_id: request.scanId }),
    ...(request.warningId === undefined ? {} : { warning_id: request.warningId }),
    ...(request.startedAt === undefined ? {} : { started_at: request.startedAt }),
    ...(request.endedAt === undefined ? {} : { ended_at: request.endedAt }),
    ...(request.summaryNote === undefined ? {} : { summary_note: request.summaryNote }),
    ...(request.plotIds === undefined ? {} : { plot_ids: [...request.plotIds] }),
    ...(request.assessmentIds === undefined ? {} : { assessment_ids: [...request.assessmentIds] }),
    ...(request.evidenceSnapshot === undefined ? {} : { evidence_snapshot: request.evidenceSnapshot }),
  }
  const env = await requestMethodJson(
    baseUrl,
    '/api/v1/disaster-events',
    'POST',
    timeoutMs,
    envelopeSchema(disasterEventDetailSchema),
    body,
    authToken,
  )
  return mapDisasterEventDetail(env.data)
}

/**
 * List scope-filtered disaster verification events via GET /api/v1/disaster-events.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Optional status, hazard, scan id, and limit filters.
 * @param authToken - Optional Bearer access token.
 * @returns Paginated disaster event summaries.
 */
export async function listAgriDisasterEvents(
  baseUrl: string,
  timeoutMs: number,
  query: AgriDisasterEventListQuery = {},
  authToken?: string,
): Promise<AgriDisasterEventListResult> {
  const params = new URLSearchParams()
  if (query.status !== undefined) params.set('status', query.status)
  if (query.hazard !== undefined) params.set('hazard', query.hazard)
  if (query.scanId !== undefined) params.set('scan_id', query.scanId)
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  const qs = params.toString()
  const env = await requestMethodJson(
    baseUrl,
    qs ? `/api/v1/disaster-events?${qs}` : '/api/v1/disaster-events',
    'GET',
    timeoutMs,
    envelopeSchema(disasterEventListResultSchema),
    undefined,
    authToken,
  )
  return {
    events: env.data.events.map(mapDisasterEventSummary),
    total: env.data.total,
    returned: env.data.returned,
  }
}

/**
 * Fetch one scope-filtered disaster event detail via GET /api/v1/disaster-events/{event_id}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param eventId - Target disaster event identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Full disaster event detail with per-plot verifications and Template B draft.
 */
export async function getAgriDisasterEvent(
  baseUrl: string,
  timeoutMs: number,
  eventId: string,
  authToken?: string,
): Promise<AgriDisasterEventDetail> {
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/disaster-events/${encodeURIComponent(eventId)}`,
    'GET',
    timeoutMs,
    envelopeSchema(disasterEventDetailSchema),
    undefined,
    authToken,
  )
  return mapDisasterEventDetail(env.data)
}

/**
 * Update disaster event metadata, lifecycle status, or manual Template B sections via PATCH /api/v1/disaster-events/{event_id}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param eventId - Target disaster event identifier.
 * @param patch - Fields to update; omitted fields retain existing values.
 * @param authToken - Optional Bearer access token.
 * @returns Updated disaster event detail.
 */
export async function updateAgriDisasterEvent(
  baseUrl: string,
  timeoutMs: number,
  eventId: string,
  patch: AgriDisasterEventPatchRequest,
  authToken?: string,
): Promise<AgriDisasterEventDetail> {
  const manualSections = encodeManualSections(patch.manualSections)
  const body: Record<string, unknown> = {
    ...(patch.title === undefined ? {} : { title: patch.title }),
    ...(patch.status === undefined ? {} : { status: patch.status }),
    ...(patch.startedAt === undefined ? {} : { started_at: patch.startedAt }),
    ...(patch.endedAt === undefined ? {} : { ended_at: patch.endedAt }),
    ...(patch.summaryNote === undefined ? {} : { summary_note: patch.summaryNote }),
    ...(manualSections === undefined ? {} : { manual_sections: manualSections }),
  }
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/disaster-events/${encodeURIComponent(eventId)}`,
    'PATCH',
    timeoutMs,
    envelopeSchema(disasterEventDetailSchema),
    body,
    authToken,
  )
  return mapDisasterEventDetail(env.data)
}

/**
 * Create or update one plot verification record via PUT /api/v1/disaster-events/{event_id}/plots/{plot_id}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param eventId - Target disaster event identifier.
 * @param plotId - Target plot identifier.
 * @param request - Verification status, affected area, severity, growth stage, and field notes.
 * @param authToken - Optional Bearer access token.
 * @returns Updated disaster event detail with recalculated summaries and revision history.
 */
export async function upsertAgriDisasterEventPlot(
  baseUrl: string,
  timeoutMs: number,
  eventId: string,
  plotId: string,
  request: AgriDisasterEventPlotUpsertRequest,
  authToken?: string,
): Promise<AgriDisasterEventDetail> {
  const body: Record<string, unknown> = {
    verification_status: request.verificationStatus,
    ...(request.affectedAreaMu === undefined ? {} : { affected_area_mu: request.affectedAreaMu }),
    ...(request.severity === undefined ? {} : { severity: request.severity }),
    ...(request.parentRole === undefined ? {} : { parent_role: request.parentRole }),
    ...(request.stageCode === undefined ? {} : { stage_code: request.stageCode }),
    ...(request.stageName === undefined ? {} : { stage_name: request.stageName }),
    ...(request.fieldNotes === undefined ? {} : { field_notes: request.fieldNotes }),
  }
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/disaster-events/${encodeURIComponent(eventId)}/plots/${encodeURIComponent(plotId)}`,
    'PUT',
    timeoutMs,
    envelopeSchema(disasterEventDetailSchema),
    body,
    authToken,
  )
  return mapDisasterEventDetail(env.data)
}

/**
 * Remove one plot from a disaster event via DELETE /api/v1/disaster-events/{event_id}/plots/{plot_id}.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param eventId - Target disaster event identifier.
 * @param plotId - Target plot identifier to detach.
 * @param authToken - Optional Bearer access token.
 * @returns Updated disaster event detail after removing the plot.
 */
export async function deleteAgriDisasterEventPlot(
  baseUrl: string,
  timeoutMs: number,
  eventId: string,
  plotId: string,
  authToken?: string,
): Promise<AgriDisasterEventDetail> {
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/disaster-events/${encodeURIComponent(eventId)}/plots/${encodeURIComponent(plotId)}`,
    'DELETE',
    timeoutMs,
    envelopeSchema(disasterEventDetailSchema),
    undefined,
    authToken,
  )
  return mapDisasterEventDetail(env.data)
}

/**
 * Assemble or regenerate Template B sections 1–3 and forecast section 6 without overwriting saved manual sections 4–5.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param eventId - Target disaster event identifier.
 * @param request - Optional forecast scan id and explicit manual section overrides.
 * @param authToken - Optional Bearer access token.
 * @returns Updated disaster event detail carrying the refreshed Template B draft.
 */
export async function draftAgriDisasterEventImpact(
  baseUrl: string,
  timeoutMs: number,
  eventId: string,
  request: AgriDisasterImpactDraftRequest = {},
  authToken?: string,
): Promise<AgriDisasterEventDetail> {
  const manualSections = encodeManualSections(request.manualSections)
  const body: Record<string, unknown> = {
    ...(request.forecastScanId === undefined ? {} : { forecast_scan_id: request.forecastScanId }),
    ...(manualSections === undefined ? {} : { manual_sections: manualSections }),
  }
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/disaster-events/${encodeURIComponent(eventId)}/draft-impact`,
    'POST',
    timeoutMs,
    envelopeSchema(disasterEventDetailSchema),
    body,
    authToken,
  )
  return mapDisasterEventDetail(env.data)
}

/**
 * Submit a completed Template B disaster impact draft into the service products review workflow (never auto-published).
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param eventId - Target disaster event identifier.
 * @param request - Optional product title, target audience, and idempotency key.
 * @param authToken - Optional Bearer access token.
 * @returns Updated disaster event detail and created draft service product metadata.
 */
export async function submitAgriDisasterEventProduct(
  baseUrl: string,
  timeoutMs: number,
  eventId: string,
  request: AgriDisasterSubmitProductRequest = {},
  authToken?: string,
): Promise<AgriDisasterSubmitProductResult> {
  const body: Record<string, unknown> = {
    ...(request.title === undefined ? {} : { title: request.title }),
    ...(request.audience === undefined ? {} : { audience: request.audience }),
    ...(request.idempotencyKey === undefined ? {} : { idempotency_key: request.idempotencyKey }),
  }
  const env = await requestMethodJson(
    baseUrl,
    `/api/v1/disaster-events/${encodeURIComponent(eventId)}/submit-product`,
    'POST',
    timeoutMs,
    envelopeSchema(disasterSubmitProductResultSchema),
    body,
    authToken,
  )
  return {
    event: mapDisasterEventDetail(env.data.event),
    product: {
      productId: env.data.product.product_id,
      title: env.data.product.title,
      status: env.data.product.status,
      templateId: env.data.product.template_id,
      ...(env.data.product.product_type === undefined ? {} : { productType: env.data.product.product_type }),
      ...(env.data.product.audience === undefined ? {} : { audience: env.data.product.audience }),
    },
  }
}
