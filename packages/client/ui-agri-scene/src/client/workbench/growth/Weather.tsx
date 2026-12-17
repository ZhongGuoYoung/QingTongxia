/** Objective stage statistics from attributed station daily records. */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { IconDownloadOutlineRegular, IconInfoOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { GrowthMonitor, GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { buildCsv, triggerCsvDownload } from '../csv-export.ts'
import { sourceKindLocaleKey } from './source-kind.ts'
import { colors, label, type Role } from './monitor.ts'
import css from './Growth.module.css'

const PAGE_SIZE = 50

/**
 * Format the archive source independently of the stage observation source.
 * @param plot - Plot with daily archive attribution.
 * @param t - Locale helper.
 * @returns Source mode, station and baseline day, or an explicit missing source.
 */
export function statisticsSource(plot: GrowthPlot, t: SceneT): string {
  const source = plot.statistics_source
  if (!source) return plot.weather_source ?? t('growth.weatherMissing')
  const mode = source.kind === 'mock' ? t('growth.mock') : t('growth.realData')
  return [mode, source.station_id ?? t('growth.noAssociatedStation'), source.as_of_day].join(' · ')
}

function unavailableText(plot: GrowthPlot, t: SceneT): string {
  switch (plot.statistics_source?.unavailable_reason) {
    case 'permission_denied': return t('growth.statsPermission')
    case 'source_unavailable': return t('growth.statsUnavailable')
    case 'source_mismatch': return t('growth.statsMismatch')
    case 'station_unconfirmed': return t('growth.noAssociatedStation')
    case null: case undefined: return ''
  }
}

function formatCompactRange(start: string, end: string, referenceYear: string): string {
  const s = start.startsWith(`${referenceYear}-`) ? start.slice(5) : start
  const e = end.startsWith(`${referenceYear}-`) ? end.slice(5) : end
  return `${s} ~ ${e}`
}

function formatDecimalOne(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toFixed(1)
}

interface TownStatEntry {
  readonly key: string
  readonly plotId: string
  readonly plotName: string
  readonly town: string
  readonly variety: string
  readonly stageCode: string
  readonly stageLabel: string
  readonly stageColor: string
  readonly rangeText: string
  readonly fullRange: string
  readonly covered: number
  readonly days: number
  readonly heat: number | null | undefined
  readonly rain: number | null | undefined
  readonly hot: number | null | undefined
  readonly basis: string
  readonly sourceText: string
  readonly isMock: boolean
  readonly firstOfPlot: boolean
}

/**
 * Keep stage statistics separate across stations, varieties and parents.
 * @param props - Monitor snapshot, visible scope, and optional display variant (`default` for single-plot inspector, `towns` for full-width town dashboard).
 * @returns Exportable subtotals for elapsed intervals.
 */
export function Statistics({ plots, data, role, t, variant = 'default' }: {
  plots: GrowthPlot[]
  data: GrowthMonitor
  role: Role
  t: SceneT
  variant?: 'default' | 'towns'
}): ReactNode {
  const [page, setPage] = useState(0)

  const headers = (['plot', 'stage', 'wxDates', 'wxCoverage', 'wxHeat', 'wxRain', 'wxHot', 'stageBasis', 'statisticsSource', 'date', 'version'] as const)
    .map(k => t(`growth.${k}`))
  const csvRows = useMemo(() => plots.flatMap(p => (p[role].statistics ?? []).map(s => {
    const basis = t(sourceKindLocaleKey(s.source_kind))
    return [
      [p.plot_name, p.plot_id, p.variety, label(t, role)].filter(Boolean).join(' · '),
      data.stages[s.code] ?? s.code, `${s.start} ～ ${s.end}`, `${s.covered}/${s.days}`,
      s.heat, s.rain, s.hot, [p.mock ? t('growth.mock') : '', basis].filter(Boolean).join(' · '),
      statisticsSource(p, t), data.day, data.version,
    ]
  })), [data.day, data.stages, data.version, plots, role, t])

  const referenceYear = data.day.slice(0, 4)
  const filteredEntries = useMemo<readonly TownStatEntry[]>(() => {
    if (variant !== 'towns') return []
    const out: TownStatEntry[] = []
    for (const p of plots) {
      const stats = p[role].statistics ?? []
      stats.forEach((s, index) => {
        out.push({
          key: `${p.plot_id}-${s.code}-${s.start}-${index}`,
          plotId: p.plot_id,
          plotName: p.plot_name,
          town: p.town,
          variety: p.variety ?? '',
          stageCode: s.code,
          stageLabel: data.stages[s.code] ?? s.code,
          stageColor: colors[s.code] ?? colors.unknown ?? '#949ca5',
          rangeText: formatCompactRange(s.start, s.end, referenceYear),
          fullRange: `${s.start} ～ ${s.end}`,
          covered: s.covered,
          days: s.days,
          heat: s.heat,
          rain: s.rain,
          hot: s.hot,
          basis: t(sourceKindLocaleKey(s.source_kind)),
          sourceText: statisticsSource(p, t),
          isMock: Boolean(p.mock),
          firstOfPlot: index === 0,
        })
      })
    }
    return out
  }, [data.stages, plots, referenceYear, role, t, variant])

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  useEffect(() => { setPage(0) }, [plots, role, data.day])

  const unavailablePlots = useMemo(
    () => plots.filter(p => unavailableText(p, t)),
    [plots, t],
  )

  const download = (): void => {
    const safe = csvRows.map(row => row.map(v => typeof v === 'string' && /^\s*[=+@-]/.test(v) ? `'${v}` : v))
    triggerCsvDownload(`growth-weather-${role}-${data.day}.csv`, buildCsv(headers, safe))
  }

  if (variant !== 'towns') {
    return (
      <section className={css.visualCard} aria-label={t('growth.wxScope')}>
        <header className={css.visualCardHead}>
          <span>{data.day} · {label(t, role)} · {t('growth.wxScope')}</span>
          <button type="button" className={css.sheetToolBtn} disabled={!csvRows.length} onClick={download}>{t('growth.export')}</button>
        </header>
        <span className={css.sourceMicro}>{t('growth.wxBasis')}</span>
        {unavailablePlots.map(p => (
          <p key={p.plot_id} role="status">{p.plot_name} · {unavailableText(p, t)}</p>
        ))}
        {csvRows.length ? (
          <div className={css.tableScroll}>
            <table>
              <thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{csvRows.map((row, i) => (
                <tr key={i}>{row.map((value, j) => <td key={headers[j]}>{value ?? '—'}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p>{t('growth.wxMissing')}</p>}
      </section>
    )
  }

  const pageStart = safePage * PAGE_SIZE
  const visibleEntries = filteredEntries.slice(pageStart, pageStart + PAGE_SIZE)
  const shownText = filteredEntries.length === 0
    ? '0'
    : `${pageStart + 1}–${pageStart + visibleEntries.length}`

  return (
    <section className={css.statsPanel} aria-label={t('growth.wxScope')}>
      <div className={css.statsToolbar}>
        <div className={css.statsFilterGroup}>
          <span className={css.statsMetaChip}>
            {t('growth.statsAsOf', { day: data.day, version: data.version })}
          </span>
        </div>

        <div className={css.statsActionGroup}>
          <details className={css.statsInfoDetails}>
            <summary className={css.statsInfoSummary}>
              <IconInfoOutlineRegular size={13} />
              <span>{t('growth.statsBasisLabel')}</span>
            </summary>
            <div className={css.statsInfoPopover}>
              <div>{data.day} · {label(t, role)} · {t('growth.wxScope')}</div>
              <div>{t('growth.wxBasis')}</div>
            </div>
          </details>
          <button
            type="button"
            className={css.sheetToolBtn}
            disabled={!csvRows.length}
            onClick={download}
          >
            <IconDownloadOutlineRegular size={12} />
            <span>{t('growth.exportStageStats')}</span>
          </button>
        </div>
      </div>

      {unavailablePlots.length > 0 && (
        <details className={css.statsWarnDetails}>
          <summary className={css.statsWarnSummary} role="status">
            {t('growth.statsUnavailableSummary', { count: unavailablePlots.length })}
          </summary>
          <div className={css.statsWarnList}>
            {unavailablePlots.map(p => (
              <span key={p.plot_id} className={css.statsWarnItem}>
                {p.plot_name} · {unavailableText(p, t)}
              </span>
            ))}
          </div>
        </details>
      )}

      {visibleEntries.length > 0 ? (
        <>
          <div className={css.statsTableWrap}>
            <table className={css.statsTable}>
              <thead>
                <tr>
                  <th>{t('growth.plot')}</th>
                  <th>{t('growth.stage')}</th>
                  <th>{t('growth.wxDates')}</th>
                  <th className={css.statsNumCol}>{t('growth.wxCoverage')}</th>
                  <th className={css.statsNumCol}>{t('growth.wxHeat')}</th>
                  <th className={css.statsNumCol}>{t('growth.wxRain')}</th>
                  <th className={css.statsNumCol}>{t('growth.wxHot')}</th>
                  <th>{t('growth.stageBasis')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map((entry, idx) => {
                  const isPlotBreak = idx > 0 && entry.firstOfPlot
                  const isMissingDays = entry.covered < entry.days
                  return (
                    <tr
                      key={entry.key}
                      className={isPlotBreak ? css.statsRowPlotBreak : undefined}
                    >
                      <td className={css.statsPlotCell}>
                        {entry.firstOfPlot || idx === 0 ? (
                          <div className={css.statsPlotPrimary}>
                            <span className={css.statsPlotName}>{entry.plotName}</span>
                            <span className={css.statsPlotSub}>
                              {[entry.plotId, entry.variety].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                        ) : (
                          <span className={css.statsPlotRepeat}>{entry.plotName}</span>
                        )}
                      </td>
                      <td className={css.statsNoWrap}>
                        <span className={css.statsStageBadge}>
                          <i className={css.statsStageDot} style={{ background: entry.stageColor }} aria-hidden="true" />
                          <span>{entry.stageLabel}</span>
                        </span>
                      </td>
                      <td className={`${css.statsMono} ${css.statsNoWrap}`} title={entry.fullRange}>
                        {entry.rangeText}
                      </td>
                      <td className={`${css.statsNumCol} ${css.statsMono} ${isMissingDays ? css.statsWarnText : ''}`}>
                        {entry.covered}/{entry.days}
                      </td>
                      <td className={`${css.statsNumCol} ${css.statsMono} ${css.statsNumStrong}`}>
                        {formatDecimalOne(entry.heat)}
                      </td>
                      <td className={`${css.statsNumCol} ${css.statsMono}`}>
                        {formatDecimalOne(entry.rain)}
                      </td>
                      <td className={`${css.statsNumCol} ${css.statsMono} ${(entry.hot ?? 0) > 0 ? css.statsHotText : ''}`}>
                        {entry.hot ?? '—'}
                      </td>
                      <td className={css.statsNoWrap} title={entry.sourceText}>
                        <span className={css.statsBasisPill}>{entry.basis}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className={css.statsPager}>
            <span className={css.statsPagerInfo}>
              {t('growth.statsRowSummary', { shown: shownText, total: filteredEntries.length })}
            </span>
            {totalPages > 1 && (
              <div className={css.statsPagerBtns}>
                <button
                  type="button"
                  className={css.sheetToolBtn}
                  disabled={safePage === 0}
                  onClick={() => { setPage(p => Math.max(0, p - 1)) }}
                >
                  {t('growth.statsPagePrev')}
                </button>
                <span className={css.statsMono}>{safePage + 1} / {totalPages}</span>
                <button
                  type="button"
                  className={css.sheetToolBtn}
                  disabled={safePage >= totalPages - 1}
                  onClick={() => { setPage(p => Math.min(totalPages - 1, p + 1)) }}
                >
                  {t('growth.statsPageNext')}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <p className={css.emptyState}>
          {csvRows.length === 0 ? t('growth.wxMissing') : t('growth.statsEmptyFilter')}
        </p>
      )}
    </section>
  )
}
