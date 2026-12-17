/** Single-station climate queries, display and exports share the same daily series. */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getInstanceByDom, init, type EChartsOption } from 'echarts'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriClimateAvailability, AgriClimateQuery, AgriClimateResult, AgriStationSummary } from '@deepseek-ai/dsh-agri-dashboard/client'
import { buildChartTooltip, readChartTheme } from '../../weather/charts.tsx'
import { useEcharts } from '../../weather/use-echarts.ts'
import { buildCsv, triggerCsvDownload } from './csv-export.ts'
import {
  calendarDayDiff,
  climateTotals,
  isValidClimateRange,
  localDay,
  metrics,
  resolveClimateRange,
} from './climate-periods.ts'
import css from './ClimateComparison.module.css'

type Metric = typeof metrics[number]
type Source = 'current' | 'previous' | 'normal'

/** Active visualization tab inside the climate comparison drawer body. */
export type ClimateViewTab = 'chart' | 'table'

/** Detail table grouping granularity for climate comparison rows. */
export type ClimateDetailGrouping = 'ten' | 'month' | 'daily'

/** Optional selected plot and growth-stage context attached to AI interpretation prompts. */
export interface ClimatePlotContext {
  readonly plotId: string
  readonly plotName: string
  readonly variety: string
  readonly stageName: string | null
}

/** Baseline display metadata synchronized from the latest climate query result. */
export interface ClimateBaselineMeta {
  readonly period: string | null
  readonly sourceKind: 'real' | 'mock' | null
}

/** Loading state for a station's daily archive; endpoint ranges do not certify interior completeness. */
export type ClimateAvailabilityState =
  | { readonly kind: 'pending' | 'failed' }
  | { readonly kind: 'ready'; readonly data: AgriClimateAvailability }

/**
 * Load daily archive dates independently of chart visibility and ignore superseded requests.
 * @param stationId - Selected station, or null while no comparison is selected.
 * @param fetcher - Daily archive reader; its absence is reported as unavailable.
 * @param refresh - Explicit reload revision.
 * @returns Current station's loading, failure or availability result.
 */
export function useClimateAvailability(
  stationId: string | null,
  fetcher: ((stationId: string) => Promise<AgriClimateAvailability>) | undefined,
  refresh: number,
): ClimateAvailabilityState {
  const request = useMemo(() => ({ stationId, refresh, fetcher }), [stationId, refresh, fetcher])
  const [response, setResponse] = useState<{ request: typeof request; data: AgriClimateAvailability | null } | null>(null)
  useEffect(() => {
    if (stationId === null || fetcher === undefined) return
    let active = true
    void fetcher(stationId).then(
      (data) => { if (active) setResponse({ request, data }) },
      () => { if (active) setResponse({ request, data: null }) },
    )
    return () => { active = false }
  }, [request, stationId, fetcher])
  if (fetcher === undefined || (response?.request === request && response.data === null)) return { kind: 'failed' }
  if (response?.request !== request || response.data === null) return { kind: 'pending' }
  return { kind: 'ready', data: response.data }
}

/**
 * @returns Per-workbench controls retained while the details drawer is closed.
 */
export function useClimateFilters() {
  const today = localDay()
  const year = Number(today.slice(0, 4))
  const [period, setPeriod] = useState('year')
  const [from, setFrom] = useState(today.slice(0, 4) + '-01-01')
  const [to, setTo] = useState(today)
  const [otherYear, setOtherYear] = useState(year - 1)
  const [normal, setNormal] = useState(true)
  const [previous, setPrevious] = useState(false)
  const [metric, setMetric] = useState<Metric>('heat')
  const [cumulative, setCumulative] = useState(true)
  const [detailGrouping, setDetailGrouping] = useState<ClimateDetailGrouping>('ten')
  const [activeView, setActiveView] = useState<ClimateViewTab>('chart')
  const [baselineMeta, setBaselineMeta] = useState<ClimateBaselineMeta>({ period: null, sourceKind: null })
  return {
    period, setPeriod,
    from, setFrom,
    to, setTo,
    otherYear, setOtherYear,
    normal, setNormal,
    previous, setPrevious,
    metric, setMetric,
    cumulative, setCumulative,
    detailGrouping, setDetailGrouping,
    activeView, setActiveView,
    baselineMeta, setBaselineMeta,
  }
}

/** Shared state bundle returned by {@link useClimateFilters}. */
export type ClimateFiltersState = ReturnType<typeof useClimateFilters>

function resolveCompareYear(otherYear: number, endYear: number): number {
  return otherYear < endYear ? otherYear : Math.max(1901, endYear - 1)
}

function compareYearOptions(endYear: number): number[] {
  const out: number[] = []
  for (let i = 1; i <= 9; i++) {
    const candidate = endYear - i
    if (candidate >= 1901) out.push(candidate)
  }
  return out
}

/** Props for the compact climate filter row rendered inside the sheet header. */
export interface ClimateFilterControlsProps {
  readonly t: TranslateNS<'scene'>
  readonly filters: ClimateFiltersState
  readonly referenceDate: string
}

/**
 * Render the climate comparison period and baseline controls inside the drawer header.
 * @param props - Localized helper and shared climate filter state.
 * @returns Filter controls aligned with observation and forecast header controls.
 */
export function ClimateFilterControls({ t, filters, referenceDate }: ClimateFilterControlsProps): ReactNode {
  const today = localDay()
  const {
    period, setPeriod,
    from, setFrom,
    to, setTo,
    otherYear, setOtherYear,
    normal, setNormal,
    previous, setPrevious,
    baselineMeta,
  } = filters
  const { end } = resolveClimateRange(period, from, to, referenceDate)
  const parsedEndYear = Number(end.slice(0, 4))
  const endYear = Number.isFinite(parsedEndYear) && parsedEndYear >= 1902 ? parsedEndYear : Number(today.slice(0, 4))
  const effectiveOtherYear = resolveCompareYear(otherYear, endYear)
  const baselineLabel = baselineMeta.sourceKind === 'mock' ? t('climate.average') : t('climate.normal')
  const normalName = [baselineMeta.period, baselineLabel].filter(Boolean).join(' ')
  const years = compareYearOptions(endYear)

  return (
    <div className={css.headerControls}>
      <label className={css.headerField}>
        <span>{t('climate.period')}</span>
        <select value={period} onChange={(e) => { setPeriod(e.target.value) }}>
          <option value="recent">{t('climate.recent')}</option>
          <option value="month">{t('climate.month')}</option>
          <option value="season">{t('climate.season')}</option>
          <option value="year">{t('climate.year')}</option>
          <option value="custom">{t('workbench.windowCustom')}</option>
        </select>
      </label>
      {period === 'custom' && (
        <div className={css.headerField}>
          <input
            aria-label={t('workbench.customStart')}
            type="date"
            min="1902-01-01"
            max={today}
            value={from}
            onChange={(e) => { setFrom(e.target.value) }}
          />
          <input
            aria-label={t('workbench.customEnd')}
            type="date"
            min={from || '1902-01-01'}
            max={today}
            value={to}
            onChange={(e) => { setTo(e.target.value) }}
          />
        </div>
      )}
      <label className={css.headerCheck}>
        <input type="checkbox" checked={normal} disabled={!previous} onChange={(e) => { setNormal(e.target.checked) }} />
        <span>{normalName}</span>
      </label>
      <label className={css.headerCheck}>
        <input type="checkbox" checked={previous} disabled={!normal} onChange={(e) => { setPrevious(e.target.checked) }} />
        <span>{t('climate.other')}</span>
      </label>
      <select
        aria-label={t('climate.other')}
        value={effectiveOtherYear}
        onChange={(e) => { setOtherYear(Number(e.target.value)); setPrevious(true) }}
      >
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  )
}

interface Props {
  fetchClimate: ((query: AgriClimateQuery) => Promise<AgriClimateResult>) | undefined
  refresh: number
  availability: ClimateAvailabilityState
  filters: ClimateFiltersState
  t: TranslateNS<'scene'>
  station: AgriStationSummary
  plotContext?: ClimatePlotContext | undefined
  sendPrompt: ((text: string) => Promise<void>) | undefined
  onCsvExporterChange?: ((exporter: (() => void) | null) => void) | undefined
}

function numberText(value: number): string {
  return String(Number(value.toFixed(2)))
}

function difference(value: number, reference: number, metric: Metric, unit: string): string {
  const delta = value - reference
  const percent = metric === 'rain' && reference > 0
  const result = percent ? delta / reference * 100 : delta
  const sign = Number(result.toFixed(2)) > 0 ? '+' : ''
  return sign + numberText(result) + (percent ? '%' : ' ' + unit)
}

const CLIMATE_SERIES_COLOR: Readonly<Record<Source, string>> = {
  current: '#00d4ff',
  normal: '#ffb830',
  previous: '#a78bfa',
}

const CLIMATE_MONO_FONT = "'SF Mono', 'JetBrains Mono', Consolas, Menlo, monospace"

function deltaToneClass(metric: Metric, delta: number): string {
  const rounded = Number(delta.toFixed(2))
  if (rounded === 0) return css.deltaNeutral ?? ''
  if (metric === 'hot' || metric === 'cold') {
    return rounded > 0 ? (css.deltaDanger ?? '') : (css.deltaGood ?? '')
  }
  if (metric === 'rain') {
    return rounded > 0 ? (css.deltaGood ?? '') : (css.deltaWarn ?? '')
  }
  return rounded > 0 ? (css.deltaWarn ?? '') : (css.deltaCool ?? '')
}

function sourceMetric(row: AgriClimateResult['days'][number], source: Source, metric: Metric): number {
  const bucket = row[source]
  return bucket ? bucket[metric] : 0
}

/**
 * @param props - Station identity, localized labels and optional conversation action.
 * @returns The comparison cards, trend chart or detail table, and actions.
 */
export function ClimateComparison({
  t,
  station,
  plotContext,
  sendPrompt,
  filters,
  fetchClimate,
  refresh,
  availability,
  onCsvExporterChange,
}: Props): ReactNode {
  const today = localDay()
  const {
    period,
    from,
    to,
    otherYear,
    normal,
    previous,
    metric, setMetric,
    cumulative, setCumulative,
    detailGrouping, setDetailGrouping,
    activeView, setActiveView,
    setBaselineMeta,
  } = filters
  const [exportFailed, setExportFailed] = useState(false)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const archive = availability.kind === 'ready' ? availability.data : null
  const anchor = archive?.end ?? ''
  const { start, end } = useMemo(() => resolveClimateRange(period, from, to, anchor), [period, from, to, anchor])
  const startYear = Number(start.slice(0, 4))
  const endYear = Number(end.slice(0, 4))
  const fallbackYear = Number.isFinite(endYear) && endYear >= 1902 ? endYear : Number(today.slice(0, 4))
  const effectiveOtherYear = resolveCompareYear(otherYear, fallbackYear)
  const [attempt, retry] = useState(0)
  const request = useMemo(() => {
    if (!isValidClimateRange(start, end, today)) return null
    const query: AgriClimateQuery = {
      stationId: station.stationId,
      start,
      end,
      normal,
      comparisonYear: previous ? effectiveOtherYear : null,
    }
    return { query, refresh, attempt }
  }, [station.stationId, start, end, normal, previous, effectiveOtherYear, today, refresh, attempt])
  const [response, setResponse] = useState<{ request: typeof request; result: AgriClimateResult | null } | null>(null)
  useEffect(() => {
    if (!request || !fetchClimate) return
    let active = true
    void fetchClimate(request.query).then(
      (result) => {
        if (!active) return
        setResponse({ request, result })
        setBaselineMeta({ period: result.baselinePeriod, sourceKind: result.sourceKind })
      },
      () => { if (active) setResponse({ request, result: null }) },
    )
    return () => { active = false }
  }, [request, fetchClimate, setBaselineMeta])
  const result = response?.request === request ? response.result : undefined
  const days = useMemo(() => result?.days ?? [], [result])
  const total = useMemo(() => climateTotals(days)[0], [days])
  const detail = useMemo(
    () => detailGrouping === 'daily' ? days : climateTotals(days, detailGrouping),
    [days, detailGrouping],
  )
  const labels = useMemo(() => ({
    heat: t('climate.heat'),
    rain: t('climate.rain'),
    hot: t('climate.hot'),
    cold: t('climate.cold'),
  }), [t])
  const units = useMemo(() => ({
    heat: t('climate.degree'),
    rain: 'mm',
    hot: t('climate.days'),
    cold: t('climate.days'),
  }), [t])
  const baselineLabel = result?.sourceKind === 'mock' ? t('climate.average') : t('climate.normal')
  const yearSpan = Number.isFinite(startYear) && Number.isFinite(endYear) ? endYear - startYear : 0
  const names = useMemo(() => ({
    current: yearSpan === 0 ? String(endYear) : `${startYear}–${endYear}`,
    normal: [result?.baselinePeriod, baselineLabel].filter(Boolean).join(' '),
    previous: yearSpan === 0 ? String(effectiveOtherYear) : `${effectiveOtherYear - yearSpan}–${effectiveOtherYear}`,
  }), [baselineLabel, effectiveOtherYear, endYear, result?.baselinePeriod, startYear, yearSpan])
  const sources = useMemo(() => {
    const out: Source[] = ['current']
    if (normal) out.push('normal')
    if (previous) out.push('previous')
    return out
  }, [normal, previous])
  const reference: Source = normal ? 'normal' : 'previous'
  const id = station.stationId
  const sourceKind = result?.sourceKind ?? archive?.sourceKind
  const sourceLabel = sourceKind === 'real' ? t('climate.real') : t('climate.mock')
  const baseline = result?.baselineStationId
    ? [t('climate.reference'), result.baselineStationId, result.baselinePeriod, result.baselineVersion].join(' ')
    : ''
  const title = [sourceLabel, station.stationName, id, start + ' – ' + end, baseline].filter(Boolean).join(' · ')
  const definition = t('climate.definitions')
  const precipitationDifference = t('climate.precipitationDifference')
  const coverage = useMemo(() => result === undefined || result === null ? [] : sources.map(source => t('climate.coverage', {
    name: names[source],
    valid: result.expectedDays - result.missingDates[source].length,
    total: result.expectedDays,
    percent: Math.round((result.expectedDays - result.missingDates[source].length) / result.expectedDays * 100),
  })), [names, result, sources, t])
  const file = [result?.sourceKind, id, start, end, metric, ...sources.slice(1).map(source => names[source])].join('-')
  const option: EChartsOption = useMemo(() => {
    const theme = readChartTheme()
    return {
      animationDuration: 260,
      grid: { top: 46, bottom: 28, left: 10, right: 20, containLabel: true },
      legend: {
        type: 'scroll',
        top: 0,
        left: 'center',
        itemWidth: 12,
        itemHeight: 7,
        itemGap: 18,
        textStyle: { color: theme.labelSecondary, fontSize: 12 },
      },
      tooltip: buildChartTooltip(theme),
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: days.map(row => row.date.slice(5)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: theme.axisLine } },
        axisLabel: {
          color: theme.labelSecondary,
          fontSize: 12,
          margin: 10,
          fontFamily: CLIMATE_MONO_FONT,
          hideOverlap: true,
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        name: units[metric],
        nameGap: 10,
        nameTextStyle: { color: theme.labelSecondary, fontSize: 12 },
        splitNumber: 4,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: {
          color: theme.labelSecondary,
          fontSize: 12,
          fontFamily: CLIMATE_MONO_FONT,
        },
        splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
      },
      series: sources.map((source) => {
        let sum = 0
        const color = CLIMATE_SERIES_COLOR[source]
        return {
          type: 'line' as const,
          name: names[source],
          smooth: 0.32,
          showSymbol: days.length <= 2,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: { color, borderColor: theme.pointBorder, borderWidth: 2 },
          lineStyle: {
            color,
            type: source === 'normal' ? 'dashed' as const : 'solid' as const,
            width: source === 'current' ? 2.6 : 2,
            ...(source === 'current' && theme.isDark
              ? { shadowBlur: 10, shadowOffsetY: 3, shadowColor: 'rgba(0, 212, 255, 0.30)' }
              : {}),
          },
          ...(source === 'current'
            ? {
                areaStyle: {
                  color: {
                    type: 'linear' as const,
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: theme.isDark ? 'rgba(0, 212, 255, 0.24)' : 'rgba(13, 91, 217, 0.16)' },
                      { offset: 0.7, color: theme.isDark ? 'rgba(0, 212, 255, 0.05)' : 'rgba(13, 91, 217, 0.03)' },
                      { offset: 1, color: 'rgba(0, 0, 0, 0)' },
                    ],
                  },
                },
              }
            : {}),
          data: days.map((day) => {
            const value = sourceMetric(day, source, metric)
            sum += value
            return Number(numberText(cumulative ? sum : value))
          }),
          emphasis: { focus: 'series', scale: true },
        }
      }),
    }
  }, [cumulative, days, metric, names, sources, units])
  const chart = useEcharts(total && activeView === 'chart' ? option : null)
  const diffTitle = t('climate.diff') + ' · ' + names[reference]
  const rows = useMemo(() => detail.map(row => [
    row.date,
    ...sources.map(key => numberText(sourceMetric(row, key, metric))),
    difference(row.current[metric], sourceMetric(row, reference, metric), metric, units[metric]),
  ]), [detail, metric, reference, sources, units])
  const headers = useMemo(() => [
    t('climate.period'),
    ...sources.map(key => names[key] + ' (' + units[metric] + ')'),
    diffTitle,
  ], [diffTitle, metric, names, sources, t, units])
  const exportCsv = useCallback((): void => {
    const suffix = detailGrouping === 'ten' ? '-period.csv' : detailGrouping === 'month' ? '-month.csv' : '-daily.csv'
    const exportedAt = new Date().toISOString()
    const context = [title, labels[metric], t('climate.detailExport'), coverage.join('; '), definition, precipitationDifference].join(' · ')
    const data = buildCsv([t('climate.exportContext'), t('climate.exportedAt'), ...headers], rows.map(row => [context, exportedAt, ...row]))
    triggerCsvDownload(file + suffix, data)
  }, [coverage, definition, detailGrouping, file, headers, labels, metric, precipitationDifference, rows, t, title])

  useEffect(() => {
    if (onCsvExporterChange === undefined) return
    onCsvExporterChange(total ? exportCsv : null)
    return () => { onCsvExporterChange(null) }
  }, [exportCsv, onCsvExporterChange, total])

  const exportChart = (): void => {
    const instance = chart.current && getInstanceByDom(chart.current)
    if (!instance) return
    const theme = readChartTheme()
    const link = document.createElement('a')
    link.download = file + (cumulative ? '-cumulative.png' : '-daily.png')
    const width = Math.max(640, instance.getWidth())
    let exported: ReturnType<typeof init> | null = null
    setExportFailed(false)
    try {
      exported = init(document.createElement('div'), undefined, { width, height: instance.getHeight() + 160 })
      exported.setOption({
        ...option,
        title: {
          text: `${station.stationName} (${id}) · ${start} – ${end}`,
          subtext: [sourceLabel, baseline, labels[metric], cumulative ? t('climate.total') : t('climate.daily'),
            t('climate.exportedAt') + ': ' + new Date().toISOString()].filter(Boolean).join(' · '),
          left: 16,
          top: 12,
          textStyle: { color: theme.labelSecondary, fontSize: 12, fontWeight: 500, width: width - 32, overflow: 'break' },
          subtextStyle: { color: theme.labelSecondary, fontSize: 11, width: width - 32, overflow: 'break' },
        },
        legend: { type: 'scroll', left: 'center', top: 108, textStyle: { color: theme.labelSecondary, fontSize: 12 } },
        grid: { top: 148, bottom: 28, left: 10, right: 20, containLabel: true },
        animation: false,
      })
      link.href = exported.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: theme.canvasBg })
      link.click()
    } catch (_exportError) {
      setExportFailed(true)
    } finally {
      exported?.dispose()
    }
  }
  const explain = async (): Promise<void> => {
    if (!sendPrompt || !total || sending) return
    setSending(true)
    setFailed(false)
    const lines = metrics.map(key => [
      labels[key], ...sources.map(source => names[source] + ' ' + numberText(sourceMetric(total, source, key)) + ' ' + units[key]),
      diffTitle + ' ' + difference(total.current[key], sourceMetric(total, reference, key), key, units[key]),
    ].join(' · '))
    const promptLead = result?.sourceKind === 'real'
      ? (plotContext === undefined ? t('climate.interpret') : t('climate.interpretPlot'))
      : t('climate.prompt')
    const plotLine = plotContext === undefined
      ? null
      : plotContext.stageName !== null && plotContext.stageName !== ''
        ? t('climate.plotContextWithStage', {
          plot: `${plotContext.plotName} (${plotContext.plotId})`,
          variety: plotContext.variety,
          stage: plotContext.stageName,
        })
        : t('climate.plotContext', {
          plot: `${plotContext.plotName} (${plotContext.plotId})`,
          variety: plotContext.variety,
        })
    try {
      await sendPrompt([promptLead, ...(plotLine === null ? [] : [plotLine]), title, definition, t('climate.skip'), ...lines].join('\n'))
    } catch (_sendFailed) {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className={css.panel}>
      {availability.kind === 'pending' && <div role="status">{t('climate.availabilityLoading')}</div>}
      {availability.kind === 'failed' && <div role="alert">{t('climate.availabilityFailed')}</div>}
      {archive !== null && archive.end === null && <div role="alert">{t('climate.noArchive')}</div>}
      {!request && (period === 'custom' || anchor !== '') && <div role="alert" className={css.alertBox}>{t('climate.bad')}</div>}
      {archive?.end && (
        <div className={css.metadata}>
          <div>{t('climate.archiveRange', { start: archive.start ?? '', end: archive.end })}</div>
          <div>{t('climate.presetAnchor')}</div>
          {calendarDayDiff(archive.end, today) > 1 ? <div role="status">{t('climate.archiveDelayed', { date: archive.end })}</div> : null}
        </div>
      )}
      {result && (
        <div className={css.metadata}>
          <div>{title}</div>
          {coverage.map(text => <div key={text}>{text}</div>)}
          <details>
            <summary>{t('climate.definitionTitle')}</summary>
            <div>{definition}</div>
            <div>{precipitationDifference}</div>
            <div>{t('climate.skip')}</div>
            <div>{t('climate.basisNote')}</div>
          </details>
          {result.sourceKind === 'mock' && <div>{t('climate.note')}</div>}
          {result.baselineStationId && result.baselineStationId !== id && <div>{t('climate.cross')}</div>}
          <div>{t('climate.trace', { id: result.traceId })}</div>
        </div>
      )}
      {request && fetchClimate && result === undefined && <div role="status" className={css.statusText}>{t('workbench.loading')}</div>}
      {request && (!fetchClimate || result === null) && (
        <div className={css.controls} role="alert">
          {t('climate.loadFailed')}
          {fetchClimate && <button type="button" onClick={() => { retry(n => n + 1) }}>{t('workbench.refresh')}</button>}
        </div>
      )}
      {result && !total && (
        <div role="alert" className={css.alertBox}>
          {t('climate.missing')} {t('climate.missingAdvice')}
          {sources.map((key) => {
            const missing = result.missingDates[key]
            if (!missing.length) return null
            return <details key={key}>
              <summary>{names[key]} · {result.expectedDays - missing.length}/{result.expectedDays} {t('climate.days')}</summary>
              {missing.join(', ')}
            </details>
          })}
        </div>
      )}
      {total && (
        <div className={css.workspace}>
          <div className={css.cardsCol}>
            <div className={css.cards}>
              {metrics.map(key => (
                <button
                  type="button"
                  key={key}
                  className={css.kpiCard}
                  aria-pressed={metric === key}
                  onClick={() => { setMetric(key) }}
                >
                  <span className={css.kpiLabel}>{labels[key]}</span>
                  <strong className={css.kpiValue}>
                    {numberText(total.current[key])}
                    <small className={css.kpiUnit}>{units[key]}</small>
                  </strong>
                  <div className={css.kpiComparisons}>
                    {sources.slice(1).map((source) => {
                      const refValue = sourceMetric(total, source, key)
                      const delta = total.current[key] - refValue
                      return (
                        <div key={source} className={css.kpiDeltaRow}>
                          <span className={`${css.deltaPill} ${deltaToneClass(key, delta)}`}>
                            {difference(total.current[key], refValue, key, units[key])}
                          </span>
                          <span className={css.kpiRefText}>
                            {source === 'normal' ? baselineLabel : names[source]} {numberText(refValue)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className={css.mainCol}>
            <div className={css.toolbar}>
              <div className={css.controls}>
                <div className={css.segmented}>
                  <button type="button" aria-pressed={activeView === 'chart'} onClick={() => { setActiveView('chart') }}>
                    {t('climate.viewChart')}
                  </button>
                  <button type="button" aria-pressed={activeView === 'table'} onClick={() => { setActiveView('table') }}>
                    {t('climate.viewTable')}
                  </button>
                </div>
                {activeView === 'chart' ? (
                  <div className={css.segmented}>
                    <button type="button" aria-pressed={cumulative} onClick={() => { setCumulative(true) }}>
                      {t('climate.total')}
                    </button>
                    <button type="button" aria-pressed={!cumulative} onClick={() => { setCumulative(false) }}>
                      {t('climate.daily')}
                    </button>
                  </div>
                ) : (
                  <div className={css.segmented}>
                    <button type="button" aria-pressed={detailGrouping === 'ten'} onClick={() => { setDetailGrouping('ten') }}>
                      {t('climate.ten')}
                    </button>
                    <button type="button" aria-pressed={detailGrouping === 'month'} onClick={() => { setDetailGrouping('month') }}>
                      {t('climate.monthly')}
                    </button>
                    <button type="button" aria-pressed={detailGrouping === 'daily'} onClick={() => { setDetailGrouping('daily') }}>
                      {t('climate.daily')}
                    </button>
                  </div>
                )}
              </div>

              <div className={css.controls}>
                {activeView === 'chart' ? (
                  <button type="button" onClick={exportChart}>{t('analysis.png')}</button>
                ) : null}
                {sendPrompt && (
                  <button
                    type="button"
                    className={css.aiButton}
                    disabled={sending}
                    onClick={() => { void explain() }}
                  >
                    {t('climate.ai')}
                  </button>
                )}
                {exportFailed && <span role="alert" className={css.errorInline}>{t('climate.exportFailed')}</span>}
                {failed && <span role="alert" className={css.errorInline}>{t('climate.failed')}</span>}
              </div>
            </div>

            <div className={css.chart} ref={chart} hidden={activeView !== 'chart'} />
            {activeView === 'table' && (
              <div className={css.scroll}>
                <table>
                  <thead><tr>{headers.map(header => <th key={header}>{header}</th>)}</tr></thead>
                  <tbody>{rows.map(row => <tr key={row[0]}>{row.map((value, i) => <td key={headers[i]}>{value}</td>)}</tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
