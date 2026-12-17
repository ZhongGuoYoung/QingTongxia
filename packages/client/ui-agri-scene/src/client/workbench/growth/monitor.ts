/** Shared monitor queries and date arithmetic on local agricultural days. */
import { useEffect, useState } from 'react'
import type { GrowthAction, GrowthMonitor, GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneT } from '../knowledge/governance-types.ts'

/** Host operations shared with calendar maintenance. */
export interface MonitorActions {
  fetchGrowthMonitor(day: string, template: boolean): Promise<GrowthMonitor>
  saveGrowthMonitor(version: number, action: GrowthAction): Promise<number>
}

/** Parent selected in the distribution view. */
export type Role = 'female' | 'male'

/**
 * Resolve the production day independently of the operator's time zone.
 * @returns Today's date in Shanghai.
 */
export function today(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date())
}

/**
 * Offset a production date without local time-zone conversions.
 * @param day - ISO date.
 * @param amount - Number of calendar days.
 * @returns Shifted date.
 */
export function shift(day: string, amount: number): string {
  return new Date(Date.parse(day) + amount * 86400000).toISOString().slice(0, 10)
}

/**
 * Test the next stage against the inclusive reminder range.
 * @param p - Plot projection.
 * @param role - Parent line.
 * @param day - Query date.
 * @returns Whether a generated transition task remains within its five-day window.
 */
export function imminent(p: GrowthPlot, role: Role, day: string): boolean {
  if (p[role].reminder) return true
  if (p[role].draft) return true
  const next = p[role].upcoming
  return next !== null && next.start >= day && next.start <= shift(day, 5)
}

/**
 * Test whether either parent line on a plot has an active transition reminder within five days.
 * @param p - Plot projection.
 * @param day - Query date.
 * @returns True when at least one parent line has an imminent transition.
 */
export function hasAnyImminent(p: GrowthPlot, day: string): boolean {
  return imminent(p, 'female', day) || imminent(p, 'male', day)
}

/**
 * Translate a known business code.
 * @param t - Locale.
 * @param status - Land, decision or observation code.
 * @returns Localized code or original business value.
 */
export function label(t: SceneT, status: string): string {
  switch (status) {
    case 'plot': return t('growth.plotLevel')
    case 'unknown': case 'nonseason': case 'not_sown': case 'sowing_unconfirmed': case 'harvested': case 'fallow':
    case 'risk': case 'good': case 'pending': case 'missing':
    case 'female': case 'male': case 'seen': case 'onset': case 'percent': case 'flower_start': case 'flower_end':
      return t(`growth.${status}`)
    default: return status
  }
}

/**
 * Resolve a stage name, including the grain-filling alias used by field records.
 * @param t - Locale.
 * @param code - Stage code.
 * @param stages - Names supplied by the monitor.
 * @returns A known stage name or the original unrecognized code.
 */
export function stageName(t: SceneT, code: string, stages: Readonly<Record<string, string>>): string {
  const name = stages[code]
  if (name) return name
  switch (code) {
    case 'sowing': return t('gov.stageSowing')
    case 'emergence': return t('gov.stageEmergence')
    case 'seedling': return t('gov.stageSeedling')
    case 'jointing': return t('gov.stageJointing')
    case 'booting': return t('gov.stageBooting')
    case 'tasseling_silking': return t('gov.stageTasseling')
    case 'pollination': return t('gov.stagePollination')
    case 'filling': case 'grain_filling': return t('gov.stageFilling')
    case 'maturity': return t('gov.stageMaturity')
    default: return label(t, code)
  }
}

/**
 * Select the visible stage or land state.
 * @param t - Locale.
 * @param p - Plot.
 * @param role - Parent.
 * @returns Land use takes precedence over stage labels.
 */
export function stage(t: SceneT, p: GrowthPlot, role: Role): string {
  if (p.land_status) return label(t, p.land_status.land_status)
  const current = p[role].current
  if (!current) return t('growth.unknown')
  if (current.determination_method.startsWith('plot_') || current.determination_method === 'archive') {
    return `${current.stage_name} · ${t('growth.plotLevel')}`
  }
  return current.stage_name
}

/**
 * Discard stale reads when the date changes or a revision commits.
 * @param actions - Injected queries.
 * @param day - Display date.
 * @param t - Locale.
 * @returns Latest matching projection and version-checked mutation helpers.
 */
export function useMonitor(actions: MonitorActions, day: string, t: SceneT): {
  data: GrowthMonitor | undefined
  save(action: GrowthAction): Promise<boolean>
  busy: boolean
  error: string
  notice: string
  reload(): void
  setError(message: string): void
} {
  const [snapshot, setSnapshot] = useState<GrowthMonitor>()
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const { fetchGrowthMonitor, saveGrowthMonitor } = actions
  const data = snapshot?.day === day ? snapshot : undefined
  useEffect(() => {
    let live = true
    setError('')
    void fetchGrowthMonitor(day, false).then(value => {
      if (live) setSnapshot(value)
    }, cause => { if (live) setError(String(cause)) })
    return () => { live = false }
  }, [day, refresh, fetchGrowthMonitor])
  const reload = (): void => { setSnapshot(undefined); setRefresh(n => n + 1) }
  const save = async (action: GrowthAction): Promise<boolean> => {
    if (!data || busy) return false
    setBusy(true)
    setNotice('')
    try {
      const version = await saveGrowthMonitor(data.version, action)
      setNotice(`${t('growth.saved')} · ${t('growth.version')} ${version}`)
      reload()
      return true
    } catch (cause) {
      setError(String(cause))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { data, save, busy, error, notice, reload, setError }
}

/** Shared stage, diagnosis and land-state colors for the map and composition chart. */
export const colors: Record<string, string> = {
  sowing: '#bdde87', emergence: '#85c468', seedling: '#48a969', jointing: '#147a54',
  booting: '#0e5c42', tasseling_silking: '#efa723', filling: '#c58656', maturity: '#895538',
  good: '#199465', risk: '#de5934', pending: '#418ddc', missing: '#949ca5',
  unknown: '#949ca5', nonseason: '#d9ddd9',
  not_sown: '#e0d3b8', sowing_unconfirmed: '#a89f91', harvested: '#c2a878', fallow: '#9db08c',
}

/**
 * Format signed departure days relative to the nearest edge of the annual reference period.
 * @param t - Locale helper.
 * @param days - Signed offset (`actual - normal`); negative means earlier.
 * @returns Human-readable departure badge text, or empty string when unavailable.
 */
export function formatDeparture(t: SceneT, days: number | null | undefined): string {
  if (days === null || days === undefined || !Number.isFinite(days)) return ''
  if (days === 0) return t('growth.departureNormal')
  return days < 0
    ? `${t('growth.departureEarly')} ${Math.abs(days)}${t('growth.daysUnit')}`
    : `${t('growth.departureLate')} ${days}${t('growth.daysUnit')}`
}

const DIAGNOSIS_ORDER: Record<string, number> = { risk: 0, pending: 1, good: 2, missing: 3 }

/**
 * Order plots by flowering diagnosis severity, then by id.
 * @param a - First plot projection.
 * @param b - Second plot projection.
 * @returns Negative when a sorts first.
 */
export function byDiagnosis(a: GrowthPlot, b: GrowthPlot): number {
  return (DIAGNOSIS_ORDER[a.diagnosis.status] ?? 4) - (DIAGNOSIS_ORDER[b.diagnosis.status] ?? 4)
    || a.plot_id.localeCompare(b.plot_id)
}

/**
 * Identify plots that lack evidence for the selected view.
 * @param p - Plot at the selected date.
 * @param role - Parent being reviewed.
 * @param flowering - Require paired flower windows in diagnosis mode.
 * @returns Whether the operator needs additional evidence.
 */
export function incomplete(p: GrowthPlot, role: Role, flowering = false): boolean {
  if (p.land_status) return p.land_status.land_status === 'sowing_unconfirmed'
  if (flowering) return p.diagnosis.status === 'missing'
  const method = p[role].current?.determination_method
  return !method || method.startsWith('plot_') || method === 'archive'
}
