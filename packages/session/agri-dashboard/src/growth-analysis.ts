/** On-demand growth weather tracks and daily flowering evidence. */
import type { AgriPlotId, AgriStationId, GrowthLine, GrowthWeather } from './types.ts'

/** Separate archived/observed station data from station and plot forecasts. */
export type WeatherSeriesSource = 'station_daily_archive' | 'station_hourly_obs' | 'station_forecast' | 'plot_grid_forecast'

/** Interval evidence supplied by the calendar provider, never inferred from its color. */
export type GrowthIntervalSource = 'field_observed' | 'manual_verified' | 'onset_confirmed'
  | 'calendar_estimated' | 'annual_plan_reference' | 'missing'

/** A date range and the monitor revision used to request evidence. */
export interface GrowthAnalysisRange {
  readonly year: number
  readonly start_day: string
  readonly end_day: string
  readonly as_of_day: string
  readonly revision: number
}

/** Exactly one target is selected; a plot retains its own forecast target. */
export type GrowthWeatherSeriesQuery = GrowthAnalysisRange & (
  | { readonly target_type: 'station'; readonly target_id: AgriStationId }
  | { readonly target_type: 'plot'; readonly target_id: AgriPlotId }
)

/** An explicit plot scope evaluated at a fixed forecast baseline. */
export interface GrowthFloweringQuery {
  readonly year: number
  readonly as_of_day: string
  readonly revision: number
  readonly plot_ids: readonly AgriPlotId[]
}

/** Daily values retain nulls and name incomplete elements, including partial hourly days. */
export interface GrowthWeatherSeriesPoint {
  readonly day: string
  readonly tmean: number | null
  readonly tmax: number | null
  readonly tmin: number | null
  readonly precipitation: number | null
  readonly wind_max: number | null
  readonly humidity_min: number | null
  readonly soil_moisture_min: number | null
  readonly soil_moisture_max: number | null
  /** January-to-date sum of daily means at least 10°C; null after an archive gap. */
  readonly active_accumulated_temp_10c: number | null
  readonly missing_elements: readonly string[]
  /** Per-element forecast issue; a track may contain elements from different runs. */
  readonly element_issued_at: Readonly<Record<string, string>>
}

/** One separately identified actual or forecast track. */
export interface GrowthWeatherTrack {
  readonly source: WeatherSeriesSource
  readonly source_id: AgriStationId | AgriPlotId
  readonly issued_at: string | null
  readonly points: readonly GrowthWeatherSeriesPoint[]
}

/** Summaries evaluated at as_of_day; consumers must not label them as another production day. */
export interface GrowthWeatherDetails {
  readonly female: GrowthLine
  readonly male: GrowthLine
  readonly weather_source: string
  readonly flower_weather?: { start: string; end: string; actual: GrowthWeather | null; forecast: GrowthWeather | null } | undefined
}

/** Independent tracks plus their coverage and revision, loaded outside daily playback. */
export interface GrowthWeatherSeriesResult {
  readonly year: number
  readonly start_day: string
  readonly end_day: string
  readonly as_of_day: string
  readonly version: string
  readonly target_type: 'station' | 'plot'
  readonly target_id: AgriStationId | AgriPlotId
  readonly station_id: AgriStationId | null
  readonly station_name: string | null
  readonly coverage_plot_ids: readonly AgriPlotId[]
  readonly forecast_scope: 'plot_grid' | 'station' | 'none'
  readonly is_mock: boolean
  readonly available_elements: readonly string[]
  readonly missing_elements: readonly string[]
  readonly archive_unavailable_elements: readonly string[]
  readonly series: readonly GrowthWeatherTrack[]
  readonly plot_details: Readonly<Record<AgriPlotId, GrowthWeatherDetails>>
}

/** Measured value, configured limit, and the exact source used for one check. */
export interface FloweringWeatherCheck {
  readonly key: string
  readonly label: string
  readonly value: number
  readonly limit: number
  readonly unit: string
  readonly operator: string
  readonly triggered: boolean
  readonly source: WeatherSeriesSource | null
  readonly source_id: AgriStationId | AgriPlotId | null
  readonly issued_at: string | null
}

/** Risk may coexist with missing elements; watch/clear require all configured checks. */
export interface FloweringDailyCheck {
  readonly day: string
  readonly source: WeatherSeriesSource | null
  readonly sources: readonly WeatherSeriesSource[]
  readonly state: GrowthWeather['state']
  readonly triggers: readonly FloweringWeatherCheck[]
  readonly checks: readonly FloweringWeatherCheck[]
  readonly missing_fields: readonly string[]
}

/** Counts partition overlap into risk, complete non-risk, and unknown days; watch is a subset of clear_days. */
export interface FloweringPlotAnalysis {
  readonly plot_id: AgriPlotId
  readonly station_id: AgriStationId | null
  readonly forecast_scope: 'plot_grid' | 'station' | 'none'
  readonly overlap_start: string | null
  readonly overlap_end: string | null
  readonly overlap_days: number
  readonly risk_days: number
  readonly clear_days: number
  readonly watch_days: number
  readonly missing_days: number
  readonly risk_level: 'high' | 'watch' | 'clear' | null
  readonly pollination_outcome: 'pending_field_verification'
  readonly window_complete: boolean
  readonly daily: readonly FloweringDailyCheck[]
}

/** Scoped, revision-labeled flowering evidence at a fixed forecast baseline. */
export interface GrowthFloweringResult {
  readonly year: number
  readonly as_of_day: string
  readonly version: string
  readonly items_by_id: Readonly<Record<AgriPlotId, FloweringPlotAnalysis>>
}

/** Four explicit stage weather watch states without asserting growth suitability. */
export type StageWeatherWatchStatus = 'adverse' | 'clear' | 'insufficient_data' | 'not_applicable'

/** Query for batch read-only stage weather watch evaluation. */
export interface StageWeatherWatchQuery {
  readonly day: string
  readonly window_hours?: number | undefined
  readonly revision?: number | undefined
  readonly plot_id?: AgriPlotId | undefined
}

/** Triggered rule evidence inside a stage weather watch result. */
export interface StageWeatherWatchTrigger {
  readonly rule_id: string
  readonly rule_version: string
  readonly rule_name: string
  readonly hazard: string
  readonly hazard_label: string
  readonly risk_level: string
  readonly parameter_status: string
  readonly matched_start: string | null
  readonly matched_end: string | null
  readonly matched_hours: number
  readonly matched_days: number
  readonly peak_value: number | null
  readonly peak_time: string | null
  readonly detail: string
}

/** One rule evaluation check summary for traceability. */
export interface StageWeatherWatchCheck {
  readonly rule_id: string
  readonly rule_version: string
  readonly rule_name: string
  readonly hazard_label: string
  readonly status: string
  readonly detail: string
}

/** Version metadata for an applicable stage rule. */
export interface StageWeatherWatchRuleVersion {
  readonly rule_id: string
  readonly version: string
  readonly rule_name: string
  readonly hazard: string
  readonly hazard_label: string
  readonly parameter_status: string
}

/** Stage weather watch result for one parent line. */
export interface StageWeatherWatchLine {
  readonly role: 'female' | 'male'
  readonly stage_code: string | null
  readonly stage_name: string | null
  readonly stage_source_label: string | null
  readonly window_hours: number
  readonly focus_items: readonly string[]
  readonly status: StageWeatherWatchStatus
  readonly status_summary: string
  readonly triggered_rules: readonly StageWeatherWatchTrigger[]
  readonly rule_checks: readonly StageWeatherWatchCheck[]
  readonly available_basis: readonly string[]
  readonly missing_reasons: readonly string[]
  readonly forecast_source: 'plot_grid_forecast' | 'station_forecast' | 'none'
  readonly issued_at: string | null
  readonly valid_start: string | null
  readonly valid_end: string | null
  readonly rule_versions: readonly StageWeatherWatchRuleVersion[]
  readonly parameter_status: string
}

/** Deduplicated plot-level and per-parent stage weather watch result. */
export interface StageWeatherWatchPlot {
  readonly plot_id: string
  readonly station_id: AgriStationId | null
  readonly plot_status: StageWeatherWatchStatus
  readonly female: StageWeatherWatchLine
  readonly male: StageWeatherWatchLine
}

/** Batch stage weather watch response shared across growth monitoring views. */
export interface StageWeatherWatchResult {
  readonly day: string
  readonly window_hours: number
  readonly version: string
  readonly is_mock: boolean
  readonly items_by_id: Readonly<Record<string, StageWeatherWatchPlot>>
}
