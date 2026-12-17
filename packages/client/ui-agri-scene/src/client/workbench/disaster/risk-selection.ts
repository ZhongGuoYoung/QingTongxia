/** Shared selection and aggregation over frozen, reviewed scan results. */
import type {
  AgriRegionalMapSelection,
  AgriRiskAssessmentListItem,
  AgriRiskScanDetail,
  AgriRiskScanPlotSummary,
  AgriRiskScanTriggerItem,
  AgriRiskTrack,
  AgriTownRiskSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { DisasterFilters } from './types.ts'

const SEVERITY_RANK: Readonly<Record<string, number>> = {
  critical: 6, high: 5, moderate: 4, low: 3,
  pending_missing_data: 2, none: 1, not_applicable: 0,
}

/** Return the effective review level while retaining original assessment facts. */
function effectiveLevel(item: AgriRiskAssessmentListItem): string {
  if (item.reviewStatus === 'rejected') return 'none'
  if (item.reviewStatus === 'overridden' && item.overrideLevel) return item.overrideLevel
  return item.overallRiskLevel
}

/**
 * Select per-track plots before combining tracks.
 * @param items - Frozen plot summaries, including failed plots.
 * @param filters - Current track and attribute selection.
 * @param triggers - Rule results with effective review levels.
 * @returns Matching plots with severity restricted to the selected hazard.
 */
export function selectRiskPlots(
  items: readonly AgriRiskScanPlotSummary[], filters: DisasterFilters,
  triggers: readonly AgriRiskScanTriggerItem[],
): readonly AgriRiskScanPlotSummary[] {
  const candidates = items.map((item) => {
    if (!filters.hazard) return item
    const rows = triggers.filter(row => row.plotId === item.plotId && row.track === item.track && row.hazard === filters.hazard)
    let overallRiskLevel: AgriRiskScanPlotSummary['overallRiskLevel'] = 'none'
    for (const row of rows) {
      if (row.matchTier !== 'met' && row.matchTier !== 'exceeded' && row.reviewStatus !== 'overridden') continue
      if ((SEVERITY_RANK[row.riskLevel] ?? 0) > (SEVERITY_RANK[overallRiskLevel] ?? 0)) overallRiskLevel = row.riskLevel
    }
    const hazards = rows.map(row => row.hazard)
    return { ...item, overallRiskLevel, hazards, triggeredHazardCount: new Set(hazards).size }
  })
  return candidates.filter((item) => {
    if (filters.track !== 'all' && item.track !== filters.track) return false
    if (filters.town && item.plotSnapshot.town !== filters.town) return false
    if (filters.hazard && !item.hazards.includes(filters.hazard)) return false
    if (filters.landStatus && item.landStatus !== filters.landStatus) return false
    if (filters.level === 'not_sown') return item.landStatus === 'not_sown'
    return !filters.level || item.overallRiskLevel === filters.level
  })
}

/**
 * Merge track summaries without discarding hazards or assessment ids.
 * @param items - Selected per-track plots.
 * @returns One combined summary per plot.
 */
export function mergeRiskPlots(items: readonly AgriRiskScanPlotSummary[]): ReadonlyMap<string, AgriRiskScanPlotSummary> {
  const result = new Map<string, AgriRiskScanPlotSummary>()
  for (const item of items) {
    const previous = result.get(item.plotId)
    if (!previous) {
      result.set(item.plotId, item)
      continue
    }
    let best = previous
    if ((SEVERITY_RANK[item.overallRiskLevel] ?? 0) > (SEVERITY_RANK[previous.overallRiskLevel] ?? 0)) best = item
    const hazards = [...new Set([...previous.hazards, ...item.hazards])]
    result.set(item.plotId, {
      ...best,
      hazards,
      triggeredHazardCount: hazards.length,
      assessmentIds: [...new Set([...previous.assessmentIds, ...item.assessmentIds])],
      femaleAssessmentIds: [...new Set([...previous.femaleAssessmentIds, ...item.femaleAssessmentIds])],
      maleAssessmentIds: [...new Set([...previous.maleAssessmentIds, ...item.maleAssessmentIds])],
      missingElements: [...new Set([...previous.missingElements, ...item.missingElements])],
      hasCrossStageSplit: previous.hasCrossStageSplit || item.hasCrossStageSplit,
    })
  }
  return result
}

/**
 * Recalculate filtered town areas from frozen plots.
 * @param plots - Unique plots per track after filtering.
 * @param assessments - Frozen stage records for these plots.
 * @returns Town totals counting each plot once per track.
 */
export function summarizeRiskTowns(
  plots: readonly AgriRiskScanPlotSummary[],
  assessments: readonly AgriRiskAssessmentListItem[],
): readonly AgriTownRiskSummary[] {
  const groups = new Map<string, { first: AgriRiskScanPlotSummary; items: AgriRiskScanPlotSummary[] }>()
  for (const plot of plots) {
    const key = JSON.stringify([plot.plotSnapshot.town, plot.track])
    const group = groups.get(key)
    if (group) group.items.push(plot)
    else groups.set(key, { first: plot, items: [plot] })
  }
  return [...groups.values()].map(({ first, items }) => {
    const totalAreaMu = items.reduce((sum, plot) => sum + (plot.plotSnapshot.areaMu ?? 0), 0)
    const byLevel: Record<string, { plotCount: number; areaMu: number; areaRatio: number }> = {}
    let highestRiskLevel = first.overallRiskLevel
    let assessedPlotCount = 0, assessedAreaMu = 0, unassessedPlotCount = 0, unassessedAreaMu = 0
    let preSowingPlotCount = 0, preSowingAreaMu = 0, notApplicablePlotCount = 0, notApplicableAreaMu = 0
    const ids = new Set<string>()
    for (const plot of items) {
      ids.add(plot.plotId)
      const area = plot.plotSnapshot.areaMu ?? 0
      const level = plot.overallRiskLevel
      const breakdown = byLevel[level] ?? { plotCount: 0, areaMu: 0, areaRatio: 0 }
      breakdown.plotCount += 1
      breakdown.areaMu += area
      byLevel[level] = breakdown
      if ((SEVERITY_RANK[level] ?? 0) > (SEVERITY_RANK[highestRiskLevel] ?? 0)) highestRiskLevel = level
      if (plot.landStatus === 'not_sown') { preSowingPlotCount += 1; preSowingAreaMu += area }
      if (plot.overallStatus === 'partial' || level === 'pending_missing_data') {
        unassessedPlotCount += 1; unassessedAreaMu += area
      } else if (level === 'not_applicable') {
        notApplicablePlotCount += 1; notApplicableAreaMu += area
      } else {
        assessedPlotCount += 1; assessedAreaMu += area
      }
    }
    for (const value of Object.values(byLevel)) {
      if (totalAreaMu > 0) value.areaRatio = value.areaMu / totalAreaMu
    }
    return {
      town: first.plotSnapshot.town ?? '', track: first.track,
      totalPlotCount: items.length, totalAreaMu, highestRiskLevel, byLevel,
      assessedPlotCount, assessedAreaMu, unassessedPlotCount, unassessedAreaMu,
      preSowingPlotCount, preSowingAreaMu, notApplicablePlotCount, notApplicableAreaMu,
      hazards: [...new Set(items.flatMap(item => [...item.hazards]))].sort(),
      stages: [...new Set(assessments.filter(a => a.track === first.track && ids.has(a.plotId))
        .flatMap(a => a.growthStage ? [a.growthStage] : []))].sort(),
    }
  }).sort((a, b) => a.town.localeCompare(b.town) || a.track.localeCompare(b.track))
}

/**
 * Use the filtered plots for export; incomplete plots remain unassessed.
 * @param detail - Assessment records of the current batch, or null before loading.
 * @param plots - Selected per-track plots.
 * @param track - Exported observation or forecast track.
 * @param hazard - Selected hazard, or empty for the overall risk.
 * @returns Saved assessment ids and incomplete plot ids.
 */
export function selectRiskMapRegion(
  detail: AgriRiskScanDetail | null,
  plots: readonly AgriRiskScanPlotSummary[],
  track: AgriRiskTrack,
  hazard: string,
): AgriRegionalMapSelection {
  const assessmentIds: string[] = []
  const unassessedPlotIds: string[] = []
  for (const plot of plots) {
    if (plot.track !== track) continue
    if (plot.overallStatus === 'partial' || plot.assessmentIds.length === 0) {
      unassessedPlotIds.push(plot.plotId)
      continue
    }
    let best: AgriRiskAssessmentListItem | undefined
    let bestRank = -1
    for (const item of detail?.assessments ?? []) {
      if (!plot.assessmentIds.includes(item.assessmentId)) continue
      let rank = SEVERITY_RANK[effectiveLevel(item)] ?? 0
      if (hazard) {
        const rows = [...(detail?.observationTriggers ?? []), ...(detail?.forecastTriggers ?? [])]
          .filter(row => row.assessmentId === item.assessmentId && row.hazard === hazard)
        if (rows.length === 0) continue
        rank = SEVERITY_RANK.none ?? 0
        for (const row of rows) {
          if (row.matchTier !== 'met' && row.matchTier !== 'exceeded' && row.reviewStatus !== 'overridden') continue
          rank = Math.max(rank, SEVERITY_RANK[row.riskLevel] ?? 0)
        }
      }
      if (!best || rank > bestRank) { best = item; bestRank = rank }
    }
    if (best) assessmentIds.push(best.assessmentId)
  }
  return { assessmentIds, unassessedPlotIds: [...new Set(unassessedPlotIds)].sort(), ...(hazard ? { hazard } : {}) }
}
