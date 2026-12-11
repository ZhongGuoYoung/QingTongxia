/**
 * Weather monitoring, multi-station comparison, and plot forecast
 * workspace extracted under `workbench/weather/`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  IconChevronDownOutlineRegular,
  IconChevronUpOutlineRegular,
  IconCloseOutlineRegular,
  IconDataOutlineRegular,
  IconDownloadOutlineRegular,
  IconRefreshOutlineRegular,
  IconSearchOutlineRegular,
  IconWarningTriangleOutlineRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type {
  AgriCatalogData,
  AgriComparisonQueryResult,
  AgriForecastQueryResult,
  AgriForecastSourcePreference,
  AgriGridPointSeriesResult,
  AgriGrowthTopicItem,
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
import type { SceneKey } from '../../locales.ts'
import { formatLocalHour } from '../../contract/format.ts'
import {
  ForecastTimeseriesChart,
  ObservationChart,
  ObservationComparisonChart,
  type ForecastRow,
  type MetricLabels,
} from '../../weather/charts.tsx'
import { METRIC_UNITS } from '../../weather/demo-presentation.ts'
import { WorkbenchMap } from './WorkbenchMap.tsx'
import type { AgriMapServices } from '../../AgriMap.tsx'
import { buildCsv, triggerCsvDownload } from './csv-export.ts'
import css from './WeatherWorkbenchView.module.css'

/** Active weather sub-mode rendered by WeatherWorkbenchView. */
export type WeatherWorkbenchMode = 'observations' | 'forecast' | 'comparison'

const WEATHER_MODES: readonly WeatherWorkbenchMode[] = ['observations', 'forecast', 'comparison']

const STAGE_KEYS: Record<string, SceneKey> = {
  emergence: 'gov.stageEmergence', seedling: 'gov.stageSeedling', jointing: 'gov.stageJointing',
  tasseling_silking: 'gov.stageTasseling', pollination: 'gov.stagePollination',
  grain_filling: 'gov.stageFilling', maturity: 'gov.stageMaturity',
}

/** Props for the unified weather monitoring and forecast view. */
export interface WeatherWorkbenchViewProps extends Pick<AgriMapServices, 'listForecastGrids' | 'fetchGridOverlay' | 'fetchGridSlice' | 'fetchGridPointSeries'> {
  readonly t: TranslateNS<'scene'>
  readonly controller?: SceneStore | undefined
  readonly sendPrompt?: ((text: string) => Promise<void>) | undefined
  readonly mode: WeatherWorkbenchMode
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
  readonly fetchStationComparison: (stationIds: readonly string[], windowHours?: number) => Promise<AgriComparisonQueryResult>
  readonly fetchPlotForecast: (
    plotId: string,
    hours?: number,
    sourcePreference?: AgriForecastSourcePreference,
  ) => Promise<AgriForecastQueryResult>
  readonly evaluateRisk?: ((plotId: string, hours?: number, hazards?: readonly AgriHazardType[]) => Promise<AgriRiskEvaluationResult>) | undefined
  readonly listRiskRules?: (() => Promise<AgriRiskRuleItem[]>) | undefined
  readonly fetchGrowthTopic?: (() => Promise<AgriGrowthTopicResult>) | undefined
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

const FORECAST_WINDOWS: readonly (24 | 48 | 72)[] = [24, 48, 72]
const OBSERVATION_WINDOWS: readonly (24 | 168)[] = [24, 168]

function warningSeverityClass(severity: string): string {
  const normalized = severity.toLowerCase()
  if (normalized === 'red') return css.badgeDanger ?? ''
  if (normalized === 'orange' || normalized === 'yellow') return css.badgeWarn ?? ''
  return css.badgeNeutral ?? ''
}

function severityRank(severity: string): number {
  const normalized = severity.toLowerCase()
  return normalized === 'red' ? 3 : normalized === 'orange' ? 2 : normalized === 'yellow' ? 1 : 0
}

/** Growth stage identity narrowed from one growth topic wire record. */
interface StageChipInfo {
  readonly stageCode: string
  readonly stageName: string
}

function stageChipFromTopic(item: AgriGrowthTopicItem): StageChipInfo | null {
  const stage = item.currentStage
  if (stage === null) return null
  const code = stage.stage_code
  const name = stage.stage_name
  if (typeof code !== 'string' || typeof name !== 'string' || code === '' || name === '') return null
  return { stageCode: code, stageName: name }
}

function stagePhaseClass(stageCode: string): string {
  if (stageCode === 'emergence' || stageCode === 'seedling' || stageCode === 'jointing') return css.stageChipLeaf ?? ''
  if (stageCode === 'tasseling_silking' || stageCode === 'pollination') return css.stageChipGold ?? ''
  if (stageCode === 'grain_filling' || stageCode === 'maturity') return css.stageChipSoil ?? ''
  return ''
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

function matchesQuery(text: string, values: readonly (string | null | undefined)[]): boolean {
  const needle = text.trim().toLowerCase()
  if (needle === '') return true
  return values.some(value => typeof value === 'string' && value.toLowerCase().includes(needle))
}

function roundOneDecimal(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null
  return Math.round(value * 10) / 10
}

function gridSeriesToForecastRows(series: AgriGridPointSeriesResult, hours: number): ForecastRow[] {
  const entries = new Map<string, {
    time: string
    sortMs: number
    temperature: number | null
    humidity: number | null
    windSpeed: number | null
    precipitation: number | null
    soilMoisture: null
  }>()
  const mapping = [
    ['tem_ots', 'temperature'],
    ['rhu', 'humidity'],
    ['win', 'windSpeed'],
    ['pre_ots', 'precipitation'],
  ] as const
  for (const [code, metric] of mapping) {
    for (const point of series.series[code] ?? []) {
      if (point.value === null || !Number.isFinite(point.value)) continue
      const ms = Date.parse(point.time)
      const key = Number.isFinite(ms) ? String(ms) : point.time
      let entry = entries.get(key)
      if (entry === undefined) {
        entry = {
          time: point.time,
          sortMs: Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY,
          temperature: null,
          humidity: null,
          windSpeed: null,
          precipitation: null,
          soilMoisture: null,
        }
        entries.set(key, entry)
      }
      entry[metric] = roundOneDecimal(point.value)
    }
  }
  const sorted = [...entries.values()].sort((a, b) => a.sortMs - b.sortMs)
  const firstFinite = sorted.find(item => Number.isFinite(item.sortMs))?.sortMs
  const cutoff = firstFinite === undefined ? Number.POSITIVE_INFINITY : firstFinite + hours * 3_600_000
  return sorted
    .filter(item => !Number.isFinite(item.sortMs) || item.sortMs <= cutoff)
    .map(({ time, temperature, humidity, windSpeed, precipitation, soilMoisture }) => ({
      time,
      temperature,
      humidity,
      windSpeed,
      precipitation,
      soilMoisture,
      status: 'ok' as const,
    }))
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
  targetPlotId,
  targetPlotRevision,
  onModeChange,
  fetchCatalog,
  fetchStationObservations,
  fetchStationComparison,
  fetchPlotForecast,
  evaluateRisk,
  listRiskRules,
  fetchGrowthTopic,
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
  const [stageByPlot, setStageByPlot] = useState<ReadonlyMap<string, StageChipInfo | null> | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null)
  const [compareIds, setCompareIds] = useState<readonly string[]>([])
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<'station' | 'plot' | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetExpanded, setSheetExpanded] = useState(false)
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
  useEffect(() => {
    if (!sheetOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setSheetOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown) }
  }, [sheetOpen])

  const [obsMetric, setObsMetric] = useState<MetricKey>('temperature')
  const [obsMetrics, setObsMetrics] = useState<readonly MetricKey[]>(['temperature'])
  const [forecastMetrics, setForecastMetrics] = useState<readonly MetricKey[]>(['temperature', 'precipitation'])
  const [obsWindowHours, setObsWindowHours] = useState<24 | 168>(24)
  const [obsCustomActive, setObsCustomActive] = useState(false)
  const [customStartInput, setCustomStartInput] = useState('')
  const [customEndInput, setCustomEndInput] = useState('')
  const [appliedCustomRange, setAppliedCustomRange] = useState<{ readonly start: string; readonly end: string } | null>(null)
  const [forecastHours, setForecastHours] = useState<24 | 48 | 72>(72)
  const [forecastSource, setForecastSource] = useState<AgriForecastSourcePreference>('grid_forecast')
  const [compareLayout, setCompareLayout] = useState<'overlay' | 'split'>('overlay')
  const [confirmingPlotId, setConfirmingPlotId] = useState<string | null>(null)

  const [obsResult, setObsResult] = useState<AgriObservationQueryResult | null>(null)
  const [compareResult, setCompareResult] = useState<AgriComparisonQueryResult | null>(null)
  const [forecastResult, setForecastResult] = useState<AgriForecastQueryResult | null>(null)
  const [stationForecastResult, setStationForecastResult] = useState<{
    readonly stationId: string
    readonly issueTime: string
    readonly rows: readonly ForecastRow[]
  } | null>(null)
  const [sixRules, setSixRules] = useState<readonly AgriRiskRuleItem[]>([])
  const [queryLoading, setQueryLoading] = useState(false)
  const [queryError, setQueryError] = useState<string | null>(null)
  const [refreshNonce, setRefreshNonce] = useState(0)

  useEffect(() => {
    if (reportFocus === undefined) return
    const selectedPlot = selectedPlotId === null
      ? undefined
      : catalog?.plots.find(item => item.plotId === selectedPlotId)
    const selectedStation = selectedStationId === null
      ? undefined
      : catalog?.stations.find(item => item.stationId === selectedStationId)
    const activeTarget = focusTarget === 'plot' && selectedPlot !== undefined
      ? {
        kind: 'plot' as const,
        id: selectedPlot.plotId,
        label: selectedPlot.plotName,
        ...(forecastResult?.forecastRunId !== undefined ? { dataBatch: { forecastRunId: forecastResult.forecastRunId } } : {}),
        ...(forecastResult !== null ? { timeWindow: { startTime: forecastResult.validFrom, endTime: forecastResult.validTo } } : {}),
      }
      : selectedStation !== undefined
        ? {
          kind: 'station' as const,
          id: selectedStation.stationId,
          label: selectedStation.stationName,
          ...(obsResult?.startTime && obsResult.endTime ? { timeWindow: { startTime: obsResult.startTime, endTime: obsResult.endTime } } : {}),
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
  }, [catalog, focusTarget, forecastResult, mode, obsResult, reportFocus, selectedPlotId, selectedStationId])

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
      setSelectedStationId(current => current ?? online[0]?.stationId ?? data.stations[0]?.stationId ?? null)
      setCompareIds(current => current.length >= 2 ? current : online.slice(0, 2).map(station => station.stationId))
      setSelectedPlotId(current => current ?? data.plots[0]?.plotId ?? null)
      if (fetchWeatherWarnings !== undefined) {
        void fetchWeatherWarnings().then(
          (result) => {
            if (catalogSeqRef.current === seq) setWarnings(result.warnings)
          },
          () => {
            if (catalogSeqRef.current === seq) setWarnings([])
          },
        )
      }
      if (fetchGrowthTopic !== undefined) {
        void fetchGrowthTopic().then(
          (result) => {
            if (catalogSeqRef.current !== seq) return
            setStageByPlot(new Map(result.items.map(item => [item.plotId, stageChipFromTopic(item)])))
          },
          () => {
            if (catalogSeqRef.current === seq) setStageByPlot(null)
          },
        )
      }
    } catch (error: unknown) {
      if (catalogSeqRef.current !== seq) return
      setCatalogError(error instanceof Error && error.message !== '' ? error.message : t('workbench.loadFailed'))
    } finally {
      if (catalogSeqRef.current === seq) setCatalogLoading(false)
    }
  }, [fetchCatalog, fetchGrowthTopic, fetchWeatherWarnings, onCatalogChange, t])

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  useEffect(() => {
    if (catalog === null) return
    const seq = ++querySeqRef.current
    setQueryError(null)

    if (mode === 'observations') {
      if (selectedStationId === null) return
      const station = catalog.stations.find(item => item.stationId === selectedStationId)
      if (station !== undefined && station.latest === null) {
        setObsResult(null)
        setQueryLoading(false)
        return
      }
      setQueryLoading(true)
      const obsPromise = obsCustomActive && appliedCustomRange !== null
        ? fetchStationObservations(selectedStationId, obsWindowHours, appliedCustomRange.start, appliedCustomRange.end)
        : fetchStationObservations(selectedStationId, obsWindowHours)
      void obsPromise.then(
        (result) => {
          if (querySeqRef.current !== seq) return
          setObsResult(result)
          setQueryLoading(false)
        },
        (error: unknown) => {
          if (querySeqRef.current !== seq) return
          setQueryError(error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'))
          setQueryLoading(false)
        },
      )
      return
    }

    if (mode === 'comparison') {
      if (compareIds.length < 2) {
        setCompareResult(null)
        setQueryLoading(false)
        return
      }
      setQueryLoading(true)
      void fetchStationComparison(compareIds, obsWindowHours).then(
        (result) => {
          if (querySeqRef.current !== seq) return
          setCompareResult(result)
          setQueryLoading(false)
        },
        (error: unknown) => {
          if (querySeqRef.current !== seq) return
          setQueryError(error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'))
          setQueryLoading(false)
        },
      )
      return
    }

    if (mode === 'forecast') {
      if (focusTarget === 'station' && selectedStationId !== null && fetchGridPointSeries !== undefined) {
        const station = catalog.stations.find(item => item.stationId === selectedStationId)
        if (station === undefined) return
        setQueryLoading(true)
        setForecastResult(null)
        void fetchGridPointSeries(station.longitude, station.latitude).then(
          (series) => {
            if (querySeqRef.current !== seq) return
            setStationForecastResult({
              stationId: station.stationId,
              issueTime: series.issueTime,
              rows: gridSeriesToForecastRows(series, forecastHours),
            })
            setQueryLoading(false)
          },
          (error: unknown) => {
            if (querySeqRef.current !== seq) return
            setStationForecastResult(null)
            setQueryError(error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'))
            setQueryLoading(false)
          },
        )
        return
      }
      if (selectedPlotId === null) return
      setStationForecastResult(null)
      setQueryLoading(true)
      if (listRiskRules !== undefined) void listRiskRules().then(
        rules => { if (querySeqRef.current === seq) setSixRules(rules) },
        () => { if (querySeqRef.current === seq) setSixRules([]) },
      )
      void fetchPlotForecast(selectedPlotId, forecastHours, forecastSource).then(
        (result) => {
          if (querySeqRef.current !== seq) return
          setForecastResult(result)
          setQueryLoading(false)
        },
        (error: unknown) => {
          if (querySeqRef.current !== seq) return
          setQueryError(error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'))
          setQueryLoading(false)
        },
      )
      return
    }
  }, [
    appliedCustomRange,
    listRiskRules,
    catalog,
    compareIds,
    fetchGridPointSeries,
    fetchPlotForecast,
    fetchStationComparison,
    fetchStationObservations,
    focusTarget,
    forecastHours,
    forecastSource,
    mode,
    obsCustomActive,
    obsWindowHours,
    refreshNonce,
    selectedPlotId,
    selectedStationId,
    t,
  ])

  const labels: MetricLabels = useMemo(() => ({
    temperature: t('metric.temperature'),
    humidity: t('metric.humidity'),
    windSpeed: t('metric.windSpeed'),
    precipitation: t('metric.precipitation'),
    soilMoisture: t('metric.soilMoisture'),
  }), [t])

  const stations = catalog?.stations ?? []
  const plots = catalog?.plots ?? []

  const filteredStations = useMemo(() => stations.filter(station =>
    matchesQuery(search, [station.stationId, station.stationName]),
  ), [search, stations])

  const filteredPlots = useMemo(() => plots.filter(plot =>
    matchesQuery(search, [plot.plotId, plot.plotName, plot.town, plot.village, plot.enterpriseName, plot.primaryStationId]),
  ), [plots, search])

  const plotGroups = useMemo(() => {
    const groups = new Map<string, AgriPlotSummary[]>()
    for (const plot of filteredPlots) {
      const key = plot.town.trim()
      const list = groups.get(key)
      if (list === undefined) groups.set(key, [plot])
      else list.push(plot)
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'zh-Hans-CN'))
  }, [filteredPlots])

  const selectedStation: AgriStationSummary | undefined = stations.find(item => item.stationId === selectedStationId)
  const selectedPlot: AgriPlotSummary | undefined = plots.find(item => item.plotId === selectedPlotId)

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

  const toggleCompareStation = (stationId: string): void => {
    setCompareIds((current) => {
      if (current.includes(stationId)) return current.filter(item => item !== stationId)
      return [...current, stationId]
    })
  }

  const isStationForecast = mode === 'forecast' && focusTarget === 'station' && fetchGridPointSeries !== undefined

  const canExportCsv =
    (mode === 'observations' && obsResult !== null && obsResult.rows.length > 0)
    || (isStationForecast && stationForecastResult !== null && stationForecastResult.rows.length > 0)
    || (mode === 'forecast' && !isStationForecast && forecastResult !== null && forecastResult.rows.length > 0)
    || (mode === 'comparison' && compareResult !== null && compareResult.series.some(item => item.rows.length > 0))

  const handleExportCsv = (): void => {
    if (mode === 'observations' && obsResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvStation'), t('workbench.csvTime'), t('workbench.csvQuality'), labels.temperature, labels.humidity, labels.windSpeed, labels.precipitation, labels.soilMoisture],
        obsResult.rows.map(row => [obsResult.stationId, row.time, row.quality, row.temperature, row.humidity, row.windSpeed, row.precipitation, row.soilMoisture]),
      )
      triggerCsvDownload(`observations-${obsResult.stationId}-${obsWindowHours}h.csv`, csv)
      return
    }
    if (mode === 'comparison' && compareResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvStation'), t('workbench.csvTime'), t('workbench.csvQuality'), labels[obsMetric]],
        compareResult.series.flatMap(station =>
          station.rows.map(row => [station.stationId, row.time, row.quality, row[obsMetric]]),
        ),
      )
      triggerCsvDownload(`comparison-${obsMetric}-${obsWindowHours}h.csv`, csv)
      return
    }
    if (isStationForecast && stationForecastResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvStation'), t('workbench.csvTime'), labels.temperature, labels.humidity, labels.windSpeed, labels.precipitation],
        stationForecastResult.rows.map(row => [
          stationForecastResult.stationId, row.time, row.temperature, row.humidity, row.windSpeed, row.precipitation,
        ]),
      )
      triggerCsvDownload(`forecast-${stationForecastResult.stationId}-${forecastHours}h.csv`, csv)
      return
    }
    if (mode === 'forecast' && forecastResult !== null) {
      const csv = buildCsv(
        [t('workbench.csvTime'), t('workbench.csvLeadHours'), t('workbench.csvStatus'), labels.temperature, labels.humidity, labels.windSpeed, labels.precipitation, labels.soilMoisture],
        forecastResult.rows.map(row => [row.time, row.leadHours, row.status, row.temperature, row.humidity, row.windSpeed, row.precipitation, row.soilMoisture]),
      )
      triggerCsvDownload(`forecast-${forecastResult.plotId}-${forecastHours}h.csv`, csv)
    }
  }

  const handleRefresh = (): void => {
    if (catalog === null) {
      void loadCatalog()
      return
    }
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
      setQueryError(error instanceof Error && error.message !== '' ? error.message : t('workbench.queryFailed'))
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
  const mapRisk = useMemo(() => evaluateRisk === undefined ? undefined : (
    (plotId: string): Promise<AgriRiskEvaluationResult> => evaluateRisk(plotId, forecastHours)
  ), [evaluateRisk, forecastHours, refreshNonce])
  const isStationMode = mode === 'observations' || mode === 'comparison'
  const forecastThresholds = forecastResult === null ? [] : forecastRuleThresholds(sixRules, forecastResult.growthStage.stageCode)
  const topWarning = warnings.length === 0 ? null : warnings.reduce((top, item) => severityRank(item.severity) > severityRank(top.severity) ? item : top)

  const activeSummaryLabel = mode === 'observations' || isStationForecast
    ? (selectedStation ? `${selectedStation.stationName} (${selectedStation.stationId})` : mode === 'forecast' ? t('workbench.modeForecast') : t('workbench.modeObservations'))
    : mode === 'comparison'
      ? `${t('workbench.modeComparison')} (${compareIds.length})`
      : selectedPlot
        ? `${selectedPlot.plotName} (${selectedPlot.plotId})`
        : t('workbench.modeForecast')

  const activeQuickReading = mode === 'observations' && selectedStation?.latest !== null && selectedStation?.latest !== undefined
    ? `${selectedStation.latest[obsMetric] ?? '—'} ${METRIC_UNITS[obsMetric]}`
    : null

  const topCenterModeSwitcher = (
    <div className={css.modePillBar} role="tablist" aria-label={t('workbench.pageTitle')}>
      {WEATHER_MODES.map(tab => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={mode === tab}
          className={mode === tab ? `${css.modePill} ${css.modePillActive}` : css.modePill}
          onClick={() => {
            if (tab === 'observations' && focusTarget === 'plot') setFocusTarget(null)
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
  )

  const topRightActions = (
    <div className={css.topToolGroup}>
      <Tooltip label={t('workbench.mapDetails')} side="bottom">
        <button
          type="button"
          className={sheetOpen ? `${css.glassIconBtn} ${css.glassIconBtnActive}` : css.glassIconBtn}
          aria-expanded={sheetOpen}
          aria-label={t('workbench.mapDetails')}
          onClick={() => {
            if (sheetOpen) setSheetOpen(false)
            else openWorkbenchSheet()
          }}
        >
          <IconDataOutlineRegular size={14} />
        </button>
      </Tooltip>
      <Tooltip label={t('workbench.refresh')} side="bottom">
        <button
          type="button"
          className={css.glassIconBtn}
          aria-label={t('workbench.refresh')}
          disabled={catalogLoading || queryLoading}
          onClick={handleRefresh}
        >
          <IconRefreshOutlineRegular size={14} />
        </button>
      </Tooltip>
      <Tooltip label={t('workbench.exportCsv')} side="bottom">
        <button
          type="button"
          className={css.glassIconBtn}
          aria-label={t('workbench.exportCsv')}
          disabled={!canExportCsv}
          onClick={handleExportCsv}
        >
          <IconDownloadOutlineRegular size={14} />
        </button>
      </Tooltip>
    </div>
  )

  const topLeftOverlay = (
    <div className={css.leftStack}>
      <div
        className={css.searchShell}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSearchFocused(false)
        }}
      >
        <div className={css.searchInputWrap}>
          <IconSearchOutlineRegular size={13} />
          <input
            type="search"
            className={css.searchInput}
            value={search}
            onFocus={() => { setSearchFocused(true) }}
            onChange={(event) => { setSearch(event.target.value) }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setSearch('')
                setSearchFocused(false)
                event.currentTarget.blur()
              }
            }}
            placeholder={isStationMode ? t('workbench.searchStations') : t('workbench.searchPlots')}
            aria-label={isStationMode ? t('workbench.searchStations') : t('workbench.searchPlots')}
          />
          {search === '' ? null : (
            <button
              type="button"
              className={css.searchClearBtn}
              aria-label={t('workbench.clearSearch')}
              onClick={() => { setSearch('') }}
            >
              <IconCloseOutlineRegular size={11} />
            </button>
          )}
        </div>

        {(searchFocused || search.trim() !== '') ? (
          <div
            className={css.searchDropdown}
            role="listbox"
            aria-label={isStationMode ? t('workbench.searchStations') : t('workbench.searchPlots')}
          >
            {isStationMode ? (
              filteredStations.length === 0 ? (
                <p className={css.emptyText}>{t('workbench.emptyStations')}</p>
              ) : filteredStations.map((station) => {
                const isSelected = mode === 'comparison'
                  ? compareIds.includes(station.stationId)
                  : selectedStationId === station.stationId
                const reading = station.latest?.[obsMetric] ?? null
                return (
                  <button
                    key={station.stationId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={isSelected ? `${css.searchResultRow} ${css.searchResultRowActive}` : css.searchResultRow}
                    onMouseDown={(event) => { event.preventDefault() }}
                    onClick={() => {
                      if (mode === 'comparison') toggleCompareStation(station.stationId)
                      else setSelectedStationId(station.stationId)
                      setFocusTarget('station')
                      setSearch('')
                      setSearchFocused(false)
                      openWorkbenchSheet()
                    }}
                  >
                    <span className={css.searchResultMain}>
                      <span className={`${css.statusDot} ${css[`dot_${station.status}`]}`} />
                      <span className={css.searchResultName}>{station.stationName}</span>
                    </span>
                    <span className={css.searchResultMeta}>
                      {reading === null ? station.stationId : `${reading}${METRIC_UNITS[obsMetric]}`}
                    </span>
                  </button>
                )
              })
            ) : filteredPlots.length === 0 ? (
              <p className={css.emptyText}>{t('workbench.emptyPlots')}</p>
            ) : plotGroups.map(([town, groupPlots]) => (
              <section key={town === '' ? '__unassigned' : town} className={css.plotGroup}>
                <div className={css.groupHeader}>
                  <span className={css.groupName}>{town === '' ? t('workbench.unassignedTown') : town}</span>
                  <span className={`${css.badge} ${css.badgeNeutral} ${css.mono}`}>{groupPlots.length}</span>
                </div>
                {groupPlots.map((plot) => {
                  const selected = selectedPlotId === plot.plotId
                  const stage = stageByPlot?.get(plot.plotId) ?? null
                  const stageKey = stage === null ? undefined : STAGE_KEYS[stage.stageCode]
                  return (
                    <button
                      key={plot.plotId}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={selected ? `${css.catalogItem} ${css.catalogItemSelected}` : css.catalogItem}
                      onMouseDown={(event) => { event.preventDefault() }}
                      onClick={() => {
                        setSelectedPlotId(plot.plotId)
                        setFocusTarget('plot')
                        setSearch('')
                        setSearchFocused(false)
                        openWorkbenchSheet()
                      }}
                    >
                      <div className={css.catalogTop}>
                        <span className={css.catalogName}>{plot.plotName}</span>
                        <span className={`${css.badge} ${css.badgeNeutral} ${css.mono}`}>{plot.plotId}</span>
                      </div>
                      <div className={css.catalogMeta}>
                        <span>{plot.village}</span>
                        <span>{plot.areaMu} {t('plot.mu')}</span>
                        {stageByPlot === null ? null : (
                          <span className={`${css.stageChip} ${stage === null ? '' : stagePhaseClass(stage.stageCode)}`}>
                            {stage === null ? t('workbench.stageMissing') : stageKey === undefined ? stage.stageName : t(stageKey)}
                          </span>
                        )}
                      </div>
                      <div className={css.catalogMeta}>
                        <span>{plot.variety}</span>
                        <span className={css.mono}>{plot.primaryStationId}</span>
                        {plot.stationRelationStatus === undefined ? null : (
                          <span className={`${css.badge} ${plot.stationRelationStatus === 'confirmed' ? css.badgeSuccess : css.badgeWarn}`}>
                            {plot.stationRelationStatus === 'confirmed'
                              ? t('workbench.stationRelationConfirmed')
                              : t('workbench.stationRelationPending')}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </section>
            ))}
          </div>
        ) : null}
      </div>

      {warnings.length > 0 && topWarning !== null ? (
        <details className={css.warningPill}>
          <summary className={css.warningPillSummary}>
            <IconWarningTriangleOutlineRegular size={13} />
            <span className={css.warningPillTitle}>{t('workbench.warningsTitle')}</span>
            <span className={`${css.badge} ${warningSeverityClass(topWarning.severity)} ${css.mono}`}>{warnings.length}</span>
            <span className={`${css.badge} ${warnings.some(warning => warning.isMock) ? css.badgeMock : css.badgeReal}`}>
              {warnings.some(warning => warning.isMock) ? t('workbench.warningDemo') : t('workbench.warningOfficial')}
            </span>
            <span className={css.warningPillHeadline}>{topWarning.headline}</span>
            <IconChevronDownOutlineRegular size={12} className={css.warningChevron} />
          </summary>
          <div className={css.warningPillBody}>
            {warnings.map(warning => (
              <div key={warning.warningId} className={css.warningItem}>
                <div className={css.titleRow}>
                  <span className={`${css.badge} ${warningSeverityClass(warning.severity)}`}>
                    {warning.hazardType} · {warning.severity}
                  </span>
                  <span className={`${css.badge} ${warning.isMock ? css.badgeMock : css.badgeReal}`}>
                    {warning.isMock ? t('workbench.warningDemo') : t('workbench.warningOfficial')}
                  </span>
                  <span className={css.warningHeadline}>{warning.headline}</span>
                </div>
                <div className={css.warningBody}>
                  {warning.content} ({formatLocalHour(warning.issuedAt)}{warning.expiresAt === null ? '' : ` – ${formatLocalHour(warning.expiresAt)}`})
                </div>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  )

  const canvasClass = !sheetOpen
    ? css.canvasPage
    : sheetExpanded
      ? `${css.canvasPage} ${css.canvasSheetTall}`
      : `${css.canvasPage} ${css.canvasSheetOpen}`

  const workbenchBottomSheet = (
    <section
      className={!sheetOpen
        ? `${css.bottomSheet} ${css.bottomSheetCollapsed}`
        : sheetExpanded
          ? `${css.bottomSheet} ${css.bottomSheetOpen} ${css.bottomSheetTall}`
          : `${css.bottomSheet} ${css.bottomSheetOpen}`}
      aria-label={t('workbench.mapDetails')}
    >
      {!sheetOpen ? (
        <button
          type="button"
          className={css.sheetHandleBar}
          aria-expanded={false}
          onClick={openWorkbenchSheet}
        >
          <span className={css.sheetGrabber} aria-hidden="true" />
          <span className={css.sheetHandleSummary}>
            <span className={css.sheetHandleTitle}>
              <span>{activeSummaryLabel}</span>
              {activeQuickReading === null ? null : (
                <span className={`${css.badge} ${css.badgeNeutral} ${css.mono}`}>{activeQuickReading}</span>
              )}
            </span>
            <span className={css.sheetHandleAction}>
              <IconChevronUpOutlineRegular size={13} />
              <span>{t('workbench.pullUpDetails')}</span>
            </span>
          </span>
        </button>
      ) : (
        <>
                <header className={css.sheetHeader}>
                  <div className={css.sheetGrabberRow}>
                    <span className={css.sheetGrabber} aria-hidden="true" />
                  </div>
                  <div className={css.sheetTitleRow}>
                    <div className={css.sheetTitleBlock}>
                      <h2 className={css.sheetTitle}>{activeSummaryLabel}</h2>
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
                    </div>
                    <div className={css.sheetHeaderActions}>
                      <button
                        type="button"
                        className={css.sheetIconBtn}
                        onClick={() => { setSheetExpanded(value => !value) }}
                      >
                        {sheetExpanded ? t('workbench.restoreSheet') : t('workbench.expandSheet')}
                      </button>
                      <button
                        type="button"
                        className={css.sheetIconBtn}
                        aria-label={t('workbench.collapseDetails')}
                        onClick={() => { setSheetOpen(false) }}
                      >
                        <IconChevronDownOutlineRegular size={13} />
                        <span>{t('workbench.collapseDetails')}</span>
                      </button>
                    </div>
                  </div>

                  <div className={css.sheetControlsRow}>
                    {mode === 'observations' || mode === 'comparison' ? (
                      <>
                        <div className={css.controlGroup}>
                          <span className={css.controlLabel}>{t('panel.visibleMetrics')}</span>
                          {METRICS.map((metric) => {
                            const active = mode === 'observations' ? obsMetrics.includes(metric) : obsMetric === metric
                            return (
                              <button
                                key={metric}
                                type="button"
                                aria-pressed={active}
                                className={active ? `${css.chip} ${css.chipActive}` : css.chip}
                                onClick={() => {
                                  if (mode === 'observations') toggleObsMetric(metric)
                                  else setObsMetric(metric)
                                }}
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
                          {mode === 'observations' ? (
                            <button
                              type="button"
                              className={obsCustomActive ? `${css.chip} ${css.chipActive}` : css.chip}
                              onClick={handleEnableCustomRange}
                            >
                              {t('workbench.windowCustom')}
                            </button>
                          ) : null}
                        </div>
                        {mode === 'observations' && obsCustomActive ? (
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
                        {mode === 'comparison' ? (
                          <div className={css.controlGroup}>
                            <button
                              type="button"
                              className={compareLayout === 'overlay' ? `${css.chip} ${css.chipActive}` : css.chip}
                              onClick={() => { setCompareLayout('overlay') }}
                            >
                              {t('workbench.layoutOverlay')}
                            </button>
                            <button
                              type="button"
                              className={compareLayout === 'split' ? `${css.chip} ${css.chipActive}` : css.chip}
                              onClick={() => { setCompareLayout('split') }}
                            >
                              {t('workbench.layoutSplit')}
                            </button>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <div className={css.controlGroup}>
                          <span className={css.controlLabel}>{t('workbench.windowLabel')}</span>
                          {FORECAST_WINDOWS.map(hours => (
                            <button
                              key={hours}
                              type="button"
                              className={forecastHours === hours ? `${css.chip} ${css.chipActive}` : css.chip}
                              onClick={() => { setForecastHours(hours) }}
                            >
                              {hours === 24
                                ? t('workbench.window24h')
                                : hours === 48
                                  ? t('workbench.window48h')
                                  : t('workbench.window72h')}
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
                                onClick={() => { setForecastSource(source) }}
                              >
                                {source === 'grid_forecast'
                                  ? t('workbench.forecastSourceGrid')
                                  : t('workbench.forecastSourceMock')}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className={css.controlGroup}>
                          <span className={css.controlLabel}>{t('panel.visibleMetrics')}</span>
                          {METRICS.map(metric => (
                            <button
                              key={metric}
                              type="button"
                              className={forecastMetrics.includes(metric) ? `${css.chip} ${css.chipActive}` : css.chip}
                              onClick={() => { toggleForecastMetric(metric) }}
                            >
                              {labels[metric]}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </header>

                <div className={css.sheetBody}>
                  {mode === 'observations' ? (
                    selectedStation !== undefined && selectedStation.latest === null ? (
                      <div className={css.sheetEmptyState}>{t('panel.offline')}</div>
                    ) : (
                      <section className={css.chartCard}>
                        <div className={css.sectionHeader}>
                          <h3 className={css.sectionTitle}>
                            {selectedStation ? `${selectedStation.stationName} (${selectedStation.stationId})` : t('workbench.modeObservations')}
                          </h3>
                          {obsResult === null ? null : (
                            <div className={css.metaInline}>
                              <span>{obsResult.startTime === null || obsResult.endTime === null ? '—' : `${formatLocalHour(obsResult.startTime)} – ${formatLocalHour(obsResult.endTime)}`}</span>
                              <span className={css.mono}>{obsResult.traceId}</span>
                            </div>
                          )}
                        </div>
                        {obsResult !== null && obsResult.rows.length > 0 ? (
                          <div className={css.chartContainer}>
                            <ObservationChart rows={obsResult.rows} metrics={obsMetrics} labels={labels} />
                          </div>
                        ) : (
                          <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
                        )}
                      </section>
                    )
                  ) : null}

                  {mode === 'comparison' ? (
                    compareIds.length < 2 ? (
                      <div className={css.sheetEmptyState}>{t('workbench.compareHint')}</div>
                    ) : (
                      <section className={css.chartCard}>
                        <div className={css.sectionHeader}>
                          <h3 className={css.sectionTitle}>
                            {t('workbench.compareSelected')}: {compareIds.join(', ')}
                          </h3>
                          {compareResult === null ? null : (
                            <div className={css.metaInline}>
                              <span>{formatLocalHour(compareResult.startTime)} – {formatLocalHour(compareResult.endTime)}</span>
                              <span className={css.mono}>{compareResult.traceId}</span>
                            </div>
                          )}
                        </div>
                        {compareResult !== null && compareResult.series.some(item => item.rows.length > 0) ? (
                          <div className={css.chartContainer}>
                            <ObservationComparisonChart stations={compareResult.series} metric={obsMetric} labels={labels} layout={compareLayout} />
                          </div>
                        ) : (
                          <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
                        )}
                      </section>
                    )
                  ) : null}

                  {mode === 'forecast' ? (
                    isStationForecast ? (
                      <section className={css.chartCard}>
                        <div className={css.sectionHeader}>
                          <h3 className={css.sectionTitle}>
                            {selectedStation ? `${selectedStation.stationName} (${selectedStation.stationId})` : t('workbench.modeForecast')}
                          </h3>
                          {stationForecastResult === null ? null : (
                            <div className={css.metaInline}>
                              <span>{t('panel.forecastIssuedAt')}: {formatLocalHour(stationForecastResult.issueTime)}</span>
                            </div>
                          )}
                        </div>
                        {stationForecastResult !== null && stationForecastResult.rows.length > 0 ? (
                          <div className={css.chartContainer}>
                            <ForecastTimeseriesChart
                              rows={stationForecastResult.rows}
                              metrics={forecastMetrics}
                              labels={labels}
                            />
                          </div>
                        ) : (
                          <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
                        )}
                      </section>
                    ) : (
                      <section className={css.chartCard}>
                        <div className={css.sectionHeader}>
                          <h3 className={css.sectionTitle}>
                            {selectedPlot ? `${selectedPlot.plotName} (${selectedPlot.plotId})` : t('workbench.modeForecast')}
                          </h3>
                          {forecastResult === null ? null : (
                            <div className={css.metaInline}>
                              <span>{t('workbench.growthStage')}: {forecastResult.growthStage.stageName}</span>
                              <span className={css.mono}>{t('workbench.forecastRun')}: {forecastResult.forecastRunId}</span>
                              {forecastResult.productRuns === undefined ? null : (
                                <span className={css.mono}>
                                  {t('workbench.productRuns')}: {Object.entries(forecastResult.productRuns)
                                    .map(([code, run]) => `${code} ${formatLocalHour(run.issueTime)}`)
                                    .join(' · ')}
                                </span>
                              )}
                              {forecastResult.precipitationProduct === undefined ? null : (
                                <span>{t('workbench.precipitationProduct')}: {forecastResult.precipitationProduct === 'pre_ots_12' ? 12 : 3}{t('workbench.riskHoursUnit')}</span>
                              )}
                              {forecastResult.missingProducts === undefined || forecastResult.missingProducts.length === 0 ? null : (
                                <span>{t('workbench.missingProducts')}: {forecastResult.missingProducts.join(', ')}</span>
                              )}
                              {forecastResult.stepHours != null ? (
                                <span>{t('workbench.forecastStep')}: {forecastResult.stepHours}{t('workbench.riskHoursUnit')}</span>
                              ) : null}
                              <span>{t('panel.forecastIssuedAt')}: {formatLocalHour(forecastResult.issueTime)}</span>
                              <span>{t('workbench.validRange')}: {formatLocalHour(forecastResult.validFrom)} – {formatLocalHour(forecastResult.validTo)}</span>
                            </div>
                          )}
                        </div>
                        {forecastThresholds.length > 0 ? (
                          <p className={css.thresholdNote}>{t('workbench.forecastThresholdNote')}</p>
                        ) : null}
                        {forecastResult !== null && forecastResult.rows.length > 0 ? (
                          <div className={css.chartContainer}>
                            <ForecastTimeseriesChart
                              rows={forecastResult.rows}
                              metrics={forecastMetrics}
                              labels={labels}
                              thresholds={forecastThresholds}
                            />
                          </div>
                        ) : (
                          <p className={css.emptyText}>{queryLoading ? t('workbench.loading') : t('workbench.noReadings')}</p>
                        )}
                      </section>
                    )
                  ) : null}
                </div>
        </>
      )}
    </section>
  )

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
          <WorkbenchMap
            t={t}
            controller={controller}
            {...(sendPrompt === undefined ? {} : { sendPrompt })}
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
            activeStationId={focusTarget === 'station' ? selectedStationId : null}
            activePlotId={focusTarget === 'plot' ? selectedPlotId : null}
            compareIds={compareIds}
            topLeftOverlay={topLeftOverlay}
            topCenterOverlay={topCenterModeSwitcher}
            topRightActions={topRightActions}
            bottomSheetOverlay={workbenchBottomSheet}
            hideLegendRow={sheetOpen && sheetExpanded}
            onTimelineModeChange={(next) => {
              if (next === 'forecast') onModeChange('forecast')
              else if (mode === 'forecast') onModeChange('observations')
            }}
            onStationSelect={(stationId) => {
              if (mode === 'comparison') toggleCompareStation(stationId)
              else if (mode === 'forecast' && fetchGridPointSeries !== undefined) {
                setSelectedStationId(stationId)
              } else {
                onModeChange('observations')
                setSelectedStationId(stationId)
              }
              setFocusTarget('station')
              openWorkbenchSheet()
            }}
            onPlotSelect={(plotId) => {
              setSelectedPlotId(plotId)
              setFocusTarget('plot')
              if (isStationMode) onModeChange('forecast')
              openWorkbenchSheet()
            }}
            fetchStationObservations={mapObservations}
            listForecastGrids={listForecastGrids}
            fetchGridOverlay={fetchGridOverlay}
            fetchGridSlice={fetchGridSlice}
            fetchGridPointSeries={fetchGridPointSeries}
            evaluateRisk={mapRisk}
          />

          {queryError === null ? null : (
            <div className={css.floatingNotice} role="alert">
              <span>{t('workbench.queryFailed')} ({queryError})</span>
              <button type="button" className={css.actionButton} onClick={handleRefresh}>
                {t('workbench.retry')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
