/**
 * Host-side HTTP client for direct deterministic queries against the
 * agricultural weather FastAPI service (bypassing the LLM loop).
 *
 * @module @deepseek-ai/dsh-agri-dashboard/service-client
 */
import { randomUUID } from 'node:crypto'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { z } from 'zod'
import type {
  AgriArchiveExcelExportResult,
  AgriArchiveExcelImportResult,
  AgriAuthLoginResult,
  AgriAuthUser,
  AgriCatalogData,
  AgriComparisonQueryResult,
  AgriDataFreshness,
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
  AgriRiskAssessmentResult,
  AgriRiskEvaluationResult,
  AgriRiskRuleCreateRequest,
  AgriRiskRuleItem,
  AgriRiskRulePatch,
  AgriRiskType,
  AgriRuleReplayResult,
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
  method: 'GET' | 'POST' | 'PATCH',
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
  const forecastPath = useUnified
    ? `/api/v1/weather/forecasts?plot_id=${id}&hours=${clampedHours}&source_preference=${sourcePreference}`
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
 * Fetch active official meteorological disaster warning signals.
 * @param baseUrl - Agricultural service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param areaCode - Optional administrative area code filter.
 * @returns Active official warnings and trace metadata.
 */
export async function fetchAgriWeatherWarnings(
  baseUrl: string,
  timeoutMs: number,
  areaCode?: string,
): Promise<AgriWarningsResult> {
  const query = areaCode !== undefined && areaCode.trim() !== ''
    ? `?${new URLSearchParams({ area_code: areaCode.trim() }).toString()}`
    : ''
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

/** List service products across the 6-state review/publish lifecycle. */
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

/** Fetch one service product with its current version, diff, citations, and audit logs. */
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

/** Save human edits on a draft or returned product with optimistic locking. */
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

/** Execute a human-only 6-state lifecycle transition with lock version and SHA-256 verification. */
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

/** Export a product as Word (.docx) or PDF (.pdf) through the DSH Host proxy. */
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
    land_status: z.string().nullable().optional(),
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

/** Download seed-corn archive Excel template or current archive export via Host proxy. */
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

/** Upload a base64-encoded .xlsx workbook for validated batch import. */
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

const ruleItemSchema = z.object({
  rule_id: z.string(),
  version: z.string(),
  rule_name: z.string(),
  hazard: z.string(),
  hazard_label: z.string(),
  risk_level: z.string(),
  enabled: z.boolean(),
  parameter_status: z.string(),
  applicable_stages: z.array(z.string()),
  conditions: z.record(z.string(), z.json()),
  priority: z.number().optional(),
  recommendation_codes: z.array(z.string()).optional(),
  threshold_source: z.record(z.string(), z.json()).optional(),
  review_status: z.string().optional(),
  updated_at: z.string().nullable().optional(),
}).passthrough()

const ruleListSchema = z.object({
  rules: z.array(ruleItemSchema),
}).passthrough()

function mapRiskRule(r: z.infer<typeof ruleItemSchema>): AgriRiskRuleItem {
  return {
    ruleId: r.rule_id,
    version: r.version,
    ruleName: r.rule_name,
    hazard: r.hazard,
    hazardLabel: r.hazard_label,
    riskLevel: r.risk_level,
    enabled: r.enabled,
    parameterStatus: r.parameter_status,
    applicableStages: r.applicable_stages,
    conditions: r.conditions,
    ...(r.priority === undefined ? {} : { priority: r.priority }),
    ...(r.recommendation_codes === undefined ? {} : { recommendationCodes: r.recommendation_codes }),
    ...(r.threshold_source === undefined ? {} : { thresholdSource: r.threshold_source }),
    ...(r.review_status === undefined ? {} : { reviewStatus: r.review_status }),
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
  if (payload.cropType !== undefined) body.crop_type = payload.cropType
  if (payload.applicableStages !== undefined) body.applicable_stages = [...payload.applicableStages]
  if (payload.riskLevel !== undefined) body.risk_level = payload.riskLevel
  if (payload.recommendationCodes !== undefined) body.recommendation_codes = [...payload.recommendationCodes]
  if (payload.priority !== undefined) body.priority = payload.priority
  if (payload.parameterStatus !== undefined) body.parameter_status = payload.parameterStatus
  if (payload.thresholdSource !== undefined) body.threshold_source = { ...payload.thresholdSource }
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

/** Toggle a rule's enabled flag without code changes. */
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
