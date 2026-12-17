/**
 * Weather monitoring, climate comparison, and plot forecast
 * workspace extracted under `workbench/weather/`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  IconDataOutlineRegular,
  IconDownloadOutlineRegular,
  IconPanelLeftOutlineRegular,
  IconRefreshOutlineRegular,
  IconWarningTriangleOutlineRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type {
  AgriCatalogData,
  AgriClimateAvailability,
  AgriClimateQuery,
  AgriClimateResult,
  AgriForecastQueryResult,
  AgriForecastSourcePreference,
  AgriGrowthTopicResult,
  AgriObservationQueryResult,
  AgriPlotSummary,
  AgriRiskEvaluationResult,
  AgriHazardType,
  AgriRiskRuleItem,
  AgriStationSummary,
  AgriWarningsResult,
  AgriWeatherWarning,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { ChartThreshold, MetricKey, SceneStore } from '../../scene-store.ts'
import type { ActivePageFocus } from '../../workbench-bridge.ts'
import { analysisPrompt } from '../../contract/analysis.ts'
import { formatLocalHour } from '../../contract/format.ts'
import {
  ForecastTimeseriesChart,
  ObservationChart,
  type ForecastRow,
  type MetricLabels,
} from '../../weather/charts.tsx'
import { formatMetricValue, METRIC_UNITS, normalizeMetricDisplayValue } from '../../weather/demo-presentation.ts'
import { MapBottomSheet } from '../../MapBottomSheet.tsx'
import { WorkbenchMap } from './WorkbenchMap.tsx'
import { formatHazardLabel, WeatherMonitorSidebar } from './WeatherMonitorSidebar.tsx'
import type { AgriMapServices } from '../../AgriMap.tsx'
import { buildCsv, triggerCsvDownload } from './csv-export.ts'
import { gridSeriesToForecastRows } from './grid-series.ts'
import { ClimateComparison, ClimateFilterControls, useClimateAvailability, useClimateFilters } from './ClimateComparison.tsx'
import { resolveClimateRange } from './climate-periods.ts'
import css from './WeatherWorkbenchView.module.css'

/** Active weather sub-mode rendered by WeatherWorkbenchView. */
export type WeatherWorkbenchMode = 'observations' | 'forecast' | 'comparison'

const WEATHER_MODES: readonly WeatherWorkbenchMode[] = ['observations', 'forecast', 'comparison']

/** Props for the unified weather monitoring and forecast view. */
export interface WeatherWorkbenchViewProps extends Pick<AgriMapServices, 'listForecastGrids' | 'fetchGridOverlay' | 'fetchGridSlice' | 'fetchGridPointSeries'> {
  readonly t: TranslateNS<'scene'>
  readonly controller?: SceneStore | undefined
  readonly sendPrompt?: ((text: string) => Promise<void>) | undefined
  readonly mode: WeatherWorkbenchMode
  readonly targetStationId?: string | undefined
  readonly targetStartDate?: string | undefined
  readonly targetEndDate?: string | undefined
  readonly targetQueryRevision?: number | undefined
  readonly targetPlotId?: string | undefined
  readonly targetPlotRevision?: number | undefined
  readonly onModeChange: (mode: WeatherWorkbenchMode) => void
  readonly fetchCatalog: () => Promise<AgriCatalogData>
  readonly fetchStationObservations: (
    stationId: string,
    windowHours?: number,
    startTime?: string,
    endTime?: string,
  ) => Promise<AgriObservationQueryResult>
  readonly fetchPlotForecast: (
    plotId: string,
    hours?: number,
    sourcePreference?: AgriForecastSourcePreference,
  ) => Promise<AgriForecastQueryResult>
  readonly evaluateRisk?: ((plotId: string, hours?: number, hazards?: readonly AgriHazardType[]) => Promise<AgriRiskEvaluationResult>) | undefined
  readonly listRiskRules?: (() => Promise<AgriRiskRuleItem[]>) | undefined
  readonly fetchGrowthTopic?: (() => Promise<AgriGrowthTopicResult>) | undefined
  readonly fetchClimateAvailability?: ((stationId: string) => Promise<AgriClimateAvailability>) | undefined
  readonly fetchClimateComparison?: ((query: AgriClimateQuery) => Promise<AgriClimateResult>) | undefined
  readonly fetchWeatherWarnings?: ((areaCode?: string) => Promise<AgriWarningsResult>) | undefined
  readonly updatePlotStationRelation?: ((
    plotId: string,
    primaryStationId: string,
    status?: 'confirmed' | 'pending',
  ) => Promise<AgriPlotSummary>) | undefined
  readonly reportFocus?: ((focus: ActivePageFocus | null) => void) | undefined
  readonly onCatalogChange?: ((catalog: AgriCatalogData | null) => void) | undefined
}

const METRICS: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']

const FORECAST_WINDOWS: readonly (24 | 48 | 72 | 168 | 240)[] = [24, 48, 72, 168, 240]
const OBSERVATION_WINDOWS: readonly (24 | 168)[] = [24, 168]
const MONITOR_NARROW_BREAKPOINT = '(max-width: 959px)'

function readInitialMonitorOpen(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return !window.matchMedia(MONITOR_NARROW_BREAKPOINT).matches
}

type WeatherQueryData =
  | { readonly kind: 'observations'; readonly data: AgriObservationQueryResult }
  | { readonly kind: 'forecast'; readonly data: AgriForecastQueryResult }
  | {
    readonly kind: 'stationForecast'
    readonly data: {
      readonly stationId: string
      readonly issueTime: string
      readonly rows: readonly ForecastRow[]
    }
  }

type WarningSeverityTier = 'red' | 'orange' | 'yellow' | 'blue' | 'other'

function normalizeSeverity(severity: string): WarningSeverityTier {
  const normalized = severity.trim().toLowerCase()
  if (normalized === 'red' || normalized.includes('红')) return 'red'
  if (normalized === 'orange' || normalized.includes('橙')) return 'orange'
  if (normalized === 'yellow' || normalized.includes('黄')) return 'yellow'
  if (normalized === 'blue' || normalized.includes('蓝')) return 'blue'
  return 'other'
}

function warningSeverityClass(severity: string): string {
  const tier = normalizeSeverity(severity)
  if (tier === 'red') return css.severityRed ?? ''
  if (tier === 'orange') return css.severityOrange ?? ''
  if (tier === 'yellow') return css.severityYellow ?? ''
  if (tier === 'blue') return css.severityBlue ?? ''
  return css.badgeNeutral ?? ''
}

function warningSeverityLabel(t: TranslateNS<'scene'>, severity: string): string {
  const tier = normalizeSeverity(severity)
  if (tier === 'red') return t('workbench.warningSeverityRed')
  if (tier === 'orange') return t('workbench.warningSeverityOrange')
  if (tier === 'yellow') return t('workbench.warningSeverityYellow')
  if (tier === 'blue') return t('workbench.warningSeverityBlue')
  return severity
}

function severityRank(severity: string): number {
  const tier = normalizeSeverity(severity)
  if (tier === 'red') return 4
  if (tier === 'orange') return 3
  if (tier === 'yellow') return 2
  if (tier === 'blue') return 1
  return 0
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  return iso.slice(0, 16)
}

function toOffsetIso(localValue: string): string {
  const trimmed = localValue.trim()
  if (trimmed.length === 16) return `${trimmed}:00+08:00`
  return trimmed
}

function metricKeyForRuleField(field: string): MetricKey | null {
  if (field === 'temperature_c' || field === 'temperature_max_c' || field === 'temperature_min_c') return 'temperature'
  if (field === 'relative_humidity_pct') return 'humidity'
  if (field === 'wind_speed_ms') return 'windSpeed'
  if (field === 'precipitation_mm') return 'precipitation'
  if (field === 'soil_moisture_pct') return 'soilMoisture'
  return null
}

/**
 * Reference threshold lines for the forecast chart: every enabled single-condition
 * rule whose applicable stages cover the plot's current growth stage.
 * @param rules - Risk rules loaded from the rule service, enabled and disabled.
 * @param stageCode - Current growth stage code of the selected plot, or null when unknown.
 * @returns Deduplicated chart thresholds; compound-DSL and non-numeric rules are skipped.
 */
export function forecastRuleThresholds(
  rules: readonly AgriRiskRuleItem[],
  stageCode: string | null,
): ChartThreshold[] {
  const out: ChartThreshold[] = []
  const seen = new Set<string>()
  for (const rule of rules) {
    if (!rule.enabled) continue
    if (rule.applicableStages.length > 0 && (stageCode === null || !rule.applicableStages.includes(stageCode))) continue
    const conditions = rule.conditions
    const type = conditions.type
    if (
      (type === 'consecutive_hours' || type === 'window_max' || type === 'window_min' || type === 'window_mean')
      && typeof conditions.field === 'string'
      && typeof conditions.value === 'number'
      && Number.isFinite(conditions.value)
    ) {
      const metric = metricKeyForRuleField(conditions.field)
      if (metric === null) continue
      const operator: '<' | '≥' = conditions.operator === '<' || conditions.operator === '<=' ? '<' : '≥'
      const level: 'warning' | 'danger' = rule.riskLevel === 'high' ? 'danger' : 'warning'
      const dedupeKey = `${metric}|${operator}|${conditions.value}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      out.push({ metric, value: conditions.value, operator, level })
    }
  }
  return out
}

/**
 * Render the weather observation, comparison, and forecast workspace.
 * @param props - Weather query callbacks, active sub-mode, and locale helper.
 * @returns The weather workbench content area.
 */
export function WeatherWorkbenchView({
  t,
  controller,
  sendPrompt,
  mode,
  targetStationId,
  targetStartDate,
  targetEndDate,
  targetQueryRevision,
  targetPlotId,
  targetPlotRevision,
  onModeChange,
  fetchCatalog,
  fetchStationObservations,
  fetchPlotForecast,
  listRiskRules,
  fetchGrowthTopic,
  fetchClimateAvailability,
  fetchClimateComparison,
  fetchWeatherWarnings,
  updatePlotStationRelation,
  reportFocus,
  onCatalogChange,
  listForecastGrids,
  fetchGridOverlay,
  fetchGridSlice,
  fetchGridPointSeries,
}: WeatherWorkbenchViewProps): ReactNode {
  const [catalog, setCatalog] = useState<AgriCatalogData | null>(null)
  const [warnings, setWarnings] = useState<readonly AgriWeatherWarning[]>([])
  const [stageNameByPlot, setStageNameByPlot] = useState<ReadonlyMap<string, string | null> | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)

  const [selectedStationId, setSelectedStationId] = useState<string | null>(null)
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<'station' | 'plot' | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [monitorOpen, setMonitorOpen] = useState<boolean>(() => readInitialMonitorOpen())
  const toggleMonitorSidebar = useCallback((): void => {
    setMonitorOpen(current => !current)
  }, [])
  const closeMonitorSidebar = useCallback((): void => {
    setMonitorOpen(false)
  }, [])
  const openWorkbenchSheet = useCallback(() => {
    if (controller !== undefined && controller.state.getSnapshot().activePanel !== null) {
      controller.closePanel()
    }
    setSheetOpen(true)
  }, [controller])
  useEffect(() => {
    if (controller === undefined) return
    const keyOf = (): string | null => {
      const snap = controller.state.getSnapshot()
      if (snap.activePanel === null) return null
      return `${snap.activePanel}:${snap.activeChart?.datasetRef ?? ''}:${snap.activeReport?.datasetRef ?? ''}`
    }
    let lastKey = keyOf()
    return controller.state.subscribe(() => {
      const next = keyOf()
      if (next !== null && next !== lastKey) {
        setSheetOpen(false)
      }
      lastKey = next
    })
  }, [controller])
  useEffect(() => {
    if (targetPlotId !== undefined) {
      setSelectedPlotId(targetPlotId)
      setFocusTarget('plot')
      openWorkbenchSheet()
    }
  }, [openWorkbenchSheet, targetPlotId, targetPlotRevision])
  const closeWorkbenchSheet = useCallback(() => { setSheetOpen(false) }, [])

  const climateFilters = useClimateFilters()
  const { setPeriod, setFrom, setTo } = climateFilters
  useEffect(() => {
    if (targetStationId === undefined) return
    setSelectedStationId(targetStationId)
    setFocusTarget('station')
    openWorkbenchSheet()
  }, [targetStationId, targetQueryRevision, openWorkbenchSheet])
  useEffect(() => {
    if (targetStartDate === undefined && targetEndDate === undefined) return
    setPeriod('custom')
    setFrom(targetStartDate ?? '')
    setTo(targetEndDate ?? '')
  }, [targetStartDate, targetEndDate, targetQueryRevision, setPeriod, setFrom, setTo])
  const [climateCsvExport, setClimateCsvExport] = useState<(() => void) | null>(null)
  const handleClimateCsvExporterChange = useCallback((exporter: (() => void) | null) => {
    setClimateCsvExport(() => exporter)
  }, [])
  const [obsMetric, setObsMetric] = useState<MetricKey>('temperature')
  const [obsMetrics, setObsMetrics] = useState<readonly MetricKey[]>(['temperature'])
  const [forecastMetrics, setForecastMetrics] = useState<readonly MetricKey[]>(['temperature', 'precipitation'])
  const [obsWindowHours, setObsWindowHours] = useState<24 | 168>(24)
  const [obsCustomActive, setObsCustomActive] = useState(false)
  const [customStartInput, setCustomStartInput] = useState('')
  const [customEndInput, setCustomEndInput] = useState('')
  const [appliedCustomRange, setAppliedCustomRange] = useState<{ readonly start: string; readonly end: string } | null>(null)
  const [forecastHours, setForecastHours] = useState<24 | 48 | 72 | 168 | 240>(72)
  const [forecastSource, setForecastSource] = useState<AgriForecastSourcePreference>('grid_forecast')
  const [confirmingPlotId, setConfirmingPlotId] = useState<string | null>(null)

  const stations = catalog?.stations ?? []
  const plots = catalog?.plots ?? []
  const selectedStation = stations.find(item => item.stationId === selectedStationId)
  const selectedPlot = plots.find(item => item.plotId === selectedPlotId)
  const stationLongitude = selectedStation?.longitude
  const stationLatitude = selectedStation?.latitude
  const catalogReady = catalog !== null
  const isStationForecast = mode === 'forecast' && focusTarget === 'station' && fetchGridPointSeries !== undefined
  const queryKey = useMemo(() => {
    if (mode === 'observations') return JSON.stringify([mode, selectedStationId, obsWindowHours, obsCustomActive ? appliedCustomRange : null])
    if (isStationForecast) return JSON.stringify([mode, 'station', selectedStationId, stationLongitude, stationLatitude, forecastHours])
    return JSON.stringify([mode, 'plot', selectedPlotId, forecastHours, forecastSource])
  }, [
    mode, selectedStationId, obsWindowHours, obsCustomActive, appliedCustomRange,
    isStationForecast, stationLongitude, stationLatitude, forecastHours, selectedPlotId, forecastSource,
  ])
  const [queryState, setQueryState] = useState<{
    readonly key: string
    readonly loading: boolean
    readonly error: string | null
    readonly result: WeatherQueryData | null
  } | null>(null)
  const queryView = queryState?.key === queryKey ? queryState : null
  const obsResult = queryView?.result?.kind === 'observations' ? queryView.result.data : null
  const forecastResult = queryView?.result?.kind === 'forecast' ? queryView.result.data : null
  const stationForecastResult = queryView?.result?.kind === 'stationForecast' ? queryView.result.data : null
  const queryLoading = catalogReady && mode !== 'comparison' && (queryView === null || queryView.loading)
  const [relationError, setRelationError] = useState<string | null>(null)
  const queryError = queryView?.error ?? relationError
  const [sixRules, setSixRules] = useState<readonly AgriRiskRuleItem[]>([])
  const [warningStatus, setWarningStatus] = useState<{
    readonly loading: boolean
    readonly failed: boolean
    readonly updatedAt: string | null
  }>({ loading: fetchWeatherWarnings !== undefined, failed: false, updatedAt: null })
  const [warningsRefresh, setWarningsRefresh] = useState(0)
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [activeTimelineIso, setActiveTimelineIso] = useState<string | null>(null)
  const [analysisState, setAnalysisState] = useState<'idle' | 'pending' | 'failed'>('idle')
  const [warningAiPendingId, setWarningAiPendingId] = useState<string | null>(null)
  const [warningAiFailed, setWarningAiFailed] = useState(false)

  const climateStation = focusTarget === 'plot'
    ? stations.find(station => station.stationId === selectedPlot?.primaryStationId)
    : selectedStation
  const climateAvailability = useClimateAvailability(
    mode === 'comparison' ? climateStation?.stationId ?? null : null,
    fetchClimateAvailability,
    refreshNonce,
  )
  const climateReferenceDate = climateAvailability.kind === 'ready' ? climateAvailability.data.end ?? '' : ''
  const climateRange = useMemo(
    () => resolveClimateRange(climateFilters.period, climateFilters.from, climateFilters.to, climateReferenceDate),
    [climateFilters.period, climateFilters.from, climateFilters.to, climateReferenceDate],
  )

  useEffect(() => {
    if (reportFocus === undefined) return
    const selectedPlot = selectedPlotId === null
      ? undefined
      : catalog?.plots.find(item => item.plotId === selectedPlotId)
    const selectedStation = selectedStationId === null
      ? undefined
      : catalog?.stations.find(item => item.stationId === selectedStationId)
    const comparisonStation = focusTarget === 'plot'
      ? catalog?.stations.find(item => item.stationId === selectedPlot?.primaryStationId)
      : selectedStation
    const activeTarget = mode === 'comparison'
      ? comparisonStation === undefined
        ? undefined
        : {
          kind: 'station' as const,
          id: comparisonStation.stationId,
          label: comparisonStation.stationName,
          ...(climateRange.start !== '' && climateRange.end !== ''
            ? { timeWindow: { startTime: climateRange.start, endTime: climateRange.end } }
            : {}),
        }
      : focusTarget === 'plot' && selectedPlot !== undefined
        ? {
          kind: 'plot' as const,
          id: selectedPlot.plotId,
          label: selectedPlot.plotName,
          ...(mode === 'forecast' && forecastResult?.forecastRunId !== undefined ? { dataBatch: { forecastRunId: forecastResult.forecastRunId } } : {}),
          ...(mode === 'forecast' && forecastResult !== null ? { timeWindow: { startTime: forecastResult.validFrom, endTime: forecastResult.validTo } } : {}),
        }
        : selectedStation !== undefined
          ? {
            kind: 'station' as const,
            id: selectedStation.stationId,
            label: selectedStation.stationName,
            ...(mode === 'observations' && obsResult?.startTime && obsResult.endTime ? { timeWindow: { startTime: obsResult.startTime, endTime: obsResult.endTime } } : {}),
          }
          : selectedPlot !== undefined
            ? {
              kind: 'plot' as const,
              id: selectedPlot.plotId,
              label: selectedPlot.plotName,
            }
            : undefined
    reportFocus({
      module: 'weather',
      subTab: mode,
      dirty: false,
      ...(activeTarget === undefined ? {} : { target: activeTarget }),
    })
  }, [catalog, climateRange.end, climateRange.start, focusTarget, forecastResult, mode, obsResult, reportFocus, selectedPlotId, selectedStationId])

  const catalogSeqRef = useRef(0)
  const querySeqRef = useRef(0)

  const loadCatalog = useCallback(async (): Promise<void> => {
    const seq = ++catalogSeqRef.current
    setCatalogLoading(true)
    setCatalogError(null)
    try {
      const data = await fetchCatalog()
      if (catalogSeqRef.current !== seq) return
      setCatalog(data)
      onCatalogChange?.(data)
      const online = data.stations.filter(station => station.latest !== null)
      setSelectedStationId((current) => {
        if (data.stations.some(station => station.stationId === current)) return current
        return online[0]?.stationId ?? data.stations[0]?.stationId ?? null
      })
      setSelectedPlotId((current) => {
        if (data.plots.some(plot => plot.plotId === current)) return current
        return data.plots[0]?.plotId ?? null
      })
      if (fetchGrowthTopic !== undefined) {
        void fetchGrowthTopic().then(
          (result) => {
            if (catalogSeqRef.current !== seq) return
            setStageNameByPlot(new Map(result.items.map((item) => {
              const name = item.currentStage?.stage_name
              return [item.plotId, typeof name === 'string' && name !== '' ? name : null]
            })))
          },
          () => {
            if (catalogSeqRef.current === seq) setStageNameByPlot(null)
          },
        )
      }
    } catch (error: unknown) {
      if (catalogSeqRef.current !== seq) return
      setCatalogError(error instanceof Error && error.message !== '' ? error.message : t('workbench.loadFailed'))
    } finally {
      if (catalogSeqRef.current === seq) setCatalogLoading(false)
    }
  }, [fetchCatalog, fetchGrowthTopic, onCatalogChange, t])

  useEffect(() => {
    void loadCatalog()
    return () => { catalogSeqRef.current++ }
  }, [loadCatalog, refreshNonce])

  useEffect(() => {
    if (fetchWeatherWarnings === undefined) return
    let active = true
    setWarningStatus(current => ({ ...current, loading: true, failed: false }))
    void fetchWeatherWarnings().then(
      (result) => {
        if (!active) return
        setWarnings(result.warnings)
        setWarningStatus({ loading: false, failed: false, updatedAt: new Date().toISOString() })
      },
      () => {
        if (active) setWarningStatus(current => ({ ...current, loading: false, failed: true }))
      },
    )
    return () => { active = false }
  }, [fetchWeatherWarnings, refreshNonce, warningsRefresh])

  useEffect(() => {
    if (!catalogReady || mode === 'comparison') return
    const seq = ++querySeqRef.current
    setQueryState(current => ({
      key: queryKey,
      loading: true,
      error: null,
      result: current?.key === queryKey ? current.result : null,
    }))
    const run = async (): Promise<WeatherQueryData | null> => {
      if (mode === 'observations') {
        if (selectedStationId === null) return null
        const range = obsCustomActive ? appliedCustomRange : null
        const data = range === null
          ? await fetchStationObservations(selectedStationId, obsWindowHours)
          : await fetchStationObservations(selectedStationId, obsWindowHours, range.start, range.end)
        return { kind: 'observations', data }
      }
      if (isStationForecast) {
        if (selectedStationId === null || stationLongitude === undefined || stationLatitude === undefined) return null
        const series = await fetchGridPointSeries(stationLongitude, stationLatitude)
        return { kind: 'stationForecast', data: {
          stationId: selectedStationId,
          issueTime: series.issueTime,
          rows: gridSeriesToForecastRows(series, forecastHours),
        } }
      }
      if (selectedPlotId === null) return null
      if (listRiskRules !== undefined) void listRiskRules().then(
        (rules) => { if (querySeqRef.current === seq) setSixRules(rules) },
        () => { if (querySeqRef.current === seq) setSixRules([]) },
      )
      return { kind: 'forecast', data: await fetchPlotForecast(selectedPlotId, forecastHours, forecastSource) }
    }
    void run().then(
      (result) => {
        if (querySeqRef.current !== seq) return
        setQueryState({ key: queryKey, loading: false, error: null, result })
      },
      (error: unknown) => {
        if (querySeqRef.current !== seq) return
        setQueryState(current => ({
          key: queryKey,
          loading: false,
          error: error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'),
          result: current?.key === queryKey ? current.result : null,
        }))
      },
    )
    return () => { querySeqRef.current++ }
  }, [
    appliedCustomRange, catalogReady, fetchGridPointSeries, fetchPlotForecast,
    fetchStationObservations, forecastHours, forecastSource, isStationForecast,
    listRiskRules, mode, obsCustomActive, obsWindowHours, queryKey, refreshNonce,
    selectedPlotId, selectedStationId, stationLatitude, stationLongitude, t,
  ])

  const labels: MetricLabels = useMemo(() => ({
    temperature: t('metric.temperature'),
    humidity: t('metric.humidity'),
    windSpeed: t('metric.windSpeed'),
    precipitation: t('metric.precipitation'),
    soilMoisture: t('metric.soilMoisture'),
  }), [t])

  const toggleObsMetric = (metric: MetricKey): void => {
    if (obsMetrics.includes(metric)) {
      if (obsMetrics.length <= 1) return
      const next = obsMetrics.filter(item => item !== metric)
      setObsMetrics(next)
      if (obsMetric === metric && next[0] !== undefined) setObsMetric(next[0])
      return
    }
    setObsMetrics([...obsMetrics, metric])
    setObsMetric(metric)
  }

  const toggleForecastMetric = (metric: MetricKey): void => {
    setForecastMetrics((current) => {
      if (current.includes(metric)) {
        return current.length > 1 ? current.filter(item => item !== metric) : current
      }
      return [...current, metric]
    })
  }

  const canExportCsv =
    (mode === 'observations' && obsResult !== null && obsResult.rows.length > 0)
    || (mode === 'comparison' && climateCsvExport !== null)
    || (isStationForecast && stationForecastResult !== null && stationForecastResult.rows.length > 0)
    || (mode === 'forecast' && !isStationForecast && forecastResult !== null && forecastResult.rows.length > 0)

  const handleExportCsv = (): void => {
    if (mode === 'comparison' && climateCsvExport !== null) {
      climateCsvExport()
      return
    }
    if (mode === 'observations' && obsResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvStation'), t('workbench.csvTime'), t('workbench.csvQuality'), labels.temperature, labels.humidity, labels.windSpeed, labels.precipitation, labels.soilMoisture],
        obsResult.rows.map(row => [
          obsResult.stationId,
          row.time,
          row.quality,
          row.temperature,
          row.humidity,
          normalizeMetricDisplayValue('windSpeed', row.windSpeed),
          row.precipitation,
          row.soilMoisture,
        ]),
      )
      triggerCsvDownload(`observations-${obsResult.stationId}-${obsWindowHours}h.csv`, csv)
      return
    }
    if (isStationForecast && stationForecastResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvStation'), t('workbench.csvTime'), labels.temperature, labels.humidity, labels.windSpeed, labels.precipitation],
        stationForecastResult.rows.map(row => [
          stationForecastResult.stationId,
          row.time,
          row.temperature,
          row.humidity,
          normalizeMetricDisplayValue('windSpeed', row.windSpeed),
          row.precipitation,
        ]),
      )
      triggerCsvDownload(`forecast-${stationForecastResult.stationId}-${forecastHours}h.csv`, csv)
      return
    }
    if (mode === 'forecast' && forecastResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvTime'), t('workbench.csvLeadHours'), t('workbench.csvStatus'), labels.temperature, labels.humidity, labels.windSpeed, labels.precipitation, labels.soilMoisture],
        forecastResult.rows.map(row => [
          row.time,
          row.leadHours,
          row.status,
          row.temperature,
          row.humidity,
          normalizeMetricDisplayValue('windSpeed', row.windSpeed),
          row.precipitation,
          row.soilMoisture,
        ]),
      )
      triggerCsvDownload(`forecast-${forecastResult.plotId}-${forecastHours}h.csv`, csv)
    }
  }

  const handleRefresh = (): void => {
    setRelationError(null)
    setRefreshNonce(value => value + 1)
  }

  const handleEnableCustomRange = (): void => {
    setObsCustomActive(true)
    if (customStartInput === '' && obsResult?.startTime) {
      setCustomStartInput(toDatetimeLocalValue(obsResult.startTime))
    }
    if (customEndInput === '' && obsResult?.endTime) {
      setCustomEndInput(toDatetimeLocalValue(obsResult.endTime))
    }
  }

  const handleApplyCustomRange = (): void => {
    if (customStartInput === '' || customEndInput === '') return
    setObsCustomActive(true)
    setAppliedCustomRange({
      start: toOffsetIso(customStartInput),
      end: toOffsetIso(customEndInput),
    })
  }

  const handleConfirmStation = async (plot: AgriPlotSummary): Promise<void> => {
    if (updatePlotStationRelation === undefined) return
    setConfirmingPlotId(plot.plotId)
    try {
      const updated = await updatePlotStationRelation(plot.plotId, plot.primaryStationId, 'confirmed')
      setCatalog(current => current === null
        ? null
        : {
            ...current,
            plots: current.plots.map(item => item.plotId === updated.plotId ? updated : item),
          })
    } catch (error: unknown) {
      setRelationError(error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'))
    } finally {
      setConfirmingPlotId(null)
    }
  }

  const mapObservations = useCallback((stationId: string): Promise<AgriObservationQueryResult> => (
    fetchStationObservations(
      stationId, obsWindowHours,
      mode === 'observations' && obsCustomActive ? appliedCustomRange?.start : undefined,
      mode === 'observations' && obsCustomActive ? appliedCustomRange?.end : undefined,
    )
  ), [fetchStationObservations, obsWindowHours, obsCustomActive, appliedCustomRange, mode, refreshNonce])
  const isStationMode = mode === 'observations' || mode === 'comparison'
  const forecastThresholds = forecastResult === null ? [] : forecastRuleThresholds(sixRules, forecastResult.growthStage.stageCode)
  const sortedWarnings = useMemo(
    () => [...warnings].sort((left, right) => {
      const rankDiff = severityRank(right.severity) - severityRank(left.severity)
      if (rankDiff !== 0) return rankDiff
      return right.issuedAt.localeCompare(left.issuedAt)
    }),
    [warnings],
  )
  const topWarning = sortedWarnings[0] ?? null

  const runWarningAnalysis = useCallback(async (warning: AgriWeatherWarning): Promise<void> => {
    if (sendPrompt === undefined || warningAiPendingId !== null) return
    setWarningAiPendingId(warning.warningId)
    setWarningAiFailed(false)
    const timeRange = `${formatLocalHour(warning.issuedAt)}${warning.expiresAt === null ? '' : ` – ${formatLocalHour(warning.expiresAt)}`}`
    const headerLine = [
      warning.headline,
      `${formatHazardLabel(t, warning.hazardType)} · ${warningSeverityLabel(t, warning.severity)}`,
      warning.areaName ?? warning.areaCode,
      timeRange,
    ].filter(Boolean).join(' | ')
    const details = `${headerLine}\n${warning.content}`
    try {
      await sendPrompt(t('workbench.warningAnalyzePrompt', { details }))
    } catch (_sendFailed) {
      setWarningAiFailed(true)
    } finally {
      setWarningAiPendingId(null)
    }
  }, [sendPrompt, t, warningAiPendingId])

  const focusedStationId = focusTarget === 'station' ? selectedStationId : null
  const mapStationId = mode === 'comparison' ? climateStation?.stationId ?? null : focusedStationId
  const plotPrefix = focusTarget === 'plot' && selectedPlot ? `${selectedPlot.plotName} → ` : ''
  const climateLabel = climateStation
    ? `${plotPrefix}${climateStation.stationName} (${climateStation.stationId})`
    : t('climate.noStation')

  const climatePlotContext = useMemo(() => {
    if (focusTarget !== 'plot' || selectedPlot === undefined) return undefined
    const stageFromTopic = stageNameByPlot?.get(selectedPlot.plotId) ?? null
    const priorForecast = queryState?.result?.kind === 'forecast' ? queryState.result.data : null
    const stageFromForecast = priorForecast?.plotId === selectedPlot.plotId ? priorForecast.growthStage.stageName : null
    return {
      plotId: selectedPlot.plotId,
      plotName: selectedPlot.plotName,
      variety: selectedPlot.variety,
      stageName: stageFromTopic ?? stageFromForecast,
    }
  }, [focusTarget, queryState, selectedPlot, stageNameByPlot])

  const activeSummaryLabel = mode === 'observations' || isStationForecast
    ? (selectedStation ? `${selectedStation.stationName} (${selectedStation.stationId})` : mode === 'forecast' ? t('workbench.modeForecast') : t('workbench.modeObservations'))
    : mode === 'comparison'
      ? climateLabel
      : selectedPlot
        ? `${selectedPlot.plotName} (${selectedPlot.plotId})`
        : t('workbench.modeForecast')

  const analysisWindow = useMemo(() => {
    if (mode === 'forecast') {
      if (forecastHours === 24) return t('workbench.forecast24h')
      if (forecastHours === 48) return t('workbench.window48h')
      if (forecastHours === 72) return t('workbench.window72h')
      if (forecastHours === 168) return t('workbench.forecast7d')
      return t('workbench.forecast10d')
    }
    if (mode === 'observations' && obsCustomActive && appliedCustomRange !== null) {
      return `${formatLocalHour(appliedCustomRange.start)} – ${formatLocalHour(appliedCustomRange.end)}`
    }
    return obsWindowHours === 168 ? t('workbench.window7d') : t('workbench.window24h')
  }, [appliedCustomRange, forecastHours, mode, obsCustomActive, obsWindowHours, t])

  const runStationAnalysis = useCallback((station: AgriStationSummary, metrics: readonly MetricKey[]): void => {
    if (sendPrompt === undefined) return
    setAnalysisState('pending')
    const prompt = analysisPrompt(t('panel.analyzePrompt'), {
      station: station.stationName,
      metrics: metrics.map(metric => labels[metric]).join(t('panel.metricSeparator')),
      window: analysisWindow,
    })
    void sendPrompt(prompt).then(
      () => { setAnalysisState('idle') },
      () => { setAnalysisState('failed') },
    )
  }, [analysisWindow, labels, sendPrompt, t])

  const obsMetricAvailable = useMemo(() => {
    const map = new Map<MetricKey, boolean>()
    for (const metric of METRICS) {
      const hasRowValue = obsResult?.rows.some((row) => {
        const val = row[metric]
        return row.quality === 'normal' && typeof val === 'number' && Number.isFinite(val)
      }) ?? false
      const hasLatest = selectedStation?.latest !== null && selectedStation?.latest !== undefined
        && typeof selectedStation.latest[metric] === 'number' && Number.isFinite(selectedStation.latest[metric])
      map.set(metric, obsResult === null ? hasLatest : hasRowValue)
    }
    return map
  }, [obsResult, selectedStation])

  const forecastRowsForAvailability = isStationForecast ? stationForecastResult?.rows : forecastResult?.rows
  const forecastMetricAvailable = useMemo(() => {
    const map = new Map<MetricKey, boolean>()
    for (const metric of METRICS) {
      const hasRowValue = forecastRowsForAvailability?.some((row) => {
        const val = row[metric]
        return (row.status === undefined || row.status === 'ok') && typeof val === 'number' && Number.isFinite(val)
      }) ?? true
      map.set(metric, forecastRowsForAvailability === undefined ? true : hasRowValue)
    }
    return map
  }, [forecastRowsForAvailability])

  const matchRowByTimeline = useCallback(<T extends { readonly time: string }>(
    rows: readonly T[] | undefined,
    targetIso: string | null,
  ): T | undefined => {
    if (rows === undefined || rows.length === 0) return undefined
    if (targetIso === null) return rows[rows.length - 1]
    const exact = rows.find(row => row.time === targetIso)
    if (exact !== undefined) return exact
    const targetMs = Date.parse(targetIso)
    if (!Number.isFinite(targetMs)) return rows[rows.length - 1]
    let best: T | undefined
    let bestDiff = Number.POSITIVE_INFINITY
    for (const row of rows) {
      const ms = Date.parse(row.time)
      if (!Number.isFinite(ms)) continue
      const diff = Math.abs(ms - targetMs)
      if (diff < bestDiff) {
        bestDiff = diff
        best = row
      }
    }
    return best ?? rows[rows.length - 1]
  }, [])

  const formatMetricUnit = useCallback((metric: MetricKey): string => {
    if (metric === 'windSpeed') return t('unit.windSpeed')
    if (metric === 'precipitation') return t('unit.precipitation')
    return METRIC_UNITS[metric]
  }, [t])

  const topCommandBar = (
    <header className={css.topBar}>
      <div className={css.commandLeft}>
        <div className={css.viewSwitcher} role="tablist" aria-label={t('workbench.pageTitle')}>
          {WEATHER_MODES.map(tab => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mode === tab}
              className={mode === tab ? `${css.viewTab} ${css.viewTabActive}` : css.viewTab}
              onClick={() => {
                if (tab === 'observations' && focusTarget === 'plot') {
                  if (mode === 'comparison' && climateStation) {
                    setSelectedStationId(climateStation.stationId)
                    setFocusTarget('station')
                  } else {
                    setFocusTarget(null)
                  }
                }
                onModeChange(tab)
                if (tab !== 'observations') openWorkbenchSheet()
              }}
            >
              {tab === 'observations'
                ? t('workbench.modeObservations')
                : tab === 'forecast'
                  ? t('workbench.modeForecast')
                  : t('workbench.modeComparison')}
            </button>
          ))}
        </div>
      </div>

      <div className={css.commandRight}>
        {mode === 'observations' ? (
          <Tooltip label={t('workbench.monitorTitle')} side="bottom">
            <button
              type="button"
              className={monitorOpen ? `${css.commandBtn} ${css.commandBtnActive}` : css.commandBtn}
              aria-expanded={monitorOpen}
              aria-label={t('workbench.monitorTitle')}
              onClick={toggleMonitorSidebar}
            >
              <IconPanelLeftOutlineRegular size={14} className={css.panelRightIcon} />
              <span>{t('workbench.monitorToggle')}</span>
              {fetchWeatherWarnings !== undefined && topWarning !== null ? (
                <span className={`${css.severityPill} ${warningSeverityClass(topWarning.severity)} ${css.mono}`}>
                  {sortedWarnings.length}
                </span>
              ) : null}
            </button>
          </Tooltip>
        ) : null}
        <Tooltip label={t('workbench.mapDetails')} side="bottom">
          <button
            type="button"
            className={sheetOpen ? `${css.commandBtn} ${css.commandBtnActive}` : css.commandBtn}
            aria-expanded={sheetOpen}
            aria-label={t('workbench.mapDetails')}
            onClick={() => {
              if (sheetOpen) setSheetOpen(false)
              else openWorkbenchSheet()
            }}
          >
            <IconDataOutlineRegular size={14} />
            <span>{t('workbench.panelToggle')}</span>
          </button>
        </Tooltip>
        <Tooltip label={t('workbench.refresh')} side="bottom">
          <button
            type="button"
            className={css.commandBtn}
            aria-label={t('workbench.refresh')}
            disabled={catalogLoading || queryLoading}
            onClick={handleRefresh}
          >
            <IconRefreshOutlineRegular size={14} />
            <span>{t('workbench.refresh')}</span>
          </button>
        </Tooltip>
        <Tooltip label={t('workbench.exportCsv')} side="bottom">
          <button
            type="button"
            className={css.commandBtn}
            aria-label={t('workbench.exportCsv')}
            disabled={!canExportCsv || queryLoading}
            onClick={handleExportCsv}
          >
            <IconDownloadOutlineRegular size={14} />
            <span>{t('workbench.exportCsv')}</span>
          </button>
        </Tooltip>
      </div>
    </header>
  )

  const canvasClass = !sheetOpen
    ? css.canvasPage
    : sheetExpanded
      ? `${css.canvasPage} ${css.canvasSheetTall}`
      : `${css.canvasPage} ${css.canvasSheetOpen}`

  const sheetTitleMeta = (
    <>
      {mode === 'observations' && obsResult?.freshness?.isStale ? (
        <span className={`${css.badge} ${obsResult.freshness.freshnessLevel === 'expired' ? css.badgeDanger : css.badgeWarn}`}>
          {obsResult.freshness.freshnessLevel === 'expired'
            ? t('workbench.freshnessExpired')
            : t('workbench.freshnessDelayed')}
        </span>
      ) : null}
      {mode === 'forecast' && !isStationForecast && selectedPlot?.stationRelationStatus !== undefined ? (
        <span className={`${css.badge} ${selectedPlot.stationRelationStatus === 'confirmed' ? css.badgeSuccess : css.badgeWarn}`}>
          {selectedPlot.stationRelationStatus === 'confirmed'
            ? t('workbench.stationRelationConfirmed')
            : t('workbench.stationRelationPending')}
        </span>
      ) : null}
      {mode === 'forecast' && !isStationForecast && selectedPlot?.stationRelationStatus === 'pending' && updatePlotStationRelation !== undefined ? (
        <button
          type="button"
          className={css.actionButton}
          disabled={confirmingPlotId === selectedPlot.plotId}
          onClick={() => { void handleConfirmStation(selectedPlot) }}
        >
          {t('workbench.stationRelationConfirmAction')}
        </button>
      ) : null}
    </>
  )

  const sheetControls = mode === 'comparison' ? (
    <ClimateFilterControls t={t} filters={climateFilters} referenceDate={climateReferenceDate} />
  ) : mode === 'observations' ? (
    <div className={css.controlsBar}>
      <div className={css.controlGroup}>
        <span className={css.controlLabel}>{t('panel.visibleMetrics')}</span>
        {METRICS.map((metric) => {
          const active = obsMetrics.includes(metric)
          const available = obsMetricAvailable.get(metric) ?? true
          const chipClass = active
            ? `${css.chip} ${css.chipActive}`
            : available
              ? css.chip
              : `${css.chip} ${css.chipMuted}`
          return (
            <button
              key={metric}
              type="button"
              aria-pressed={active}
              className={chipClass}
              onClick={() => { toggleObsMetric(metric) }}
            >
              {labels[metric]}
            </button>
          )
        })}
      </div>
      <div className={css.controlGroup}>
        <span className={css.controlLabel}>{t('workbench.windowLabel')}</span>
        {OBSERVATION_WINDOWS.map(hours => (
          <button
            key={hours}
            type="button"
            className={!obsCustomActive && obsWindowHours === hours ? `${css.chip} ${css.chipActive}` : css.chip}
            onClick={() => {
              setObsCustomActive(false)
              setAppliedCustomRange(null)
              setObsWindowHours(hours)
            }}
          >
            {hours === 24 ? t('workbench.window24h') : t('workbench.window7d')}
          </button>
        ))}
        <button
          type="button"
          className={obsCustomActive ? `${css.chip} ${css.chipActive}` : css.chip}
          onClick={handleEnableCustomRange}
        >
          {t('workbench.windowCustom')}
        </button>
      </div>
      {obsCustomActive ? (
        <div className={css.customRangeRow}>
          <label className={css.controlGroup}>
            <span className={css.controlLabel}>{t('workbench.customStart')}</span>
            <input
              type="datetime-local"
              className={css.dateInput}
              value={customStartInput}
              aria-label={t('workbench.customStart')}
              onChange={(event) => { setCustomStartInput(event.target.value) }}
            />
          </label>
          <label className={css.controlGroup}>
            <span className={css.controlLabel}>{t('workbench.customEnd')}</span>
            <input
              type="datetime-local"
              className={css.dateInput}
              value={customEndInput}
              aria-label={t('workbench.customEnd')}
              onChange={(event) => { setCustomEndInput(event.target.value) }}
            />
          </label>
          <button
            type="button"
            className={css.actionButton}
            disabled={customStartInput === '' || customEndInput === ''}
            onClick={handleApplyCustomRange}
          >
            {t('workbench.applyCustomRange')}
          </button>
        </div>
      ) : null}
    </div>
  ) : (
    <div className={css.controlsBar}>
      <div className={css.controlGroup}>
        <span className={css.controlLabel}>{t('panel.visibleMetrics')}</span>
        {METRICS.map((metric) => {
          const active = forecastMetrics.includes(metric)
          const available = forecastMetricAvailable.get(metric) ?? true
          const chipClass = active
            ? `${css.chip} ${css.chipActive}`
            : available
              ? css.chip
              : `${css.chip} ${css.chipMuted}`
          return (
            <button
              key={metric}
              type="button"
              aria-pressed={active}
              className={chipClass}
              onClick={() => { toggleForecastMetric(metric) }}
            >
              {labels[metric]}
            </button>
          )
        })}
      </div>
      <div className={css.controlGroup}>
        <span className={css.controlLabel}>{t('workbench.windowLabel')}</span>
        {FORECAST_WINDOWS.map(hours => (
          <button
            key={hours}
            type="button"
            className={forecastHours === hours ? `${css.chip} ${css.chipActive}` : css.chip}
            onClick={() => {
              setForecastHours(hours)
              if (hours > 72 && forecastSource === 'mock') setForecastSource('grid_forecast')
            }}
          >
            {hours === 24
              ? t('workbench.forecast24h')
              : hours === 48
                ? t('workbench.window48h')
                : hours === 72
                  ? t('workbench.window72h')
                  : hours === 168
                    ? t('workbench.forecast7d')
                    : t('workbench.forecast10d')}
          </button>
        ))}
      </div>
      {isStationForecast ? null : (
        <div className={css.controlGroup}>
          <span className={css.controlLabel}>{t('workbench.forecastSourceLabel')}</span>
          {(['grid_forecast', 'mock'] as const).map(source => (
            <button
              key={source}
              type="button"
              className={forecastSource === source ? `${css.chip} ${css.chipActive}` : css.chip}
              onClick={() => {
                setForecastSource(source)
                if (source === 'mock' && forecastHours > 72) setForecastHours(72)
              }}
            >
              {source === 'grid_forecast'
                ? t('workbench.forecastSourceGrid')
                : t('workbench.forecastSourceMock')}
            </button>
          ))}
        </div>
      )}
    </div>
  )

  const renderStationOverview = (
    station: AgriStationSummary,
    reading: Readonly<Record<MetricKey, number | null>>,
    timestamp: string | null,
    isForecast: boolean,
    activeMetrics: readonly MetricKey[],
    onToggleMetric: (metric: MetricKey) => void,
  ): ReactNode => {
    const primaryMetric = activeMetrics[0] ?? 'temperature'
    const secondaryMetrics = METRICS.filter(metric => metric !== primaryMetric)
    const primaryValue = reading[primaryMetric]
    const statusBadgeClass = station.status === 'normal'
      ? css.badgeSuccess
      : station.status === 'danger'
        ? css.badgeDanger
        : station.status === 'warning'
          ? css.badgeWarn
          : css.badgeNeutral
    return (
      <aside className={css.dockSidebar}>
        <div className={css.overviewMetaRow}>
          <span className={`${css.badge} ${statusBadgeClass}`}>
            {t(`status.${station.status}`)}
          </span>
          <span className={css.overviewTime}>
            {isForecast ? t('timeline.forecast') : t('timeline.observation')}
            {timestamp === null ? '' : ` · ${formatLocalHour(timestamp)}`}
          </span>
        </div>

        <button
          type="button"
          className={css.primaryReadingCard}
          onClick={() => { onToggleMetric(primaryMetric) }}
        >
          <span className={css.primaryReadingLabel}>{labels[primaryMetric]}</span>
          <span className={css.primaryReadingValue}>
            {formatMetricValue(primaryMetric, primaryValue)}
            <small className={css.primaryReadingUnit}>{formatMetricUnit(primaryMetric)}</small>
          </span>
        </button>

        <div className={css.metricMiniGrid}>
          {secondaryMetrics.map((metric) => {
            const val = reading[metric]
            const active = activeMetrics.includes(metric)
            return (
              <button
                key={metric}
                type="button"
                aria-pressed={active}
                className={active ? `${css.metricMiniTile} ${css.metricMiniTileActive}` : css.metricMiniTile}
                onClick={() => { onToggleMetric(metric) }}
              >
                <span className={css.metricMiniLabel}>{labels[metric]}</span>
                <span className={css.metricMiniValue}>
                  {formatMetricValue(metric, val)}
                  <small className={css.metricMiniUnit}>{formatMetricUnit(metric)}</small>
                </span>
              </button>
            )
          })}
        </div>

        {sendPrompt === undefined ? null : (
          <div className={css.overviewFooter}>
            <button
              type="button"
              className={css.analyzeBtn}
              disabled={analysisState === 'pending'}
              onClick={() => { runStationAnalysis(station, activeMetrics) }}
            >
              {analysisState === 'pending' ? t('panel.analyzing') : t('panel.analyze')}
            </button>
            {analysisState === 'failed' ? (
              <span className={css.analyzeError}>{t('panel.analyzeFailed')}</span>
            ) : null}
          </div>
        )}
      </aside>
    )
  }

  const activeObsSample = useMemo(
    () => matchRowByTimeline(obsResult?.rows, activeTimelineIso),
    [activeTimelineIso, matchRowByTimeline, obsResult?.rows],
  )
  const activeObsReading = activeObsSample?.quality === 'normal' ? activeObsSample : undefined
  const activeQuickReading = mode === 'observations' && obsResult !== null
    ? `${formatMetricValue(obsMetric, activeObsReading?.[obsMetric])} ${METRIC_UNITS[obsMetric]}`
    : null
  const activeStationForecastSample = useMemo(
    () => matchRowByTimeline(stationForecastResult?.rows, activeTimelineIso),
    [activeTimelineIso, matchRowByTimeline, stationForecastResult?.rows],
  )
  const activePlotForecastSample = useMemo(
    () => matchRowByTimeline(forecastResult?.rows, activeTimelineIso),
    [activeTimelineIso, forecastResult?.rows, matchRowByTimeline],
  )

  const workbenchBottomSheet = (
    <MapBottomSheet
      variant="docked"
      open={sheetOpen}
      expanded={sheetExpanded}
      onOpen={openWorkbenchSheet}
      onClose={closeWorkbenchSheet}
      onToggleExpand={() => { setSheetExpanded(value => !value) }}
      ariaLabel={t('workbench.mapDetails')}
      title={activeSummaryLabel}
      collapsedBadge={activeQuickReading === null ? null : (
        <span className={`${css.badge} ${css.badgeNeutral} ${css.mono}`}>{activeQuickReading}</span>
      )}
      titleMeta={sheetTitleMeta}
      controls={sheetControls}
      pullUpLabel={t('workbench.pullUpDetails')}
      expandLabel={t('workbench.expandSheet')}
      restoreLabel={t('workbench.restoreSheet')}
      collapseLabel={t('workbench.collapseDetails')}
    >
      {mode === 'observations' ? (
        <div className={css.dockWorkspace}>
          {selectedStation !== undefined
            ? renderStationOverview(
              selectedStation,
              {
                temperature: activeObsReading?.temperature ?? null,
                humidity: activeObsReading?.humidity ?? null,
                windSpeed: activeObsReading?.windSpeed ?? null,
                precipitation: activeObsReading?.precipitation ?? null,
                soilMoisture: activeObsReading?.soilMoisture ?? null,
              },
              activeObsSample?.time ?? null,
              false,
              obsMetrics,
              toggleObsMetric,
            )
            : null}
          <div className={css.dockChartArea}>
            {obsResult !== null && obsResult.startTime !== null && obsResult.endTime !== null ? (
              <div className={css.chartMetaStrip}>
                <span className={css.mono}>
                  {formatLocalHour(obsResult.startTime)} – {formatLocalHour(obsResult.endTime)}
                </span>
              </div>
            ) : null}
            {obsResult !== null && obsResult.rows.length > 0 ? (
              <div className={css.chartContainer}>
                <ObservationChart
                  rows={obsResult.rows}
                  metrics={obsMetrics}
                  labels={labels}
                  activeTime={activeTimelineIso}
                  hideSlider
                />
              </div>
            ) : (
              <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
            )}
          </div>
        </div>
      ) : null}

      {mode === 'comparison' && (
        climateStation === undefined
          ? <div className={css.sheetEmptyState}>{t('climate.noStation')}</div>
          : (
            <ClimateComparison
              fetchClimate={fetchClimateComparison}
              availability={climateAvailability}
              refresh={refreshNonce}
              filters={climateFilters}
              t={t}
              station={climateStation}
              plotContext={climatePlotContext}
              sendPrompt={sendPrompt}
              onCsvExporterChange={handleClimateCsvExporterChange}
            />
          )
      )}

      {mode === 'forecast' ? (
        isStationForecast ? (
          <div className={css.dockWorkspace}>
            {selectedStation !== undefined
              ? renderStationOverview(
                selectedStation,
                {
                  temperature: activeStationForecastSample?.temperature ?? null,
                  humidity: activeStationForecastSample?.humidity ?? null,
                  windSpeed: activeStationForecastSample?.windSpeed ?? null,
                  precipitation: activeStationForecastSample?.precipitation ?? null,
                  soilMoisture: activeStationForecastSample?.soilMoisture ?? null,
                },
                activeStationForecastSample?.time ?? null,
                true,
                forecastMetrics,
                toggleForecastMetric,
              )
              : null}
            <div className={css.dockChartArea}>
              {stationForecastResult === null ? null : (
                <div className={css.chartMetaStrip}>
                  <span>{t('panel.forecastIssuedAt')}: {formatLocalHour(stationForecastResult.issueTime)}</span>
                </div>
              )}
              {stationForecastResult !== null && stationForecastResult.rows.length > 0 ? (
                <div className={css.chartContainer}>
                  <ForecastTimeseriesChart
                    rows={stationForecastResult.rows}
                    metrics={forecastMetrics}
                    labels={labels}
                    activeTime={activeTimelineIso}
                    hideSlider
                  />
                </div>
              ) : (
                <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
              )}
            </div>
          </div>
        ) : (
          <div className={css.dockWorkspace}>
            {forecastResult === null ? null : (
              <aside className={css.dockSidebar}>
                <div className={css.overviewMetaRow}>
                  <span className={`${css.badge} ${css.badgeNeutral}`}>
                    {forecastResult.growthStage.stageName}
                  </span>
                  {forecastResult.stepHours != null ? (
                    <span className={css.overviewTime}>
                      {t('workbench.forecastStep')}: {forecastResult.stepHours}{t('workbench.riskHoursUnit')}
                    </span>
                  ) : null}
                </div>
                {activePlotForecastSample !== undefined ? (
                  <div className={css.metricMiniGrid}>
                    {METRICS.slice(0, 4).map((metric) => {
                      const val = activePlotForecastSample[metric]
                      const active = forecastMetrics.includes(metric)
                      return (
                        <button
                          key={metric}
                          type="button"
                          aria-pressed={active}
                          className={active ? `${css.metricMiniTile} ${css.metricMiniTileActive}` : css.metricMiniTile}
                          onClick={() => { toggleForecastMetric(metric) }}
                        >
                          <span className={css.metricMiniLabel}>{labels[metric]}</span>
                          <span className={css.metricMiniValue}>
                            {formatMetricValue(metric, val)}
                            <small className={css.metricMiniUnit}>{formatMetricUnit(metric)}</small>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : null}
                <div className={css.plotMetaList}>
                  <span>{t('panel.forecastIssuedAt')}: {formatLocalHour(forecastResult.issueTime)}</span>
                  {forecastResult.precipitationProduct === undefined ? null : (
                    <span>{t('workbench.precipitationProduct')}: {forecastResult.precipitationProduct === 'pre_ots_12' ? 12 : 3}{t('workbench.riskHoursUnit')}</span>
                  )}
                  {forecastResult.missingProducts === undefined || forecastResult.missingProducts.length === 0 ? null : (
                    <span>{t('workbench.missingProducts')}: {forecastResult.missingProducts.join(', ')}</span>
                  )}
                </div>
                {forecastThresholds.length > 0 ? (
                  <p className={css.thresholdNote}>{t('workbench.forecastThresholdNote')}</p>
                ) : null}
              </aside>
            )}
            <div className={css.dockChartArea}>
              {forecastResult === null ? null : (
                <div className={css.chartMetaStrip}>
                  <span className={css.mono}>
                    {t('workbench.validRange')}: {formatLocalHour(forecastResult.validFrom)} – {formatLocalHour(forecastResult.validTo)}
                  </span>
                </div>
              )}
              {forecastResult !== null && forecastResult.rows.length > 0 ? (
                <div className={css.chartContainer}>
                  <ForecastTimeseriesChart
                    rows={forecastResult.rows}
                    metrics={forecastMetrics}
                    labels={labels}
                    thresholds={forecastThresholds}
                    activeTime={activeTimelineIso}
                    hideSlider
                  />
                </div>
              ) : (
                <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
              )}
            </div>
          </div>
        )
      ) : null}
    </MapBottomSheet>
  )

  const showLiveMonitor = mode === 'observations' && monitorOpen

  return (
    <div className={canvasClass}>
      {catalogError !== null && catalog === null ? (
        <div className={css.centeredState} role="alert">
          <IconWarningTriangleOutlineRegular size={20} />
          <div>{t('workbench.loadFailed')}</div>
          <div className={css.mono}>{catalogError}</div>
          <button type="button" className={css.actionButton} onClick={() => { void loadCatalog() }}>
            {t('workbench.retry')}
          </button>
        </div>
      ) : catalog === null ? (
        <div className={css.centeredState}>{t('workbench.loading')}</div>
      ) : (
        <>
          {topCommandBar}
          <div className={css.mapBody}>
            <div className={css.mapStage}>
              <WorkbenchMap
                t={t}
                controller={controller}
                {...(sendPrompt === undefined ? {} : { sendPrompt })}
                analysisWindow={analysisWindow}
                catalog={catalog}
                mode={mode}
                metric={isStationMode ? obsMetric : forecastMetrics[0] ?? 'temperature'}
                visibleStationIds={stations.map(station => station.stationId)}
                onMetricChange={(next) => {
                  if (isStationMode) {
                    setObsMetric(next)
                    setObsMetrics((current) => {
                      if (current.length <= 1) return [next]
                      return current.includes(next) ? current : [...current, next]
                    })
                  } else {
                    setForecastMetrics(current => [next, ...current.filter(item => item !== next)])
                  }
                }}
                activeStationId={mapStationId}
                activePlotId={focusTarget === 'plot' ? selectedPlotId : null}
                topLeftOverlay={null}
                topCenterOverlay={null}
                topRightActions={null}
                bottomSheetOverlay={workbenchBottomSheet}
                showInfoCards={!sheetOpen && !showLiveMonitor}
                hideLegendRow={sheetOpen && sheetExpanded}
                onActiveTimeChange={setActiveTimelineIso}
                onTimelineModeChange={(next) => {
                  if (next === 'forecast') onModeChange('forecast')
                  else if (mode === 'forecast') onModeChange('observations')
                }}
                onStationSelect={(stationId) => {
                  if (mode === 'forecast' && fetchGridPointSeries === undefined) onModeChange('observations')
                  setSelectedStationId(stationId)
                  setFocusTarget('station')
                  openWorkbenchSheet()
                }}
                onPlotSelect={(plotId) => {
                  setSelectedPlotId(plotId)
                  setFocusTarget('plot')
                  if (mode === 'observations') onModeChange('forecast')
                  openWorkbenchSheet()
                }}
                fetchStationObservations={mapObservations}
                listForecastGrids={listForecastGrids}
                fetchGridOverlay={fetchGridOverlay}
                fetchGridSlice={fetchGridSlice}
                fetchGridPointSeries={fetchGridPointSeries}
              />

              {catalogError !== null || queryError !== null ? (
                <div className={css.floatingNotice} role="alert">
                  <div>
                    {catalogError === null ? null : <div>{t('workbench.loadFailed')} · {t('workbench.showingPrevious')}</div>}
                    {queryError === null ? null : (
                      <div>{t('workbench.queryFailed')} ({queryError}){queryView?.result ? ` · ${t('workbench.showingPrevious')}` : ''}</div>
                    )}
                  </div>
                  <button type="button" className={css.actionButton} onClick={handleRefresh}>
                    {t('workbench.retry')}
                  </button>
                </div>
              ) : null}
            </div>

            <WeatherMonitorSidebar
              t={t}
              open={showLiveMonitor}
              onClose={closeMonitorSidebar}
              warningsEnabled={fetchWeatherWarnings !== undefined}
              warnings={sortedWarnings}
              warningsLoading={warningStatus.loading}
              warningsFailed={warningStatus.failed}
              warningsUpdatedAt={warningStatus.updatedAt}
              warningAiFailed={warningAiFailed}
              onRetryWarnings={() => { setWarningsRefresh(value => value + 1) }}
              onAnalyzeWarning={sendPrompt === undefined ? undefined : runWarningAnalysis}
              warningAiPendingId={warningAiPendingId}
              stations={stations}
              selectedStationId={selectedStationId}
              onSelectStation={(stationId, openChart) => {
                setSelectedStationId(stationId)
                setFocusTarget('station')
                if (openChart) openWorkbenchSheet()
              }}
            />
          </div>
        </>
      )}
    </div>
  )
}
