/**
 * Right-side Today's Live monitoring sidebar for live observation mode:
 * official weather warnings at top + 5-column live stations table below.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import {
  IconCloseOutlineRegular,
  IconDataOutlineRegular,
  IconSparkleRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriStationSummary, AgriWeatherWarning } from '@deepseek-ai/dsh-agri-dashboard/client'
import { formatLocalHour } from '../../contract/format.ts'
import { normalizeMetricDisplayValue } from '../../weather/demo-presentation.ts'
import css from './WeatherMonitorSidebar.module.css'

const DEFAULT_WIDTH = 460
const MIN_WIDTH = 340
const MAX_WIDTH = 560
const DEFAULT_VISIBLE_WARNINGS = 2

/** Props for {@link WeatherMonitorSidebar}. */
export interface WeatherMonitorSidebarProps {
  readonly t: TranslateNS<'scene'>
  readonly open: boolean
  readonly onClose: () => void
  readonly warningsEnabled: boolean
  readonly warnings: readonly AgriWeatherWarning[]
  readonly warningsLoading: boolean
  readonly warningsFailed: boolean
  readonly warningsUpdatedAt: string | null
  readonly warningAiFailed: boolean
  readonly onRetryWarnings: () => void
  readonly onAnalyzeWarning?: ((warning: AgriWeatherWarning) => Promise<void>) | undefined
  readonly warningAiPendingId: string | null
  readonly stations: readonly AgriStationSummary[]
  readonly selectedStationId: string | null
  readonly onSelectStation: (stationId: string, openChart: boolean) => void
}

type SeverityTier = 'red' | 'orange' | 'yellow' | 'blue' | 'other'

function normalizeTier(severity: string): SeverityTier {
  const normalized = severity.trim().toLowerCase()
  if (normalized === 'red' || normalized.includes('红')) return 'red'
  if (normalized === 'orange' || normalized.includes('橙')) return 'orange'
  if (normalized === 'yellow' || normalized.includes('黄')) return 'yellow'
  if (normalized === 'blue' || normalized.includes('蓝')) return 'blue'
  return 'other'
}

function tierRank(severity: string): number {
  const tier = normalizeTier(severity)
  if (tier === 'red') return 4
  if (tier === 'orange') return 3
  if (tier === 'yellow') return 2
  if (tier === 'blue') return 1
  return 0
}

function isLocalQtxArea(warning: AgriWeatherWarning): boolean {
  return warning.areaCode === '640381' || (warning.areaName?.includes('青铜峡') ?? false)
}

function severityPillClass(severity: string): string {
  const tier = normalizeTier(severity)
  if (tier === 'red') return css.severityRed ?? ''
  if (tier === 'orange') return css.severityOrange ?? ''
  if (tier === 'yellow') return css.severityYellow ?? ''
  if (tier === 'blue') return css.severityBlue ?? ''
  return css.severityNeutral ?? ''
}

function cardAccentClass(severity: string): string {
  const tier = normalizeTier(severity)
  if (tier === 'red') return css.warningCardRed ?? ''
  if (tier === 'orange') return css.warningCardOrange ?? ''
  if (tier === 'yellow') return css.warningCardYellow ?? ''
  if (tier === 'blue') return css.warningCardBlue ?? ''
  return ''
}

function severityLabel(t: TranslateNS<'scene'>, severity: string): string {
  const tier = normalizeTier(severity)
  if (tier === 'red') return t('workbench.warningSeverityRed')
  if (tier === 'orange') return t('workbench.warningSeverityOrange')
  if (tier === 'yellow') return t('workbench.warningSeverityYellow')
  if (tier === 'blue') return t('workbench.warningSeverityBlue')
  return severity
}

/**
 * Translate common meteorological warning hazard codes (such as `road_icing`) into localized labels.
 * @param t - Namespace-bound scene translator.
 * @param raw - Raw hazard type from the warning feed.
 * @returns Localized hazard name, or the original label when already localized or unknown.
 */
export function formatHazardLabel(t: TranslateNS<'scene'>, raw: string): string {
  const normalized = raw.trim().toLowerCase().replaceAll('-', '_').replaceAll(' ', '_')
  switch (normalized) {
    case 'road_icing':
    case 'icing':
      return t('workbench.hazardRoadIcing')
    case 'high_temperature':
    case 'heat':
    case 'heatwave':
    case 'heat_wave':
      return t('workbench.hazardHeat')
    case 'gale':
    case 'high_wind':
    case 'strong_wind':
    case 'wind':
      return t('workbench.hazardGale')
    case 'cold_wave':
    case 'coldwave':
      return t('workbench.hazardColdWave')
    case 'frost':
      return t('workbench.hazardFrost')
    case 'heavy_rain':
    case 'rainstorm':
    case 'torrential_rain':
      return t('workbench.hazardRainstorm')
    case 'thunderstorm':
    case 'lightning':
      return t('workbench.hazardThunderstorm')
    case 'hail':
      return t('workbench.hazardHail')
    case 'fog':
    case 'dense_fog':
      return t('workbench.hazardFog')
    case 'haze':
      return t('workbench.hazardHaze')
    case 'sandstorm':
    case 'sand_storm':
    case 'dust_storm':
    case 'dust':
      return t('workbench.hazardSandstorm')
    case 'blizzard':
    case 'snowstorm':
    case 'heavy_snow':
      return t('workbench.hazardBlizzard')
    case 'drought':
      return t('workbench.hazardDrought')
    case 'low_temperature':
    case 'cold':
      return t('workbench.hazardLowTemp')
    default:
      return raw
  }
}

function formatNum(value: number | null | undefined, digits: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toFixed(digits)
}

/**
 * Render the collapsible, resizable Today's Live right sidebar in observation mode.
 * @param props - Warnings state, stations catalog, and selection/analysis callbacks.
 * @returns The resize handle and sidebar column, or null while collapsed.
 */
export function WeatherMonitorSidebar({
  t,
  open,
  onClose,
  warningsEnabled,
  warnings,
  warningsLoading,
  warningsFailed,
  warningsUpdatedAt,
  warningAiFailed,
  onRetryWarnings,
  onAnalyzeWarning,
  warningAiPendingId,
  stations,
  selectedStationId,
  onSelectStation,
}: WeatherMonitorSidebarProps): ReactNode {
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const [resizing, setResizing] = useState(false)
  const [showAllWarnings, setShowAllWarnings] = useState(false)
  const [expandedWarningIds, setExpandedWarningIds] = useState<ReadonlySet<string>>(() => new Set())
  const dragStateRef = useRef<{ readonly startX: number; readonly startWidth: number } | null>(null)

  const clampWidth = useCallback((candidate: number): number => (
    Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, candidate)))
  ), [])

  const handleResizePointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragStateRef.current = { startX: event.clientX, startWidth: width }
    setResizing(true)
  }, [width])

  useEffect(() => {
    if (!resizing) return undefined
    const handleMove = (event: PointerEvent): void => {
      const drag = dragStateRef.current
      if (drag === null) return
      setWidth(clampWidth(drag.startWidth + (drag.startX - event.clientX)))
    }
    const handleEnd = (): void => {
      dragStateRef.current = null
      setResizing(false)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleEnd)
    window.addEventListener('pointercancel', handleEnd)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleEnd)
      window.removeEventListener('pointercancel', handleEnd)
    }
  }, [clampWidth, resizing])

  const handleResizeKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setWidth(current => clampWidth(current + 24))
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      setWidth(current => clampWidth(current - 24))
    }
  }, [clampWidth])

  const prioritizedWarnings = useMemo(
    () => [...warnings].sort((left, right) => {
      const rankDiff = tierRank(right.severity) - tierRank(left.severity)
      if (rankDiff !== 0) return rankDiff
      const localDiff = Number(isLocalQtxArea(right)) - Number(isLocalQtxArea(left))
      if (localDiff !== 0) return localDiff
      return right.issuedAt.localeCompare(left.issuedAt)
    }),
    [warnings],
  )

  const orderedStations = useMemo(
    () => [...stations].sort((left, right) => {
      const leftOnline = left.latest !== null ? 1 : 0
      const rightOnline = right.latest !== null ? 1 : 0
      if (leftOnline !== rightOnline) return rightOnline - leftOnline
      return left.stationName.localeCompare(right.stationName, 'zh-CN')
    }),
    [stations],
  )

  const onlineCount = useMemo(
    () => stations.filter(station => station.latest !== null).length,
    [stations],
  )

  const latestObservedAt = useMemo(() => {
    let newest: string | null = null
    for (const station of stations) {
      if (station.observedAt !== null && (newest === null || station.observedAt > newest)) {
        newest = station.observedAt
      }
    }
    return newest
  }, [stations])

  const toggleWarningBody = useCallback((warningId: string): void => {
    setExpandedWarningIds((current) => {
      const next = new Set(current)
      if (next.has(warningId)) next.delete(warningId)
      else next.add(warningId)
      return next
    })
  }, [])

  if (!open) return null

  const visibleWarnings = showAllWarnings
    ? prioritizedWarnings
    : prioritizedWarnings.slice(0, DEFAULT_VISIBLE_WARNINGS)
  const hasMoreWarnings = prioritizedWarnings.length > DEFAULT_VISIBLE_WARNINGS
  const hasMockWarning = prioritizedWarnings.some(warning => warning.isMock)

  return (
    <>
      <button
        type="button"
        className={resizing ? `${css.resizeHandle} ${css.resizeHandleActive}` : css.resizeHandle}
        aria-label={t('workbench.monitorResize')}
        onPointerDown={handleResizePointerDown}
        onKeyDown={handleResizeKeyDown}
      />
      <aside
        className={css.sidebar}
        style={{ width }}
        aria-label={t('workbench.monitorTitle')}
        data-weather-monitor-sidebar
      >
        <div className={css.header}>
          <div className={css.headerTitleGroup}>
            <span className={css.headerAccent} aria-hidden="true" />
            <h2 className={css.headerTitle}>{t('workbench.monitorTitle')}</h2>
            <span className={css.headerMeta}>
              {t('workbench.monitorStationCount', { online: onlineCount, total: stations.length })}
            </span>
          </div>
          <Tooltip label={t('workbench.monitorClose')} side="bottom">
            <button
              type="button"
              className={css.closeBtn}
              aria-label={t('workbench.monitorClose')}
              onClick={onClose}
            >
              <IconCloseOutlineRegular size={14} />
            </button>
          </Tooltip>
        </div>

        <div className={css.body}>
          {warningsEnabled ? (
            <>
              <section className={css.section} aria-label={t('workbench.monitorWarningsHeading')}>
                <div className={css.sectionHead}>
                  <div className={css.sectionTitleRow}>
                    <span className={css.sectionTitleBar} aria-hidden="true" />
                    <h3 className={css.sectionTitle}>{t('workbench.monitorWarningsHeading')}</h3>
                    <span
                      className={prioritizedWarnings.length > 0
                        ? `${css.countPill} ${css.countPillWarn}`
                        : css.countPill}
                    >
                      {prioritizedWarnings.length}
                    </span>
                    {prioritizedWarnings.length > 0 ? (
                      <span
                        className={hasMockWarning
                          ? `${css.sourcePill} ${css.sourceMock}`
                          : `${css.sourcePill} ${css.sourceOfficial}`}
                      >
                        {hasMockWarning ? t('workbench.warningDemo') : t('workbench.warningOfficial')}
                      </span>
                    ) : null}
                  </div>
                  {hasMoreWarnings ? (
                    <button
                      type="button"
                      className={css.sectionActionBtn}
                      onClick={() => { setShowAllWarnings(value => !value) }}
                    >
                      {showAllWarnings
                        ? t('workbench.monitorCollapseWarnings', { count: DEFAULT_VISIBLE_WARNINGS })
                        : t('workbench.monitorShowAllWarnings', { count: prioritizedWarnings.length })}
                    </button>
                  ) : null}
                </div>

                {warningsFailed ? (
                  <div className={`${css.warningsMetaRow} ${css.warningsMetaError}`} role="alert">
                    <span className={css.warningsMetaText}>
                      <span>{t('workbench.warningsFailed')}</span>
                      {warningsUpdatedAt === null ? null : (
                        <span className={css.warningTime}>
                          {t('workbench.warningsUpdatedAt', { time: formatLocalHour(warningsUpdatedAt) })}
                        </span>
                      )}
                    </span>
                    <button type="button" className={css.sectionActionBtn} onClick={onRetryWarnings}>
                      {t('workbench.retry')}
                    </button>
                  </div>
                ) : warningsLoading && prioritizedWarnings.length === 0 ? (
                  <div className={css.warningsMetaRow} role="status">
                    <span>{t('workbench.warningsLoading')}</span>
                  </div>
                ) : prioritizedWarnings.length === 0 ? (
                  <div className={css.warningsCalmRow} role="status">
                    <span className={css.calmDot} aria-hidden="true" />
                    <span>{t('workbench.monitorNoWarnings')}</span>
                    {warningsUpdatedAt === null ? null : (
                      <span className={css.warningTime}>
                        · {t('workbench.warningsUpdatedAt', { time: formatLocalHour(warningsUpdatedAt) })}
                      </span>
                    )}
                  </div>
                ) : warningsUpdatedAt !== null ? (
                  <div className={css.warningsMetaRow} role="status">
                    <span className={css.warningTime}>
                      {t('workbench.warningsUpdatedAt', { time: formatLocalHour(warningsUpdatedAt) })}
                    </span>
                  </div>
                ) : null}

                {prioritizedWarnings.length > 0 ? (
                  <div
                    className={showAllWarnings
                      ? `${css.warningsList} ${css.warningsListExpanded}`
                      : css.warningsList}
                  >
                    {visibleWarnings.map((warning) => {
                      const isExpanded = expandedWarningIds.has(warning.warningId)
                      const isLong = warning.content.length > 56
                      const isSending = warningAiPendingId === warning.warningId
                      return (
                        <article
                          key={warning.warningId}
                          className={`${css.warningCard} ${cardAccentClass(warning.severity)}`}
                        >
                          <div className={css.warningCardTop}>
                            <div className={css.warningCardBadges}>
                              <span className={`${css.severityPill} ${severityPillClass(warning.severity)}`}>
                                {formatHazardLabel(t, warning.hazardType)} · {severityLabel(t, warning.severity)}
                              </span>
                              {warning.areaName ? (
                                <span className={css.warningArea}>{warning.areaName}</span>
                              ) : null}
                            </div>
                            {onAnalyzeWarning === undefined ? null : (
                              <button
                                type="button"
                                className={css.warningAiBtn}
                                disabled={warningAiPendingId !== null}
                                onClick={() => { void onAnalyzeWarning(warning) }}
                              >
                                <IconSparkleRegular size={12} />
                                <span>{isSending ? t('workbench.warningAnalyzing') : t('workbench.warningAnalyze')}</span>
                              </button>
                            )}
                          </div>
                          <div className={css.warningHeadline}>{warning.headline}</div>
                          <p className={isExpanded ? css.warningBodyExpanded : css.warningBodyClamped}>
                            {warning.content}
                          </p>
                          <div className={css.warningFoot}>
                            <span className={css.warningTime}>
                              {formatLocalHour(warning.issuedAt)}
                              {warning.expiresAt === null ? '' : ` – ${formatLocalHour(warning.expiresAt)}`}
                            </span>
                            {isLong ? (
                              <button
                                type="button"
                                className={css.inlineLinkBtn}
                                onClick={() => { toggleWarningBody(warning.warningId) }}
                              >
                                {isExpanded ? t('workbench.warningCollapse') : t('workbench.warningExpand')}
                              </button>
                            ) : null}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : null}

                {warningAiFailed ? (
                  <div className={`${css.warningsMetaRow} ${css.warningsMetaError}`} role="alert">
                    <span>{t('workbench.warningAnalyzeFailed')}</span>
                  </div>
                ) : null}
              </section>
              <div className={css.sectionDivider} />
            </>
          ) : null}

          <section className={`${css.section} ${css.sectionGrow}`} aria-label={t('workbench.monitorStationsHeading')}>
            <div className={css.sectionHead}>
              <div className={css.sectionTitleRow}>
                <span className={css.sectionTitleBar} aria-hidden="true" />
                <h3 className={css.sectionTitle}>{t('workbench.monitorStationsHeading')}</h3>
                <span className={css.countPill}>{stations.length}</span>
              </div>
              {latestObservedAt !== null ? (
                <span className={css.metaCaption}>{formatLocalHour(latestObservedAt).slice(11, 16)}</span>
              ) : null}
            </div>

            {orderedStations.length === 0 ? (
              <div className={css.emptyBlock}>{t('workbench.emptyStations')}</div>
            ) : (
              <div className={css.tableWrap}>
                <table className={css.dataTable}>
                  <thead>
                    <tr>
                      <th className={css.colStation}>{t('workbench.monitorColStation')}</th>
                      <th className={css.colTemp}>{t('workbench.monitorColTemp')}</th>
                      <th className={css.colHumidity}>{t('workbench.monitorColHumidity')}</th>
                      <th className={css.colWind}>{t('workbench.monitorColWind')}</th>
                      <th className={css.colPrecip}>{t('workbench.monitorColPrecip')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderedStations.map((station) => {
                      const active = station.stationId === selectedStationId
                      const latest = station.latest
                      const temp = latest?.temperature ?? null
                      const humidity = latest?.humidity ?? null
                      const wind = latest === null ? null : normalizeMetricDisplayValue('windSpeed', latest.windSpeed)
                      const precip = latest?.precipitation ?? null
                      const tempClass = temp !== null && temp >= 35
                        ? css.valHot
                        : temp !== null && temp <= 0
                          ? css.valCold
                          : temp === null
                            ? css.valMuted
                            : ''
                      const windClass = wind !== null && wind >= 10.8
                        ? css.valWarn
                        : wind === null
                          ? css.valMuted
                          : ''
                      const precipClass = precip !== null && precip >= 0.1
                        ? css.valRain
                        : precip === null
                          ? css.valMuted
                          : ''
                      const rowClass = [
                        css.stationRow,
                        active ? css.stationRowActive : '',
                        latest === null ? css.stationRowOffline : '',
                      ].filter(Boolean).join(' ')
                      const dotClass = latest !== null
                        ? station.status === 'warning' || station.status === 'danger'
                          ? `${css.healthDot} ${css.healthDotAlert}`
                          : `${css.healthDot} ${css.healthDotOnline}`
                        : css.healthDot
                      return (
                        <tr
                          key={station.stationId}
                          className={rowClass}
                          data-monitor-station={station.stationId}
                          aria-selected={active}
                          onClick={() => { onSelectStation(station.stationId, false) }}
                          onDoubleClick={() => { onSelectStation(station.stationId, true) }}
                        >
                          <td title={`${station.stationName} (${station.stationId})`}>
                            <div className={css.stationNameCell}>
                              <span className={dotClass} aria-hidden="true" />
                              <span className={css.stationNameText}>{station.stationName}</span>
                            </div>
                          </td>
                          <td className={tempClass}>{formatNum(temp, 1)}</td>
                          <td className={humidity === null ? css.valMuted : ''}>{formatNum(humidity, 0)}</td>
                          <td className={windClass}>{formatNum(wind, 1)}</td>
                          <td>
                            <span className={css.chartCell}>
                              <span className={precipClass}>{formatNum(precip, 1)}</span>
                              <Tooltip label={t('workbench.monitorOpenChart')} side="left">
                                <button
                                  type="button"
                                  className={css.rowChartBtn}
                                  aria-label={`${t('workbench.monitorOpenChart')} ${station.stationName}`}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    onSelectStation(station.stationId, true)
                                  }}
                                >
                                  <IconDataOutlineRegular size={13} />
                                </button>
                              </Tooltip>
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </aside>
    </>
  )
}
