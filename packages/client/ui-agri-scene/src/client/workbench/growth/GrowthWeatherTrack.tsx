/** Source-separated daily weather curves sharing the growth timeline's date coordinates. */
import { useState, type ReactNode } from 'react'
import type { GrowthWeatherSeriesPoint, GrowthWeatherSeriesResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import { IconInfoOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { weatherElementName, weatherSourceName } from './analysis-format.ts'
import css from './GrowthAnalysis.module.css'

const DAY_MS = 86_400_000
type ChartMode = 'temp' | 'rain' | 'heat'

/** Chart properties use the same inclusive range as the growth bars. */
export interface GrowthWeatherTrackProps {
  readonly data: GrowthWeatherSeriesResult | undefined
  readonly leftMs: number
  readonly rightMs: number
  readonly dayPct?: number | undefined
  readonly t: SceneT
  readonly hoverPct?: number | null | undefined
  readonly onHover?: ((pct: number | null) => void) | undefined
  readonly compact?: boolean | undefined
}

function buildLinePaths(
  points: readonly GrowthWeatherSeriesPoint[],
  pick: (point: GrowthWeatherSeriesPoint) => number | null,
  x: (day: string) => number,
  y: (value: number) => number,
): string[] {
  const result: string[] = []
  let path = ''
  let previous = 0
  for (const point of points) {
    const stamp = Date.parse(point.day)
    const value = pick(point)
    if (value === null) {
      if (path) result.push(path)
      path = ''
      continue
    }
    if (path && stamp - previous !== DAY_MS) {
      result.push(path)
      path = ''
    }
    path += `${path ? 'L' : 'M'}${x(point.day).toFixed(1)},${y(value).toFixed(1)} `
    previous = stamp
  }
  if (path) result.push(path)
  return result
}

function buildBandPolygons(
  points: readonly GrowthWeatherSeriesPoint[],
  x: (day: string) => number,
  y: (value: number) => number,
): string[] {
  const polygons: string[] = []
  let upper: string[] = []
  let lower: string[] = []
  let previous = 0
  const flush = (): void => {
    if (upper.length >= 2) {
      polygons.push(`M${upper.join(' L')} L${lower.reverse().join(' L')} Z`)
    }
    upper = []
    lower = []
  }
  for (const point of points) {
    const stamp = Date.parse(point.day)
    if (point.tmax === null || point.tmin === null) {
      flush()
      continue
    }
    if (upper.length > 0 && stamp - previous !== DAY_MS) flush()
    const px = x(point.day).toFixed(1)
    upper.push(`${px},${y(point.tmax).toFixed(1)}`)
    lower.push(`${px},${y(point.tmin).toFixed(1)}`)
    previous = stamp
  }
  flush()
  return polygons
}

function buildAreaPaths(
  points: readonly GrowthWeatherSeriesPoint[],
  pick: (point: GrowthWeatherSeriesPoint) => number | null,
  x: (day: string) => number,
  y: (value: number) => number,
  baselineY: number,
): string[] {
  const areas: string[] = []
  let coords: [string, string][] = []
  let previous = 0
  const flush = (): void => {
    const first = coords[0]
    const last = coords[coords.length - 1]
    if (first && last && coords.length >= 2) {
      areas.push(`M${first[0]},${baselineY.toFixed(1)} L${coords.map(([cx, cy]) => `${cx},${cy}`).join(' L')} L${last[0]},${baselineY.toFixed(1)} Z`)
    }
    coords = []
  }
  for (const point of points) {
    const stamp = Date.parse(point.day)
    const value = pick(point)
    if (value === null) {
      flush()
      continue
    }
    if (coords.length > 0 && stamp - previous !== DAY_MS) flush()
    coords.push([x(point.day).toFixed(1), y(value).toFixed(1)])
    previous = stamp
  }
  flush()
  return areas
}

/**
 * Draw a temperature range band,
 * rainfall bars, or active accumulated temperature aligned to the Gantt date scale.
 * @param props - Independently indexed source tracks and shared date coordinates.
 * @returns Clean telemetry chart aligned with the growth timeline.
 */
export function GrowthWeatherTrack({
  data,
  leftMs,
  rightMs,
  dayPct,
  t,
  hoverPct,
  onHover,
  compact,
}: GrowthWeatherTrackProps): ReactNode {
  const [mode, setMode] = useState<ChartMode>('temp')
  if (!data) return <p className={css.notice}>{t('growth.chooseStation')}</p>

  const span = Math.max(DAY_MS, rightMs - leftMs + DAY_MS)
  const x = (day: string): number => ((Date.parse(day) - leftMs) / span) * 1000
  const tracks = data.series.map(track => ({
    ...track,
    points: track.points.filter(point => Date.parse(point.day) >= leftMs && Date.parse(point.day) <= rightMs),
  }))

  const allPoints = tracks.flatMap(track => track.points)

  const tempValues = allPoints.flatMap(point => [
    ...(point.tmax === null ? [] : [point.tmax]),
    ...(point.tmin === null ? [] : [point.tmin]),
  ])
  const heatValues = allPoints.flatMap(point => (
    point.active_accumulated_temp_10c === null ? [] : [point.active_accumulated_temp_10c]
  ))
  const rainValues = allPoints.map(point => point.precipitation ?? 0)

  const minTemp = Math.min(0, ...tempValues)
  const maxTemp = Math.max(minTemp + 5, ...tempValues)
  const maxHeat = Math.max(100, ...heatValues)
  const maxRain = Math.max(5, ...rainValues)

  const yTemp = (value: number): number => 86 - ((value - minTemp) / (maxTemp - minTemp)) * 68
  const yHeat = (value: number): number => 86 - (value / maxHeat) * 68
  const yRain = (value: number): number => 86 - (value / maxRain) * 68
  const barWidth = Math.max(2, (820 * DAY_MS) / span)

  const sourceDetails = [
    ...tracks.map(track => `${weatherSourceName(track.source, t)} · ${track.source_id}${track.issued_at ? ` (${track.issued_at})` : ''}`),
    t('growth.archiveMissingHint'),
  ].join('\n')

  const asOfMs = Date.parse(data.as_of_day)
  const hasForecastAfterAsOf = tracks.some(
    track => (track.source === 'station_forecast' || track.source === 'plot_grid_forecast')
      && track.points.some(point => Date.parse(point.day) > asOfMs),
  )
  const showNoForecastZone = Number.isFinite(asOfMs) && rightMs > asOfMs && !hasForecastAfterAsOf
  const noForecastX = showNoForecastZone ? Math.max(0, Math.min(1000, x(data.as_of_day))) : 1000
  const noForecastPct = noForecastX / 10

  const topReadout = mode === 'temp'
    ? `${maxTemp.toFixed(0)}℃`
    : mode === 'heat'
      ? `${maxHeat.toFixed(0)}${t('growth.heatUnit')}`
      : `${maxRain.toFixed(1)}${t('unit.precipitation')}`

  return (
    <section className={css.weather} aria-label={t('growth.weatherTracks')}>
      {!compact && (
        <div className={css.weatherBar}>
          <div className={css.weatherSourceGroup}>
            <span className={css.weatherStationTag}>
              {data.station_name ?? data.station_id ?? data.target_id} · {data.coverage_plot_ids.length}{t('growth.plotsUnit')}
            </span>
            <Tooltip label={sourceDetails} side="bottom">
              <span className={css.weatherInfoIcon} tabIndex={0} aria-label={sourceDetails}>
                <IconInfoOutlineRegular size={14} />
              </span>
            </Tooltip>
          </div>
          <div className={css.weatherModeGroup} role="group" aria-label={t('growth.weatherTracks')}>
            {(
              [
                ['temp', t('growth.weatherTemp')],
                ['rain', t('growth.weatherRain')],
                ['heat', t('growth.heat10')],
              ] as const
            ).map(([key, labelText]) => (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                className={mode === key ? `${css.weatherModeBtn} ${css.weatherModeBtnActive}` : css.weatherModeBtn}
                onClick={() => { setMode(key) }}
              >
                {labelText}
              </button>
            ))}
          </div>
        </div>
      )}

      {allPoints.length === 0 ? (
        <p className={css.notice}>{t('growth.weatherMissing')}</p>
      ) : (
        <div className={css.chartWrap}>
          <svg
            className={compact ? css.sparkline : css.chart}
            viewBox="0 0 1000 96"
            preserveAspectRatio="none"
            role="img"
            aria-label={mode === 'heat' ? t('growth.heat10') : t('growth.weatherTracks')}
            onMouseMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              if (rect.width) onHover?.(((event.clientX - rect.left) / rect.width) * 100)
            }}
            onMouseLeave={() => { onHover?.(null) }}
          >
            <line x1="0" x2="1000" y1="86" y2="86" className={css.axis} />
            {showNoForecastZone && 1000 - noForecastX >= 30 && (
              <rect x={noForecastX} y="0" width={1000 - noForecastX} height="86" className={css.noForecastZone} />
            )}
            {!compact && (
              <text x="4" y="14" className={css.axisText}>{topReadout}</text>
            )}

            {tracks.map((track) => {
              const isForecast = track.source === 'station_forecast' || track.source === 'plot_grid_forecast'
              const dash = isForecast ? '4 4' : undefined
              return (
                <g key={track.source} strokeDasharray={dash}>
                  {mode === 'temp' && (
                    <>
                      {track.points.map(point => (
                        point.precipitation !== null && point.precipitation > 0 ? (
                          <rect
                            key={`rain-${point.day}`}
                            x={x(point.day)}
                            y={86 - (point.precipitation / maxRain) * 24}
                            width={barWidth}
                            height={(point.precipitation / maxRain) * 24}
                            className={css.rainSubtle}
                          />
                        ) : null
                      ))}
                      {buildBandPolygons(track.points, x, yTemp).map((d, idx) => (
                        <path key={`band-${idx}`} d={d} className={css.tempBand} />
                      ))}
                      {buildLinePaths(track.points, point => point.tmin, x, yTemp).map((d, idx) => (
                        <path key={`tmin-${idx}`} d={d} className={css.tempMinLine} vectorEffect="non-scaling-stroke" />
                      ))}
                      {buildLinePaths(track.points, point => point.tmax, x, yTemp).map((d, idx) => (
                        <path key={`tmax-${idx}`} d={d} className={css.tempMaxLine} vectorEffect="non-scaling-stroke" />
                      ))}
                    </>
                  )}

                  {mode === 'rain' && track.points.map(point => (
                    point.precipitation !== null && point.precipitation > 0 ? (
                      <rect
                        key={`rain-main-${point.day}`}
                        x={x(point.day)}
                        y={yRain(point.precipitation)}
                        width={Math.max(2.5, barWidth)}
                        height={Math.max(1, 86 - yRain(point.precipitation))}
                        className={css.rainPrimary}
                      />
                    ) : null
                  ))}

                  {mode === 'heat' && (
                    <>
                      {buildAreaPaths(track.points, point => point.active_accumulated_temp_10c, x, yHeat, 86).map((d, idx) => (
                        <path key={`heat-area-${idx}`} d={d} className={css.tempBand} />
                      ))}
                      {buildLinePaths(track.points, point => point.active_accumulated_temp_10c, x, yHeat).map((d, idx) => (
                        <path key={`heat-line-${idx}`} d={d} className={css.tempMaxLine} vectorEffect="non-scaling-stroke" />
                      ))}
                    </>
                  )}

                  {!compact && track.points.map(point => (
                    <rect
                      key={`hit-${point.day}`}
                      x={x(point.day)}
                      y="0"
                      width={Math.max(4, barWidth)}
                      height="96"
                      fill="transparent"
                    >
                      <title>
                        {[
                          `${point.day} · ${weatherSourceName(track.source, t)}`,
                          point.tmax !== null || point.tmin !== null
                            ? `${point.tmin ?? '—'}℃ ~ ${point.tmax ?? '—'}℃`
                            : '',
                          point.precipitation !== null ? `${t('metric.precipitation')} ${point.precipitation}${t('unit.precipitation')}` : '',
                          point.active_accumulated_temp_10c !== null ? `${t('growth.heat10')} ${point.active_accumulated_temp_10c}${t('growth.heatUnit')}` : '',
                          point.missing_elements.length > 0
                            ? `${t('growth.missingElements')}：${point.missing_elements.map(el => weatherElementName(el, t)).join('、')}`
                            : '',
                        ].filter(Boolean).join('\n')}
                      </title>
                    </rect>
                  ))}
                </g>
              )
            })}

            {dayPct !== undefined && dayPct >= 0 && dayPct <= 100 && (
              <line x1={dayPct * 10} x2={dayPct * 10} y1="0" y2="96" className={css.dayMarker} />
            )}
            {hoverPct != null && (
              <line x1={hoverPct * 10} x2={hoverPct * 10} y1="0" y2="96" className={css.hoverMarker} />
            )}
          </svg>
          {!compact && showNoForecastZone && 100 - noForecastPct >= 14 && (
            <div className={css.noForecastOverlay} style={{ left: `${noForecastPct}%` }}>
              <span className={css.noForecastPill}>{t('growth.noFutureForecast')}</span>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
