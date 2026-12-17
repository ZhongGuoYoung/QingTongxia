/** Map controller bridge for the weather dashboard, reusing the session SceneStore when mounted in a session. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AgriCatalogData } from '@deepseek-ai/dsh-agri-dashboard/client'
import { AgriMap, type AgriMapLayerCapabilities, type AgriMapProps } from '../../AgriMap.tsx'
import { SceneStore, type GridProductCode, type MetricKey } from '../../scene-store.ts'
import type { WeatherWorkbenchMode } from './WeatherWorkbenchView.tsx'
import css from './WeatherWorkbenchView.module.css'

const PRODUCTS: Record<MetricKey, GridProductCode> = {
  temperature: 'tem_ots', humidity: 'rhu', windSpeed: 'win', precipitation: 'pre_ots', soilMoisture: 'tem_ots',
}

const WEATHER_LAYER_CAPABILITIES: AgriMapLayerCapabilities = {
  risk: false,
}

/** Query and selection inputs for the unified weather dashboard map. */
interface WorkbenchMapProps extends Omit<AgriMapProps, 'controller' | 'fetchCatalog' | 'showChartDock' | 'variant'> {
  readonly controller?: SceneStore | undefined
  readonly catalog: AgriCatalogData
  readonly mode: WeatherWorkbenchMode
  readonly activeStationId: string | null
  readonly activePlotId: string | null
}

/**
 * Render the dashboard map using the session SceneStore when supplied, or a
 * local fallback store for standalone tests, always using the compact docked
 * sidebar timeline footer.
 * @param props - Dashboard queries, optional session controller, and selection handlers.
 * @returns The full-bleed map with compact docked timeline and overlaid workbench controls.
 */
export function WorkbenchMap({
  controller: externalController,
  catalog,
  mode,
  activeStationId,
  activePlotId,
  metric = 'temperature',
  ...props
}: WorkbenchMapProps): ReactNode {
  const [ownedController, setOwnedController] = useState<SceneStore | null>(null)
  useEffect(() => {
    if (externalController !== undefined) {
      setOwnedController(null)
      return
    }
    const instance = new SceneStore()
    setOwnedController(instance)
    return () => { instance.dispose() }
  }, [externalController])

  const controller = externalController ?? ownedController
  const isExternal = externalController !== undefined
  const modeInitRef = useRef<SceneStore | null>(null)
  const metricInitRef = useRef<SceneStore | null>(null)
  const selectionInitRef = useRef<SceneStore | null>(null)
  const [userModeSynced, setUserModeSynced] = useState(!isExternal)

  const fetchCatalog = useCallback(() => Promise.resolve(catalog), [catalog])

  useEffect(() => {
    if (controller === null) return
    if (isExternal && modeInitRef.current !== controller) {
      modeInitRef.current = controller
      setUserModeSynced(false)
      return
    }
    setUserModeSynced(true)
    controller.setGridOverlay({
      visible: mode === 'forecast' && metric !== 'soilMoisture',
      productCode: PRODUCTS[metric],
      windFieldVisible: mode === 'forecast' && metric === 'windSpeed',
    })
  }, [controller, isExternal, mode])

  useEffect(() => {
    if (controller === null) return
    if (isExternal && metricInitRef.current !== controller) {
      metricInitRef.current = controller
      return
    }
    if (metric === 'soilMoisture') {
      if (mode === 'forecast') controller.setGridOverlay({ visible: false, windFieldVisible: false })
      return
    }
    controller.setGridOverlay({
      productCode: PRODUCTS[metric],
      ...(mode === 'forecast' ? { visible: true, windFieldVisible: metric === 'windSpeed' } : {}),
    })
  }, [controller, isExternal, metric, mode])

  useEffect(() => {
    if (controller === null) return
    if (isExternal && selectionInitRef.current !== controller) {
      selectionInitRef.current = controller
      return
    }
    const current = controller.state.getSnapshot()
    controller.state.set({
      ...current,
      selectedPlotId: activePlotId,
      highlightIds: activeStationId === null ? [] : [activeStationId],
    })
  }, [activePlotId, activeStationId, controller, isExternal])

  const highlighted = isExternal && activeStationId === null
    ? undefined
    : activeStationId === null ? [] : [activeStationId]

  return (
    <section className={css.mapStage}>
      {controller === null ? null : (
        <AgriMap
          {...props}
          controller={controller}
          fetchCatalog={fetchCatalog}
          metric={metric}
          {...(highlighted === undefined ? {} : { highlightedStationIds: highlighted })}
          {...(userModeSynced ? { timelineMode: mode === 'forecast' ? 'forecast' : 'observation' } : {})}
          layerCapabilities={WEATHER_LAYER_CAPABILITIES}
          showChartDock={isExternal}
          showWarningsLayerToggle={false}
          variant="sidebar"
        />
      )}
    </section>
  )
}
