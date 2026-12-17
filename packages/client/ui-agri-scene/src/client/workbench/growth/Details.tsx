/** Plot evidence, manual decisions, flowering strips, and visual town totals. */
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { GrowthAction, GrowthMonitor, GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import {
  IconCheckOutlineRegular,
  IconDownloadOutlineRegular,
  IconInfoOutlineRegular,
  IconPlusOutlineRegular,
  IconSparkleRegular,
  IconWarningTriangleOutlineRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { buildCsv, triggerCsvDownload } from '../csv-export.ts'
import { byDiagnosis, colors, hasAnyImminent, incomplete, label, stageName, type Role } from './monitor.ts'
import { buildFlowerPlainSentence, DiagPill, shortDate } from './PlotSummary.tsx'
import css from './Growth.module.css'

const DAY_MS = 86_400_000

interface Editor {
  data: GrowthMonitor
  t: SceneT
  save: (action: GrowthAction) => Promise<boolean>
}

function fieldValue(form: FormData, key: string): string {
  const entry = form.get(key)
  return typeof entry === 'string' ? entry.trim() : ''
}

function textValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

function buildDateTicks(leftMs: number, rightMs: number): { label: string; pct: number }[] {
  const span = rightMs - leftMs + DAY_MS
  if (!Number.isFinite(span) || span <= 0) return []
  const count = span / DAY_MS > 45 ? 4 : 3
  return Array.from({ length: count }, (_, idx) => {
    const ratio = idx / (count - 1)
    const ms = Math.round(leftMs + (rightMs - leftMs) * ratio)
    const iso = new Date(ms).toISOString().slice(0, 10)
    return { label: shortDate(iso), pct: ((ms - leftMs) / span) * 100 }
  })
}

/**
 * @param props - Current plot and selected parent.
 * @returns Segmented field observation form and vertical revision timeline.
 */
export function Records({ data, t, save, p, role }: Editor & { p: GrowthPlot; role: Role }): ReactNode {
  const [obsDay, setObsDay] = useState(data.day)
  const [mode, setMode] = useState('seen')
  const [parent, setParent] = useState<Role | 'plot'>(role)
  const formRef = useRef<HTMLFormElement>(null)
  const rows = data.history.filter(r => r.plot_id === p.plot_id && r.kind === 'observation').reverse()
  const existing = rows.find(r => r.day === obsDay && r.role === parent && r.mode === mode)
  const isFlowerMode = mode.startsWith('flower_')
  const modes = (['seen', 'onset', 'percent', 'flower_start', 'flower_end'] as const)
    .filter(k => parent !== 'plot' || !k.startsWith('flower_'))

  const beginCorrection = (record: Record<string, unknown>): void => {
    const recDay = textValue(record.day)
    const recRole = textValue(record.role)
    const recMode = textValue(record.mode)
    if (recDay) setObsDay(recDay)
    if (recRole === 'female' || recRole === 'male' || recRole === 'plot') setParent(recRole)
    if (recMode) setMode(recMode)
    if (formRef.current && 'scrollIntoView' in formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  const resetForm = (): void => {
    setObsDay(data.day)
    setParent(role)
    setMode('seen')
  }

  return (
    <div className={css.recordsWrap}>
      {data.permissions.write && !p.land_status && (
        <form
          ref={formRef}
          className={css.recordFormCard}
          key={`${parent}:${mode}:${textValue(existing?.version)}`}
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            void save({
              kind: 'observation',
              plot_id: p.plot_id,
              role: parent,
              day: obsDay,
              mode,
              stage: isFlowerMode ? 'tasseling_silking' : fieldValue(form, 'stage'),
              percent: mode === 'percent' ? Number(fieldValue(form, 'percent')) : null,
              note: fieldValue(form, 'note'),
              source: fieldValue(form, 'source') || t('growth.originAuto'),
              reason: fieldValue(form, 'reason'),
            })
          }}
        >
          <div className={css.recordFormHead}>
            <span className={css.visualCardTitle}>{t('growth.newObservation')}</span>
            {existing && <span className={css.metaChipAccent}>{t('growth.editNotice')}</span>}
            {(existing || obsDay !== data.day) && (
              <button type="button" className={css.filterClearBtn} onClick={resetForm}>
                {t('growth.cancelEdit')}
              </button>
            )}
          </div>

          <div className={css.recordSegmentBar}>
            <div className={css.segmentGroup} role="group" aria-label={t('growth.parent')}>
              {(['female', 'male', 'plot'] as const).map(option => (
                <button
                  key={option}
                  type="button"
                  className={parent === option ? `${css.segmentBtn} ${css.segmentBtnActive}` : css.segmentBtn}
                  aria-pressed={parent === option}
                  onClick={() => {
                    if (option === 'plot' && isFlowerMode) setMode('seen')
                    setParent(option)
                  }}
                >
                  {label(t, option)}
                </button>
              ))}
            </div>

            <div className={css.segmentGroup} role="group" aria-label={t('growth.mode')}>
              {modes.map(option => (
                <button
                  key={option}
                  type="button"
                  className={mode === option ? `${css.segmentBtn} ${css.segmentBtnActive}` : css.segmentBtn}
                  aria-pressed={mode === option}
                  onClick={() => { setMode(option) }}
                >
                  {label(t, option)}
                </button>
              ))}
            </div>
          </div>

          <div className={css.recordFieldGrid}>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.obsDate')}</span>
              <input
                className={css.formControl}
                type="date"
                aria-label={t('growth.obsDate')}
                value={obsDay}
                required
                onChange={(event) => { if (event.target.value) setObsDay(event.target.value) }}
              />
            </label>
            {!isFlowerMode && (
              <label className={css.formField}>
                <span className={css.formFieldLabel}>{t('growth.stage')}</span>
                <select
                  className={css.formControl}
                  name="stage"
                  aria-label={t('growth.stage')}
                  defaultValue={textValue(existing?.stage) || (parent === 'plot' ? '' : p[parent].current?.stage_code ?? '')}
                  required
                >
                  <option value="">{t('growth.stage')}</option>
                  {Object.entries(data.stages).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </select>
              </label>
            )}
            {mode === 'percent' && (
              <label className={css.formField}>
                <span className={css.formFieldLabel}>{t('growth.percent')}</span>
                <input
                  className={css.formControl}
                  name="percent"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  required
                  placeholder={t('growth.percent')}
                  defaultValue={textValue(existing?.percent)}
                />
              </label>
            )}
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.origin')}</span>
              <input
                className={css.formControl}
                name="source"
                placeholder={t('growth.origin')}
                defaultValue={textValue(existing?.source)}
              />
            </label>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.note')}</span>
              <input
                className={css.formControl}
                name="note"
                placeholder={t('growth.note')}
                defaultValue={textValue(existing?.note)}
              />
            </label>
            {existing && (
              <label className={css.formField}>
                <span className={css.formFieldLabel}>{t('growth.reason')}</span>
                <input className={css.formControl} name="reason" required placeholder={t('growth.reason')} />
              </label>
            )}
            <div className={css.formSubmitCell}>
              <button type="submit" className={css.confirmSubmit}>
                {existing ? t('growth.adjust') : t('growth.save')}
              </button>
            </div>
          </div>
        </form>
      )}

      <section className={css.historySection}>
        <header className={css.visualCardHead}>
          <div className={css.visualCardTitleGroup}>
            <span className={css.visualCardTitle}>{t('growth.history')}</span>
            <span className={css.metaChip}>{rows.length}</span>
          </div>
        </header>
        {rows.length > 0 ? (
          <ol className={css.historyTimeline}>
            {rows.map((r) => {
              const stageCode = textValue(r.stage)
              const stageColor = colors[stageCode] ?? colors.unknown
              const stageText = data.stages[stageCode] ?? stageCode
              const pctText = r.percent == null ? '' : `${textValue(r.percent)}%`
              const noteParts = [textValue(r.source), textValue(r.note), textValue(r.reason)].filter(Boolean)
              const actorParts = [textValue(r.actor), textValue(r.at)].filter(Boolean)
              const isEditingRow = existing !== undefined && textValue(existing.version) === textValue(r.version)
              return (
                <li key={textValue(r.version)} className={css.historyTimelineItem}>
                  <span className={css.historyRail} aria-hidden="true">
                    <i className={css.historyDot} style={{ background: stageColor }} />
                  </span>
                  <div className={css.historyCard} data-editing={isEditingRow}>
                    <div className={css.historyCardTop}>
                      <span className={css.historyDate}>{textValue(r.day)}</span>
                      <span className={css.metaChip}>{label(t, textValue(r.role))}</span>
                      {stageText && (
                        <span className={css.stagePill}>
                          <i
                            className={css.stageDotObserved}
                            style={{ '--dot-color': stageColor } as CSSProperties}
                            aria-hidden="true"
                          />
                          <span>{stageText}</span>
                        </span>
                      )}
                      <span className={css.modeTag}>{label(t, textValue(r.mode))}</span>
                      {pctText && <span className={css.countdownPill}>{pctText}</span>}
                      {data.permissions.write && !p.land_status && (
                        <button
                          type="button"
                          className={css.historyEditBtn}
                          aria-label={`${t('growth.adjust')} ${textValue(r.day)}`}
                          onClick={() => { beginCorrection(r) }}
                        >
                          {t('growth.adjust')}
                        </button>
                      )}
                    </div>
                    {(noteParts.length > 0 || actorParts.length > 0) && (
                      <div className={css.historyCardSub}>
                        <span>{noteParts.join(' · ')}</span>
                        {actorParts.length > 0 && <span className={css.historyActor}>{actorParts.join(' · ')}</span>}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className={css.emptyState}>{t('growth.empty')}</p>
        )}
      </section>
    </div>
  )
}

/**
 * @param props - Dated evidence and review permissions.
 * @returns Flowering KPI summary, scaled pollen/silk tracks, and manual confirmation bar.
 */
export function Flower({ p, data, t, save }: Editor & { p: GrowthPlot }): ReactNode {
  const [verdict, setVerdict] = useState<'good' | 'risk' | ''>('')
  const windows = [p.male.window, p.female.window] as const
  const left = Math.min(...windows.map(w => (w ? Date.parse(w.start) : Infinity)))
  const right = Math.max(...windows.map(w => (w ? Date.parse(w.end) : -Infinity)))
  const hasRange = Number.isFinite(left) && Number.isFinite(right)
  const span = hasRange ? right - left + DAY_MS : 0
  const d = p.diagnosis
  const [pollen, silk] = windows
  const overlapStart = pollen && silk ? Math.max(Date.parse(pollen.start), Date.parse(silk.start)) : 0
  const dayMs = Date.parse(data.day)
  const dayPct = hasRange && span > 0 ? ((dayMs - left) / span) * 100 : -1
  const midIso = hasRange ? new Date(Math.round((left + right) / 2)).toISOString().slice(0, 10) : ''
  const leftIso = hasRange ? new Date(left).toISOString().slice(0, 10) : ''
  const rightIso = hasRange ? new Date(right).toISOString().slice(0, 10) : ''
  const deltaText = d.difference === null
    ? '—'
    : `${d.difference > 0 ? '+' : ''}${d.difference} ${t('growth.daysUnit')}`
  const overlapText = d.overlap === null ? '—' : `${d.overlap} ${t('growth.daysUnit')}`
  const overlapTone = d.status === 'good'
    ? css.kpiValueGood
    : d.status === 'risk'
      ? css.kpiValueRisk
      : ''
  const decisions = data.history.filter(r => r.kind === 'decision' && r.plot_id === p.plot_id).reverse()
  const plainSentence = buildFlowerPlainSentence(p, t)

  return (
    <div className={css.flowerWrap}>
      <section
        className={css.plainFlowerCard}
        style={{ '--row-accent': colors[d.status] ?? '#949ca5' } as CSSProperties}
      >
        <div className={css.plainFlowerHead}>
          <DiagPill t={t} status={d.status} />
          {d.suggestion && <span className={css.suggestionChip}>{label(t, d.suggestion)}</span>}
        </div>
        <p className={css.plainFlowerText}>{plainSentence}</p>
      </section>

      <div className={css.flowerKpiGrid}>
        <div className={css.flowerKpiCard}>
          <span className={css.flowerKpiLabel}>{t('growth.overlapShort')}</span>
          <span className={`${css.flowerKpiNumber} ${overlapTone}`}>{overlapText}</span>
        </div>
        <div className={css.flowerKpiCard}>
          <span className={css.flowerKpiLabel}>{t('growth.deltaShort')}</span>
          <span className={css.flowerKpiNumber}>{deltaText}</span>
          <span className={css.flowerKpiSub}>{t('growth.silkMinusPollen')}</span>
        </div>
      </div>

      <section className={css.visualCard}>
        <header className={css.visualCardHead}>
          <div className={css.visualCardTitleGroup}>
            <span className={css.visualCardTitle}>{t('growth.flower')}</span>
            {Boolean(d.overlap) && (
              <span className={css.overlapCallout}>{t('growth.overlapWindow')} {d.overlap}{t('growth.daysUnit')}</span>
            )}
          </div>
          <div className={css.miniLegend}>
            <span className={css.miniLegendItem}>
              <i className={css.swatchSolid} aria-hidden="true" />
              {t('growth.obs')}
            </span>
            <span className={css.miniLegendItem}>
              <i className={css.swatchDashed} aria-hidden="true" />
              {t('growth.forecast')}
            </span>
            <Tooltip label={t('growth.evidence')} side="top">
              <span className={css.infoIconTrigger} tabIndex={0} aria-label={t('growth.evidence')}>
                <IconInfoOutlineRegular size={13} />
              </span>
            </Tooltip>
          </div>
        </header>

        {hasRange && (
          <div className={css.flowerRulerRow} aria-hidden="true">
            <span />
            <div className={css.rulerTrack}>
              <span className={`${css.rulerTick} ${css.rulerTickStart}`} style={{ left: '0%' }}>{shortDate(leftIso)}</span>
              {midIso !== leftIso && midIso !== rightIso && (
                <span className={css.rulerTick} style={{ left: '50%' }}>{shortDate(midIso)}</span>
              )}
              <span className={`${css.rulerTick} ${css.rulerTickEnd}`} style={{ left: '100%' }}>{shortDate(rightIso)}</span>
            </div>
            <span />
          </div>
        )}

        {windows.map((w, i) => {
          const isPollen = i === 0
          const tip = w
            ? `${w.start} (${w.start_observed ? t('growth.obs') : t('growth.forecast')}) — ${w.end} (${w.end_observed ? t('growth.obs') : t('growth.forecast')})`
            : t('growth.missing')
          return (
            <div className={css.axis} key={isPollen ? 'pollen' : 'silk'}>
              <span className={isPollen ? css.axisLabelPollen : css.axisLabelSilk}>
                <i className={css.axisColorBar} aria-hidden="true" />
                <span>{isPollen ? t('growth.pollen') : t('growth.silk')}</span>
              </span>
              {w ? (
                <>
                  <div className={css.track} title={tip}>
                    <span
                      className={css.bar}
                      style={{
                        left: `${((Date.parse(w.start) - left) / span) * 100}%`,
                        width: `${((Date.parse(w.end) - Date.parse(w.start) + DAY_MS) / span) * 100}%`,
                        borderStyle: w.observed ? 'solid' : 'dashed',
                      }}
                    />
                    {Boolean(d.overlap) && (
                      <span
                        className={css.overlap}
                        style={{
                          left: `${((overlapStart - left) / span) * 100}%`,
                          width: `${(Number(d.overlap) * DAY_MS / span) * 100}%`,
                        }}
                      />
                    )}
                    {dayPct >= 0 && dayPct <= 100 && <span className={css.dayMark} style={{ left: `${dayPct}%` }} />}
                  </div>
                  <span className={css.axisDatePill} title={tip}>
                    {shortDate(w.start)} – {shortDate(w.end)}
                  </span>
                </>
              ) : (
                <span className={css.mutedMissing}>{t('growth.missing')}</span>
              )}
            </div>
          )
        })}
      </section>

      {data.permissions.confirm && d.status !== 'missing' && (
        <form
          className={css.confirmCard}
          onSubmit={(event) => {
            event.preventDefault()
            if (!verdict) return
            const form = new FormData(event.currentTarget)
            void save({ kind: 'decision', plot_id: p.plot_id, day: data.day, verdict, reason: fieldValue(form, 'reason') })
          }}
        >
          <div className={css.verdictToggle} role="group" aria-label={t('growth.confirmLabel')}>
            <button
              type="button"
              className={verdict === 'good' ? `${css.verdictBtn} ${css.verdictBtnGood}` : css.verdictBtn}
              aria-pressed={verdict === 'good'}
              onClick={() => { setVerdict('good') }}
            >
              <IconCheckOutlineRegular size={12} />
              <span>{t('growth.good')}</span>
            </button>
            <button
              type="button"
              className={verdict === 'risk' ? `${css.verdictBtn} ${css.verdictBtnRisk}` : css.verdictBtn}
              aria-pressed={verdict === 'risk'}
              onClick={() => { setVerdict('risk') }}
            >
              <IconWarningTriangleOutlineRegular size={12} />
              <span>{t('growth.risk')}</span>
            </button>
          </div>
          <input className={css.confirmInput} name="reason" placeholder={t('growth.confirmReason')} required />
          <button type="submit" className={css.confirmSubmit} disabled={!verdict}>{t('growth.confirm')}</button>
        </form>
      )}

      {decisions.length > 0 && (
        <div className={css.miniHistoryList}>
          {decisions.map(r => (
            <div key={textValue(r.version)} className={css.miniHistoryRow}>
              <span className={css.miniHistoryDate}>{textValue(r.day)}</span>
              <DiagPill t={t} status={textValue(r.verdict)} />
              <span className={css.miniHistoryReason}>{textValue(r.reason)}</span>
              <span className={css.miniHistoryMeta}>{[textValue(r.actor), textValue(r.at)].filter(Boolean).join(' · ')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * @param props - Filtered plots rendered on one shared season scale.
 * @returns Town-grouped flowering strips with a shared date ruler and overlap readouts.
 */
export function FlowerList({ data, t, plots, pick }: {
  data: GrowthMonitor
  t: SceneT
  plots: GrowthPlot[]
  pick: (id: string) => void
}): ReactNode {
  let left = Infinity
  let right = -Infinity
  for (const p of plots) {
    for (const line of [p.female, p.male]) {
      for (const i of line.intervals) {
        left = Math.min(left, Date.parse(i.start))
        right = Math.max(right, Date.parse(i.end))
      }
      if (line.window) {
        left = Math.min(left, Date.parse(line.window.start))
        right = Math.max(right, Date.parse(line.window.end))
      }
    }
  }
  const hasRange = Number.isFinite(left) && Number.isFinite(right)
  const span = hasRange ? right - left + DAY_MS : 0
  const pct = (ms: number): string => `${((ms - left) / span) * 100}%`
  const wid = (start: number, end: number): string => `${((end - start + DAY_MS) / span) * 100}%`
  const ticks = hasRange ? buildDateTicks(left, right) : []
  const groups = Map.groupBy([...plots].sort(byDiagnosis), p => p.town)
  const dayPct = hasRange ? ((Date.parse(data.day) - left) / span) * 100 : -1

  return (
    <div className={css.stripList}>
      <div className={css.stripLegend}>
        <span><i className={css.legendSwatch} style={{ background: colors.jointing }} />{t('growth.seasonTrackLabel')}</span>
        <span><i className={css.legendSwatch} style={{ background: '#db9320' }} />{t('growth.pollen')}</span>
        <span><i className={css.legendSwatch} style={{ background: '#219676' }} />{t('growth.silk')}</span>
        <span className={css.miniLegendItem}>
          <i className={css.swatchMarker} aria-hidden="true" />
          {t('growth.currentDay')} {shortDate(data.day)}
        </span>
      </div>

      {hasRange && (
        <div className={css.stripRulerRow} aria-hidden="true">
          <span />
          <div className={css.rulerTrack}>
            {ticks.map((tick, index) => (
              <span
                key={`${tick.label}-${index}`}
                className={
                  index === 0
                    ? `${css.rulerTick} ${css.rulerTickStart}`
                    : index === ticks.length - 1
                      ? `${css.rulerTick} ${css.rulerTickEnd}`
                      : css.rulerTick
                }
                style={{ left: `${tick.pct}%` }}
              >
                {tick.label}
              </span>
            ))}
          </div>
          <span />
        </div>
      )}

      {[...groups].map(([town, rows]) => {
        const area = rows.reduce((sum, p) => sum + (p.area_mu ?? 0), 0)
        const mix = (['risk', 'pending', 'good', 'missing'] as const)
          .map(status => [status, rows.filter(p => p.diagnosis.status === status).length] as const)
          .filter(([, count]) => count > 0)
          .map(([status, count]) => `${label(t, status)} ${count}`)
          .join(' · ')
        return (
          <div key={town} className={css.stripGroup}>
            <div className={css.groupHead}>{town} · {rows.length} · {area.toFixed(1)} {t('growth.mu')} · {mix}</div>
            {rows.map((p) => {
              const d = p.diagnosis
              const pollen = p.male.window
              const silk = p.female.window
              const oStart = pollen && silk ? Math.max(Date.parse(pollen.start), Date.parse(silk.start)) : 0
              const oEnd = pollen && silk ? Math.min(Date.parse(pollen.end), Date.parse(silk.end)) : 0
              const overlap = pollen && silk && oEnd >= oStart ? { start: oStart, end: oEnd } : null
              const overlapTitle = overlap
                ? `${t('growth.overlap')} ${d.overlap ?? ''} · ${t('growth.delta')} ${d.difference ?? ''}`
                : undefined
              const rowColor = colors[d.status] ?? colors.unknown
              const deltaShort = d.difference === null
                ? ''
                : `${d.difference > 0 ? '+' : ''}${d.difference}${t('growth.daysUnit')}`
              return (
                <div key={p.plot_id} className={css.stripRow} style={{ '--row-accent': rowColor } as CSSProperties}>
                  <button type="button" className={css.stripName} onClick={() => { pick(p.plot_id) }}>{p.plot_name}</button>
                  {p.land_status || !hasRange ? (
                    <span className={css.stripLand}>
                      {p.land_status ? label(t, p.land_status.land_status) : t('growth.missing')}
                    </span>
                  ) : (
                    <div className={css.stripTrack}>
                      <div className={`${css.lane} ${css.laneStage}`}>
                        {p.female.intervals.map((i) => {
                          const startMs = Date.parse(i.start)
                          const endMs = Date.parse(i.end)
                          return (
                            <span
                              key={i.code}
                              className={css.seg}
                              title={`${data.stages[i.code] ?? i.code} ${i.start} — ${i.end}`}
                              style={{ left: pct(startMs), width: wid(startMs, endMs), background: colors[i.code] ?? colors.unknown }}
                            />
                          )
                        })}
                      </div>
                      <div className={css.lane}>
                        {pollen && (
                          <span
                            className={css.windowBar}
                            style={{ left: pct(Date.parse(pollen.start)), width: wid(Date.parse(pollen.start), Date.parse(pollen.end)) }}
                          />
                        )}
                        {overlap && (
                          <span
                            className={css.overlap}
                            title={overlapTitle}
                            style={{ left: pct(overlap.start), width: wid(overlap.start, overlap.end) }}
                          />
                        )}
                      </div>
                      <div className={`${css.lane} ${css.laneSilk}`}>
                        {silk && (
                          <span
                            className={css.windowBar}
                            style={{ left: pct(Date.parse(silk.start)), width: wid(Date.parse(silk.start), Date.parse(silk.end)) }}
                          />
                        )}
                        {overlap && (
                          <span
                            className={css.overlap}
                            title={overlapTitle}
                            style={{ left: pct(overlap.start), width: wid(overlap.start, overlap.end) }}
                          />
                        )}
                      </div>
                      {dayPct >= 0 && dayPct <= 100 && <span className={css.dayMark} style={{ left: `${dayPct}%` }} />}
                    </div>
                  )}
                  <div className={css.stripMetrics}>
                    {d.overlap !== null && (
                      <span
                        className={d.status === 'risk' ? `${css.stripMetricChip} ${css.stripMetricRisk}` : css.stripMetricChip}
                        title={overlapTitle}
                      >
                        {t('growth.overlapShortUnit')} {d.overlap}{t('growth.daysUnit')}
                        {deltaShort ? ` · ${deltaShort}` : ''}
                      </span>
                    )}
                    <DiagPill t={t} status={d.status} />
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function chart(filename: string, caption: string, rows: {
  fields: (string | number)[]
  areas: Map<string, { area: number; color: string }>
  total: number
  complete: boolean
}[]): void {
  const canvas = document.createElement('canvas')
  canvas.width = 1400
  canvas.height = 72 + rows.length * 94
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.font = 'bold 24px sans-serif'
  ctx.fillStyle = '#233933'
  ctx.fillText(caption, 28, 38)
  rows.forEach(({ fields, total, complete, areas }, index) => {
    const y = 82 + index * 94
    ctx.fillStyle = '#233933'
    ctx.font = '19px sans-serif'
    ctx.fillText(String(fields[0]), 28, y, 170)
    ctx.fillText(String(fields[3]), 28, y + 34, 1340)
    let x = 210
    if (complete && total > 0) for (const group of areas.values()) {
      const width = 1150 * group.area / total
      ctx.fillStyle = group.color
      ctx.fillRect(x, y - 18, width, 22)
      x += width
    }
  })
  const link = document.createElement('a')
  link.download = `${filename}.png`
  link.href = canvas.toDataURL()
  link.click()
}

/** Drill-down filter category when clicking a town row or area metric cell. */
export type TownDrillFilter = 'all' | 'imminent'

/**
 * @param props - Filtered plots and unfiltered official reports.
 * @returns Visual town composition stacked bars, deduplicated transition area metrics with drill-down, and report entry.
 */
export function Towns({ draft, data, t, save, plots, role, drill }: Editor & {
  draft: ((prompt: string) => void) | undefined
  plots: GrowthPlot[]
  role: Role
  drill: (town: string, filter?: TownDrillFilter) => void
}): ReactNode {
  const [reportOpen, setReportOpen] = useState(false)
  const groups = Map.groupBy(plots, p => p.town)
  const scope = plots.length === Object.keys(data.items_by_id).length ? t('growth.includedPlotsScope') : t('growth.scope')
  const caption = [
    data.day,
    label(t, role),
    scope,
    `${t('growth.version')}${data.version}`,
    plots.some(p => p.mock) ? t('growth.mock') : '',
  ].filter(Boolean).join(' · ')
  const filename = `growth-${data.day}-${role}`
  const headers = [
    t('growth.town'),
    t('growth.count'),
    t('growth.area'),
    t('growth.breakdown'),
    t('growth.townImminentAreaCol'),
    t('growth.sownArea'),
    t('growth.progress'),
    t('growth.official'),
  ]

  const stageLegend = new Map<string, string>()
  const totals = ([['', plots] as const, ...groups]).map(([town, rows]) => {
    const areas = new Map<string, { area: number; color: string; count: number }>()
    let total = 0
    let sown = 0
    let imminentCount = 0
    let imminentArea = 0
    let imminentComplete = true

    for (const p of rows) {
      const area = p.area_mu ?? 0
      total += area
      if (p.sowing && p.sowing <= data.day) sown += area
      const key = p.land_status ? label(t, p.land_status.land_status) : stageName(t, p[role].current?.stage_code ?? 'unknown', data.stages)
      const code = p.land_status ? 'nonseason' : p[role].current?.stage_code ?? 'unknown'
      const color = colors[code] ?? '#949ca5'
      stageLegend.set(key, color)
      const group = areas.get(key) ?? { area: 0, color, count: 0 }
      group.area += area
      group.count += 1
      areas.set(key, group)

      // Deduplicated once per plot across both parent lines.
      if (hasAnyImminent(p, data.day)) {
        imminentCount += 1
        if (p.area_mu === null) imminentComplete = false
        else imminentArea += p.area_mu
      }
    }
    const reports = data.reports.filter(r => groups.has(r.town))
    const report = reports.find(r => r.town === town)
    const city = reports.length === groups.size && groups.size > 0 && !town
    const cityRatio = city
      ? reports.reduce((sum, r) => sum + r.sown, 0) / reports.reduce((sum, r) => sum + r.planned, 0)
      : null
    const complete = rows.every(p => p.area_mu !== null)
    const platformPct = total > 0 && complete ? (sown / total) * 100 : null
    const officialPct = report ? (report.sown / report.planned) * 100 : cityRatio === null ? null : cityRatio * 100
    const progress = platformPct === null ? '—' : `${platformPct.toFixed(1)}%`
    const officialPctText = officialPct === null ? '—' : `${officialPct.toFixed(1)}%`
    const officialMeta = report ? `${report.day} · ${report.source}` : null
    const official = report
      ? `${officialPctText} · ${report.day} · ${report.source}`
      : officialPctText
    const missingCount = rows.filter(p => incomplete(p, role)).length
    const riskCount = rows.filter(p => p.diagnosis.status === 'risk').length
    const sortedStages = [...areas.entries()].sort((left, right) => right[1].area - left[1].area)
    const leadStages = complete && total > 0
      ? sortedStages
          .slice(0, 2)
          .map(([name, group]) => `${name} ${Math.round((group.area / total) * 100)}%`)
          .join(' · ')
      : ''
    const breakdown = [...areas].map(([name, group]) =>
      `${name} × ${group.count} · ${complete ? group.area.toFixed(1) : '—'}`).join('　')
    const formatAreaCell = (count: number, areaVal: number, isComplete: boolean): string => {
      if (count === 0) return '0'
      return isComplete ? areaVal.toFixed(1) : '—'
    }
    const fields = [
      town || scope,
      rows.length,
      complete ? total.toFixed(1) : '—',
      breakdown,
      formatAreaCell(imminentCount, imminentArea, imminentComplete),
      complete ? sown.toFixed(1) : '—',
      progress,
      official,
    ]
    return {
      town,
      name: town || scope,
      count: rows.length,
      fields,
      areas,
      total,
      sown,
      complete,
      missingCount,
      riskCount,
      imminentCount,
      imminentArea,
      imminentComplete,
      leadStages,
      platformPct,
      officialPct,
      progress,
      officialPctText,
      officialMeta,
      official,
    }
  })

  const csv = buildCsv(
    [t('growth.scope'), ...headers],
    totals.map(row => [caption, ...row.fields].map(val =>
      (typeof val === 'string' && /^\s*[=+@-]/.test(val) ? `'${val}` : val))),
  )

  return (
    <div className={css.townsWrap}>
      <div className={css.townToolbar}>
        <div className={css.townLegendRow}>
          {[...stageLegend].map(([name, color]) => (
            <span key={name} className={css.miniLegendItem}>
              <i className={css.legendSwatch} style={{ background: color }} aria-hidden="true" />
              <span>{name}</span>
            </span>
          ))}
          <Tooltip label={t('growth.reportScope')} side="top">
            <span className={css.infoIconTrigger} tabIndex={0} aria-label={t('growth.reportScope')}>
              <IconInfoOutlineRegular size={13} />
            </span>
          </Tooltip>
        </div>

        <div className={css.townActions}>
          {data.permissions.write && (
            <button
              type="button"
              className={reportOpen ? `${css.sheetToolBtn} ${css.sheetToolBtnActive}` : css.sheetToolBtn}
              aria-expanded={reportOpen}
              onClick={() => { setReportOpen(open => !open) }}
            >
              <IconPlusOutlineRegular size={12} />
              <span>{t('growth.report')}</span>
            </button>
          )}
          <button
            type="button"
            className={css.sheetToolBtn}
            onClick={() => { triggerCsvDownload(`${filename}.csv`, csv) }}
          >
            <IconDownloadOutlineRegular size={12} />
            <span>{t('growth.exportTowns')}</span>
          </button>
          <button
            type="button"
            className={css.sheetToolBtn}
            onClick={() => { chart(filename, caption, totals) }}
          >
            <span>{t('growth.chart')}</span>
          </button>
          {draft && (
            <button
              type="button"
              className={css.aiDraftBtn}
              onClick={() => { draft([t('growth.townPrompt'), caption, t('growth.reportScope'), csv].join('\n')) }}
            >
              <IconSparkleRegular size={12} />
              <span>{t('growth.askTown')}</span>
            </button>
          )}
        </div>
      </div>

      {data.permissions.write && reportOpen && (
        <form
          className={css.recordFormCard}
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            void save({
              kind: 'report',
              day: data.day,
              town: fieldValue(form, 'town'),
              planned: Number(fieldValue(form, 'planned')),
              sown: Number(fieldValue(form, 'sown')),
              source: fieldValue(form, 'source'),
              reason: fieldValue(form, 'reason'),
            })
            setReportOpen(false)
          }}
        >
          <div className={css.recordFormHead}>
            <span className={css.visualCardTitle}>{t('growth.report')}</span>
            <span className={css.metaChip}>{data.day}</span>
            <button type="button" className={css.filterClearBtn} onClick={() => { setReportOpen(false) }}>
              {t('growth.cancel')}
            </button>
          </div>
          <div className={css.recordFieldGrid}>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.town')}</span>
              <select className={css.formControl} name="town" required aria-label={t('growth.town')}>
                {[...groups.keys()].map(k => <option key={k}>{k}</option>)}
              </select>
            </label>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.planned')}</span>
              <input className={css.formControl} name="planned" type="number" step="any" min="0.01" required placeholder={t('growth.planned')} />
            </label>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.sown')}</span>
              <input className={css.formControl} name="sown" type="number" step="any" min="0" required placeholder={t('growth.sown')} />
            </label>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.origin')}</span>
              <input className={css.formControl} name="source" required placeholder={t('growth.origin')} />
            </label>
            <label className={css.formField}>
              <span className={css.formFieldLabel}>{t('growth.reason')}</span>
              <input className={css.formControl} name="reason" placeholder={t('growth.reason')} />
            </label>
            <div className={css.formSubmitCell}>
              <button type="submit" className={css.confirmSubmit}>{t('growth.save')}</button>
            </div>
          </div>
        </form>
      )}

      <p className={css.sourceMicro}>{t('growth.townWatchScopeNote')}</p>

      <div className={css.townMatrix}>
        <div className={css.townMatrixHead}>
          <span>{t('growth.town')}</span>
          <span>{t('growth.townStageAreaCol')}</span>
          <span>{t('growth.townImminentAreaCol')}</span>
          <span>{t('growth.sowingCompare')}</span>
        </div>

        {totals.map(row => (
          <div
            key={row.town || '__all__'}
            className={row.town === '' ? `${css.townRow} ${css.townRowTotal}` : css.townRow}
          >
            <div className={css.townNameCol}>
              <button type="button" className={css.plotLinkBtn} onClick={() => { drill(row.town, 'all') }}>
                {row.name}
              </button>
              <div className={css.townMetaLine}>
                <span>{row.count}{t('growth.plotsUnit')}</span>
                <span>{row.complete ? `${row.total.toFixed(1)} ${t('growth.mu')}` : '—'}</span>
              </div>
            </div>

            <div className={css.townBarCol}>
              {row.complete && row.total > 0 ? (
                <>
                  <div className={css.townStackBar}>
                    {[...row.areas].map(([name, group]) => {
                      const share = (group.area / row.total) * 100
                      const tip = `${name} · ${group.count}${t('growth.plotsUnit')} · ${group.area.toFixed(1)} ${t('growth.mu')} (${share.toFixed(1)}%)`
                      return (
                        <span
                          key={name}
                          className={css.townStackSeg}
                          title={tip}
                          style={{ width: `${share}%`, background: group.color }}
                        >
                          {share >= 14 && <span className={css.townStackSegText}>{Math.round(share)}%</span>}
                        </span>
                      )
                    })}
                  </div>
                  {row.leadStages && (
                    <div className={css.townLeadLine}>
                      {t('growth.townLeadPrefix')}{row.leadStages}
                    </div>
                  )}
                </>
              ) : (
                <span className={css.mutedDash}>—</span>
              )}
            </div>

            <div className={css.townAreaCell}>
              <button
                type="button"
                className={row.imminentCount > 0 ? `${css.townAreaBtn} ${css.townAreaBtnWarn}` : css.townAreaBtn}
                disabled={row.imminentCount === 0}
                aria-label={`${row.name} ${t('growth.townImminentAreaCol')}`}
                onClick={() => { drill(row.town, 'imminent') }}
              >
                <span className={css.townAreaVal}>
                  {row.imminentCount === 0
                    ? `0 ${t('growth.mu')}`
                    : row.imminentComplete
                      ? `${row.imminentArea.toFixed(1)} ${t('growth.mu')}`
                      : '—'}
                </span>
                <span className={css.townAreaSub}>{row.imminentCount}{t('growth.plotsUnit')}</span>
              </button>
            </div>

            <div className={css.townProgressCol}>
              <div
                className={css.dualProgressLine}
                title={row.complete ? `${t('growth.sownArea')}: ${row.sown.toFixed(1)} ${t('growth.mu')}` : undefined}
              >
                <span className={css.progressTag}>{t('growth.platformSown')}</span>
                <span className={css.progressTrack}>
                  {row.platformPct !== null && (
                    <i
                      className={css.progressFillPlatform}
                      style={{ width: `${Math.min(100, Math.max(0, row.platformPct))}%` }}
                    />
                  )}
                </span>
                <span className={css.progressVal}>{row.progress}</span>
              </div>
              <div className={css.dualProgressLine} title={row.official}>
                <span className={css.progressTag}>{t('growth.officialSown')}</span>
                <span className={css.progressTrack}>
                  {row.officialPct !== null && (
                    <i
                      className={css.progressFillOfficial}
                      style={{ width: `${Math.min(100, Math.max(0, row.officialPct))}%` }}
                    />
                  )}
                </span>
                <span className={css.progressVal}>{row.officialPctText}</span>
              </div>
              {row.officialMeta && (
                <div className={css.officialMetaLine} title={row.officialMeta}>{row.officialMeta}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
