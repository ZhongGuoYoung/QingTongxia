/**
 * Structured threshold DSL form editor synchronized two-way with the raw
 * JSON conditions textarea for risk rules.
 */
import type { ReactNode } from 'react'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { SceneKey } from '../../locales.ts'
import type { SceneT } from './governance-types.ts'
import css from './GovernanceTabs.module.css'

type ClauseType =
  | 'consecutive_hours'
  | 'window_max'
  | 'window_min'
  | 'window_sum'
  | 'window_mean'
  | 'consecutive_days'
  | 'same_hour_all'
  | 'all_of'
  | 'any_of'

type WindowAggType = 'window_max' | 'window_min' | 'window_sum' | 'window_mean'
type ComparisonOp = '>=' | '>' | '<=' | '<' | '=='
type DailyAgg = 'sum' | 'max' | 'min' | 'mean'

type StructuredClause =
  | {
    readonly type: 'consecutive_hours'
    readonly field: string
    readonly operator: ComparisonOp
    readonly value: number
    readonly minHours: number
    readonly maxGapHours: number
  }
  | {
    readonly type: WindowAggType
    readonly field: string
    readonly operator: ComparisonOp
    readonly value: number
    readonly windowHours: number | null
  }
  | {
    readonly type: 'consecutive_days'
    readonly dayConditions: readonly DailyCondition[]
    readonly minDays: number
    readonly minHoursPerDay: number
    readonly minCoverageHours: number | null
  }
  | {
    readonly type: 'same_hour_all'
    readonly clauses: readonly Predicate[]
    readonly minHours: number
  }
  | {
    readonly type: 'all_of'
    readonly clauses: readonly StructuredClause[]
  }
  | {
    readonly type: 'any_of'
    readonly clauses: readonly StructuredClause[]
  }

interface Predicate {
  readonly field: string
  readonly operator: ComparisonOp
  readonly value: number
}

interface DailyCondition extends Predicate {
  readonly agg: DailyAgg
}

interface RuleDslEditorProps {
  readonly t: SceneT
  readonly valueText: string
  readonly onChangeText: (nextText: string) => void
  readonly textareaAriaLabel: string
}

const CLAUSE_OPTIONS: ReadonlyArray<{ readonly value: ClauseType; readonly labelKey: SceneKey }> = [
  { value: 'consecutive_hours', labelKey: 'gov.dslTypeConsecutiveHours' },
  { value: 'window_max', labelKey: 'gov.dslTypeWindowMax' },
  { value: 'window_min', labelKey: 'gov.dslTypeWindowMin' },
  { value: 'window_sum', labelKey: 'gov.dslTypeWindowSum' },
  { value: 'window_mean', labelKey: 'gov.dslTypeWindowMean' },
  { value: 'consecutive_days', labelKey: 'gov.dslTypeConsecutiveDays' },
  { value: 'same_hour_all', labelKey: 'gov.dslTypeSameHourAll' },
  { value: 'all_of', labelKey: 'gov.dslTypeAllOf' },
  { value: 'any_of', labelKey: 'gov.dslTypeAnyOf' },
]

const FIELD_OPTIONS: ReadonlyArray<{ readonly value: string; readonly labelKey: SceneKey }> = [
  { value: 'temperature_c', labelKey: 'gov.fieldTemperatureC' },
  { value: 'temperature_max_c', labelKey: 'gov.fieldTemperatureMaxC' },
  { value: 'temperature_min_c', labelKey: 'gov.fieldTemperatureMinC' },
  { value: 'relative_humidity_pct', labelKey: 'gov.fieldRelativeHumidityPct' },
  { value: 'wind_speed_ms', labelKey: 'gov.fieldWindSpeedMs' },
  { value: 'precipitation_mm', labelKey: 'gov.fieldPrecipitationMm' },
  { value: 'soil_moisture_pct', labelKey: 'gov.fieldSoilMoisturePct' },
  { value: 'sunshine_hours', labelKey: 'gov.fieldSunshineHours' },
]

const OPERATORS: readonly ComparisonOp[] = ['>=', '>', '<=', '<', '==']

const AGG_OPTIONS: ReadonlyArray<{ readonly value: DailyAgg; readonly labelKey: SceneKey }> = [
  { value: 'sum', labelKey: 'gov.dslAggSum' },
  { value: 'max', labelKey: 'gov.dslAggMax' },
  { value: 'min', labelKey: 'gov.dslAggMin' },
  { value: 'mean', labelKey: 'gov.dslAggMean' },
]

const ALLOWED_FIELD_SET = new Set(FIELD_OPTIONS.map(opt => opt.value))
const ALLOWED_OP_SET = new Set<string>(OPERATORS)
const ALLOWED_AGG_SET = new Set<string>(AGG_OPTIONS.map(opt => opt.value))

function asRecord(value: JsonValue | undefined): Record<string, JsonValue> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as Record<string, JsonValue>
}

function asFiniteNumber(value: JsonValue | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asIntAtLeast(value: JsonValue | undefined, min: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) return null
  return value
}

function isComparisonOp(value: JsonValue | undefined): value is ComparisonOp {
  return typeof value === 'string' && ALLOWED_OP_SET.has(value)
}

function isDailyAgg(value: JsonValue | undefined): value is DailyAgg {
  return typeof value === 'string' && ALLOWED_AGG_SET.has(value)
}

function parsePredicate(record: Record<string, JsonValue>): Predicate | null {
  if (typeof record.field !== 'string' || !ALLOWED_FIELD_SET.has(record.field) || !isComparisonOp(record.operator)) return null
  const value = asFiniteNumber(record.value)
  return value === null ? null : { field: record.field, operator: record.operator, value }
}

function parseStructuredNode(record: Record<string, JsonValue>, depth = 0): StructuredClause | null {
  if (depth > 4) return null
  const type = record.type
  if (type === 'consecutive_hours') {
    const predicate = parsePredicate(record)
    const minHours = asIntAtLeast(record.min_hours, 1)
    const maxGapHours = record.max_gap_hours === undefined ? 0 : asFiniteNumber(record.max_gap_hours)
    if (predicate === null || minHours === null || minHours > 720 || maxGapHours === null || maxGapHours < 0 || maxGapHours > 6) return null
    return {
      type: 'consecutive_hours',
      ...predicate,
      minHours,
      maxGapHours,
    }
  }
  if (type === 'window_max' || type === 'window_min' || type === 'window_sum' || type === 'window_mean') {
    const predicate = parsePredicate(record)
    const windowHours =
      record.window_hours === undefined || record.window_hours === null
        ? null
        : asIntAtLeast(record.window_hours, 1)
    if (predicate === null || (windowHours !== null && windowHours > 720)) return null
    if (record.window_hours !== undefined && record.window_hours !== null && windowHours === null) return null
    return {
      type,
      ...predicate,
      windowHours,
    }
  }
  if (type === 'consecutive_days') {
    if (!Array.isArray(record.day_conditions) || record.day_conditions.length < 1 || record.day_conditions.length > 4) return null
    const dayConditions = record.day_conditions.map(raw => {
      const item = asRecord(raw)
      if (item === null || !isDailyAgg(item.agg)) return null
      const predicate = parsePredicate(item)
      return predicate === null ? null : { ...predicate, agg: item.agg }
    })
    const minDays = asIntAtLeast(record.min_days, 1)
    const minHoursPerDay =
      record.min_hours_per_day === undefined ? 1 : asIntAtLeast(record.min_hours_per_day, 1)
    const minCoverageHours = record.min_coverage_hours === undefined || record.min_coverage_hours === null ? null : asFiniteNumber(record.min_coverage_hours)
    if (dayConditions.some(item => item === null) || minDays === null || minDays > 60 || minHoursPerDay === null || minHoursPerDay > 24 || (minCoverageHours !== null && (minCoverageHours <= 0 || minCoverageHours > 24))) return null
    return {
      type: 'consecutive_days',
      dayConditions: dayConditions.filter((item): item is DailyCondition => item !== null),
      minDays,
      minHoursPerDay,
      minCoverageHours,
    }
  }
  if (type === 'same_hour_all') {
    if (!Array.isArray(record.clauses) || record.clauses.length < 1 || record.clauses.length > 6) return null
    const clauses = record.clauses.map(item => { const object = asRecord(item); return object === null ? null : parsePredicate(object) })
    const minHours = record.min_hours === undefined ? 1 : asIntAtLeast(record.min_hours, 1)
    if (clauses.some(item => item === null) || minHours === null || minHours > 240) return null
    return { type, clauses: clauses.filter((item): item is Predicate => item !== null), minHours }
  }
  if (type === 'all_of' || type === 'any_of') {
    if (!Array.isArray(record.clauses) || record.clauses.length < 1 || record.clauses.length > 8) return null
    const clauses = record.clauses.map(item => { const object = asRecord(item); return object === null ? null : parseStructuredNode(object, depth + 1) })
    if (clauses.some(item => item === null)) return null
    return { type, clauses: clauses.filter((item): item is StructuredClause => item !== null) }
  }
  return null
}

function parseStructuredClause(rawText: string): StructuredClause | null {
  let parsed: unknown
  try { parsed = JSON.parse(rawText) } catch (_invalidJson) { return null }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  return parseStructuredNode(parsed as Record<string, JsonValue>)
}

function serializeNode(clause: StructuredClause): Record<string, JsonValue> {
  if (clause.type === 'consecutive_hours') {
    const out: Record<string, JsonValue> = {
      type: clause.type,
      field: clause.field,
      operator: clause.operator,
      value: clause.value,
      min_hours: clause.minHours,
    }
    if (clause.maxGapHours > 0 && clause.maxGapHours <= 6) out.max_gap_hours = clause.maxGapHours
    return out
  }
  if (clause.type === 'consecutive_days') {
    return {
      type: 'consecutive_days',
      day_conditions: clause.dayConditions.map(item => ({ ...item })),
      min_days: clause.minDays,
      min_hours_per_day: clause.minHoursPerDay,
      ...(clause.minCoverageHours === null ? {} : { min_coverage_hours: clause.minCoverageHours }),
    }
  }
  if (clause.type === 'same_hour_all') return { type: clause.type, clauses: clause.clauses.map(item => ({ ...item })), min_hours: clause.minHours }
  if (clause.type === 'all_of' || clause.type === 'any_of') return { type: clause.type, clauses: clause.clauses.map(serializeNode) }
  const out: Record<string, JsonValue> = {
    type: clause.type,
    field: clause.field,
    operator: clause.operator,
    value: clause.value,
  }
  if (clause.windowHours !== null) out.window_hours = clause.windowHours
  return out
}

function serializeClause(clause: StructuredClause): string {
  return JSON.stringify(serializeNode(clause), null, 2)
}

function convertClauseType(current: StructuredClause, nextType: ClauseType): StructuredClause {
  if (nextType === current.type) return current
  const common = 'field' in current ? { field: current.field, operator: current.operator, value: current.value }
    : { field: 'temperature_c', operator: '>=' as ComparisonOp, value: 35 }
  if (nextType === 'consecutive_hours') {
    return { ...common, type: 'consecutive_hours', minHours: 3, maxGapHours: 0 }
  }
  if (nextType === 'consecutive_days') {
    return {
      type: 'consecutive_days',
      dayConditions: [{ ...common, agg: 'sum' }],
      minDays: 3,
      minHoursPerDay: 1,
      minCoverageHours: null,
    }
  }
  if (nextType === 'same_hour_all') return { type: nextType, clauses: [common], minHours: 1 }
  if (nextType === 'all_of' || nextType === 'any_of') return {
    type: nextType,
    clauses: current.type === 'all_of' || current.type === 'any_of' ? current.clauses
      : [{ type: 'consecutive_hours', ...common, minHours: 3, maxGapHours: 0 }],
  }
  return {
    ...common,
    type: nextType,
    windowHours: 'windowHours' in current ? current.windowHours : null,
  }
}

const OP_KEYS: Record<ComparisonOp, SceneKey> = {
  '>=': 'gov.opAtLeast', '>': 'gov.opAbove', '<=': 'gov.opAtMost', '<': 'gov.opBelow', '==': 'gov.opEqual',
}

function predicateSummary(t: SceneT, clause: Predicate): string {
  const field = FIELD_OPTIONS.find(item => item.value === clause.field)
  const unit = clause.field.endsWith('_c') ? '℃' : clause.field.endsWith('_pct') ? '%' : clause.field.endsWith('_ms') ? 'm/s' : clause.field.endsWith('_mm') ? 'mm' : 'h'
  return `${field === undefined ? clause.field : t(field.labelKey).replace(/\s*\([^)]*\)$/u, '')}${t(OP_KEYS[clause.operator])} ${clause.value} ${unit}`
}

/** Localized explanation of one supported rule, including nested conditions. */
export function formatRuleConditionSummary(conditions: Readonly<Record<string, JsonValue>>, t: SceneT): string {
  const clause = parseStructuredNode({ ...conditions })
  if (clause === null) return t('gov.dslCompositeHint')
  const describe = (item: StructuredClause): string => {
    if (item.type === 'all_of' || item.type === 'any_of') return item.clauses.map(describe).join(t(item.type === 'all_of' ? 'gov.joinAll' : 'gov.joinAny'))
    if (item.type === 'same_hour_all') return `${item.clauses.map(part => predicateSummary(t, part)).join(t('gov.joinAll'))}${t('gov.summaryHours', { hours: String(item.minHours) })}`
    if (item.type === 'consecutive_days') return `${item.dayConditions.map(part => `${t(AGG_OPTIONS.find(option => option.value === part.agg)?.labelKey ?? 'gov.dslAggSum')}${predicateSummary(t, part)}`).join(t('gov.joinAll'))}${t('gov.summaryDays', { days: String(item.minDays) })}`
    if (item.type === 'consecutive_hours') return `${predicateSummary(t, item)}${t('gov.summaryHours', { hours: String(item.minHours) })}`
    const label = item.type === 'window_sum' ? 'gov.dslAggSum' : item.type === 'window_mean' ? 'gov.dslAggMean' : item.type === 'window_min' ? 'gov.dslAggMin' : 'gov.dslAggMax'
    return `${item.windowHours === null ? '' : t('gov.summaryWindow', { hours: String(item.windowHours) })}${t(label)}${predicateSummary(t, item)}`
  }
  return describe(clause)
}

/**
 * Default serialized threshold DSL JSON used when creating a new rule.
 * @returns Formatted JSON string for a 3-hour high-temperature rule.
 */
export function defaultRuleConditionsText(): string {
  return serializeClause({
    type: 'consecutive_hours',
    field: 'temperature_c',
    operator: '>=',
    value: 35,
    minHours: 3,
    maxGapHours: 0,
  })
}

interface EditorNodeProps {
  readonly t: SceneT
  readonly clause: StructuredClause
  readonly onChange: (clause: StructuredClause) => void
  readonly depth?: number
}

function PredicateFields({ t, predicate, onChange, agg }: {
  readonly t: SceneT
  readonly predicate: Predicate
  readonly onChange: (predicate: Predicate & { readonly agg?: DailyAgg }) => void
  readonly agg?: DailyAgg
}): ReactNode {
  return <div className={css.formGrid}>
    {agg === undefined ? null : <label className={css.field}><span>{t('gov.dslAggLabel')}</span><select
      className={css.select} aria-label={t('gov.dslAggLabel')} value={agg}
      onChange={event => onChange({ ...predicate, agg: event.target.value as DailyAgg })}
    >{AGG_OPTIONS.map(option => <option key={option.value} value={option.value}>{t(option.labelKey)}</option>)}</select></label>}
    <label className={css.field}><span>{t('gov.dslFieldLabel')}</span><select
      className={css.select} aria-label={t('gov.dslFieldLabel')} value={predicate.field}
      onChange={event => onChange({ ...predicate, field: event.target.value })}
    >{FIELD_OPTIONS.map(option => <option key={option.value} value={option.value}>{t(option.labelKey)}</option>)}</select></label>
    <label className={css.field}><span>{t('gov.dslOperatorLabel')}</span><select
      className={css.select} aria-label={t('gov.dslOperatorLabel')} value={predicate.operator}
      onChange={event => onChange({ ...predicate, operator: event.target.value as ComparisonOp })}
    >{OPERATORS.map(op => <option key={op} value={op}>{t(OP_KEYS[op])}</option>)}</select></label>
    <label className={css.field}><span>{t('gov.dslValueLabel')}</span><input
      className={css.input} type="number" step="any" aria-label={t('gov.dslValueLabel')}
      value={predicate.value} onChange={event => {
        const next = Number(event.target.value)
        if (event.target.value !== '' && Number.isFinite(next)) onChange({ ...predicate, value: next })
      }}
    /></label>
  </div>
}

function IntegerField({ label, value, min, max, onChange }: {
  readonly label: string
  readonly value: number | null
  readonly min: number
  readonly max: number
  readonly onChange: (value: number | null) => void
}): ReactNode {
  return <label className={css.field}><span>{label}</span><input
    className={css.input} type="number" step={1} min={min} max={max} aria-label={label}
    value={value ?? ''} onChange={event => {
      if (event.target.value === '') { onChange(null); return }
      const next = Number(event.target.value)
      if (Number.isInteger(next) && next >= min && next <= max) onChange(next)
    }}
  /></label>
}

function DecimalField({ label, value, max, onChange }: {
  readonly label: string
  readonly value: number | null
  readonly max: number
  readonly onChange: (value: number | null) => void
}): ReactNode {
  return <label className={css.field}><span>{label}</span><input
    className={css.input} type="number" step="any" min={0.01} max={max} aria-label={label}
    value={value ?? ''} onChange={event => {
      if (event.target.value === '') { onChange(null); return }
      const next = Number(event.target.value)
      if (Number.isFinite(next) && next > 0 && next <= max) onChange(next)
    }}
  /></label>
}

function EditorNode({ t, clause, onChange, depth = 0 }: EditorNodeProps): ReactNode {
  const common: Predicate = { field: 'temperature_c', operator: '>=', value: 35 }
  const grouped = clause.type === 'all_of' || clause.type === 'any_of'
  const updatePredicate = (next: Predicate): void => {
    if ('field' in clause) onChange({ ...clause, ...next })
  }
  return <div className={css.col}>
    <label className={css.field}><span>{t('gov.dslModeType')}</span><select
      className={css.select} aria-label={t('gov.dslModeType')} value={clause.type}
      onChange={event => onChange(convertClauseType(clause, event.target.value as ClauseType))}
    >{CLAUSE_OPTIONS.map(option => <option key={option.value} value={option.value}>{t(option.labelKey)}</option>)}</select></label>
    {grouped ? <>
      {clause.clauses.map((child, index) => <div key={index} className={css.panelCard}>
        <EditorNode t={t} clause={child} depth={depth + 1} onChange={next => onChange({ ...clause, clauses: clause.clauses.map((item, i) => i === index ? next : item) })} />
        <button type="button" className={css.btn} disabled={clause.clauses.length <= 1}
          onClick={() => onChange({ ...clause, clauses: clause.clauses.filter((_, i) => i !== index) })}>{t('gov.dslRemoveCondition')}</button>
      </div>)}
      <button type="button" className={css.btn} disabled={clause.clauses.length >= 8 || depth >= 4}
        onClick={() => onChange({ ...clause, clauses: [...clause.clauses, { type: 'window_max', ...common, windowHours: null }] })}>{t('gov.dslAddCondition')}</button>
    </> : clause.type === 'same_hour_all' ? <>
      {clause.clauses.map((part, index) => <div key={index} className={css.panelCard}>
        <PredicateFields t={t} predicate={part} onChange={next => onChange({ ...clause, clauses: clause.clauses.map((item, i) => i === index ? next : item) })} />
        <button type="button" className={css.btn} disabled={clause.clauses.length <= 1}
          onClick={() => onChange({ ...clause, clauses: clause.clauses.filter((_, i) => i !== index) })}>{t('gov.dslRemoveCondition')}</button>
      </div>)}
      <button type="button" className={css.btn} disabled={clause.clauses.length >= 6}
        onClick={() => onChange({ ...clause, clauses: [...clause.clauses, common] })}>{t('gov.dslAddCondition')}</button>
      <IntegerField label={t('gov.dslMinHoursLabel')} value={clause.minHours} min={1} max={240} onChange={value => { if (value !== null) onChange({ ...clause, minHours: value }) }} />
    </> : clause.type === 'consecutive_days' ? <>
      {clause.dayConditions.map((part, index) => <div key={index} className={css.panelCard}>
        <PredicateFields t={t} predicate={part} agg={part.agg} onChange={next => onChange({ ...clause, dayConditions: clause.dayConditions.map((item, i) => i === index ? { ...item, ...next } : item) })} />
        <button type="button" className={css.btn} disabled={clause.dayConditions.length <= 1}
          onClick={() => onChange({ ...clause, dayConditions: clause.dayConditions.filter((_, i) => i !== index) })}>{t('gov.dslRemoveCondition')}</button>
      </div>)}
      <button type="button" className={css.btn} disabled={clause.dayConditions.length >= 4}
        onClick={() => onChange({ ...clause, dayConditions: [...clause.dayConditions, { ...common, agg: 'sum' }] })}>{t('gov.dslAddCondition')}</button>
      <IntegerField label={t('gov.dslMinDaysLabel')} value={clause.minDays} min={1} max={60} onChange={value => { if (value !== null) onChange({ ...clause, minDays: value }) }} />
      <IntegerField label={t('gov.dslMinHoursPerDayLabel')} value={clause.minHoursPerDay} min={1} max={24} onChange={value => { if (value !== null) onChange({ ...clause, minHoursPerDay: value }) }} />
      <DecimalField label={t('gov.dslMinCoverageHoursLabel')} value={clause.minCoverageHours} max={24}
        onChange={value => onChange({ ...clause, minCoverageHours: value })} />
    </> : <>
      <PredicateFields t={t} predicate={clause} onChange={updatePredicate} />
      {clause.type === 'consecutive_hours' ? <>
        <IntegerField label={t('gov.dslMinHoursLabel')} value={clause.minHours} min={1} max={720} onChange={value => { if (value !== null) onChange({ ...clause, minHours: value }) }} />
        <DecimalField label={t('gov.dslMaxGapHoursLabel')} value={clause.maxGapHours || null} max={6}
          onChange={value => onChange({ ...clause, maxGapHours: value ?? 0 })} />
      </> : <IntegerField label={t('gov.dslWindowHoursLabel')} value={clause.windowHours} min={1} max={720} onChange={value => onChange({ ...clause, windowHours: value })} />}
    </>}
  </div>
}

/** Structured threshold editor with an advanced JSON field for diagnostics. */
export function RuleDslEditor({ t, valueText, onChangeText, textareaAriaLabel }: RuleDslEditorProps): ReactNode {
  const clause = parseStructuredClause(valueText)
  return <div className={css.col}>
    {clause === null ? <div className={css.noticeOk}>{t('gov.dslCompositeHint')}</div> : <>
      <div className={css.ruleMeta}>{formatRuleConditionSummary(serializeNode(clause), t)}</div>
      <EditorNode t={t} clause={clause} onChange={next => onChangeText(serializeClause(next))} />
    </>}
    <details className={css.dslDetails}><summary>{t('gov.dslAdvancedJson')}</summary><label className={css.editField}>
      <span>{textareaAriaLabel}</span><textarea className={css.seqTextarea} value={valueText}
        aria-label={textareaAriaLabel} onChange={event => onChangeText(event.target.value)} />
    </label></details>
  </div>
}
