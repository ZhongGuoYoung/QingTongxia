/**
 * Module 2 seed-corn growth monitoring workbench built on {@link MapWorkbenchShell}.
 *
 * Features a clean top command bar (with search tucked inside the filter popover
 * and secondary analysis settings behind their trigger), full-bleed map without
 * a redundant top-left query box, large-font Spatial plot cards, task-adaptive
 * resizable right inspector, on-demand weather tracks, and
 * a freely draggable compact floating AI assistant capsule.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  AgriCatalogData,
  AgriPlotId,
  AgriStationId,
  AnnualPlanItem,
  GrowthWeatherSeriesQuery,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import {
  IconCheckOutlineRegular,
  IconChevronRightOutlineRegular,
  IconCloseOutlineRegular,
  IconDataOutlineRegular,
  IconDownloadOutlineRegular,
  IconEllipsisOutlineRegular,
  IconRefreshOutlineRegular,
  IconSlidersTwoOutlineRegular,
  IconSparkleRegular,
  IconUploadOutlineRegular,
  MenuSurface,
  Tooltip,
  useDismissOnOutsidePointer,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { AgriMap, type AgriMapLayerCapabilities } from '../../AgriMap.tsx'
import type { PlotStyleResolver } from '../../layer-render.ts'
import { MapTimelineBar } from '../../MapTimelineBar.tsx'
import { MapWorkbenchShell } from '../../MapWorkbenchShell.tsx'
import type { TimelineState } from '../../scene-store.ts'
import type { ActivePageFocus } from '../../workbench-bridge.ts'
import type { DisasterAssessTabParams } from '../../definition.tsx'
import { buildCsv, triggerCsvDownload } from '../csv-export.ts'
import { Flower, Records, type TownDrillFilter } from './Details.tsx'
import { GrowthFloweringView, type FloweringDiagFilter } from './GrowthFloweringView.tsx'
import { GrowthGanttView, type GanttRangeMode } from './GrowthGanttView.tsx'
import { GrowthTownsDashboard } from './GrowthTownsDashboard.tsx'
import { AnnualGuideBanner, CountdownBadge, dayOffset, DiagPill, PlotSummary, shortDate, StagePill } from './PlotSummary.tsx'
import { colors, formatDeparture, hasAnyImminent, imminent, incomplete, label, shift, stage, stageName, today, useMonitor, type MonitorActions, type Role } from './monitor.ts'
import { useGrowthAnalysis, type GrowthAnalysisActions } from './use-growth-analysis.ts'
import { Statistics } from './Weather.tsx'
import css from './Growth.module.css'
import viewCss from './GrowthViews.module.css'

/** Operations bound to the current workbench session. */
export interface GrowthInjected extends MonitorActions, Partial<GrowthAnalysisActions> {
  fetchCatalog(): Promise<AgriCatalogData>
  reportFocus(focus: ActivePageFocus | null): void
  draft?: (prompt: string) => void
  weather(id: string): void
  disaster?: ((context: DisasterAssessTabParams) => void) | undefined
}

type Props = Partial<PropsRuntime<'sidebar.right.pane.tab'>> & PropsLocale<'scene'> & InjectFace<GrowthInjected>
type WorkspaceView = 'spatial' | 'gantt' | 'towns'
type OverviewTab = 'list' | 'flowering' | 'reminders'
type DetailTab = 'summary' | 'flower' | 'records'

const GROWTH_LAYER_CAPABILITIES: AgriMapLayerCapabilities = {
  baseMap: true,
  parcels: true,
  metrics: false,
  stations: false,
  grid: false,
  windField: false,
  risk: false,
  warnings: false,
}

const NOOP_ANALYSIS_ACTIONS: GrowthAnalysisActions = {
  fetchGrowthWeatherSeries: () => Promise.reject(new Error('Weather series unavailable')),
  fetchGrowthFloweringAnalysis: () => Promise.reject(new Error('Flowering analysis unavailable')),
}

function reminderBasisText(
  t: Props['t'],
  sourceKind: string | undefined,
  isReference: boolean | undefined,
  determinationMethod: string | undefined,
): string {
  if (sourceKind === 'annual_plan_reference' || isReference) return t('growth.reminderBasisPlan')
  if (
    sourceKind === 'manual_verified'
    || sourceKind === 'field_observed'
    || sourceKind === 'onset_confirmed'
    || determinationMethod === 'observation'
    || determinationMethod === 'plot_observation'
  ) {
    return t('growth.reminderBasisManual')
  }
  return t('growth.reminderBasisCalendar')
}

function buildDaySlots(year: string, activeDay: string): readonly string[] {
  const seasonStart = `${year}-03-20`
  const seasonEnd = `${year}-10-20`
  const inSeason = activeDay >= seasonStart && activeDay <= seasonEnd
  const start = inSeason ? seasonStart : `${year}-01-01`
  const end = inSeason ? seasonEnd : `${year}-12-31`
  const count = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1
  return Array.from({ length: count }, (_, index) => shift(start, index))
}

/**
 * Render the module 2 seed-corn growth workbench with large-font cards,
 * multi-view switching, bidirectional map/list linkage, and draggable AI pill.
 * @param props - Session actions, tab runtime, and localized labels.
 * @returns The assembled module 2 workbench.
 */
export function GrowthMonitorPage(props: Props): ReactNode {
  const { t, fetchCatalog, reportFocus, useTabInfo, fetchGrowthWeatherSeries } = props
  const nav = useTabInfo?.()?.tab.navigation
  const [day, setDay] = useState(today)
  const [playing, play] = useState(false)
  const [role, setRole] = useState<Role>('female')
  const [activeView, setActiveView] = useState<WorkspaceView>('spatial')
  const [overviewTab, setOverviewTab] = useState<OverviewTab>('list')
  const [detailTab, setDetailTab] = useState<DetailTab>('summary')
  const [selected, select] = useState('')
  const [hoveredPlotId, setHoveredPlotId] = useState<string | null>(null)
  const [town, setTown] = useState('')
  const [enterprise, setEnterprise] = useState('')
  const [variety, setVariety] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [missing, setMissing] = useState(false)
  const [diagFilter, setDiagFilter] = useState<FloweringDiagFilter>('')
  const [stageFilter, setStageFilter] = useState('')
  const [pinnedScopeIds, setPinnedScopeIds] = useState<readonly string[] | null>(null)
  const [stationId, setStationId] = useState('')
  const [ganttRangeMode, setGanttRangeMode] = useState<GanttRangeMode>('recent')
  const [ganttShowReference, setGanttShowReference] = useState(true)
  const [ganttCollapsedTowns, setGanttCollapsedTowns] = useState<ReadonlySet<string>>(() => new Set())
  const [showGanttWeather, setShowGanttWeather] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [dataMenuOpen, setDataMenuOpen] = useState(false)
  const [guideExpanded, setGuideExpanded] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [catalog, setCatalog] = useState<AgriCatalogData>()
  const [mapError, setMapError] = useState('')
  const filterRef = useRef<HTMLDivElement>(null)
  const dataMenuRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { data, save, error, setError, notice, busy, reload } = useMonitor(props, day, t)

  const flowerListMode = activeView === 'spatial' && overviewTab === 'flowering'
  const flowerMode = activeView === 'spatial' && (selected !== '' ? detailTab === 'flower' : overviewTab === 'flowering')

  useDismissOnOutsidePointer(filterRef, filterOpen, setFilterOpen)
  useDismissOnOutsidePointer(dataMenuRef, dataMenuOpen, setDataMenuOpen)

  useEffect(() => {
    if (!filterOpen && !dataMenuOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (filterOpen) setFilterOpen(false)
      if (dataMenuOpen) setDataMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown) }
  }, [dataMenuOpen, filterOpen])

  useEffect(() => {
    const params = nav?.params
    if (!params || typeof params !== 'object') return
    const navSubTab = 'subTab' in params && typeof params.subTab === 'string' ? params.subTab : ''
    if (navSubTab !== '') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(navSubTab)) {
        setDay(navSubTab)
      } else if (navSubTab === 'flower' || navSubTab === 'flowering') {
        setActiveView('spatial')
        setOverviewTab('flowering')
        setDetailTab('flower')
        setInspectorOpen(true)
      } else if (navSubTab === 'towns' || navSubTab === 'stageStats') {
        setActiveView('towns')
        setInspectorOpen(false)
      } else if (navSubTab === 'gantt') {
        setActiveView('gantt')
        setInspectorOpen(false)
      } else if (navSubTab === 'reminders') {
        setActiveView('spatial')
        setOverviewTab('reminders')
        setInspectorOpen(true)
      } else if (navSubTab === 'records') {
        setActiveView('spatial')
        setDetailTab('records')
        setInspectorOpen(true)
      } else if (navSubTab === 'risks') {
        setActiveView('spatial')
        setDetailTab('summary')
        setInspectorOpen(true)
      }
    }
    if ('plotId' in params && typeof params.plotId === 'string' && params.plotId !== '') {
      select(params.plotId)
      setDetailTab(navSubTab === 'flower' || navSubTab === 'flowering' ? 'flower' : 'summary')
      setInspectorOpen(true)
    }
  }, [nav?.revision])

  useEffect(() => {
    let live = true
    void fetchCatalog().then(c => { if (live) setCatalog(c) }, e => { if (live) setMapError(String(e)) })
    return () => { live = false }
  }, [fetchCatalog])

  const all = useMemo(() => Object.values(data?.items_by_id ?? {}), [data?.items_by_id])
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const pinnedScopeSet = useMemo(
    () => (pinnedScopeIds === null ? null : new Set(pinnedScopeIds)),
    [pinnedScopeIds],
  )

  const scoped = useMemo(() => all.filter(item =>
    (!town || town === item.town)
    && (!enterprise || item.enterprise === enterprise)
    && (!variety || item.variety === variety)
    && (!pinnedScopeSet || pinnedScopeSet.has(item.plot_id))
    && (!normalizedQuery
      || item.plot_name.toLowerCase().includes(normalizedQuery)
      || item.plot_id.toLowerCase().includes(normalizedQuery)
      || item.town.toLowerCase().includes(normalizedQuery)
      || (item.variety?.toLowerCase().includes(normalizedQuery) ?? false))),
  [all, enterprise, normalizedQuery, pinnedScopeSet, town, variety])

  const filtered = useMemo(() => scoped.filter((item) => {
    const plotCode = item.land_status ? item.land_status.land_status : item[role].current?.stage_code ?? 'unknown'
    if (flowerListMode) {
      if (stageFilter && item.land_status?.land_status !== stageFilter) return false
      if (missing) return item.diagnosis.status === 'missing'
      if (diagFilter) return item.diagnosis.status === diagFilter
      return item.diagnosis.status !== 'missing'
    }
    if (stageFilter && plotCode !== stageFilter) return false
    return !missing || incomplete(item, role, false)
  }), [diagFilter, flowerListMode, missing, role, scoped, stageFilter])

  const p = filtered.find(item => item.plot_id === selected) ?? scoped.find(item => item.plot_id === selected)
  const plots = useMemo(
    () => (activeView === 'spatial' && !p && overviewTab === 'reminders' ? filtered.filter(item => hasAnyImminent(item, day)) : filtered),
    [activeView, day, filtered, overviewTab, p],
  )
  const visiblePlotIds = useMemo(() => new Set(plots.map(item => item.plot_id)), [plots])
  const hasNarrowingFilter = Boolean(
    town || enterprise || variety || normalizedQuery || stageFilter || missing || diagFilter || pinnedScopeIds !== null,
  )
  const highlightedPlotIds = useMemo<readonly string[] | null>(
    () => (hasNarrowingFilter ? plots.map(item => item.plot_id) : null),
    [hasNarrowingFilter, plots],
  )

  const switchOverviewTab = useCallback((nextTab: OverviewTab) => {
    if (overviewTab === 'flowering' && nextTab !== 'flowering' && (missing || diagFilter)) {
      setPinnedScopeIds(plots.map(item => item.plot_id))
      setMissing(false)
      setDiagFilter('')
    }
    if (nextTab === 'flowering') {
      setDiagFilter('')
      setStageFilter('')
    }
    setOverviewTab(nextTab)
    play(false)
  }, [diagFilter, missing, overviewTab, plots])

  const switchView = useCallback((nextView: WorkspaceView) => {
    if (activeView === 'spatial' && overviewTab === 'flowering' && nextView !== 'spatial' && (missing || diagFilter)) {
      setPinnedScopeIds(plots.map(item => item.plot_id))
      setMissing(false)
      setDiagFilter('')
    }
    setActiveView(nextView)
    play(false)
    if (nextView === 'spatial') {
      setInspectorOpen(true)
    } else {
      setInspectorOpen(false)
    }
  }, [activeView, diagFilter, missing, overviewTab, plots])

  const pick = useCallback((id: string) => {
    select(id)
    play(false)
    setDetailTab(overviewTab === 'flowering' ? 'flower' : 'summary')
    setInspectorOpen(true)
    if (activeView === 'gantt') setShowGanttWeather(true)
  }, [activeView, overviewTab])

  const availableStations = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of all) {
      if (item.station_id) {
        const stationMeta = catalog?.stations.find(st => st.stationId === item.station_id)
        map.set(item.station_id, stationMeta?.stationName ?? item.station_id)
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }))
  }, [all, catalog?.stations])

  const effectiveStationId = stationId || p?.station_id || availableStations[0]?.id || ''
  const year = day.slice(0, 4)

  const analysisActions = useMemo<GrowthAnalysisActions>(() => ({
    fetchGrowthWeatherSeries: fetchGrowthWeatherSeries ?? NOOP_ANALYSIS_ACTIONS.fetchGrowthWeatherSeries,
    fetchGrowthFloweringAnalysis: NOOP_ANALYSIS_ACTIONS.fetchGrowthFloweringAnalysis,
  }), [fetchGrowthWeatherSeries])

  const currentToday = today()
  const currentTodayYear = currentToday.slice(0, 4)
  const weatherAsOf = year === currentTodayYear
    ? currentToday
    : year < currentTodayYear
      ? `${year}-12-31`
      : day

  const weatherQuery = useMemo<GrowthWeatherSeriesQuery | null>(() => {
    if (!fetchGrowthWeatherSeries || !data || activeView !== 'gantt' || !showGanttWeather) return null
    const base = {
      year: Number(year),
      start_day: `${year}-01-01`,
      end_day: `${year}-12-31`,
      as_of_day: weatherAsOf,
      revision: data.version,
    }
    if (p) {
      return { ...base, target_type: 'plot', target_id: p.plot_id as AgriPlotId }
    }
    if (!effectiveStationId) return null
    return { ...base, target_type: 'station', target_id: effectiveStationId as AgriStationId }
  }, [activeView, data, effectiveStationId, fetchGrowthWeatherSeries, p, showGanttWeather, weatherAsOf, year])

  const analysisGeneration = `${year}:${data?.version ?? 0}`
  const { weather: weatherAnalysis } = useGrowthAnalysis(
    analysisActions, weatherQuery, null, analysisGeneration,
  )

  const planByCode = useMemo(() => {
    const map = new Map<string, AnnualPlanItem>()
    for (const item of data?.annual_plan ?? []) map.set(item.stage_code, item)
    return map
  }, [data?.annual_plan])

  const kpiStats = useMemo(() => {
    let inFieldArea = 0
    let inFieldCount = 0
    let imminentCount = 0
    let incompleteCount = 0
    const stageCounts = new Map<string, { code: string; label: string; color: string; count: number; departures: Set<number> }>()
    const diagCounts = { risk: 0, pending: 0, good: 0, missing: 0 }
    for (const item of scoped) {
      if (!item.land_status) {
        inFieldCount += 1
        inFieldArea += item.area_mu ?? 0
        const code = item[role].current?.stage_code ?? 'unknown'
        const name = data?.stages[code] ?? stage(t, item, role)
        const existing = stageCounts.get(code) ?? { code, label: name, color: colors[code] ?? '#949ca5', count: 0, departures: new Set<number>() }
        existing.count += 1
        const dep = item[role].departure_days
        if (typeof dep === 'number' && Number.isFinite(dep)) {
          existing.departures.add(dep)
        }
        stageCounts.set(code, existing)
      } else {
        const landCode = item.land_status.land_status
        const existing = stageCounts.get(landCode) ?? {
          code: landCode,
          label: label(t, landCode),
          color: colors[landCode] ?? '#949ca5',
          count: 0,
          departures: new Set<number>(),
        }
        existing.count += 1
        stageCounts.set(landCode, existing)
      }
      if (hasAnyImminent(item, day)) imminentCount += 1
      if (incomplete(item, role, false)) incompleteCount += 1
      const status = item.diagnosis.status
      if (status === 'risk' || status === 'pending' || status === 'good' || status === 'missing') {
        diagCounts[status] += 1
      }
    }
    let dominant: { code: string; label: string; color: string; pct: number } | null = null
    for (const entry of stageCounts.values()) {
      if (!(entry.code in (data?.stages ?? {}))) continue
      const pct = inFieldCount > 0 ? Math.round((entry.count / inFieldCount) * 100) : 0
      if (!dominant || pct > dominant.pct) {
        dominant = {
          code: entry.code,
          label: entry.label,
          color: entry.color,
          pct,
        }
      }
    }
    return {
      inFieldArea,
      inFieldCount,
      imminentCount,
      incompleteCount,
      stageCounts,
      dominant,
      diagCounts,
    }
  }, [data?.stages, day, role, scoped, t])

  const activeGuideCode = flowerMode
    ? 'tasseling_silking'
    : (stageFilter && planByCode.has(stageFilter) ? stageFilter : kpiStats.dominant?.code ?? '')
  const activeGuidePlan = activeGuideCode ? planByCode.get(activeGuideCode) : undefined
  const activeGuideDeparture = (() => {
    if (!activeGuideCode) return null
    const entry = kpiStats.stageCounts.get(activeGuideCode)
    if (!entry || entry.departures.size !== 1) return null
    return [...entry.departures][0] ?? null
  })()

  const focusPlotIds = useMemo<readonly string[]>(() => {
    if (p) return [p.plot_id]
    if (hasNarrowingFilter) return plots.map(item => item.plot_id)
    return []
  }, [hasNarrowingFilter, p, plots])

  useEffect(() => {
    const focusSubTab = p ? detailTab : activeView === 'spatial' ? overviewTab : activeView
    reportFocus({
      module: 'growth',
      subTab: focusSubTab,
      dirty: false,
      ...(p && data ? {
        target: {
          kind: 'plot' as const,
          id: p.plot_id,
          label: p.plot_name,
          subKey: day,
          timeWindow: { startTime: `${day}T00:00:00+08:00`, endTime: `${day}T23:59:59+08:00` },
          dataBatch: { datasetVersion: String(data.version) },
        },
      } : {}),
    })
    return () => { reportFocus(null) }
  }, [activeView, data, day, detailTab, overviewTab, p, reportFocus])

  const reset = useCallback((): void => {
    select('')
    setShowGanttWeather(false)
  }, [])

  const handleDrillTown = useCallback((townName: string, filter: TownDrillFilter = 'all') => {
    setTown(townName)
    select('')
    setMissing(false)
    setStageFilter('')
    setDiagFilter('')
    setOverviewTab(filter === 'imminent' ? 'reminders' : 'list')
    setActiveView('spatial')
    setInspectorOpen(true)
  }, [])

  const handleBrushPlots = useCallback((ids: readonly string[]) => {
    setPinnedScopeIds(ids.length > 0 ? ids : null)
  }, [])

  const exportPatrolCsv = (): void => {
    setDataMenuOpen(false)
    const headers = [t('growth.plot'), t('growth.town'), t('growth.variety'), t('growth.area'), t('growth.female'), t('growth.male'), t('growth.status'), t('growth.date'), t('growth.version'), t('growth.origin')]
    const rows = plots.map(item => [
      `${item.plot_name} (${item.plot_id})`,
      item.town,
      item.variety ?? '',
      item.area_mu ?? '',
      stage(t, item, 'female'),
      stage(t, item, 'male'),
      label(t, item.diagnosis.status), day, data?.version ?? '', item.mock ? t('growth.mock') : t('growth.realData'),
    ])
    triggerCsvDownload(`growth-patrol-${day}.csv`, buildCsv(headers, rows))
  }

  const template = async (): Promise<void> => {
    setDataMenuOpen(false)
    try {
      const result = await props.fetchGrowthMonitor(day, true)
      if (!result.template) { setError(t('growth.badFile')); return }
      const a = document.createElement('a')
      a.href = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + result.template
      a.download = 'growth.xlsx'
      a.click()
    } catch (cause) { setError(String(cause)) }
  }

  const importFile = async (file: File): Promise<void> => {
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 6000000) { setError(t('growth.badFile')); return }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      let value = ''
      for (let i = 0; i < bytes.length; i += 8192) value += String.fromCharCode(...bytes.subarray(i, i + 8192))
      await save({ kind: 'excel', content: btoa(value) })
    } catch (cause) { setError(String(cause)) }
  }

  const mapFetchCatalog = useMemo(
    () => (catalog === undefined ? undefined : () => Promise.resolve(catalog)),
    [catalog],
  )

  const itemsById = data?.items_by_id
  const plotStyleResolver = useCallback<PlotStyleResolver>((id) => {
    const item = itemsById?.[id]
    if (item === undefined) return null
    const active = visiblePlotIds.has(id)
    let code = flowerMode ? item.diagnosis.status : item[role].current?.stage_code ?? 'unknown'
    if (item.land_status) code = item.land_status.land_status
    const highlight = !flowerMode && imminent(item, role, day)
    const femaleCode = item.land_status ? item.land_status.land_status : item.female.current?.stage_code ?? 'unknown'
    const maleCode = item.land_status ? item.land_status.land_status : item.male.current?.stage_code ?? 'unknown'
    return {
      fillColor: active ? colors[code] ?? '#919ba2' : '#aaa',
      fillOpacity: active ? 0.84 : 0.21,
      weight: id === selected ? 4 : highlight ? 2.5 : 1.5,
      color: id === selected ? '#ffffff' : highlight ? '#d97706' : '#293d3c',
      dashArray: highlight ? '5 3' : '',
      interactive: active,
      tooltipCard: {
        title: item.plot_name,
        ...(item.area_mu === null ? {} : { meta: `${item.area_mu} ${t('growth.mu')}` }),
        badges: [
          { label: `${t('growth.female')} · ${stage(t, item, 'female')}`, color: colors[femaleCode] ?? '#949ca5' },
          { label: `${t('growth.male')} · ${stage(t, item, 'male')}`, color: colors[maleCode] ?? '#949ca5' },
          { label: label(t, item.diagnosis.status), color: colors[item.diagnosis.status] ?? '#949ca5' },
        ],
      },
    }
  }, [day, flowerMode, itemsById, role, selected, t, visiblePlotIds])

  const daySlots = useMemo(() => buildDaySlots(year, day), [day, year])
  const dayIndex = Math.max(0, daySlots.indexOf(day))
  const growthTimeline = useMemo<TimelineState>(() => ({
    slots: daySlots,
    activeIndex: dayIndex,
    mode: 'observation',
    pivotIndex: 0,
    playing: playing && data !== undefined && !error,
  }), [data, dayIndex, daySlots, error, playing])

  const stages = data?.stages ?? {}
  const activeFilterChips: { key: string; text: string; clear: () => void }[] = [
    ...(normalizedQuery ? [{ key: 'search', text: searchQuery.trim(), clear: () => { setSearchQuery(''); reset() } }] : []),
    ...(town ? [{ key: 'town', text: town, clear: () => { setTown(''); reset() } }] : []),
    ...(enterprise ? [{ key: 'enterprise', text: enterprise, clear: () => { setEnterprise(''); reset() } }] : []),
    ...(variety ? [{ key: 'variety', text: variety, clear: () => { setVariety(''); reset() } }] : []),
    ...(stageFilter ? [{ key: 'stage', text: stageName(t, stageFilter, stages), clear: () => { setStageFilter(''); reset() } }] : []),
    ...(diagFilter ? [{ key: 'diag', text: label(t, diagFilter), clear: () => { setDiagFilter(''); reset() } }] : []),
    ...(missing ? [{ key: 'missing', text: t('growth.kpiIncomplete'), clear: () => { setMissing(false); reset() } }] : []),
    ...(pinnedScopeIds !== null ? [{
      key: 'scope',
      text: `${t('growth.brushScope')} · ${pinnedScopeIds.length}`,
      clear: () => { setPinnedScopeIds(null); setMissing(false); setDiagFilter(''); reset() },
    }] : []),
  ]

  const hasDemoShortcut = catalog?.sourceKind === 'mock' || all.some(item => item.mock)
  const isOffSeason = data !== undefined && all.length > 0 && kpiStats.inFieldCount === 0 && !p && activeView === 'spatial'

  const filterSelect = (key: 'town' | 'enterprise' | 'variety', current: string, change: (s: string) => void): ReactNode => (
    <label className={css.filterField}>
      <span className={css.filterFieldLabel}>{key === 'town' ? t('growth.town') : t(`growth.${key}`)}</span>
      <select
        className={css.hudSelect}
        aria-label={t(`growth.${key}`)}
        value={current}
        onChange={(e) => { change(e.target.value); reset() }}
      >
        <option value="">{key === 'town' ? t('growth.allTowns') : t(`growth.${key}`)}</option>
        {[...new Set(all.map(item => item[key]))].map(s => s && <option key={s}>{s}</option>)}
      </select>
    </label>
  )

  const dataMenuControl = (
    <div ref={dataMenuRef} className={css.popoverAnchor}>
      {data?.permissions.write && (
        <input
          ref={fileInputRef}
          className={css.hiddenFileInput}
          type="file"
          accept=".xlsx"
          aria-label={t('growth.import')}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void importFile(file)
            e.target.value = ''
          }}
        />
      )}
      <button
        type="button"
        className={dataMenuOpen ? `${viewCss.commandBtn} ${viewCss.commandBtnActive}` : viewCss.commandBtn}
        aria-expanded={dataMenuOpen}
        aria-haspopup="menu"
        onClick={() => { setDataMenuOpen(open => !open) }}
      >
        <IconEllipsisOutlineRegular size={14} />
        <span>{t('growth.dataActions')}</span>
      </button>
      {dataMenuOpen && (
        <MenuSurface compact className={css.dataMenuPopover} role="menu">
          <button
            type="button"
            role="menuitem"
            className={css.dataMenuItem}
            disabled={plots.length === 0}
            onClick={exportPatrolCsv}
          >
            <IconDownloadOutlineRegular size={14} />
            <span>{t('growth.exportPatrol')}</span>
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={pinnedScopeIds !== null}
            className={css.dataMenuItem}
            onClick={() => {
              setPinnedScopeIds(current => (current === null ? plots.map(item => item.plot_id) : null))
              setDataMenuOpen(false)
            }}
          >
            <IconCheckOutlineRegular size={14} />
            <span>{t('growth.pinScope')}</span>
          </button>
          {data?.permissions.write && (
            <>
              <button type="button" role="menuitem" className={css.dataMenuItem} onClick={() => { void template() }}>
                <IconDownloadOutlineRegular size={14} />
                <span>{t('growth.template')}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className={css.dataMenuItem}
                onClick={() => {
                  setDataMenuOpen(false)
                  fileInputRef.current?.click()
                }}
              >
                <IconUploadOutlineRegular size={14} />
                <span>{t('growth.import')}</span>
              </button>
            </>
          )}
        </MenuSurface>
      )}
    </div>
  )

  const hideInspector = activeView === 'towns'

  const topBar = (
    <div className={viewCss.commandBar}>
      <div className={viewCss.commandLeft}>
        <div className={viewCss.viewSwitcher} role="group" aria-label={t('module.growthMonitor.pageTitle')}>
          {(
            [
              ['spatial', t('growth.viewSpatial')],
              ['gantt', t('growth.viewGantt')],
              ['towns', t('growth.viewTowns')],
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeView === id}
              className={activeView === id ? `${viewCss.viewTab} ${viewCss.viewTabActive}` : viewCss.viewTab}
              onClick={() => { switchView(id) }}
            >
              {text}
            </button>
          ))}
        </div>

        {!flowerMode && (
          <div className={viewCss.parentToggle} role="group" aria-label={t('growth.parent')}>
            {(['female', 'male'] as const).map(r => (
              <button
                key={r}
                type="button"
                className={role === r ? `${viewCss.parentChip} ${viewCss.parentChipActive}` : viewCss.parentChip}
                aria-pressed={role === r}
                onClick={() => { setRole(r) }}
              >
                {label(t, r)}
              </button>
            ))}
          </div>
        )}

        <div ref={filterRef} className={css.popoverAnchor}>
          <button
            type="button"
            className={filterOpen || activeFilterChips.length > 0 ? `${viewCss.commandBtn} ${viewCss.commandBtnActive}` : viewCss.commandBtn}
            aria-expanded={filterOpen}
            onClick={() => { setFilterOpen(open => !open) }}
          >
            <IconSlidersTwoOutlineRegular size={13} />
            <span>{t('growth.filters')}</span>
            {activeFilterChips.length > 0 && <span className={css.filterCountBadge}>{activeFilterChips.length}</span>}
          </button>
          {filterOpen && (
            <div className={css.filterPopover} role="dialog" aria-label={t('growth.filters')}>
              <label className={css.filterField}>
                <span className={css.filterFieldLabel}>{t('growth.searchKeyword')}</span>
                <input
                  type="search"
                  className={viewCss.searchInput}
                  aria-label={t('growth.searchPlots')}
                  placeholder={t('growth.searchPlots')}
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value) }}
                />
              </label>
              {filterSelect('town', town, setTown)}
              {filterSelect('enterprise', enterprise, setEnterprise)}
              {filterSelect('variety', variety, setVariety)}
              {activeFilterChips.length > 0 && (
                <button
                  type="button"
                  className={css.filterClearBtn}
                  onClick={() => {
                    setSearchQuery('')
                    setTown('')
                    setEnterprise('')
                    setVariety('')
                    setStageFilter('')
                    setDiagFilter('')
                    setMissing(false)
                    setPinnedScopeIds(null)
                    reset()
                  }}
                >
                  {t('growth.clearFilters')}
                </button>
              )}
            </div>
          )}
        </div>

        {activeFilterChips.map(item => (
          <button
            key={item.key}
            type="button"
            className={css.activeFilterChip}
            aria-label={`${t('growth.removeFilter')}：${item.text}`}
            onClick={item.clear}
          >
            <span>{item.text}</span>
            <IconCloseOutlineRegular size={10} />
          </button>
        ))}

        {all.some(item => item.mock) && <span className={css.mockTag}>{t('growth.mock')}</span>}
      </div>

      <div className={viewCss.commandRight}>
        {dataMenuControl}

        <Tooltip label={t('growth.refresh')} side="bottom">
          <button
            type="button"
            className={viewCss.commandBtn}
            aria-label={t('growth.refresh')}
            disabled={busy}
            onClick={reload}
          >
            <IconRefreshOutlineRegular size={14} />
          </button>
        </Tooltip>

        {!hideInspector && !inspectorOpen && (
          <button
            type="button"
            className={viewCss.commandBtn}
            aria-expanded={false}
            onClick={() => { setInspectorOpen(true) }}
          >
            <IconDataOutlineRegular size={14} />
            <span>{t('growth.expandPanel')}</span>
          </button>
        )}
      </div>
    </div>
  )

  const landKeys = (['not_sown', 'sowing_unconfirmed', 'harvested', 'fallow'] as const)
    .filter(k => all.some(item => item.land_status?.land_status === k))
  const legendKeys = [...Object.keys(stages), 'unknown', ...landKeys]
  const flowerLegendStatuses = ['risk', 'pending', 'good', 'missing'] as const
  const legendOverlay = flowerMode ? (
    <div className={css.legendCapsule} role="region" aria-label={t('growth.legend')}>
      {flowerLegendStatuses.map(status => (
        <span key={status} className={css.legendItem}>
          <i className={css.legendSwatch} style={{ background: colors[status] }} aria-hidden="true" />
          <span>{label(t, status)}</span>
        </span>
      ))}
    </div>
  ) : (
    <div className={css.legendCapsule} role="region" aria-label={t('growth.legend')}>
      {legendKeys.map(k => (
        <span key={k} className={css.legendItem}>
          <i className={css.legendSwatch} style={{ background: colors[k] }} aria-hidden="true" />
          <span>{stages[k] ?? label(t, k)}</span>
        </span>
      ))}
    </div>
  )

  const bottomTimelineBar = (
    <MapTimelineBar
      variant="compact"
      granularity="day"
      showModeSwitch={false}
      intervalMs={950}
      loop={false}
      timeline={growthTimeline}
      t={t}
      onScrub={(index) => {
        const next = daySlots[index]
        if (next !== undefined) setDay(next)
      }}
      onTogglePlay={play}
      leadingActions={(
        <>
          <input
            className={css.timelineDateInput}
            aria-label={t('growth.date')}
            type="date"
            value={day}
            onChange={(e) => { if (e.target.value) { setDay(e.target.value); play(false) } }}
          />
          <button type="button" className={css.timelineActionBtn} onClick={() => { play(false); setDay(today()) }}>
            {t('growth.today')}
          </button>
          {hasDemoShortcut && (
            <button type="button" className={css.timelineActionBtn} onClick={() => { play(false); setDay('2026-07-01') }}>
              {t('growth.demo')}
            </button>
          )}
        </>
      )}
    />
  )

  const detailTabKeys: readonly DetailTab[] = ['summary', 'flower', 'records']
  const overviewTabItems: readonly { readonly id: OverviewTab; readonly label: string }[] = [
    { id: 'list', label: t('growth.list') },
    { id: 'flowering', label: t('growth.viewFlowering') },
    { id: 'reminders', label: t('growth.reminders') },
  ]

  const inspectorControls = data ? (
    <div className={css.tabStrip}>
      {p ? detailTabKeys.map(k => (
        <button
          key={k}
          type="button"
          className={detailTab === k ? `${css.tabChip} ${css.tabChipActive}` : css.tabChip}
          aria-pressed={detailTab === k}
          onClick={() => { setDetailTab(k); play(false) }}
        >
          {t(`growth.${k}`)}
        </button>
      )) : overviewTabItems.map(item => (
        <button
          key={item.id}
          type="button"
          className={overviewTab === item.id ? `${css.tabChip} ${css.tabChipActive}` : css.tabChip}
          aria-pressed={overviewTab === item.id}
          onClick={() => { switchOverviewTab(item.id) }}
        >
          {item.label}
        </button>
      ))}
    </div>
  ) : null

  const activeStageEntries = data
    ? [...Object.keys(data.stages), 'unknown', ...landKeys]
      .map(code => ({
        code,
        name: data.stages[code] ?? label(t, code),
        count: kpiStats.stageCounts.get(code)?.count ?? 0,
        color: colors[code] ?? '#949ca5',
      }))
      .filter(entry => entry.count > 0)
    : []

  const compactGuideBar = activeGuidePlan && !p && overviewTab === 'list' && !isOffSeason ? (
    <div className={viewCss.guideCompactBar}>
      <div className={viewCss.guideCompactHead}>
        <div className={viewCss.guideCompactMain}>
          <span>{activeGuidePlan.stage_name}</span>
          {activeGuidePlan.core_risks[0] && (
            <span className={viewCss.guideRiskTag}>{activeGuidePlan.core_risks[0]}</span>
          )}
          {formatDeparture(t, activeGuideDeparture) && (
            <span className={viewCss.guideDepartureTag}>{formatDeparture(t, activeGuideDeparture)}</span>
          )}
        </div>
        <button
          type="button"
          className={viewCss.guideToggleBtn}
          aria-expanded={guideExpanded}
          onClick={() => { setGuideExpanded(open => !open) }}
        >
          {t('growth.guideToggle')}
        </button>
      </div>
      {guideExpanded && (
        <AnnualGuideBanner plan={activeGuidePlan} departureDays={activeGuideDeparture} t={t} />
      )}
    </div>
  ) : null

  const stageDistributionBar = data && !p && activeStageEntries.length > 0 ? (
    <div className={viewCss.stageBarCard}>
      <div className={viewCss.stageBarTrack} aria-label={t('growth.stageDistTitle')}>
        {activeStageEntries.map(entry => (
          <span
            key={entry.code}
            className={viewCss.stageBarSeg}
            title={`${entry.name} ${entry.count}${t('growth.plotsUnit')}`}
            style={{
              flex: entry.count,
              background: entry.color,
              opacity: stageFilter && stageFilter !== entry.code ? 0.3 : 1,
            }}
          />
        ))}
      </div>
      <div className={viewCss.stageChipRow} role="group" aria-label={t('growth.stageDistTitle')}>
        {activeStageEntries.map((entry) => {
          const active = stageFilter === entry.code
          return (
            <button
              key={entry.code}
              type="button"
              aria-pressed={active}
              className={active ? `${viewCss.stageChipBtn} ${viewCss.stageChipBtnActive}` : viewCss.stageChipBtn}
              onClick={() => {
                setStageFilter(current => (current === entry.code ? '' : entry.code))
                reset()
              }}
            >
              <i className={css.kpiDot} style={{ background: entry.color }} aria-hidden="true" />
              <span>{entry.name}</span>
              <span>{entry.count}</span>
            </button>
          )
        })}
      </div>
    </div>
  ) : null

  const spatialKpiStrip = data && !p ? (
    <div className={viewCss.kpiGridLarge}>
      <button
        type="button"
        className={!missing && !stageFilter ? `${viewCss.kpiCardLarge} ${viewCss.kpiCardLargeActive}` : viewCss.kpiCardLarge}
        onClick={() => { setMissing(false); setStageFilter(''); reset() }}
      >
        <span className={viewCss.kpiLabelLarge}>{t('growth.kpiInField')}</span>
        <span className={viewCss.kpiNumberLarge}>
          {kpiStats.inFieldArea.toFixed(0)}
          <small className={viewCss.kpiUnitLarge}>{t('growth.mu')} · {kpiStats.inFieldCount}{t('growth.plotsUnit')}</small>
        </span>
      </button>

      <button
        type="button"
        className={viewCss.kpiCardLarge}
        onClick={() => {
          setActiveView('spatial')
          setOverviewTab('flowering')
          setMissing(false)
          setStageFilter('')
          setDiagFilter(kpiStats.diagCounts.risk > 0 ? 'risk' : '')
          setInspectorOpen(true)
          reset()
        }}
      >
        <span className={viewCss.kpiLabelLarge}>
          <i className={css.kpiDot} style={{ background: '#de5934' }} aria-hidden="true" />
          <span>{t('growth.kpiFlowerRisk')}</span>
        </span>
        <span className={kpiStats.diagCounts.risk > 0 ? `${viewCss.kpiNumberLarge} ${viewCss.kpiNumberRisk}` : viewCss.kpiNumberLarge}>
          {kpiStats.diagCounts.risk}
          <small className={viewCss.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
        </span>
      </button>

      <button
        type="button"
        className={viewCss.kpiCardLarge}
        onClick={() => {
          setActiveView('spatial')
          setOverviewTab('reminders')
          setInspectorOpen(true)
          reset()
        }}
      >
        <span className={viewCss.kpiLabelLarge}>
          <i className={css.kpiDot} style={{ background: '#d97706' }} aria-hidden="true" />
          <span>{t('growth.kpiImminent')}</span>
        </span>
        <span className={kpiStats.imminentCount > 0 ? `${viewCss.kpiNumberLarge} ${viewCss.kpiNumberWarn}` : viewCss.kpiNumberLarge}>
          {kpiStats.imminentCount}
          <small className={viewCss.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
        </span>
      </button>

      <button
        type="button"
        className={missing ? `${viewCss.kpiCardLarge} ${viewCss.kpiCardLargeActive}` : viewCss.kpiCardLarge}
        aria-pressed={missing}
        aria-label={t('growth.incomplete')}
        onClick={() => { setMissing(value => !value); reset() }}
      >
        <span className={viewCss.kpiLabelLarge}>
          <i className={css.kpiDot} style={{ background: colors.unknown }} aria-hidden="true" />
          <span>{t('growth.kpiIncomplete')}</span>
        </span>
        <span className={viewCss.kpiNumberLarge}>
          {kpiStats.incompleteCount}
          <small className={viewCss.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
        </span>
      </button>
    </div>
  ) : null

  const inspectorBody = (
    <div className={css.drawer}>
      {!data && !error && t('growth.loading')}
      {data && <>
        {!p && overviewTab === 'flowering' && (
          <GrowthFloweringView
            docked
            plots={plots}
            day={day}
            t={t}
            diagCounts={kpiStats.diagCounts}
            diagFilter={diagFilter}
            missing={missing}
            selectedPlotId={selected}
            hoveredPlotId={hoveredPlotId}
            onDiagFilterChange={(next) => { setDiagFilter(next); reset() }}
            onMissingChange={(next) => { setMissing(next); reset() }}
            onSelectPlot={pick}
            onHoverPlot={setHoveredPlotId}
            onBrushPlots={handleBrushPlots}
          />
        )}
        {!p && overviewTab === 'list' && compactGuideBar}
        {!p && overviewTab === 'list' && spatialKpiStrip}
        {!p && overviewTab === 'list' && stageDistributionBar}
        {p && detailTab === 'summary' && (
          <PlotSummary
            plot={p}
            data={data}
            day={day}
            role={role}
            t={t}
          />
        )}
        {p && detailTab === 'summary' && <Statistics plots={[p]} data={data} role={role} t={t} />}
        {p && detailTab === 'records' && <Records key={p.plot_id + day + role} t={t} data={data} save={save} p={p} role={role} />}
        {p && detailTab === 'flower' && <Flower p={p} data={data} t={t} save={save} />}

        {!p && overviewTab === 'reminders' && (() => {
          const reminderEntries = plots.flatMap(item =>
            (['female', 'male'] as const)
              .filter(parentRole => imminent(item, parentRole, day))
              .map((parentRole) => {
                const line = item[parentRole]
                const next = line.reminder ? { code: line.reminder.stage_code, start: line.reminder.onset } : line.upcoming
                const days = line.reminder ? line.reminder.days_until : (next ? dayOffset(day, next.start) : null)
                const nextPlan = next ? planByCode.get(next.code) : undefined
                const basis = reminderBasisText(t, line.reminder?.source_kind ?? line.upcoming?.source_kind, line.reference, line.current?.determination_method)
                return { item, parentRole, line, next, days, nextPlan, basis }
              }),
          ).sort((a, b) => (a.days ?? 99) - (b.days ?? 99) || a.item.plot_id.localeCompare(b.item.plot_id))
          const groupedReminders = [...Map.groupBy(reminderEntries, entry => entry.item.town)]
          return (
            <div className={css.reminderSection}>
              <p className={css.sourceMicro}>{t('growth.reminderHint')}</p>
              {props.draft && reminderEntries.length > 0 && (
                <div className={css.reminderToolbar}>
                  <button
                    type="button"
                    className={css.aiDraftBtn}
                    onClick={() => props.draft?.([
                      t('growth.transitionPrompt'), day, `${t('growth.version')}${data.version}`,
                      ...reminderEntries.map(({ item, parentRole, line, next, nextPlan, basis }) => [
                        item.plot_id,
                        item.plot_name,
                        label(t, parentRole),
                        item.mock ? t('growth.mock') : '',
                        stage(t, item, parentRole),
                        next ? stageName(t, next.code, data.stages) : '',
                        next?.start ?? '',
                        `${t('growth.reminderBasisLabel')}:${basis}`,
                        nextPlan && nextPlan.core_risks.length > 0 ? `${t('growth.reminderRisksLabel')}:${nextPlan.core_risks.join('/')}` : '',
                        nextPlan?.service_focus ? `${t('growth.reminderFocusLabel')}:${nextPlan.service_focus}` : '',
                        line.draft ?? '',
                        line.handled ? t('growth.done') : t('growth.reminderPending'),
                      ].filter(Boolean).join(' · ')),
                    ].join('\n'))}
                  >
                    <IconSparkleRegular size={14} />
                    <span>{t('growth.askTransition')}</span>
                  </button>
                </div>
              )}
              {groupedReminders.map(([townName, entries]) => {
                const uniquePlots = new Map(entries.map(entry => [entry.item.plot_id, entry.item]))
                const townArea = [...uniquePlots.values()].reduce((sum, plot) => sum + (plot.area_mu ?? 0), 0)
                return (
                  <div key={townName} className={css.reminderGroup}>
                    <div className={css.groupHead}>
                      {townName} · {uniquePlots.size}{t('growth.plotsUnit')} · {townArea.toFixed(0)} {t('growth.mu')}
                    </div>
                    {entries.map(({ item, parentRole, line, next, days, nextPlan, basis }) => {
                      const nextStageLabel = next ? stageName(t, next.code, data.stages) : ''
                      const countdownText = days === null
                        ? ''
                        : days === 0
                          ? t('growth.reminderToday')
                          : t('growth.reminderDaysRemaining', { days })
                      return (
                        <div
                          key={`${item.plot_id}:${parentRole}`}
                          className={hoveredPlotId === item.plot_id ? `${css.reminderRow} ${viewCss.plotRowHovered}` : css.reminderRow}
                          onMouseEnter={() => { setHoveredPlotId(item.plot_id) }}
                          onMouseLeave={() => { setHoveredPlotId(null) }}
                        >
                          <div className={css.reminderMain}>
                            <div className={css.reminderTopLine}>
                              <div className={css.reminderPlot}>
                                <button
                                  type="button"
                                  className={viewCss.plotCardName}
                                  onClick={() => {
                                    setRole(parentRole)
                                    pick(item.plot_id)
                                  }}
                                >
                                  {item.plot_name}
                                </button>
                                <span className={css.metaChip}>{label(t, parentRole)}</span>
                                {item.area_mu !== null && (
                                  <span className={css.plotSubMeta}>{item.area_mu} {t('growth.mu')}</span>
                                )}
                              </div>
                              <div className={css.reminderShift}>
                                <StagePill t={t} plot={item} role={parentRole} />
                                {next && (
                                  <>
                                    <IconChevronRightOutlineRegular size={13} className={css.flowArrow} />
                                    <span className={css.nextStageName}>
                                      {t('growth.reminderExpected', { date: shortDate(next.start), stage: nextStageLabel })}
                                    </span>
                                    {countdownText && (
                                      <span className={`${css.countdownPill} ${css.countdownPillUrgent}`}>
                                        {countdownText}
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>

                            <div className={css.reminderMetaGrid}>
                              <div className={css.reminderMetaRow}>
                                <span className={css.reminderMetaKey}>{t('growth.reminderBasisLabel')}：</span>
                                <span className={css.reminderMetaVal}>{basis}</span>
                              </div>
                              <div className={css.reminderMetaRow}>
                                <span className={css.reminderMetaKey}>{t('growth.reminderRisksLabel')}：</span>
                                {nextPlan && nextPlan.core_risks.length > 0 ? (
                                  <span className={css.reminderRiskTags}>
                                    {nextPlan.core_risks.map(risk => (
                                      <span key={risk} className={css.reminderRiskTag}>{risk}</span>
                                    ))}
                                  </span>
                                ) : (
                                  <span className={css.reminderMetaVal}>—</span>
                                )}
                              </div>
                              <div className={css.reminderMetaRow}>
                                <span className={css.reminderMetaKey}>{t('growth.reminderFocusLabel')}：</span>
                                <span className={css.reminderMetaVal}>{nextPlan?.service_focus || '—'}</span>
                              </div>
                            </div>

                            {line.draft && <details className={css.draft}><summary>{t('growth.wxDraft')}</summary><p>{line.draft}</p></details>}
                          </div>

                          <div className={css.reminderStatusCol}>
                            <span className={line.handled ? `${css.reminderStatusBadge} ${css.reminderStatusBadgeDone}` : css.reminderStatusBadge}>
                              {t('growth.reminderStatusLabel')}：{line.handled ? t('growth.done') : t('growth.reminderPending')}
                            </span>
                            <button
                              type="button"
                              className={line.handled ? `${css.handleBtn} ${css.handleBtnDone}` : css.handleBtn}
                              disabled={!data.permissions.write}
                              aria-pressed={line.handled}
                              onClick={() => {
                                void save({
                                  kind: 'reminder',
                                  plot_id: item.plot_id,
                                  role: parentRole,
                                  day,
                                  handled: !line.handled,
                                  ...(line.reminder ? { stage_code: line.reminder.stage_code, onset: line.reminder.onset } : {}),
                                })
                              }}
                            >
                              {line.handled && <IconCheckOutlineRegular size={13} />}
                              <span>{line.handled ? t('growth.done') : t('growth.handle')}</span>
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )
        })()}

        {!p && overviewTab === 'list' && (
          <div className={viewCss.plotCardList} onMouseLeave={() => { setHoveredPlotId(null) }}>
            {[...Map.groupBy(plots, item => item.town)].map(([townName, rows]) => (
              <div key={townName} className={viewCss.plotGroupBlock}>
                <div className={viewCss.plotGroupHeader}>
                  <span>{townName} · {rows.length}{t('growth.plotsUnit')}</span>
                  <span>{rows.reduce((sum, item) => sum + (item.area_mu ?? 0), 0).toFixed(0)} {t('growth.mu')}</span>
                </div>
                {rows.map((item) => {
                  const cardClass = item.plot_id === selected
                    ? `${viewCss.plotCard} ${viewCss.plotCardSelected}`
                    : item.plot_id === hoveredPlotId
                      ? `${viewCss.plotCard} ${viewCss.plotCardHovered}`
                      : viewCss.plotCard
                  return (
                    <div
                      key={item.plot_id}
                      className={cardClass}
                      onMouseEnter={() => { setHoveredPlotId(item.plot_id) }}
                      onClick={() => { pick(item.plot_id) }}
                    >
                      <div className={viewCss.plotCardTop}>
                        <button
                          type="button"
                          className={viewCss.plotCardName}
                          onClick={(event) => {
                            event.stopPropagation()
                            pick(item.plot_id)
                          }}
                        >
                          {item.plot_name}
                        </button>
                        <StagePill t={t} plot={item} role={role} />
                      </div>
                      <div className={viewCss.plotCardBottom}>
                        <span className={viewCss.plotCardMeta}>
                          {item.area_mu !== null && <span>{item.area_mu}{t('growth.mu')}</span>}
                          {item.variety && <span>· {item.variety}</span>}
                        </span>
                        <span className={viewCss.plotCardSignals}>
                          <CountdownBadge t={t} plot={item} role={role} day={day} stages={data.stages} />
                          <DiagPill t={t} status={item.diagnosis.status} />
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        )}
        {overviewTab !== 'flowering' && !plots.length && <p className={css.emptyState}>{t('growth.empty')}</p>}
      </>}
    </div>
  )

  const primaryStage = activeView === 'spatial' ? (
    <div className={css.mapStage}>
      <AgriMap
        t={t}
        variant="sidebar"
        hideTimeline
        topLeftOverlay={null}
        showChartDock={false}
        showInfoCards={false}
        showWarningsLayerToggle={false}
        focusPlotIds={focusPlotIds}
        hoveredPlotId={hoveredPlotId}
        onPlotHover={setHoveredPlotId}
        highlightedPlotIds={highlightedPlotIds}
        layerCapabilities={GROWTH_LAYER_CAPABILITIES}
        {...(mapFetchCatalog === undefined ? {} : { fetchCatalog: mapFetchCatalog })}
        plotStyleResolver={plotStyleResolver}
        onPlotSelect={pick}
        legendOverlay={legendOverlay}
      />
    </div>
  ) : activeView === 'gantt' ? (
    data ? (
      <GrowthGanttView
        data={data}
        plots={plots}
        day={day}
        role={role}
        t={t}
        selectedPlotId={selected}
        selectedPlotName={p?.plot_name}
        hoveredPlotId={hoveredPlotId}
        rangeMode={ganttRangeMode}
        onRangeModeChange={setGanttRangeMode}
        showReference={ganttShowReference}
        onToggleReference={() => { setGanttShowReference(value => !value) }}
        collapsedTowns={ganttCollapsedTowns}
        onCollapsedTownsChange={setGanttCollapsedTowns}
        showWeather={showGanttWeather}
        onToggleWeather={() => { setShowGanttWeather(value => !value) }}
        availableStations={availableStations}
        selectedStationId={effectiveStationId}
        onSelectStation={setStationId}
        weatherSeries={weatherAnalysis.data}
        weatherLoading={weatherAnalysis.loading}
        weatherError={weatherAnalysis.error}
        onRetryWeather={weatherAnalysis.retry}
        onSelectPlot={pick}
        onHoverPlot={setHoveredPlotId}
        onBrushPlots={handleBrushPlots}
      />
    ) : (
      <div className={css.drawer}>{!error && t('growth.loading')}</div>
    )
  ) : data ? (
    <GrowthTownsDashboard
      data={data}
      plots={plots}
      role={role}
      day={day}
      t={t}
      inFieldArea={kpiStats.inFieldArea}
      inFieldCount={kpiStats.inFieldCount}
      riskCount={kpiStats.diagCounts.risk}
      imminentCount={kpiStats.imminentCount}
      save={save}
      {...(props.draft === undefined ? {} : { draft: props.draft })}
      onDrillTown={handleDrillTown}
      onOpenFloweringRisk={() => {
        setActiveView('spatial')
        setOverviewTab('flowering')
        setMissing(false)
        setDiagFilter(kpiStats.diagCounts.risk > 0 ? 'risk' : '')
        setInspectorOpen(true)
        reset()
      }}
      onOpenReminders={() => {
        setActiveView('spatial')
        select('')
        setOverviewTab('reminders')
        setInspectorOpen(true)
      }}
    />
  ) : (
    <div className={css.drawer}>{!error && t('growth.loading')}</div>
  )

  const overlays = (
    <>
      {isOffSeason && (
        <div className={css.offSeasonOverlay}>
          <div className={css.offSeasonCard} role="region" aria-label={t('growth.offSeasonTitle')}>
            <h3 className={css.offSeasonTitle}>{t('growth.offSeasonTitle')}</h3>
            <p className={css.offSeasonDesc}>{t('growth.offSeasonDesc')}</p>
            {hasDemoShortcut && (
              <button
                type="button"
                className={css.offSeasonCtaBtn}
                onClick={() => { play(false); setDay('2026-07-01') }}
              >
                {t('growth.jumpDemoSeason')}
              </button>
            )}
          </div>
        </div>
      )}
      {(error || mapError) && <div role="alert" className={css.floatingWarning}>{error || mapError}</div>}
      {notice && <div role="status" className={css.floatingNotice}>{notice}</div>}
    </>
  )

  const inspectorTitle = p ? p.plot_name : t('module.growthMonitor.pageTitle')
  const inspectorMeta = !p && data ? <span className={css.metaBadge}>{plots.length}{t('growth.plotsUnit')} · {day}</span> : null
  const inspectorLeading = p ? (
    <button type="button" className={css.sheetToolBtn} onClick={reset}>{t('growth.back')}</button>
  ) : null
  const inspectorHeaderActions = p ? (
    <>
      <button type="button" className={css.sheetToolBtn} onClick={() => { props.weather(p.plot_id) }}>
        {t('growth.weatherBoardShort')}
      </button>
      {props.disaster && (
        <button type="button" className={css.sheetToolBtn} onClick={() => {
          const line = p[role]
          const interval = line.intervals.find(iv => iv.code === line.current?.stage_code && iv.start <= day && iv.end >= day)
          let stageCode = line.current?.stage_code
          if (detailTab === 'flower') stageCode = 'tasseling_silking'
          let startDay = interval?.start ?? day
          let endDay = interval?.end ?? day
          if (detailTab === 'flower' && p.male.window && p.female.window) {
            const start = p.male.window.start > p.female.window.start ? p.male.window.start : p.female.window.start
            const end = p.male.window.end < p.female.window.end ? p.male.window.end : p.female.window.end
            if (start <= end) { startDay = start; endDay = end }
          }
          props.disaster?.({ plotId: p.plot_id as AgriPlotId, ...(stageCode ? { stageCode } : {}), startDay, endDay, simulated: p.mock })
        }}>
          {t('growth.openDisaster')}
        </button>
      )}
    </>
  ) : null

  return (
    <fieldset disabled={busy} className={css.page}>
      <MapWorkbenchShell
        topBar={topBar}
        primary={primaryStage}
        inspector={inspectorBody}
        inspectorOpen={inspectorOpen}
        onInspectorOpenChange={setInspectorOpen}
        hideInspector={hideInspector}
        inspectorAriaLabel={t('module.growthMonitor.pageTitle')}
        inspectorTitle={inspectorTitle}
        inspectorTitleLeading={inspectorLeading}
        inspectorTitleMeta={inspectorMeta}
        inspectorHeaderActions={inspectorHeaderActions}
        inspectorControls={inspectorControls}
        collapseInspectorLabel={t('growth.collapsePanel')}
        resizeInspectorLabel={t('growth.resizePanel')}
        closeInspectorOnEscape={activeView === 'gantt' && !filterOpen && !dataMenuOpen}
        bottomBar={bottomTimelineBar}
        overlays={overlays}
        mobileSheet={{
          ariaLabel: t('module.growthMonitor.pageTitle'),
          title: inspectorTitle,
          collapsedBadge: inspectorMeta,
          titleLeading: inspectorLeading,
          titleMeta: inspectorMeta,
          headerActions: inspectorHeaderActions,
          controls: inspectorControls,
          pullUpLabel: t('workbench.pullUpDetails'),
          expandLabel: t('workbench.expandSheet'),
          restoreLabel: t('workbench.restoreSheet'),
          collapseLabel: t('workbench.collapseDetails'),
          closeOnEscape: !filterOpen && !dataMenuOpen,
        }}
      />
    </fieldset>
  )
}
