/**
 * Spatial plot-risk map view reusing the shared Leaflet {@link AgriMap}.
 */
import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { AgriCatalogData, AgriRiskScanPlotSummary } from '@deepseek-ai/dsh-agri-dashboard/client'
import { AgriMap, type AgriMapLayerCapabilities } from '../../AgriMap.tsx'
import type { PlotStyleResolver } from '../../layer-render.ts'
import type { SceneKey } from '../../locales.ts'
import type { DisasterT } from './types.ts'
import css from './Disaster.module.css'

const DISASTER_LAYER_CAPABILITIES: AgriMapLayerCapabilities = {
  baseMap: true,
  parcels: true,
  metrics: false,
  stations: false,
  risk: false,
  warnings: false,
  windField: false,
}

const LEVEL_COLORS: Readonly<Record<string, string>> = {
  critical: '#b91c1c',
  high: '#dc2626',
  moderate: '#d97706',
  low: '#2563eb',
  pending_missing_data: '#64748b',
  not_sown: '#0f766e',
  none: '#16a34a',
  not_applicable: '#94a3b8',
}

const LEGEND_ITEMS: ReadonlyArray<{ readonly code: string; readonly key: SceneKey }> = [
  { code: 'critical', key: 'disaster.level.critical' },
  { code: 'high', key: 'disaster.level.high' },
  { code: 'moderate', key: 'disaster.level.moderate' },
  { code: 'low', key: 'disaster.level.low' },
  { code: 'pending_missing_data', key: 'disaster.level.insufficient' },
  { code: 'not_sown', key: 'disaster.level.preSowing' },
  { code: 'none', key: 'disaster.level.none' },
  { code: 'not_applicable', key: 'disaster.level.notApplicable' },
]

/** Props for {@link RiskMapView}. */
export interface RiskMapViewProps {
  readonly t: DisasterT
  readonly catalog: AgriCatalogData | null
  readonly plotSummaries: ReadonlyMap<string, AgriRiskScanPlotSummary>
  readonly visiblePlotIds: ReadonlySet<string>
  readonly selectedPlotId: string | null
  readonly onSelectPlot: (plotId: string) => void
}

function levelKey(level: string, landStatus: string | null): SceneKey {
  if (landStatus === 'not_sown' && level === 'none') return 'disaster.level.preSowing'
  switch (level) {
    case 'critical': return 'disaster.level.critical'
    case 'high': return 'disaster.level.high'
    case 'moderate': return 'disaster.level.moderate'
    case 'low': return 'disaster.level.low'
    case 'pending_missing_data': return 'disaster.level.insufficient'
    case 'not_applicable': return 'disaster.level.notApplicable'
    default: return 'disaster.level.none'
  }
}

/**
 * Render the parcel-level risk map with severity fill colors and multi-hazard tooltip badges.
 * @param props - Catalog geometries, rolled-up plot risk summaries, active filter set, and selection handler.
 * @returns The full-bleed map stage.
 */
export function RiskMapView({
  t,
  catalog,
  plotSummaries,
  visiblePlotIds,
  selectedPlotId,
  onSelectPlot,
}: RiskMapViewProps): ReactNode {
  const [hoveredPlotId, setHoveredPlotId] = useState<string | null>(null)
  const mapFetchCatalog = useMemo(
    () => (catalog ? () => Promise.resolve(catalog) : undefined),
    [catalog],
  )
  const highlightedPlotIds = useMemo(
    () => (selectedPlotId ? [selectedPlotId] : []),
    [selectedPlotId],
  )

  const plotStyleResolver = useCallback<PlotStyleResolver>((plotId) => {
    const summary = plotSummaries.get(plotId)
    if (summary === undefined) return null
    const active = visiblePlotIds.has(plotId)
    const colorKey = summary.landStatus === 'not_sown' && summary.overallRiskLevel === 'none'
      ? 'not_sown'
      : summary.overallRiskLevel
    const fill = LEVEL_COLORS[colorKey] ?? '#64748b'
    const isSelected = plotId === selectedPlotId
    const badges: Array<{ label: string; color: string }> = [
      { label: t(levelKey(summary.overallRiskLevel, summary.landStatus)), color: fill },
    ]
    if (summary.triggeredHazardCount > 0) {
      badges.push({
        label: t('disaster.map.hazardCountBadge', { count: summary.triggeredHazardCount }),
        color: fill,
      })
    }
    if (summary.hasCrossStageSplit) {
      badges.push({ label: t('disaster.crossStageBadge'), color: '#0284c7' })
    }
    return {
      fillColor: active ? fill : '#94a3b8',
      fillOpacity: active ? 0.78 : 0.18,
      weight: isSelected ? 3.5 : summary.triggeredHazardCount > 1 ? 2.5 : 1.5,
      color: isSelected ? '#ffffff' : '#1e293b',
      dashArray: summary.landStatus === 'not_sown' ? '5 3' : '',
      interactive: active,
      tooltipCard: {
        title: summary.plotSnapshot.plotName ?? plotId,
        ...(summary.plotSnapshot.areaMu === null ? {} : {
          meta: `${summary.plotSnapshot.town ?? ''} · ${summary.plotSnapshot.areaMu} ${t('growth.mu')}`,
        }),
        badges,
      },
    }
  }, [plotSummaries, selectedPlotId, t, visiblePlotIds])

  const legendOverlay = useMemo(() => (
    <div className={css.legendCapsule} aria-label={t('disaster.map.legendLabel')}>
      {LEGEND_ITEMS.map(item => (
        <span key={item.code} className={css.legendItem}>
          <span className={css.legendSwatch} style={{ backgroundColor: LEVEL_COLORS[item.code] }} />
          {t(item.key)}
        </span>
      ))}
    </div>
  ), [t])

  return (
    <div className={css.mapStage}>
      <AgriMap
        t={t}
        variant="sidebar"
        hideTimeline
        topLeftOverlay={null}
        showChartDock={false}
        showInfoCards={false}
        showWarningsLayerToggle={false}
        hoveredPlotId={hoveredPlotId}
        onPlotHover={setHoveredPlotId}
        highlightedPlotIds={highlightedPlotIds}
        layerCapabilities={DISASTER_LAYER_CAPABILITIES}
        {...(mapFetchCatalog === undefined ? {} : { fetchCatalog: mapFetchCatalog })}
        plotStyleResolver={plotStyleResolver}
        onPlotSelect={onSelectPlot}
        legendOverlay={legendOverlay}
      />
    </div>
  )
}
