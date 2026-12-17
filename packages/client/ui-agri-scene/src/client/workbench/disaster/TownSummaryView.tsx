/**
 * Full-width township risk summary view (S2).
 *
 * Aggregates from frozen plot snapshots without area-ratio down-ranking (D2):
 * highest risk level, per-level counts/area/ratio, and unassessed area are shown side by side.
 */
import { useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AgriRiskTrack,
  AgriThematicMapImageResult,
  AgriTownRiskLevelBreakdown,
  AgriTownRiskSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { hazardLabelKey, levelLabelKey } from './DisasterTopBar.tsx'
import type { DisasterT, DisasterTrackFilter } from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link TownSummaryView}. */
export interface TownSummaryViewProps {
  readonly t: DisasterT
  readonly trackFilter: DisasterTrackFilter
  readonly summaries: readonly AgriTownRiskSummary[]
  readonly onDrillDownTown: (town: string, track: AgriRiskTrack) => void
  readonly onExportMap?: ((track: AgriRiskTrack) => Promise<AgriThematicMapImageResult>) | undefined
  readonly canExportObservation?: boolean | undefined
  readonly canExportForecast?: boolean | undefined
}

const BREAKDOWN_LEVELS = ['critical', 'high', 'moderate', 'low', 'none'] as const

function badgeClassForLevel(level: string): string {
  if (level === 'critical') return css.badgeCritical ?? ''
  if (level === 'high') return css.badgeHigh ?? ''
  if (level === 'moderate') return css.badgeModerate ?? ''
  if (level === 'low') return css.badgeLow ?? ''
  if (level === 'none') return css.badgeNone ?? ''
  return ''
}

function formatMu(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function formatRatio(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`
}

function renderBreakdown(cell: AgriTownRiskLevelBreakdown | undefined, t: DisasterT): ReactNode {
  if (!cell || (cell.plotCount === 0 && cell.areaMu === 0)) return '—'
  return (
    <div className={css.numCell}>
      <div>{t('disaster.towns.plotCountUnit', { count: cell.plotCount })}</div>
      <div className={css.subText}>
        {formatMu(cell.areaMu)} {t('growth.mu')} · {formatRatio(cell.areaRatio)}
      </div>
    </div>
  )
}

function renderCountArea(count: number, area: number, totalArea: number, t: DisasterT): ReactNode {
  if (count === 0 && area === 0) return '—'
  const ratio = totalArea > 0 ? area / totalArea : 0
  return (
    <div className={css.numCell}>
      <div>{t('disaster.towns.plotCountUnit', { count })}</div>
      <div className={css.subText}>
        {formatMu(area)} {t('growth.mu')} · {formatRatio(ratio)}
      </div>
    </div>
  )
}

interface TownTrackTableProps {
  readonly t: DisasterT
  readonly track: AgriRiskTrack
  readonly title: string
  readonly rows: readonly AgriTownRiskSummary[]
  readonly onDrillDownTown: (town: string, track: AgriRiskTrack) => void
  readonly onExport?: (() => void) | undefined
  readonly exporting: boolean
  readonly canExport: boolean
}

function TownTrackTable({
  t,
  track,
  title,
  rows,
  onDrillDownTown,
  onExport,
  exporting,
  canExport,
}: TownTrackTableProps): ReactNode {
  return (
    <section className={css.trackSection} aria-label={title}>
      <div className={css.sectionHead}>
        <div className={css.group}>
          <h2 className={css.sectionTitle}>{title}</h2>
          <span className={css.badge}>{rows.length}</span>
        </div>
        {onExport && (
          <button
            type="button"
            className={css.ghostBtn}
            disabled={exporting || !canExport}
            title={canExport ? undefined : t('disaster.towns.exportNoData')}
            onClick={onExport}
          >
            {exporting ? t('disaster.towns.exportingMap') : t('disaster.towns.exportMap')}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className={css.emptyState}>{t('disaster.towns.empty')}</div>
      ) : (
        <div className={css.tableWrap}>
          <table className={css.table}>
            <thead>
              <tr>
                <th>{t('disaster.towns.colTown')}</th>
                <th>{t('disaster.towns.colHighest')}</th>
                <th>{t('disaster.towns.colTotal')}</th>
                <th>{t('disaster.towns.colAssessed')}</th>
                {BREAKDOWN_LEVELS.map(lvl => (
                  <th key={lvl}>{t(levelLabelKey(lvl))}</th>
                ))}
                <th>{t('disaster.towns.colUnassessed')}</th>
                <th>{t('disaster.towns.colPreSowing')}</th>
                <th>{t('disaster.towns.colNotApplicable')}</th>
                <th>{t('disaster.towns.colHazards')}</th>
                <th>{t('disaster.towns.colStages')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={`${row.track}-${row.town}`}>
                  <td>
                    <button
                      type="button"
                      className={css.rowBtn}
                      onClick={() => onDrillDownTown(row.town, track)}
                    >
                      {row.town}
                    </button>
                  </td>
                  <td>
                    <span className={[css.badge, badgeClassForLevel(row.highestRiskLevel)].filter(Boolean).join(' ')}>
                      {t(levelLabelKey(row.highestRiskLevel))}
                    </span>
                  </td>
                  <td className={css.numCell}>
                    <div>{t('disaster.towns.plotCountUnit', { count: row.totalPlotCount })}</div>
                    <div className={css.subText}>{formatMu(row.totalAreaMu)} {t('growth.mu')}</div>
                  </td>
                  <td>{renderCountArea(row.assessedPlotCount, row.assessedAreaMu, row.totalAreaMu, t)}</td>
                  {BREAKDOWN_LEVELS.map(lvl => (
                    <td key={lvl}>{renderBreakdown(row.byLevel[lvl], t)}</td>
                  ))}
                  <td>{renderCountArea(row.unassessedPlotCount, row.unassessedAreaMu, row.totalAreaMu, t)}</td>
                  <td>{renderCountArea(row.preSowingPlotCount, row.preSowingAreaMu, row.totalAreaMu, t)}</td>
                  <td>{renderCountArea(row.notApplicablePlotCount, row.notApplicableAreaMu, row.totalAreaMu, t)}</td>
                  <td>
                    {row.hazards.length === 0
                      ? '—'
                      : row.hazards.map(h => t(hazardLabelKey(h))).join('、')}
                  </td>
                  <td>{row.stages.length === 0 ? '—' : row.stages.join('、')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/**
 * Render observation and forecast township risk summary tables with thematic map export.
 * @param props - Filtered township summaries, track selection, drill-down, and optional export handler.
 * @returns Full-width scrollable township summary stage.
 */
export function TownSummaryView({
  t,
  trackFilter,
  summaries,
  onDrillDownTown,
  onExportMap,
  canExportObservation = false,
  canExportForecast = false,
}: TownSummaryViewProps): ReactNode {
  const [exportingTrack, setExportingTrack] = useState<AgriRiskTrack | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [preview, setPreview] = useState<AgriThematicMapImageResult | null>(null)

  const obsRows = summaries.filter(s => s.track === 'observation')
  const fcRows = summaries.filter(s => s.track === 'forecast')

  const triggerExport = async (track: AgriRiskTrack) => {
    if (!onExportMap) return
    setExportingTrack(track)
    setExportError(null)
    try {
      const image = await onExportMap(track)
      setPreview(image)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : t('disaster.towns.exportError'))
    } finally {
      setExportingTrack(null)
    }
  }

  return (
    <div className={css.listStage}>
      <div className={css.policyNote}>{t('disaster.towns.policyHint')}</div>

      {exportError && (
        <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">
          <span>{exportError}</span>
        </div>
      )}

      {preview && (
        <section className={css.mapPreviewCard} aria-label={preview.filename}>
          <div className={css.sectionHead}>
            <span className={css.ruleTitle}>{preview.filename}</span>
            <div className={css.group}>
              <a className={css.linkBtn} href={preview.dataUrl} download={preview.filename}>
                {t('disaster.towns.downloadMap')}
              </a>
              <button type="button" className={css.ghostBtn} onClick={() => setPreview(null)}>
                {t('disaster.towns.closePreview')}
              </button>
            </div>
          </div>
          <img className={css.mapPreviewImg} src={preview.dataUrl} alt={preview.filename} />
        </section>
      )}

      {(trackFilter === 'all' || trackFilter === 'observation') && (
        <TownTrackTable
          t={t}
          track="observation"
          title={t('disaster.towns.observationTitle')}
          rows={obsRows}
          onDrillDownTown={onDrillDownTown}
          onExport={onExportMap ? () => { void triggerExport('observation') } : undefined}
          exporting={exportingTrack === 'observation'}
          canExport={canExportObservation}
        />
      )}

      {(trackFilter === 'all' || trackFilter === 'forecast') && (
        <TownTrackTable
          t={t}
          track="forecast"
          title={t('disaster.towns.forecastTitle')}
          rows={fcRows}
          onDrillDownTown={onDrillDownTown}
          onExport={onExportMap ? () => { void triggerExport('forecast') } : undefined}
          exporting={exportingTrack === 'forecast'}
          canExport={canExportForecast}
        />
      )}
    </div>
  )
}
