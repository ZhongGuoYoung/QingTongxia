/**
 * Module 3 (disaster monitoring and assessment) main center-pane page.
 *
 * Covers workspace A (dual-track risk scan, parcel risk map, separated observation and
 * forecast trigger lists, township summary, plot inspector with manual review, and
 * official warnings bar) and workspace B (event ledger, plot-by-plot field verification,
 * and Template B disaster impact assessment drafting).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AgriCatalogData,
  AgriDisasterEventCreateRequest,
  AgriDisasterEventDetail,
  AgriDisasterEventPlotUpsertRequest,
  AgriDisasterEventStatus,
  AgriDisasterEventSummary,
  AgriRiskScanDetail,
  AgriRiskScanSummary,
  AgriRiskScanTriggerItem,
  AgriRiskScenarioOption,
  AgriRiskTrack,
  AgriWeatherWarning,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { MapWorkbenchShell } from '../../MapWorkbenchShell.tsx'
import type { DisasterAssessTabParams } from '../../definition.tsx'
import { DisasterTopBar } from './DisasterTopBar.tsx'
import { EventLedgerView, type LedgerPlotOption } from './EventLedgerView.tsx'
import { EventVerifyView } from './EventVerifyView.tsx'
import { ImpactDraftPanel } from './ImpactDraftPanel.tsx'
import { OfficialWarningBar } from './OfficialWarningBar.tsx'
import { PlotRiskInspector } from './PlotRiskInspector.tsx'
import { RiskMapView } from './RiskMapView.tsx'
import { TownSummaryView } from './TownSummaryView.tsx'
import { TriggerListView } from './TriggerListView.tsx'
import type {
  DisasterFilters,
  DisasterInjected,
  DisasterMonitorView,
  DisasterWorkspaceTab,
} from './types.ts'
import { mergeRiskPlots, selectRiskMapRegion, selectRiskPlots, summarizeRiskTowns } from './risk-selection.ts'
import css from './Disaster.module.css'

/** Full component props injected by the center-pane tab slot for {@link DisasterAssessPage}. */
export type DisasterAssessPageProps =
  & Partial<PropsRuntime<'sidebar.right.pane.tab'>>
  & PropsLocale<'scene'>
  & InjectFace<DisasterInjected>

const DEFAULT_FILTERS: DisasterFilters = {
  track: 'all',
  hazard: '',
  town: '',
  level: '',
  landStatus: '',
  forecastHours: 72,
  obsHours: 72,
  scenarioId: '',
}

function readTabParams(raw: unknown): DisasterAssessTabParams {
  if (!raw || typeof raw !== 'object') return {}
  return raw as DisasterAssessTabParams
}

function matchesTrigger(item: AgriRiskScanTriggerItem, filters: DisasterFilters): boolean {
  if (filters.hazard && item.hazard !== filters.hazard) return false
  if (filters.town && (item.town ?? '') !== filters.town) return false
  if (filters.level === 'not_sown' && item.landStatus !== 'not_sown') return false
  if (filters.level && filters.level !== 'not_sown' && item.riskLevel !== filters.level) return false
  if (filters.landStatus && (item.landStatus ?? '') !== filters.landStatus) return false
  return true
}

/**
 * Render the module 3 disaster monitoring and assessment workbench page.
 * @param props - Locale helper, tab runtime hook, and injected scan/navigation actions.
 * @returns The interactive disaster monitoring page.
 */
export function DisasterAssessPage({
  t,
  useTabInfo,
  fetchCatalog,
  runRiskScan,
  listRiskScans,
  getRiskScan,
  retryRiskScanFailed,
  listRiskAssessments,
  getRiskAssessment,
  reviewRiskAssessment,
  exportRiskThematicMap,
  fetchWeatherWarnings,
  listRiskScenarios,
  draftPrompt,
  reportFocus,
  openGrowth,
  openFarming,
  openProducts,
  createDisasterEvent,
  listDisasterEvents,
  getDisasterEvent,
  updateDisasterEvent,
  upsertDisasterEventPlot,
  deleteDisasterEventPlot,
  draftDisasterEventImpact,
  submitDisasterEventProduct,
}: DisasterAssessPageProps): ReactNode {
  const navParams = readTabParams(useTabInfo?.()?.tab.navigation?.params)
  const [workspace, setWorkspace] = useState<DisasterWorkspaceTab>(
    navParams.subTab === 'events' ? 'events' : 'monitoring',
  )
  const [view, setView] = useState<DisasterMonitorView>(
    navParams.subTab === 'list' ? 'list' : navParams.subTab === 'towns' ? 'towns' : 'map',
  )
  const [filters, setFilters] = useState<DisasterFilters>(DEFAULT_FILTERS)
  const [catalog, setCatalog] = useState<AgriCatalogData | null>(null)
  const [scans, setScans] = useState<readonly AgriRiskScanSummary[]>([])
  const [detail, setDetail] = useState<AgriRiskScanDetail | null>(null)
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(
    typeof navParams.plotId === 'string' ? navParams.plotId : null,
  )
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(
    typeof navParams.assessmentId === 'string' ? navParams.assessmentId : null,
  )
  const [inspectorOpen, setInspectorOpen] = useState(
    typeof navParams.plotId === 'string' || typeof navParams.assessmentId === 'string',
  )
  const [loading, setLoading] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scenarios, setScenarios] = useState<readonly AgriRiskScenarioOption[]>([])
  const [warnings, setWarnings] = useState<readonly AgriWeatherWarning[]>([])
  const [warningError, setWarningError] = useState<string | null>(null)
  const [warningRefresh, setWarningRefresh] = useState(0)
  const [events, setEvents] = useState<readonly AgriDisasterEventSummary[]>([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [eventStatusFilter, setEventStatusFilter] = useState<'' | AgriDisasterEventStatus>('')
  const [eventHazardFilter, setEventHazardFilter] = useState('')
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<AgriDisasterEventDetail | null>(null)
  const [eventDetailLoading, setEventDetailLoading] = useState(false)
  const [registeringTriggerKey, setRegisteringTriggerKey] = useState<string | null>(null)
  const [registeringWarningId, setRegisteringWarningId] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // React to deep-link navigation updates from growth monitoring.
  useEffect(() => {
    if (navParams.subTab === 'events') setWorkspace('events')
    else if (navParams.subTab === 'list') { setWorkspace('monitoring'); setView('list') }
    else if (navParams.subTab === 'towns') { setWorkspace('monitoring'); setView('towns') }
    if (typeof navParams.plotId === 'string') {
      setSelectedPlotId(navParams.plotId)
      setInspectorOpen(true)
    }
    if (typeof navParams.assessmentId === 'string') {
      setSelectedAssessmentId(navParams.assessmentId)
      setInspectorOpen(true)
    }
  }, [navParams.assessmentId, navParams.plotId, navParams.subTab])

  const loadScanDetail = useCallback(async (scanId: string) => {
    if (!getRiskScan || !scanId) return
    setLoading(true)
    setError(null)
    try {
      const next = await getRiskScan(scanId)
      if (mountedRef.current) setDetail(next)
    } catch (err) {
      if (mountedRef.current) setError(err instanceof Error ? err.message : t('disaster.error.loadScan'))
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [getRiskScan, t])

  useEffect(() => {
    if (!fetchCatalog) return
    void fetchCatalog().then(
      res => { if (mountedRef.current) setCatalog(res) },
      () => { /* catalog errors surface through empty map state */ },
    )
  }, [fetchCatalog])

  useEffect(() => {
    if (!listRiskScenarios) return
    void listRiskScenarios().then(
      items => { if (mountedRef.current) setScenarios(items) },
      () => { /* keep live-data option when scenario list cannot load */ },
    )
  }, [listRiskScenarios])

  const activeWarningScenarioId = filters.scenarioId || detail?.scan.scenarioId || undefined

  useEffect(() => {
    if (!fetchWeatherWarnings) return
    let cancelled = false
    setWarningError(null)
    void fetchWeatherWarnings('640381', activeWarningScenarioId).then(
      res => {
        if (!cancelled && mountedRef.current) setWarnings(res.warnings)
      },
      err => {
        if (!cancelled && mountedRef.current) {
          setWarnings([])
          setWarningError(err instanceof Error ? err.message : t('disaster.error.loadScan'))
        }
      },
    )
    return () => { cancelled = true }
  }, [activeWarningScenarioId, fetchWeatherWarnings, t, warningRefresh])

  useEffect(() => {
    if (!listRiskScans) return
    setLoading(true)
    setError(null)
    void listRiskScans({ limit: 30 }).then(
      async (res) => {
        if (!mountedRef.current) return
        setScans(res.scans)
        const latest = res.scans[0]
        if (latest && getRiskScan) {
          try {
            const loaded = await getRiskScan(latest.scanId)
            if (mountedRef.current) setDetail(loaded)
          } catch (err) {
            if (mountedRef.current) setError(err instanceof Error ? err.message : t('disaster.error.loadScan'))
          }
        }
        if (mountedRef.current) setLoading(false)
      },
      (err) => {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : t('disaster.error.loadScan'))
          setLoading(false)
        }
      },
    )
  }, [getRiskScan, listRiskScans, t])

  const handleRunScan = useCallback(async () => {
    if (!runRiskScan) {
      setError(t('disaster.error.serviceUnavailable'))
      return
    }
    setScanning(true)
    setError(null)
    try {
      const tracks = filters.track === 'all' ? (['observation', 'forecast'] as const) : ([filters.track] as const)
      const created = await runRiskScan({
        tracks,
        obsWindowHours: filters.obsHours,
        forecastWindowHours: filters.forecastHours,
        ...(filters.scenarioId ? { scenarioId: filters.scenarioId } : {}),
      })
      if (!mountedRef.current) return
      setDetail(created)
      setScans(prev => [created.scan, ...prev.filter(item => item.scanId !== created.scan.scanId)])
    } catch (err) {
      if (mountedRef.current) setError(err instanceof Error ? err.message : t('disaster.error.runScan'))
    } finally {
      if (mountedRef.current) setScanning(false)
    }
  }, [filters.forecastHours, filters.obsHours, filters.scenarioId, filters.track, runRiskScan, t])

  const handleRetryFailed = useCallback(async () => {
    if (!retryRiskScanFailed || !detail?.scan.scanId) return
    setRetrying(true)
    setError(null)
    try {
      const updated = await retryRiskScanFailed(detail.scan.scanId)
      if (!mountedRef.current) return
      setDetail(updated)
      setScans(prev => [updated.scan, ...prev.filter(item => item.scanId !== updated.scan.scanId)])
    } catch (err) {
      if (mountedRef.current) setError(err instanceof Error ? err.message : t('disaster.error.retryFailed'))
    } finally {
      if (mountedRef.current) setRetrying(false)
    }
  }, [detail?.scan.scanId, retryRiskScanFailed, t])

  const handleFiltersChange = useCallback((patch: Partial<DisasterFilters>) => {
    setFilters(prev => ({ ...prev, ...patch }))
  }, [])

  const selectedPlots = useMemo(
    () => selectRiskPlots(detail?.plotSummaries ?? [], filters, [
      ...(detail?.observationTriggers ?? []), ...(detail?.forecastTriggers ?? []),
    ]),
    [detail?.plotSummaries, detail?.observationTriggers, detail?.forecastTriggers, filters],
  )
  const plotSummaryMap = useMemo(
    () => {
      const all = mergeRiskPlots((detail?.plotSummaries ?? []).filter(
        item => filters.track === 'all' || item.track === filters.track,
      ))
      return new Map([...all, ...mergeRiskPlots(selectedPlots)])
    },
    [detail?.plotSummaries, filters.track, selectedPlots],
  )

  const towns = useMemo(() => {
    const set = new Set<string>()
    for (const ps of detail?.plotSummaries ?? []) {
      if (ps.plotSnapshot.town) set.add(ps.plotSnapshot.town)
    }
    for (const plot of catalog?.plots ?? []) {
      if (plot.town) set.add(plot.town)
    }
    return [...set].sort()
  }, [catalog?.plots, detail?.plotSummaries])

  const visiblePlotIds = useMemo(
    () => new Set(selectedPlots.map(item => item.plotId)),
    [selectedPlots],
  )

  const filteredObsTriggers = useMemo(
    () => (detail?.observationTriggers ?? []).filter(item => matchesTrigger(item, filters)),
    [detail?.observationTriggers, filters],
  )
  const filteredFcTriggers = useMemo(
    () => (detail?.forecastTriggers ?? []).filter(item => matchesTrigger(item, filters)),
    [detail?.forecastTriggers, filters],
  )

  const handleSelectPlot = useCallback((plotId: string) => {
    setSelectedPlotId(plotId)
    setSelectedAssessmentId(null)
    setInspectorOpen(true)
    const summary = plotSummaryMap.get(plotId)
    reportFocus?.({
      module: 'disaster',
      subTab: workspace === 'events' ? 'events' : view,
      dirty: false,
      target: {
        kind: 'plot',
        id: plotId,
        label: summary?.plotSnapshot.plotName ?? plotId,
      },
    })
  }, [plotSummaryMap, reportFocus, view, workspace])

  const filteredTownSummaries = useMemo(() => {
    if (filters.town || filters.hazard || filters.level || filters.landStatus) {
      return summarizeRiskTowns(selectedPlots, detail?.assessments ?? [])
    }
    return detail?.townSummaries ?? []
  }, [detail?.assessments, detail?.townSummaries, filters.hazard, filters.landStatus, filters.level, filters.town, selectedPlots])

  const obsRegion = useMemo(() => selectRiskMapRegion(detail, selectedPlots, 'observation', filters.hazard), [detail, selectedPlots, filters.hazard])
  const fcRegion = useMemo(() => selectRiskMapRegion(detail, selectedPlots, 'forecast', filters.hazard), [detail, selectedPlots, filters.hazard])

  const handleDrillDownTown = useCallback((town: string, track: AgriRiskTrack) => {
    setFilters(prev => ({ ...prev, town, track }))
    setWorkspace('monitoring')
    setView('map')
  }, [])

  const handleExportMap = useCallback(async (track: AgriRiskTrack) => {
    if (!exportRiskThematicMap) throw new Error(t('disaster.towns.exportError'))
    const region = track === 'observation' ? obsRegion : fcRegion
    if (region.assessmentIds.length === 0 && region.unassessedPlotIds.length === 0) {
      throw new Error(t('disaster.towns.exportNoData'))
    }
    const title = t('disaster.towns.mapTitle', {
      track: track === 'observation' ? t('disaster.track.observation') : t('disaster.track.forecast'),
    })
    const hours = track === 'observation'
      ? (detail?.scan.obsWindowHours ?? filters.obsHours)
      : (detail?.scan.forecastWindowHours ?? filters.forecastHours)
    return exportRiskThematicMap(title, region, Math.min(hours, 168))
  }, [
    detail?.scan.forecastWindowHours,
    detail?.scan.obsWindowHours,
    exportRiskThematicMap,
    fcRegion,
    filters.forecastHours,
    filters.obsHours,
    obsRegion,
    t,
  ])

  const handleReviewed = useCallback(() => {
    if (detail?.scan.scanId && getRiskScan) {
      void getRiskScan(detail.scan.scanId).then(
        refreshed => {
          if (mountedRef.current) setDetail(refreshed)
        },
        () => { /* review already saved; next refresh picks up aggregated changes */ },
      )
    }
  }, [detail?.scan.scanId, getRiskScan])

  const syncUpdatedEvent = useCallback((updated: AgriDisasterEventDetail) => {
    setSelectedEvent(updated)
    setSelectedEventId(updated.eventId)
    setEvents(prev => [updated, ...prev.filter(item => item.eventId !== updated.eventId)])
  }, [])

  const loadEvents = useCallback(async () => {
    if (!listDisasterEvents) return
    setEventsLoading(true)
    setEventsError(null)
    try {
      const res = await listDisasterEvents({
        ...(eventStatusFilter ? { status: eventStatusFilter } : {}),
        ...(eventHazardFilter ? { hazard: eventHazardFilter } : {}),
        limit: 50,
      })
      if (!mountedRef.current) return
      setEvents(res.events)
    } catch (err) {
      if (mountedRef.current) setEventsError(err instanceof Error ? err.message : t('disaster.events.errorLoad'))
    } finally {
      if (mountedRef.current) setEventsLoading(false)
    }
  }, [eventHazardFilter, eventStatusFilter, listDisasterEvents, t])

  useEffect(() => {
    if (workspace !== 'events') return
    void loadEvents()
  }, [loadEvents, workspace])

  const handleSelectEvent = useCallback(async (eventId: string) => {
    setSelectedEventId(eventId)
    if (!getDisasterEvent) return
    setEventDetailLoading(true)
    setEventsError(null)
    try {
      const loaded = await getDisasterEvent(eventId)
      if (mountedRef.current) setSelectedEvent(loaded)
    } catch (err) {
      if (mountedRef.current) setEventsError(err instanceof Error ? err.message : t('disaster.events.errorLoad'))
    } finally {
      if (mountedRef.current) setEventDetailLoading(false)
    }
  }, [getDisasterEvent, t])

  const handleCreateManualEvent = useCallback(async (request: AgriDisasterEventCreateRequest) => {
    if (!createDisasterEvent) throw new Error(t('disaster.error.serviceUnavailable'))
    const created = await createDisasterEvent(request)
    if (mountedRef.current) syncUpdatedEvent(created)
  }, [createDisasterEvent, syncUpdatedEvent, t])

  const handleCreateEventFromTrigger = useCallback(async (item: AgriRiskScanTriggerItem) => {
    if (!createDisasterEvent) return
    const key = `${item.assessmentId}-${item.ruleId}`
    setRegisteringTriggerKey(key)
    setError(null)
    try {
      const created = await createDisasterEvent({
        title: t('disaster.events.defaultTriggerTitle', {
          plot: item.plotName ?? item.plotId,
          hazard: item.hazardLabel,
        }),
        hazard: item.hazard,
        sourceType: 'scan',
        scanId: item.scanId,
        startedAt: item.matchedStart,
        endedAt: item.matchedEnd,
        plotIds: [item.plotId],
        assessmentIds: [item.assessmentId],
        evidenceSnapshot: {
          track: item.track,
          ruleId: item.ruleId,
          ruleVersion: item.ruleVersion,
          ruleName: item.ruleName,
          riskLevel: item.riskLevel,
          matchTier: item.matchTier,
          peakValue: item.peakValue,
          peakTime: item.peakTime,
          detail: item.detail,
        },
      })
      if (!mountedRef.current) return
      syncUpdatedEvent(created)
      setWorkspace('events')
    } catch (err) {
      if (mountedRef.current) setError(err instanceof Error ? err.message : t('disaster.events.errorCreate'))
    } finally {
      if (mountedRef.current) setRegisteringTriggerKey(null)
    }
  }, [createDisasterEvent, syncUpdatedEvent, t])

  const handleCreateEventFromWarning = useCallback(async (
    warning: AgriWeatherWarning,
    plotIds: readonly string[],
  ) => {
    if (!createDisasterEvent) return
    setRegisteringWarningId(warning.warningId)
    setError(null)
    try {
      const created = await createDisasterEvent({
        title: t('disaster.events.defaultWarningTitle', { headline: warning.headline }),
        hazard: warning.hazardType,
        sourceType: 'warning',
        warningId: warning.warningId,
        ...(detail?.scan.scanId ? { scanId: detail.scan.scanId } : {}),
        startedAt: warning.issuedAt,
        endedAt: warning.expiresAt,
        summaryNote: warning.content,
        ...(plotIds.length > 0 ? { plotIds } : {}),
        evidenceSnapshot: {
          warningId: warning.warningId,
          headline: warning.headline,
          severity: warning.severity,
          areaCode: warning.areaCode,
          areaName: warning.areaName,
          issuedAt: warning.issuedAt,
          expiresAt: warning.expiresAt,
          isMock: warning.isMock,
        },
      })
      if (!mountedRef.current) return
      syncUpdatedEvent(created)
      setWorkspace('events')
    } catch (err) {
      if (mountedRef.current) setError(err instanceof Error ? err.message : t('disaster.events.errorCreate'))
    } finally {
      if (mountedRef.current) setRegisteringWarningId(null)
    }
  }, [createDisasterEvent, detail?.scan.scanId, syncUpdatedEvent, t])

  const availableEventPlots = useMemo<readonly LedgerPlotOption[]>(() => {
    const byId = new Map<string, LedgerPlotOption>()
    for (const plot of catalog?.plots ?? []) {
      byId.set(plot.plotId, { plotId: plot.plotId, plotName: plot.plotName, town: plot.town })
    }
    for (const summary of detail?.plotSummaries ?? []) {
      if (!byId.has(summary.plotId)) {
        byId.set(summary.plotId, {
          plotId: summary.plotId,
          plotName: summary.plotSnapshot.plotName ?? summary.plotId,
          town: summary.plotSnapshot.town ?? '',
        })
      }
    }
    return [...byId.values()]
  }, [catalog?.plots, detail?.plotSummaries])

  const handleUpdateEventStatus = useCallback(async (status: AgriDisasterEventStatus) => {
    if (!updateDisasterEvent || !selectedEvent) return
    const updated = await updateDisasterEvent(selectedEvent.eventId, { status })
    if (mountedRef.current) syncUpdatedEvent(updated)
  }, [selectedEvent, syncUpdatedEvent, updateDisasterEvent])

  const handleUpsertEventPlot = useCallback(async (
    plotId: string,
    request: AgriDisasterEventPlotUpsertRequest,
  ) => {
    if (!upsertDisasterEventPlot || !selectedEvent) return
    const updated = await upsertDisasterEventPlot(selectedEvent.eventId, plotId, request)
    if (mountedRef.current) syncUpdatedEvent(updated)
  }, [selectedEvent, syncUpdatedEvent, upsertDisasterEventPlot])

  const handleDeleteEventPlot = useCallback(async (plotId: string) => {
    if (!deleteDisasterEventPlot || !selectedEvent) return
    const updated = await deleteDisasterEventPlot(selectedEvent.eventId, plotId)
    if (mountedRef.current) syncUpdatedEvent(updated)
  }, [deleteDisasterEventPlot, selectedEvent, syncUpdatedEvent])

  const handleDraftEventImpact = useCallback(async () => {
    if (!draftDisasterEventImpact || !selectedEvent) {
      throw new Error(t('disaster.error.serviceUnavailable'))
    }
    const forecastScanId = detail?.scan.tracks.includes('forecast') ? detail.scan.scanId : undefined
    const updated = await draftDisasterEventImpact(selectedEvent.eventId, {
      ...(forecastScanId ? { forecastScanId } : {}),
    })
    if (mountedRef.current) syncUpdatedEvent(updated)
    return updated
  }, [detail?.scan.scanId, detail?.scan.tracks, draftDisasterEventImpact, selectedEvent, syncUpdatedEvent, t])

  const handleSaveManualSections = useCallback(async (manual: {
    readonly yieldQualityImpact: string
    readonly recoveryMeasures: string
  }) => {
    if (!updateDisasterEvent || !selectedEvent) {
      throw new Error(t('disaster.error.serviceUnavailable'))
    }
    const updated = await updateDisasterEvent(selectedEvent.eventId, { manualSections: manual })
    if (mountedRef.current) syncUpdatedEvent(updated)
    return updated
  }, [selectedEvent, syncUpdatedEvent, t, updateDisasterEvent])

  const handleSubmitEventProduct = useCallback(async () => {
    if (!submitDisasterEventProduct || !selectedEvent) {
      throw new Error(t('disaster.error.serviceUnavailable'))
    }
    const res = await submitDisasterEventProduct(selectedEvent.eventId, { title: selectedEvent.title })
    if (mountedRef.current) syncUpdatedEvent(res.event)
    return res
  }, [selectedEvent, submitDisasterEventProduct, syncUpdatedEvent, t])

  const selectedAssessments = useMemo(
    () => (detail?.assessments ?? []).filter(
      a => a.plotId === selectedPlotId && (filters.track === 'all' || a.track === filters.track),
    ),
    [detail?.assessments, filters.track, selectedPlotId],
  )
  const selectedSummary = selectedPlotId ? plotSummaryMap.get(selectedPlotId) : undefined

  const handoffNotice = (
    typeof navParams.plotId === 'string'
    && typeof navParams.stageCode === 'string'
    && typeof navParams.startDay === 'string'
    && typeof navParams.endDay === 'string'
  ) ? (
    <div className={`${css.noticeBanner} ${css.infoBanner}`} role="status">
      <span>
        {t('growth.handoffContext', {
          plot: navParams.plotId,
          stage: navParams.stageCode,
          start: navParams.startDay,
          end: navParams.endDay,
        })}
      </span>
      <span className={css.badge}>
        {navParams.simulated ? t('growth.mock') : t('growth.realData')}
      </span>
    </div>
  ) : null

  const handleDraftTriggerBrief = useCallback((item: AgriRiskScanTriggerItem) => {
    if (!draftPrompt) return
    const prompt = t('disaster.brief.draftPrompt', {
      track: item.track === 'observation' ? t('disaster.track.observation') : t('disaster.track.forecast'),
      plot: item.plotName ?? item.plotId,
      plotId: item.plotId,
      town: item.town ?? '—',
      stage: item.growthStage ?? '—',
      hazard: item.hazardLabel,
      rule: `${item.ruleName} (${item.ruleVersion})`,
      level: item.riskLevel,
      originalLevel: item.originalRiskLevel,
      reviewStatus: item.reviewStatus,
      tier: item.matchTier,
      detail: item.detail,
    })
    draftPrompt(prompt)
  }, [draftPrompt, t])

  const warningBar = (
    <OfficialWarningBar
      t={t}
      warnings={warnings}
      error={warningError}
      onRetry={() => setWarningRefresh(n => n + 1)}
      plotSummaries={plotSummaryMap}
      assessments={detail?.assessments ?? []}
      onDraftWarning={draftPrompt ? prompt => draftPrompt(prompt) : undefined}
      onRegisterEvent={createDisasterEvent ? (w, ids) => { void handleCreateEventFromWarning(w, ids) } : undefined}
      registeringWarningId={registeringWarningId}
    />
  )

  const topBar = (
    <DisasterTopBar
      t={t}
      workspace={workspace}
      onWorkspaceChange={setWorkspace}
      view={view}
      onViewChange={setView}
      scans={scans}
      activeScan={detail?.scan ?? null}
      onSelectScan={scanId => { void loadScanDetail(scanId) }}
      towns={towns}
      filters={filters}
      onFiltersChange={handleFiltersChange}
      onRunScan={() => { void handleRunScan() }}
      scanning={scanning}
      loading={loading}
      error={error}
      handoffNotice={handoffNotice}
      warningBar={warningBar}
      scenarios={scenarios}
      failureCount={detail?.plotFailures.length ?? 0}
      retrying={retrying}
      onRetryFailed={retryRiskScanFailed ? () => { void handleRetryFailed() } : undefined}
    />
  )

  const primary = workspace === 'events' ? (
    <div className={css.eventsWorkspace}>
      <EventLedgerView
        t={t}
        events={events}
        selectedEventId={selectedEventId}
        statusFilter={eventStatusFilter}
        hazardFilter={eventHazardFilter}
        loading={eventsLoading}
        error={eventsError}
        availablePlots={availableEventPlots}
        onStatusFilterChange={setEventStatusFilter}
        onHazardFilterChange={setEventHazardFilter}
        onSelectEvent={eventId => { void handleSelectEvent(eventId) }}
        onRefresh={() => { void loadEvents() }}
        onCreateManualEvent={createDisasterEvent ? handleCreateManualEvent : undefined}
      />
      <div className={css.eventsDetail}>
        {eventDetailLoading ? (
          <div className={css.placeholderCard}>
            <span className={css.sectionHint}>{t('disaster.events.loadingDetail')}</span>
          </div>
        ) : selectedEvent ? (
          <>
            <EventVerifyView
              t={t}
              event={selectedEvent}
              availablePlots={availableEventPlots}
              onUpdateStatus={updateDisasterEvent ? handleUpdateEventStatus : undefined}
              onUpsertPlot={upsertDisasterEventPlot ? handleUpsertEventPlot : undefined}
              onDeletePlot={deleteDisasterEventPlot ? handleDeleteEventPlot : undefined}
            />
            <ImpactDraftPanel
              t={t}
              event={selectedEvent}
              onDraftImpact={draftDisasterEventImpact ? handleDraftEventImpact : undefined}
              onSaveManualSections={updateDisasterEvent ? handleSaveManualSections : undefined}
              onSubmitProduct={submitDisasterEventProduct ? handleSubmitEventProduct : undefined}
              openProducts={openProducts}
            />
          </>
        ) : (
          <div className={css.placeholderWrap}>
            <section className={css.placeholderCard} aria-label={t('disaster.workspace.events')}>
              <h2 className={css.sectionTitle}>{t('disaster.workspace.events')}</h2>
              <p className={css.sectionHint}>{t('disaster.events.selectPrompt')}</p>
            </section>
          </div>
        )}
      </div>
    </div>
  ) : view === 'towns' ? (
    <TownSummaryView
      t={t}
      trackFilter={filters.track}
      summaries={filteredTownSummaries}
      onDrillDownTown={handleDrillDownTown}
      onExportMap={exportRiskThematicMap ? handleExportMap : undefined}
      canExportObservation={obsRegion.assessmentIds.length > 0 || obsRegion.unassessedPlotIds.length > 0}
      canExportForecast={fcRegion.assessmentIds.length > 0 || fcRegion.unassessedPlotIds.length > 0}
    />
  ) : view === 'list' ? (
    <TriggerListView
      t={t}
      trackFilter={filters.track}
      observationTriggers={filteredObsTriggers}
      forecastTriggers={filteredFcTriggers}
      onSelectPlot={handleSelectPlot}
      onOpenFarming={openFarming ? plotId => openFarming({ plotId }) : undefined}
      onDraftBrief={draftPrompt ? handleDraftTriggerBrief : undefined}
      onRegisterEvent={createDisasterEvent ? item => { void handleCreateEventFromTrigger(item) } : undefined}
      registeringKey={registeringTriggerKey}
    />
  ) : (
    <RiskMapView
      t={t}
      catalog={catalog}
      plotSummaries={plotSummaryMap}
      visiblePlotIds={visiblePlotIds}
      selectedPlotId={selectedPlotId}
      onSelectPlot={handleSelectPlot}
    />
  )

  const inspector = (
    <PlotRiskInspector
      t={t}
      plotId={selectedPlotId}
      summary={selectedSummary}
      assessments={selectedAssessments}
      initialAssessmentId={selectedAssessmentId}
      getRiskAssessment={getRiskAssessment}
      listRiskAssessments={listRiskAssessments}
      reviewRiskAssessment={reviewRiskAssessment}
      onReviewed={handleReviewed}
      openGrowth={openGrowth}
      openFarming={openFarming}
    />
  )

  return (
    <div className={css.page}>
      <MapWorkbenchShell
        topBar={topBar}
        primary={primary}
        inspector={inspector}
        inspectorOpen={inspectorOpen && workspace === 'monitoring' && view !== 'towns'}
        onInspectorOpenChange={setInspectorOpen}
        hideInspector={workspace !== 'monitoring' || view === 'towns'}
        inspectorAriaLabel={t('disaster.inspector.ariaLabel')}
        inspectorTitle={selectedSummary?.plotSnapshot.plotName ?? selectedPlotId ?? t('disaster.inspector.title')}
        collapseInspectorLabel={t('growth.collapsePanel')}
        resizeInspectorLabel={t('growth.resizePanel')}
      />
    </div>
  )
}
