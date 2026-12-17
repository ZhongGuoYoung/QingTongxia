/**
 * Standalone agricultural weather dashboard mounted in the center-pane tab slot.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime, SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {
  AgriCatalogData,
  AgriClimateAvailability,
  AgriClimateQuery,
  AgriClimateResult,
  AgriComparisonQueryResult,
  AgriForecastQueryResult,
  AgriForecastSourcePreference,
  AgriGrowthTopicResult,
  AgriObservationQueryResult,
  AgriPlotSummary,
  AgriRiskEvaluationResult,
  AgriHazardType,
  AgriRiskRuleItem,
  AgriWarningsResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { AgriMapServices } from '../AgriMap.tsx'
import type { SceneStore } from '../scene-store.ts'
import type { WeatherBoardTabParams } from '../definition.tsx'
import type { ActivePageFocus } from '../workbench-bridge.ts'
import { WeatherWorkbenchView, type WeatherWorkbenchMode } from './weather/WeatherWorkbenchView.tsx'

/** Host query and shared session scene store callbacks injected into the weather dashboard. */
export interface AgriWorkbenchInjected extends Pick<AgriMapServices, 'listForecastGrids' | 'fetchGridOverlay' | 'fetchGridSlice' | 'fetchGridPointSeries'> {
  readonly controller?: SceneStore | undefined
  readonly sendPrompt?: ((text: string) => Promise<void>) | undefined
  readonly reportFocus?: ((focus: ActivePageFocus | null) => void) | undefined
  fetchCatalog(): Promise<AgriCatalogData>
  fetchStationObservations(
    stationId: string,
    windowHours?: number,
    startTime?: string,
    endTime?: string,
  ): Promise<AgriObservationQueryResult>
  fetchStationComparison(stationIds: readonly string[], windowHours?: number): Promise<AgriComparisonQueryResult>
  fetchPlotForecast(
    plotId: string,
    hours?: number,
    sourcePreference?: AgriForecastSourcePreference,
  ): Promise<AgriForecastQueryResult>
  evaluateRisk?: (plotId: string, hours?: number, hazards?: readonly AgriHazardType[]) => Promise<AgriRiskEvaluationResult>
  listRiskRules?: () => Promise<AgriRiskRuleItem[]>
  fetchGrowthTopic?: () => Promise<AgriGrowthTopicResult>
  readonly fetchClimateAvailability?: ((stationId: string) => Promise<AgriClimateAvailability>) | undefined
  readonly fetchClimateComparison?: ((query: AgriClimateQuery) => Promise<AgriClimateResult>) | undefined
  fetchWeatherWarnings?: (areaCode?: string) => Promise<AgriWarningsResult>
  updatePlotStationRelation?: (
    plotId: string,
    primaryStationId: string,
    status?: 'confirmed' | 'pending',
  ) => Promise<AgriPlotSummary>
}

/** Props received by AgriWorkbenchPage from the center-pane tab registration. */
export type AgriWorkbenchPageProps =
  & Partial<PropsRuntime<'sidebar.right.pane.tab'>>
  & PropsLocale<'scene'>
  & InjectFace<AgriWorkbenchInjected>
  & {
    readonly usePlotSelection?: SnapshotSelectorHook<{ readonly plotId: string; readonly revision: number } | null> | undefined
  }

function readWeatherNavParams(params: unknown): WeatherBoardTabParams | null {
  if (typeof params !== 'object' || params === null || Array.isArray(params)) return null
  const rec = params as Record<string, unknown>
  const mode = rec.mode === 'observations' || rec.mode === 'forecast' || rec.mode === 'comparison'
    ? rec.mode
    : undefined
  return {
    ...(mode === undefined ? {} : { mode }),
    ...(typeof rec.plotId === 'string' && rec.plotId !== '' ? { plotId: rec.plotId } : {}),
    ...(typeof rec.stationId === 'string' && rec.stationId !== '' ? { stationId: rec.stationId } : {}),
    ...(typeof rec.startDate === 'string' ? { startDate: rec.startDate } : {}),
    ...(typeof rec.endDate === 'string' ? { endDate: rec.endDate } : {}),
  }
}

/**
 * Full-page standalone agricultural weather dashboard workbench.
 * @param props - Tab runtime props and Host query callbacks.
 * @returns The rendered full-bleed map weather workbench page.
 */
export function AgriWorkbenchPage({
  t,
  useTabInfo,
  controller,
  sendPrompt,
  reportFocus,
  usePlotSelection,
  fetchCatalog,
  fetchStationObservations,
  fetchPlotForecast,
  evaluateRisk,
  listRiskRules,
  fetchGrowthTopic,
  fetchClimateAvailability,
  fetchClimateComparison,
  fetchWeatherWarnings,
  updatePlotStationRelation,
  listForecastGrids,
  fetchGridOverlay,
  fetchGridSlice,
  fetchGridPointSeries,
}: AgriWorkbenchPageProps): ReactNode {
  const tabInfo = useTabInfo?.()
  const navParams = readWeatherNavParams(tabInfo?.tab.navigation.params)
  const navRevision = tabInfo?.tab.navigation.revision ?? 0
  const [mode, setMode] = useState<WeatherWorkbenchMode>(navParams?.mode ?? 'observations')
  const plotSelection = usePlotSelection?.(value => value) ?? null
  useEffect(() => { if (plotSelection !== null) setMode('forecast') }, [plotSelection])
  useEffect(() => {
    if (navParams === null) return
    if (navParams.mode !== undefined) setMode(navParams.mode)
    else if (navParams.plotId !== undefined) setMode('forecast')
  }, [navParams?.mode, navParams?.plotId, navRevision])

  const targetPlotId = navParams?.plotId ?? plotSelection?.plotId
  const targetPlotRevision = navParams?.plotId !== undefined ? navRevision : plotSelection?.revision

  return (
    <WeatherWorkbenchView
      t={t}
      controller={controller}
      sendPrompt={sendPrompt}
      reportFocus={reportFocus}
      listForecastGrids={listForecastGrids}
      fetchGridOverlay={fetchGridOverlay}
      fetchGridSlice={fetchGridSlice}
      fetchGridPointSeries={fetchGridPointSeries}
      mode={mode}
      targetPlotId={targetPlotId}
      targetPlotRevision={targetPlotRevision}
      targetStationId={navParams?.stationId}
      targetStartDate={navParams?.startDate}
      targetEndDate={navParams?.endDate}
      targetQueryRevision={navRevision}
      onModeChange={setMode}
      fetchCatalog={fetchCatalog}
      fetchStationObservations={fetchStationObservations}
      fetchPlotForecast={fetchPlotForecast}
      evaluateRisk={evaluateRisk}
      listRiskRules={listRiskRules}
      fetchGrowthTopic={fetchGrowthTopic}
      fetchClimateAvailability={fetchClimateAvailability}
      fetchClimateComparison={fetchClimateComparison}
      fetchWeatherWarnings={fetchWeatherWarnings}
      updatePlotStationRelation={updatePlotStationRelation}
    />
  )
}
