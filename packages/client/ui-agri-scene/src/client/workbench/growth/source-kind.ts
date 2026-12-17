/**
 * Honest data-source classification and annual-plan reference lane layout for
 * module 2 growth timeline and flowering visualizations.
 */
import type { AnnualPlanItem, GrowthInterval, GrowthLine } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'

/** Six-tier interval evidence classification separating observed, pending-end, calendar, and reference periods. */
export type IntervalSourceKind =
  | 'field_observed'
  | 'manual_verified'
  | 'onset_confirmed'
  | 'calendar_estimated'
  | 'annual_plan_reference'
  | 'missing'

/** Positioned annual-plan reference window packed into non-overlapping lanes without splitting shared periods. */
export interface ReferenceLaneItem {
  readonly plan: AnnualPlanItem
  readonly startIso: string
  readonly endIso: string
  readonly startMs: number
  readonly endMs: number
  readonly lane: number
}

/**
 * Read the provider-owned evidence source without inferring endpoint observations.
 * @param _line - Parent growth line projection.
 * @param interval - Target stage interval.
 * @param _nextInterval - Immediately following stage interval on the same parent line, if any.
 * @returns Six-tier evidence classification for visual encoding.
 */
export function resolveIntervalSourceKind(
  _line: GrowthLine,
  interval: GrowthInterval,
  _nextInterval?: GrowthInterval,
): IntervalSourceKind {
  return interval.source_kind
}

/**
 * Map a six-tier source kind to its localized label key.
 * @param kind - Classified interval evidence source.
 * @returns Scene locale key.
 */
export function sourceKindLocaleKey(kind: IntervalSourceKind): SceneKey {
  switch (kind) {
    case 'field_observed': return 'growth.sourceFieldObserved'
    case 'manual_verified': return 'growth.sourceManualVerified'
    case 'onset_confirmed': return 'growth.sourceOnsetConfirmed'
    case 'calendar_estimated': return 'growth.sourceCalendarEstimated'
    case 'annual_plan_reference': return 'growth.sourcePlanReference'
    case 'missing': return 'growth.sourceMissing'
  }
}

/**
 * Pack annual-plan reference windows into non-overlapping lanes so shared reference
 * periods (such as jointing and booting sharing June) display faithfully in parallel
 * without fabricating split dates.
 * @param annualPlan - Annual service checklist items.
 * @param year - Four-digit production year.
 * @returns Positioned items and total lane count.
 */
export function buildReferenceLanes(
  annualPlan: readonly AnnualPlanItem[],
  year: string,
): { readonly items: readonly ReferenceLaneItem[]; readonly laneCount: number } {
  const parsed: { plan: AnnualPlanItem; startIso: string; endIso: string; startMs: number; endMs: number }[] = []
  for (const plan of annualPlan) {
    const startIso = `${year}-${plan.normal_start}`
    const endIso = `${year}-${plan.normal_end}`
    const startMs = Date.parse(startIso)
    const endMs = Date.parse(endIso)
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) continue
    parsed.push({ plan, startIso, endIso, startMs, endMs })
  }
  parsed.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs)

  const laneEnds: number[] = []
  const items: ReferenceLaneItem[] = []
  for (const entry of parsed) {
    let lane = laneEnds.findIndex(endMs => endMs < entry.startMs)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(entry.endMs)
    } else {
      laneEnds[lane] = entry.endMs
    }
    items.push({ ...entry, lane })
  }
  return { items, laneCount: laneEnds.length }
}
