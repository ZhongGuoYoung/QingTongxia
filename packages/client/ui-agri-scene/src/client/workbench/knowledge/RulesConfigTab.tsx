/**
 * Six-hazard JSON/DSL rules sub-view: hazard/status filtering, rule creation,
 * demonstration-threshold labeling, structured DSL + JSON editing, enable/disable,
 * and deterministic replay against station or custom-window history sequences.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type {
  AgriObservationQueryResult,
  AgriRiskRuleItem,
  AgriRiskRulePatch,
  AgriRuleReplayResult,
  AgriStationSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { analysisPrompt } from '../../contract/analysis.ts'
import type { SceneKey } from '../../locales.ts'
import type { GovernanceTabsActions, SceneT } from './governance-types.ts'
import { RuleDslEditor, defaultRuleConditionsText, formatRuleConditionSummary } from './rule-dsl-form.tsx'
import css from './GovernanceTabs.module.css'

const HAZARD_OPTIONS: ReadonlyArray<{ readonly value: string; readonly labelKey: SceneKey }> = [
  { value: 'heat_stress', labelKey: 'gov.hazardHeatStress' },
  { value: 'continuous_rain', labelKey: 'gov.hazardContinuousRain' },
  { value: 'high_wind', labelKey: 'gov.hazardHighWind' },
  { value: 'heavy_rain', labelKey: 'gov.hazardHeavyRain' },
  { value: 'drought', labelKey: 'gov.hazardDrought' },
  { value: 'early_frost', labelKey: 'gov.hazardEarlyFrost' },
]

const STAGE_OPTIONS: ReadonlyArray<{ readonly value: string; readonly labelKey: SceneKey }> = [
  { value: 'emergence', labelKey: 'gov.stageEmergence' },
  { value: 'seedling', labelKey: 'gov.stageSeedling' },
  { value: 'jointing', labelKey: 'gov.stageJointing' },
  { value: 'tasseling_silking', labelKey: 'gov.stageTasseling' },
  { value: 'pollination', labelKey: 'gov.stagePollination' },
  { value: 'grain_filling', labelKey: 'gov.stageFilling' },
  { value: 'maturity', labelKey: 'gov.stageMaturity' },
]

const STAGE_LABEL_MAP = new Map<string, SceneKey>(STAGE_OPTIONS.map(opt => [opt.value, opt.labelKey]))

/** Localized badge text and color for a rule's parameter verification status. */
function paramStatusBadge(t: SceneT, status: string): { readonly text: string; readonly className: string } {
  if (status === 'demonstration_unverified') return { text: t('gov.paramDemonstration'), className: css.badgeWarn ?? '' }
  if (status === 'verified' || status === 'expert_verified') return { text: t('gov.paramVerified'), className: css.badgeOk ?? '' }
  return { text: status, className: '' }
}

/** Localized badge text and color for a rule's risk level. */
function riskLevelBadge(t: SceneT, level: string): { readonly text: string; readonly className: string } {
  if (level === 'high') return { text: t('workbench.riskLevelHigh'), className: css.badgeDanger ?? '' }
  if (level === 'moderate') return { text: t('workbench.riskLevelModerate'), className: css.badgeWarn ?? '' }
  if (level === 'low') return { text: t('workbench.riskLevelLow'), className: css.badgeOk ?? '' }
  return { text: level, className: '' }
}

/** Localized replay outcome status, falling back to the raw value for unknown statuses. */
function replayStatusText(t: SceneT, status: string): string {
  if (status === 'triggered') return t('gov.replayStatusTriggered')
  if (status === 'not_triggered') return t('gov.replayStatusNotTriggered')
  if (status === 'insufficient_data') return t('gov.replayStatusInsufficient')
  return status
}

/** Localized growth stage display label for a stage code. */
function stageLabel(t: SceneT, stage: string): string {
  const key = STAGE_LABEL_MAP.get(stage)
  return key === undefined ? stage : t(key)
}

/** Count replay rows that are marked invalid/missing or have null weather metrics. */
function countMissingReplayRows(rows: readonly Readonly<Record<string, JsonValue>>[]): number {
  return rows.filter((row) => {
    const qf = typeof row.quality_flag === 'string' ? row.quality_flag.toLowerCase() : ''
    if (qf === 'missing' || qf === 'suspect' || qf === 'invalid' || qf === 'error') return true
    return ['temperature_c', 'relative_humidity_pct', 'wind_speed_ms', 'precipitation_mm', 'soil_moisture_pct']
      .some(key => row[key] === null)
  }).length
}

/** Map station observation rows to the rules-engine replay row schema. */
function toReplayRows(result: AgriObservationQueryResult): readonly Readonly<Record<string, JsonValue>>[] {
  return result.rows.map(row => ({
    valid_time: row.time,
    temperature_c: row.temperature,
    relative_humidity_pct: row.humidity,
    wind_speed_ms: row.windSpeed,
    precipitation_mm: row.precipitation,
    soil_moisture_pct: row.soilMoisture,
    quality_flag: row.quality,
  }))
}

/** Format a JSON threshold source metadata map as concise human-readable text. */
function formatThresholdSource(source: Readonly<Record<string, JsonValue>> | undefined): string | null {
  if (source === undefined) return null
  const entries = Object.entries(source).filter(([, value]) => value !== null && value !== '')
  if (entries.length === 0) return null
  const parts = entries.map(([key, value]) => {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return `${key}: ${String(value)}`
    }
    return `${key}: ${JSON.stringify(value)}`
  })
  return parts.join(' · ')
}

/** Parse comma-separated recommendation codes into trimmed non-empty strings. */
function parseRecommendationCodes(rawText: string): readonly string[] {
  return rawText
    .split(/[,，\n]/)
    .map(part => part.trim())
    .filter(part => part.length > 0)
}

/** Parse a JSON object string into a record for DSL conditions submission. */
function parseConditionsObject(rawText: string): Readonly<Record<string, JsonValue>> | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  return parsed as Readonly<Record<string, JsonValue>>
}

/** Convert a HTML `datetime-local` value into an explicit UTC+08:00 ISO timestamp. */
function localInputToIso(raw: string): string | null {
  const trimmed = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const iso = `${trimmed}:00+08:00`
    return Number.isFinite(Date.parse(iso)) ? iso : null
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    const iso = `${trimmed}+08:00`
    return Number.isFinite(Date.parse(iso)) ? iso : null
  }
  return null
}

/** Toggle a stage code inside a stage selection list. */
function toggleStageInList(current: readonly string[], stage: string): readonly string[] {
  return current.includes(stage) ? current.filter(item => item !== stage) : [...current, stage]
}

/** Build ordered stage options preserving any unknown stages present on a rule. */
function buildStageOptions(existing: readonly string[]): ReadonlyArray<{ readonly value: string; readonly label: (t: SceneT) => string }> {
  const known = STAGE_OPTIONS.map(opt => ({
    value: opt.value,
    label: (t: SceneT) => t(opt.labelKey),
  }))
  const extras = existing
    .filter(code => !STAGE_LABEL_MAP.has(code))
    .map(code => ({ value: code, label: () => code }))
  return [...known, ...extras]
}

/**
 * Render the six-hazard rules panel: filtering, rule creation, threshold labeling,
 * structured DSL + JSON editing, enable/disable, and deterministic station/custom replay.
 * @param props - Locale helper and Host risk-rule RPC methods.
 * @returns Six-hazard rules configuration view.
 */
export function RulesConfigTab({
  t,
  listRiskRules,
  createRiskRule,
  patchRiskRuleEnabled,
  updateRiskRule,
  replayRiskRule,
  fetchCatalog,
  fetchStationObservations,
}: GovernanceTabsActions & { readonly t: SceneT }): ReactNode {
  const [rules, setRules] = useState<AgriRiskRuleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  type ReplaySource = { readonly station: string; readonly start: string | null; readonly end: string | null; readonly total: number; readonly missing: number }
  const [replays, setReplays] = useState<Record<string, { readonly result: AgriRuleReplayResult; readonly source: ReplaySource }>>({})
  const [busyRuleId, setBusyRuleId] = useState<string | null>(null)

  const [hazardFilter, setHazardFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all')

  const [stations, setStations] = useState<readonly AgriStationSummary[]>([])
  const [stationId, setStationId] = useState<string | null>(null)
  const [windowMode, setWindowMode] = useState<24 | 168 | 'custom'>(24)
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [sequenceText, setSequenceText] = useState('')
  const [sequenceMeta, setSequenceMeta] = useState<ReplaySource | null>(null)
  const [seqLoading, setSeqLoading] = useState(false)
  const [seqError, setSeqError] = useState<string | null>(null)
  const requestRef = useRef(0)
  const replayBusyRuleRef = useRef<string | null>(null)
  const [loadNonce, setLoadNonce] = useState(0)

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null)
  const [editRuleName, setEditRuleName] = useState('')
  const [editStages, setEditStages] = useState<readonly string[]>([])
  const [editPriorityText, setEditPriorityText] = useState('')
  const [editRecommendationsText, setEditRecommendationsText] = useState('')
  const [editConditionsText, setEditConditionsText] = useState('')
  const [editParamStatus, setEditParamStatus] = useState('demonstration_unverified')
  const [editRiskLevel, setEditRiskLevel] = useState('moderate')
  const [editError, setEditError] = useState<string | null>(null)
  const [comparison, setComparison] = useState<Record<string, { readonly before: AgriRuleReplayResult; readonly after: AgriRuleReplayResult; readonly source: ReplaySource }>>({})

  const [createOpen, setCreateOpen] = useState(false)
  const [createRuleId, setCreateRuleId] = useState('')
  const [createRuleName, setCreateRuleName] = useState('')
  const [createHazard, setCreateHazard] = useState('heat_stress')
  const [createStages, setCreateStages] = useState<readonly string[]>(['tasseling_silking'])
  const [createPriorityText, setCreatePriorityText] = useState('50')
  const [createRecommendationsText, setCreateRecommendationsText] = useState('')
  const [createParamStatus, setCreateParamStatus] = useState('demonstration_unverified')
  const [createRiskLevel, setCreateRiskLevel] = useState('moderate')
  const [createConditionsText, setCreateConditionsText] = useState(defaultRuleConditionsText)
  const [createError, setCreateError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    if (listRiskRules === undefined) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setRules(await listRiskRules())
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [listRiskRules, t])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (fetchCatalog === undefined) return
    let active = true
    void fetchCatalog().then(
      (catalog) => {
        if (!active) return
        setStations(catalog.stations)
        const online = catalog.stations.find(station => station.latest !== null)
        setStationId(current => current ?? online?.stationId ?? catalog.stations[0]?.stationId ?? null)
      },
      () => { if (active) setSeqError(t('gov.loadFailed')) },
    )
    return () => { active = false }
  }, [fetchCatalog, t])

  const filteredRules = useMemo(
    () => rules.filter((rule) => {
      if (hazardFilter !== 'all' && rule.hazard !== hazardFilter) return false
      if (statusFilter === 'enabled' && !rule.enabled) return false
      if (statusFilter === 'disabled' && rule.enabled) return false
      return true
    }),
    [rules, hazardFilter, statusFilter],
  )

  const invalidateSequence = (): void => {
    requestRef.current += 1
    if (replayBusyRuleRef.current !== null) {
      const staleRuleId = replayBusyRuleRef.current
      setBusyRuleId(current => current === staleRuleId ? null : current)
      replayBusyRuleRef.current = null
    }
    setSequenceText('')
    setSequenceMeta(null)
    setReplays({})
    setComparison({})
    setSeqError(null)
    setSeqLoading(false)
  }

  const handleSequenceTextChange = (nextText: string): void => {
    requestRef.current += 1
    if (replayBusyRuleRef.current !== null) {
      const staleRuleId = replayBusyRuleRef.current
      setBusyRuleId(current => current === staleRuleId ? null : current)
      replayBusyRuleRef.current = null
    }
    setSequenceText(nextText)
    setReplays({})
    setComparison({})
    setSeqError(null)
    if (nextText.trim() === '') {
      setSequenceMeta(null)
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(nextText)
    } catch (_editingInvalidJson) {
      // Keep sequenceMeta so clicking Replay validates the edited JSON and reports gov.sequenceInvalid.
      return
    }
    if (!Array.isArray(parsed)) return
    const rows = parsed as readonly Readonly<Record<string, JsonValue>>[]
    const firstTime = rows[0]?.valid_time
    const lastTime = rows[rows.length - 1]?.valid_time
    setSequenceMeta(prev => ({
      station: prev?.station ?? stations.find(item => item.stationId === stationId)?.stationName ?? stationId ?? '—',
      total: rows.length,
      missing: countMissingReplayRows(rows),
      start: typeof firstTime === 'string' ? firstTime : (prev?.start ?? null),
      end: typeof lastTime === 'string' ? lastTime : (prev?.end ?? null),
    }))
  }

  const handleLoadSequence = async (): Promise<void> => {
    if (fetchStationObservations === undefined || stationId === null) return
    const request = ++requestRef.current
    setSeqLoading(true)
    setSeqError(null)
    let result: AgriObservationQueryResult
    if (windowMode === 'custom') {
      const startIso = localInputToIso(customStart)
      const endIso = localInputToIso(customEnd)
      if (startIso === null || endIso === null || Date.parse(endIso) <= Date.parse(startIso)) {
        if (request === requestRef.current) { setSeqError(t('gov.customRangeInvalid')); setSeqLoading(false) }
        return
      }
      try {
        result = await fetchStationObservations(stationId, undefined, startIso, endIso)
      } catch (err) {
        if (request === requestRef.current) { setSeqError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed')); setSeqLoading(false) }
        return
      }
    } else {
      try {
        result = await fetchStationObservations(stationId, windowMode)
      } catch (err) {
        if (request === requestRef.current) { setSeqError(err instanceof Error && err.message !== '' ? err.message : t('gov.loadFailed')); setSeqLoading(false) }
        return
      }
    }
    if (request !== requestRef.current) return
    const rows = toReplayRows(result)
    const missing = result.rows.filter(row => row.quality === 'missing' || row.quality === 'suspect' || row.quality === 'invalid' || row.quality === 'error'
      || [row.temperature, row.humidity, row.windSpeed, row.precipitation, row.soilMoisture].some(value => value === null)).length
    setSequenceText(JSON.stringify(rows, null, 2))
    setSequenceMeta({ station: stations.find(item => item.stationId === result.stationId)?.stationName ?? result.stationId,
      total: rows.length, missing, start: result.startTime, end: result.endTime })
    setSeqLoading(false)
  }

  useEffect(() => {
    if (stationId === null || windowMode === 'custom') return
    void handleLoadSequence()
    return () => { requestRef.current += 1 }
  }, [stationId, windowMode, loadNonce])

  const parseSequence = (): readonly Readonly<Record<string, JsonValue>>[] | null => {
    let parsed: unknown
    try {
      parsed = JSON.parse(sequenceText)
    } catch {
      return null
    }
    return Array.isArray(parsed) ? parsed as readonly Readonly<Record<string, JsonValue>>[] : null
  }

  const handleToggle = async (rule: AgriRiskRuleItem): Promise<void> => {
    if (patchRiskRuleEnabled === undefined) return
    setBusyRuleId(rule.ruleId)
    setError(null)
    try {
      const updated = await patchRiskRuleEnabled(rule.ruleId, !rule.enabled)
      setRules(prev => prev.map(item => item.ruleId === updated.ruleId ? updated : item))
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('gov.actionFailed'))
    } finally {
      setBusyRuleId(null)
    }
  }

  const handleReplay = async (ruleId: string): Promise<void> => {
    if (replayRiskRule === undefined || sequenceMeta === null || seqLoading) return
    const rows = parseSequence()
    if (rows === null || rows.length === 0) {
      setSeqError(t('gov.sequenceInvalid'))
      return
    }
    const request = requestRef.current
    replayBusyRuleRef.current = ruleId
    setBusyRuleId(ruleId)
    setSeqError(null)
    try {
      const res = await replayRiskRule(ruleId, rows)
      if (request === requestRef.current) setReplays(prev => ({ ...prev, [ruleId]: { result: res, source: sequenceMeta } }))
    } catch (err) {
      if (request === requestRef.current) setSeqError(err instanceof Error && err.message !== '' ? err.message : t('gov.actionFailed'))
    } finally {
      if (request === requestRef.current) {
        replayBusyRuleRef.current = null
        setBusyRuleId(null)
      }
    }
  }

  const startEdit = (rule: AgriRiskRuleItem): void => {
    setCreateOpen(false)
    setEditingRuleId(rule.ruleId)
    setEditRuleName(rule.ruleName)
    setEditStages([...rule.applicableStages])
    setEditPriorityText(rule.priority === undefined ? '' : String(rule.priority))
    setEditRecommendationsText((rule.recommendationCodes ?? []).join(', '))
    setEditConditionsText(JSON.stringify(rule.conditions, null, 2))
    setEditParamStatus(rule.parameterStatus)
    setEditRiskLevel(rule.riskLevel)
    setEditError(null)
    setNotice(null)
  }

  const openCreateModal = (): void => {
    setEditingRuleId(null)
    setCreateRuleId('')
    setCreateRuleName('')
    setCreateHazard('heat_stress')
    setCreateStages(['tasseling_silking'])
    setCreatePriorityText('50')
    setCreateRecommendationsText('')
    setCreateParamStatus('demonstration_unverified')
    setCreateRiskLevel('moderate')
    setCreateConditionsText(defaultRuleConditionsText())
    setCreateError(null)
    setNotice(null)
    setCreateOpen(true)
  }

  const handleCompare = async (ruleId: string): Promise<void> => {
    if (replayRiskRule === undefined || sequenceMeta === null || seqLoading) return
    const rows = parseSequence()
    if (rows === null || rows.length === 0) {
      setEditError(t('gov.replayNeedsSequence'))
      return
    }
    const conditions = parseConditionsObject(editConditionsText)
    if (conditions === null) {
      setEditError(t('gov.conditionsInvalid'))
      return
    }
    const request = requestRef.current
    replayBusyRuleRef.current = ruleId
    setBusyRuleId(ruleId)
    setEditError(null)
    try {
      const before = await replayRiskRule(ruleId, rows)
      const after = await replayRiskRule(ruleId, rows, conditions)
      if (request === requestRef.current) setComparison(prev => ({ ...prev, [ruleId]: { before, after, source: sequenceMeta } }))
    } catch (err) {
      if (request === requestRef.current) setEditError(err instanceof Error && err.message !== '' ? err.message : t('gov.actionFailed'))
    } finally {
      if (request === requestRef.current) {
        replayBusyRuleRef.current = null
        setBusyRuleId(null)
      }
    }
  }

  const handleSave = async (rule: AgriRiskRuleItem): Promise<void> => {
    if (updateRiskRule === undefined) return
    const trimmedName = editRuleName.trim()
    if (trimmedName === '') {
      setEditError(t('gov.ruleNameRequired'))
      return
    }
    const conditions = parseConditionsObject(editConditionsText)
    if (conditions === null) {
      setEditError(t('gov.conditionsInvalid'))
      return
    }
    const trimmedPriority = editPriorityText.trim()
    const parsedPriority = trimmedPriority === '' ? undefined : Number(trimmedPriority)
    const recommendationCodes = parseRecommendationCodes(editRecommendationsText)
    const patch: AgriRiskRulePatch = {
      ruleName: trimmedName,
      applicableStages: [...editStages],
      conditions,
      parameterStatus: editParamStatus,
      riskLevel: editRiskLevel,
      ...(parsedPriority !== undefined && Number.isInteger(parsedPriority) ? { priority: parsedPriority } : {}),
      ...(rule.recommendationCodes !== undefined || recommendationCodes.length > 0 ? { recommendationCodes } : {}),
    }

    setBusyRuleId(rule.ruleId)
    setEditError(null)
    try {
      const updated = await updateRiskRule(rule.ruleId, patch)
      setRules(prev => prev.map(item => item.ruleId === updated.ruleId ? updated : item))
      setEditingRuleId(null)
      setNotice(analysisPrompt(t('gov.ruleSaved'), { id: updated.ruleId }))
      setComparison((prev) => {
        const next = { ...prev }
        delete next[rule.ruleId]
        return next
      })
    } catch (err) {
      setEditError(err instanceof Error && err.message !== '' ? err.message : t('gov.saveFailed'))
    } finally {
      setBusyRuleId(null)
    }
  }

  const handleCreate = async (): Promise<void> => {
    if (createRiskRule === undefined) return
    const trimmedName = createRuleName.trim()
    if (trimmedName === '') {
      setCreateError(t('gov.ruleNameRequired'))
      return
    }
    const conditions = parseConditionsObject(createConditionsText)
    if (conditions === null) {
      setCreateError(t('gov.conditionsInvalid'))
      return
    }
    const trimmedRuleId = createRuleId.trim()
    const trimmedPriority = createPriorityText.trim()
    const parsedPriority = trimmedPriority === '' ? undefined : Number(trimmedPriority)
    const recommendationCodes = parseRecommendationCodes(createRecommendationsText)
    setCreating(true)
    setCreateError(null)
    try {
      const created = await createRiskRule({
        ...(trimmedRuleId !== '' ? { ruleId: trimmedRuleId } : {}),
        ruleName: trimmedName,
        hazard: createHazard,
        applicableStages: [...createStages],
        conditions,
        riskLevel: createRiskLevel,
        parameterStatus: createParamStatus,
        ...(parsedPriority !== undefined && Number.isInteger(parsedPriority) ? { priority: parsedPriority } : {}),
        ...(recommendationCodes.length > 0 ? { recommendationCodes } : {}),
      })
      setRules(prev => [created, ...prev.filter(item => item.ruleId !== created.ruleId)])
      setCreateOpen(false)
      setNotice(analysisPrompt(t('gov.ruleCreated'), { id: created.ruleId }))
    } catch (err) {
      setCreateError(err instanceof Error && err.message !== '' ? err.message : t('gov.saveFailed'))
    } finally {
      setCreating(false)
    }
  }

  const trimmedSequence = sequenceText.trim()
  const sequenceRows = sequenceMeta === null ? null : parseSequence()
  const hasSequence = !seqLoading
    && sequenceMeta !== null
    && trimmedSequence.length > 0
    && trimmedSequence !== '[]'
    && (sequenceRows === null || sequenceRows.length > 0)
  const sourceLabel = (source: ReplaySource): string => t('gov.replaySourceSummary', {
    station: source.station,
    start: source.start ?? '—', end: source.end ?? '—',
    total: String(source.total), valid: String(source.total - source.missing), missing: String(source.missing),
  })

  return (
    <div className={css.col}>
      {fetchStationObservations !== undefined ? (
        <section className={css.factPre}>
          <div className={css.actionRow}>
            <span className={css.sourceTitle}>{t('gov.replaySource')}</span>
            <label className={css.ruleMeta}>
              {t('gov.stationLabel')}
              <select
                className={css.select}
                value={stationId ?? ''}
                aria-label={t('gov.stationLabel')}
                onChange={(event) => { invalidateSequence(); setStationId(event.target.value) }}
              >
                {stations.map(station => (
                  <option key={station.stationId} value={station.stationId}>{station.stationName} ({station.stationId})</option>
                ))}
              </select>
            </label>
            {([24, 168, 'custom'] as const).map(mode => (
              <button
                key={mode}
                type="button"
                className={windowMode === mode ? `${css.chip} ${css.chipActive}` : css.chip}
                onClick={() => { invalidateSequence(); if (windowMode === mode && mode !== 'custom') setLoadNonce(value => value + 1); else setWindowMode(mode) }}
              >
                {mode === 24 ? t('workbench.window24h') : mode === 168 ? t('workbench.window7d') : t('workbench.windowCustom')}
              </button>
            ))}
            <button
              type="button"
              className={css.btn}
              disabled={seqLoading || stationId === null}
              onClick={() => { invalidateSequence(); if (windowMode === 'custom') { void handleLoadSequence() } else { setLoadNonce(value => value + 1) } }}
            >
              {t('gov.loadSequence')}
            </button>
          </div>
          {windowMode === 'custom' ? (
            <div className={css.actionRow}>
              <label className={css.inlineField}>
                <span>{t('workbench.customStart')}</span>
                <input
                  type="datetime-local"
                  className={css.input}
                  aria-label={t('workbench.customStart')}
                  value={customStart}
                  onChange={(event) => { invalidateSequence(); setCustomStart(event.target.value) }}
                />
              </label>
              <label className={css.inlineField}>
                <span>{t('workbench.customEnd')}</span>
                <input
                  type="datetime-local"
                  className={css.input}
                  aria-label={t('workbench.customEnd')}
                  value={customEnd}
                  onChange={(event) => { invalidateSequence(); setCustomEnd(event.target.value) }}
                />
              </label>
            </div>
          ) : null}
          {sequenceMeta !== null ? (
            <div className={css.ruleMeta}>
              <span>{sourceLabel(sequenceMeta)}</span>
            </div>
          ) : null}
          {seqLoading ? <div role="status">{t('gov.sequenceLoading')}</div> : null}
          {sequenceMeta === null && !seqLoading ? <div role="status">{t('gov.replayNeedsSequence')}</div> : null}
          {seqError !== null ? <div className={css.errorMsg} role="alert">{seqError}</div> : null}
          {sequenceRows !== null ? <div className={css.replayTableWrap}><table className={css.archiveTable}>
            <thead><tr>{(['gov.sequenceTime', 'gov.fieldTemperatureC', 'gov.fieldRelativeHumidityPct', 'gov.fieldWindSpeedMs', 'gov.fieldPrecipitationMm', 'gov.fieldSoilMoisturePct', 'gov.sequenceQuality'] as const)
              .map(key => <th key={key}>{t(key)}</th>)}</tr></thead>
            <tbody>{sequenceRows.map((row, index) => <tr key={index}>{(['valid_time', 'temperature_c', 'relative_humidity_pct', 'wind_speed_ms', 'precipitation_mm', 'soil_moisture_pct', 'quality_flag'] as const)
              .map(key => <td key={key}>{row[key] === null || row[key] === undefined ? '—' : String(row[key])}</td>)}</tr>)}</tbody>
          </table></div> : null}
          {sequenceText !== '' ? (
            <details className={css.dslDetails}>
              <summary>{t('gov.dslAdvancedJson')}</summary>
              <textarea
                className={css.seqTextarea}
                value={sequenceText}
                aria-label={t('gov.editSequence')}
                onChange={(event) => { handleSequenceTextChange(event.target.value) }}
              />
            </details>
          ) : null}
        </section>
      ) : null}

      <div className={css.toolbarSplit}>
        <div className={css.actionRow}>
          <select
            className={css.select}
            aria-label={t('gov.ruleFilterHazardAll')}
            value={hazardFilter}
            onChange={(event) => { setHazardFilter(event.target.value) }}
          >
            <option value="all">{t('gov.ruleFilterHazardAll')}</option>
            {HAZARD_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
            ))}
          </select>
          <select
            className={css.select}
            aria-label={t('gov.ruleFilterStatusAll')}
            value={statusFilter}
            onChange={(event) => { setStatusFilter(event.target.value as 'all' | 'enabled' | 'disabled') }}
          >
            <option value="all">{t('gov.ruleFilterStatusAll')}</option>
            <option value="enabled">{t('gov.ruleFilterEnabled')}</option>
            <option value="disabled">{t('gov.ruleFilterDisabled')}</option>
          </select>
        </div>
        {createRiskRule !== undefined ? (
          <button type="button" className={`${css.btn} ${css.btnPrimary}`} onClick={openCreateModal}>
            {t('gov.ruleAdd')}
          </button>
        ) : null}
      </div>

      {notice !== null ? <div className={css.noticeOk}>{notice}</div> : null}

      {error !== null ? (
        <div className={css.noticeBar} role="alert">
          <span>{error}</span>
          <button type="button" className={css.btn} onClick={() => { void load() }}>{t('workbench.retry')}</button>
        </div>
      ) : null}

      {loading ? (
        <div className={css.loadingRow}>{t('workbench.loading')}</div>
      ) : filteredRules.length === 0 ? (
        <div className={css.emptyState}>{t('gov.ruleEmpty')}</div>
      ) : filteredRules.map((rule) => {
        const param = paramStatusBadge(t, rule.parameterStatus)
        const level = riskLevelBadge(t, rule.riskLevel)
        const replay = replays[rule.ruleId]
        const cmp = comparison[rule.ruleId]
        const sourceText = formatThresholdSource(rule.thresholdSource)
        const stageOptions = buildStageOptions(rule.applicableStages)
        return (
          <div key={rule.ruleId} className={css.factPre}>
            <div className={css.actionRow}>
              <strong>{rule.ruleName}</strong>
              <span className={css.statusBadge}>{rule.hazardLabel}</span>
              <span className={`${css.statusBadge} ${level.className}`}>{level.text}</span>
              <span className={`${css.statusBadge} ${param.className}`}>{param.text}</span>
              <button
                type="button"
                className={css.btn}
                disabled={busyRuleId === rule.ruleId}
                onClick={() => { void handleToggle(rule) }}
              >
                {rule.enabled ? t('gov.ruleDisable') : t('gov.ruleEnable')}
              </button>
              <button
                type="button"
                className={`${css.btn} ${css.btnPrimary}`}
                disabled={busyRuleId !== null || !hasSequence}
                onClick={() => { void handleReplay(rule.ruleId) }}
              >
                {t('gov.ruleReplay')}
              </button>
              {updateRiskRule !== undefined ? (
                <button
                  type="button"
                  className={css.btn}
                  disabled={busyRuleId === rule.ruleId}
                  onClick={() => { startEdit(rule) }}
                >
                  {t('gov.editRule')}
                </button>
              ) : null}
            </div>
            <div className={css.ruleMeta}>
              <span className={css.mono}>{rule.ruleId} · {rule.version}</span>
              <span>{t('gov.applicableStages')}: {rule.applicableStages.map(stage => stageLabel(t, stage)).join(', ')}</span>
              {rule.priority !== undefined ? (
                <span>{analysisPrompt(t('gov.rulePriority'), { priority: String(rule.priority) })}</span>
              ) : null}
              {rule.reviewStatus !== undefined && rule.reviewStatus !== '' ? (
                <span className={css.statusBadge}>
                  {analysisPrompt(t('gov.ruleReviewStatus'), { status: rule.reviewStatus })}
                </span>
              ) : null}
              {hasSequence ? null : <span>{t('gov.replayNeedsSequence')}</span>}
            </div>
            {(rule.recommendationCodes !== undefined && rule.recommendationCodes.length > 0) || sourceText !== null ? (
              <div className={css.ruleMeta}>
                {rule.recommendationCodes !== undefined && rule.recommendationCodes.length > 0 ? (
                  <span>{analysisPrompt(t('gov.ruleRecommendations'), { codes: rule.recommendationCodes.join(', ') })}</span>
                ) : null}
                {sourceText !== null ? (
                  <span>{analysisPrompt(t('gov.ruleThresholdSource'), { source: sourceText })}</span>
                ) : null}
              </div>
            ) : null}
            <div className={css.ruleMeta}>{formatRuleConditionSummary(rule.conditions, t)}</div>
            <details className={css.dslDetails}>
              <summary>{t('gov.dslAdvancedJson')}</summary>
              <pre className={css.dslPre}>{JSON.stringify(rule.conditions, null, 2)}</pre>
            </details>
            {replay !== undefined ? (
              <div className={css.replayResult}>
                <span className={`${css.statusBadge} ${replay.result.status === 'triggered' ? css.badgeDanger : css.badgeOk}`}>
                  {replayStatusText(t, replay.result.status)}
                </span>
                <span>{replay.result.detail}</span><span>{sourceLabel(replay.source)}</span>
              </div>
            ) : null}
            {editingRuleId === rule.ruleId ? (
              <div className={css.editPanel}>
                <div className={css.formGrid}>
                  <label className={`${css.field} ${css.fieldFull}`}>
                    <span className={css.fieldLabel}>{t('gov.ruleNameLabel')}</span>
                    <input
                      className={css.input}
                      aria-label={t('gov.ruleNameLabel')}
                      value={editRuleName}
                      onChange={(event) => { setEditRuleName(event.target.value) }}
                    />
                  </label>
                  <label className={css.field}>
                    <span className={css.fieldLabel}>{t('gov.rulePriorityLabel')}</span>
                    <input
                      type="number"
                      step={1}
                      className={css.input}
                      aria-label={t('gov.rulePriorityLabel')}
                      value={editPriorityText}
                      onChange={(event) => { setEditPriorityText(event.target.value) }}
                    />
                  </label>
                  <label className={css.field}>
                    <span className={css.fieldLabel}>{t('gov.ruleRecommendationsLabel')}</span>
                    <input
                      className={css.input}
                      aria-label={t('gov.ruleRecommendationsLabel')}
                      value={editRecommendationsText}
                      onChange={(event) => { setEditRecommendationsText(event.target.value) }}
                    />
                  </label>
                </div>
                <div className={css.col}>
                  <span className={css.fieldLabel}>{t('gov.applicableStages')}</span>
                  <div className={css.actionRow}>
                    {stageOptions.map(opt => (
                      <label key={opt.value} className={css.checkboxRow}>
                        <input
                          type="checkbox"
                          checked={editStages.includes(opt.value)}
                          onChange={() => { setEditStages(prev => toggleStageInList(prev, opt.value)) }}
                        />
                        <span>{opt.label(t)}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <RuleDslEditor
                  t={t}
                  valueText={editConditionsText}
                  onChangeText={setEditConditionsText}
                  textareaAriaLabel={t('gov.editConditions')}
                />
                <div className={css.actionRow}>
                  <label className={css.ruleMeta}>
                    {t('gov.paramStatus')}
                    <select
                      className={css.select}
                      value={editParamStatus}
                      aria-label={t('gov.paramStatus')}
                      onChange={(event) => { setEditParamStatus(event.target.value) }}
                    >
                      <option value="demonstration_unverified">{t('gov.paramDemoOption')}</option>
                      <option value="verified">{t('gov.paramVerifiedOption')}</option>
                    </select>
                  </label>
                  <label className={css.ruleMeta}>
                    {t('gov.riskLevel')}
                    <select
                      className={css.select}
                      value={editRiskLevel}
                      aria-label={t('gov.riskLevel')}
                      onChange={(event) => { setEditRiskLevel(event.target.value) }}
                    >
                      <option value="high">{t('workbench.riskLevelHigh')}</option>
                      <option value="moderate">{t('workbench.riskLevelModerate')}</option>
                      <option value="low">{t('workbench.riskLevelLow')}</option>
                    </select>
                  </label>
                </div>
                {editError !== null ? <div className={css.errorMsg} role="alert">{editError}</div> : null}
                <div className={css.actionRow}>
                  <button
                    type="button"
                    className={css.btn}
                      disabled={busyRuleId !== null || !hasSequence}
                    onClick={() => { void handleCompare(rule.ruleId) }}
                  >
                    {t('gov.compareReplay')}
                  </button>
                  <button
                    type="button"
                    className={`${css.btn} ${css.btnPrimary}`}
                    disabled={busyRuleId === rule.ruleId}
                    onClick={() => { void handleSave(rule) }}
                  >
                    {t('gov.saveRule')}
                  </button>
                  <button
                    type="button"
                    className={css.btn}
                    disabled={busyRuleId === rule.ruleId}
                    onClick={() => { setEditingRuleId(null) }}
                  >
                    {t('gov.cancelEdit')}
                  </button>
                </div>
                {cmp !== undefined ? (
                  <div className={css.compareBox}>
                    <div className={css.replayResult}>
                      <span className={css.ruleMeta}>{t('gov.beforeEdit')}</span>
                      <span className={`${css.statusBadge} ${cmp.before.status === 'triggered' ? css.badgeDanger : css.badgeOk}`}>
                        {replayStatusText(t, cmp.before.status)}
                      </span>
                      <span>{cmp.before.detail}</span>
                    </div>
                    <div className={css.replayResult}>
                      <span className={css.ruleMeta}>{t('gov.afterEdit')}</span>
                      <span className={`${css.statusBadge} ${cmp.after.status === 'triggered' ? css.badgeDanger : css.badgeOk}`}>
                        {replayStatusText(t, cmp.after.status)}
                      </span>
                      <span>{cmp.after.detail}</span>
                    </div>
                    <div className={css.ruleMeta}>{sourceLabel(cmp.source)}</div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      })}

      <Modal
        open={createOpen}
        onClose={() => { if (!creating) setCreateOpen(false) }}
        title={t('gov.ruleCreateTitle')}
        closeLabel={t('panel.close')}
        footer={(
          <div className={css.modalFooter}>
            <button type="button" className={css.btn} disabled={creating} onClick={() => { setCreateOpen(false) }}>
              {t('gov.cancelEdit')}
            </button>
            <button
              type="button"
              className={`${css.btn} ${css.btnPrimary}`}
              disabled={creating}
              onClick={() => { void handleCreate() }}
            >
              {t('gov.saveRule')}
            </button>
          </div>
        )}
      >
        <div className={css.col}>
          <div className={css.formGrid}>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.ruleNameLabel')}</span>
              <input
                className={css.input}
                aria-label={t('gov.ruleNameLabel')}
                value={createRuleName}
                onChange={(event) => { setCreateRuleName(event.target.value) }}
              />
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.ruleIdOptional')}</span>
              <input
                className={css.input}
                aria-label={t('gov.ruleIdOptional')}
                value={createRuleId}
                onChange={(event) => { setCreateRuleId(event.target.value) }}
              />
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.ruleHazardLabel')}</span>
              <select
                className={css.select}
                aria-label={t('gov.ruleHazardLabel')}
                value={createHazard}
                onChange={(event) => { setCreateHazard(event.target.value) }}
              >
                {HAZARD_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
                ))}
              </select>
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.riskLevel')}</span>
              <select
                className={css.select}
                aria-label={t('gov.riskLevel')}
                value={createRiskLevel}
                onChange={(event) => { setCreateRiskLevel(event.target.value) }}
              >
                <option value="high">{t('workbench.riskLevelHigh')}</option>
                <option value="moderate">{t('workbench.riskLevelModerate')}</option>
                <option value="low">{t('workbench.riskLevelLow')}</option>
              </select>
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.paramStatus')}</span>
              <select
                className={css.select}
                aria-label={t('gov.paramStatus')}
                value={createParamStatus}
                onChange={(event) => { setCreateParamStatus(event.target.value) }}
              >
                <option value="demonstration_unverified">{t('gov.paramDemoOption')}</option>
                <option value="verified">{t('gov.paramVerifiedOption')}</option>
              </select>
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('gov.rulePriorityLabel')}</span>
              <input
                type="number"
                step={1}
                className={css.input}
                aria-label={t('gov.rulePriorityLabel')}
                value={createPriorityText}
                onChange={(event) => { setCreatePriorityText(event.target.value) }}
              />
            </label>
            <label className={`${css.field} ${css.fieldFull}`}>
              <span className={css.fieldLabel}>{t('gov.ruleRecommendationsLabel')}</span>
              <input
                className={css.input}
                aria-label={t('gov.ruleRecommendationsLabel')}
                value={createRecommendationsText}
                onChange={(event) => { setCreateRecommendationsText(event.target.value) }}
              />
            </label>
          </div>
          <div className={css.col}>
            <span className={css.fieldLabel}>{t('gov.applicableStages')}</span>
            <div className={css.actionRow}>
              {STAGE_OPTIONS.map(opt => (
                <label key={opt.value} className={css.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={createStages.includes(opt.value)}
                    onChange={() => { setCreateStages(prev => toggleStageInList(prev, opt.value)) }}
                  />
                  <span>{t(opt.labelKey)}</span>
                </label>
              ))}
            </div>
          </div>
          {createOpen ? (
            <RuleDslEditor
              t={t}
              valueText={createConditionsText}
              onChangeText={setCreateConditionsText}
              textareaAriaLabel={t('gov.editConditions')}
            />
          ) : null}
          {createError !== null ? <div className={css.errorMsg} role="alert">{createError}</div> : null}
        </div>
      </Modal>
    </div>
  )
}
