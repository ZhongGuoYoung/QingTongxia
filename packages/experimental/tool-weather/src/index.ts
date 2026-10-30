/**
 * Experimental model-facing weather_query tool for the Qingtongxia agri-scene
 * demo. It reads the shared mock weather snapshot, returns concise statistical
 * summaries, and emits UI actions that the browser workspace renders as map
 * focus, charts, and tables.
 *
 * @module @deepseek-ai/dsh-experimental-tool-weather
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type {} from '@deepseek-ai/dsh-session-projection'
import type { Session } from '@deepseek-ai/dsh-session'
import {
  findSnapshotStation,
  snapshotSeriesFor,
  summarize,
  weatherSnapshotFor,
  type AbnormalFlag,
  type MetricKey,
  type PeriodRiskFlag,
  type StationLatest,
  type WeatherSnapshot,
} from '@deepseek-ai/dsh-experimental-weather-data'
import {
  action,
  meta,
  type UiAction,
  type UiActionsMeta,
} from './ui-protocol.ts'

/** Cordis plugin name. */
export const name = 'tool-weather'

/** Services required by this plugin. */
export const inject = ['tools', 'sessionProjections']

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionStateMap {
    /** Last successful single-station weather_query call and unresolved weather calls. */
    weatherQueryContext: WeatherQueryContextProjection
  }
}

const METRIC_LABELS: Readonly<Record<MetricKey, string>> = {
  temperature: '气温',
  humidity: '相对湿度',
  windSpeed: '风速',
  precipitation: '降水量',
  soilMoisture: '土壤湿度',
}

const METRIC_KEYS: readonly MetricKey[] = ['temperature', 'humidity', 'windSpeed', 'precipitation', 'soilMoisture']

/** Log-derived weather context used to fill conservative follow-up queries. */
interface WeatherQueryContextProjection {
  readonly lastSingleStationId: string | null
  readonly pendingCalls: Record<string, { readonly stationId: string }>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseWeatherQueryContextState(value: unknown): WeatherQueryContextProjection {
  if (!isRecord(value)) throw new Error('weatherQueryContext state must be an object')
  const { lastSingleStationId, pendingCalls: pendingValue } = value
  if (lastSingleStationId !== null && typeof lastSingleStationId !== 'string') {
    throw new Error('weatherQueryContext lastSingleStationId must be a string or null')
  }
  if (!isRecord(pendingValue)) throw new Error('weatherQueryContext pendingCalls must be an object')
  const pendingCalls: Record<string, { readonly stationId: string }> = {}
  for (const [callId, pending] of Object.entries(pendingValue)) {
    if (!isRecord(pending) || typeof pending.stationId !== 'string') {
      throw new Error(`weatherQueryContext pending call ${JSON.stringify(callId)} must carry a stationId string`)
    }
    pendingCalls[callId] = { stationId: pending.stationId }
  }
  return { lastSingleStationId, pendingCalls }
}

const weatherQueryContextStateSchema = {
  parse: parseWeatherQueryContextState,
} as ProjectionDefinition<'weatherQueryContext', WeatherQueryContextProjection>['stateSchema']

/** Normalize a station id list argument. */
function normalizeIds(ids: readonly unknown[] | undefined): string[] {
  if (!Array.isArray(ids)) return []
  return ids
    .filter((id): id is string => typeof id === 'string' && id.trim() !== '')
    .map(id => id.trim().toUpperCase())
}

/** Normalize one optional station id argument. */
function normalizeStationId(id: unknown): string | undefined {
  if (typeof id !== 'string') return undefined
  const normalized = id.trim().toUpperCase()
  return normalized === '' ? undefined : normalized
}

/** Validate and normalize a metric list. */
function normalizeMetrics(metrics: readonly unknown[] | undefined, fallback: readonly MetricKey[]): MetricKey[] {
  if (!Array.isArray(metrics) || metrics.length === 0) return [...fallback]
  const picked = metrics.filter((metric): metric is MetricKey =>
    typeof metric === 'string' && (METRIC_KEYS as readonly string[]).includes(metric))
  return picked.length > 0 ? picked : [...fallback]
}

function metricUnit(metric: MetricKey): string {
  switch (metric) {
    case 'temperature':
      return '℃'
    case 'humidity':
    case 'soilMoisture':
      return '%'
    case 'windSpeed':
      return 'm/s'
    case 'precipitation':
      return 'mm'
  }
}

function latestMetricText(latest: StationLatest, metric: MetricKey): string {
  return `${METRIC_LABELS[metric]} ${latest[metric]}${metricUnit(metric)}`
}

function snapshotNotice(snapshot: WeatherSnapshot): string {
  return `数据来源：模拟气象数据；场景：${snapshot.metadata.scenarioId}；规则版本：${snapshot.metadata.ruleVersion}`
}

function periodRiskText(flag: PeriodRiskFlag): string {
  return `${flag.label}（${flag.value}${flag.unit} ${flag.operator} ${flag.threshold}${flag.unit}，发生时间 ${flag.time}）`
}

function abnormalText(flag: AbnormalFlag): string {
  if (flag.kind === 'offline') return `${flag.stationId} 设备离线（评估时间 ${flag.time}）`
  return `${flag.stationId} ${flag.label}（${flag.current}${flag.unit} ${flag.operator} ${flag.threshold}${flag.unit}，观测时间 ${flag.time}）`
}

/** Resolve the JSON tool value the framework hands back to render/meta. */
function asMeta(value: JsonValue): UiActionsMeta {
  return value as unknown as UiActionsMeta
}

/** Wrap a meta envelope in the framework's Promise<JsonValue> contract. */
function done(message: string, actions: readonly UiAction[], datasets?: Record<string, unknown>): Promise<JsonValue> {
  return Promise.resolve(meta(message, actions, datasets))
}

/** Build the station-rendering action and datasets from the shared snapshot. */
function renderStationsPayload(snapshot: WeatherSnapshot): { readonly action: UiAction; readonly datasets: Record<string, unknown> } {
  const stations = snapshot.stations
  const datasets: Record<string, unknown> = { 'catalog:stations': stations }
  for (const station of stations) {
    const rows = snapshot.series[station.stationId]
    if (rows !== undefined) datasets[`weather:${station.stationId}:24h`] = rows
  }
  return {
    action: action('scene.render_stations', { objectType: 'station', stations }),
    datasets,
  }
}

/** Optional one-line model conclusion that rides onto the chart as an annotation. */
function chartAnnotation(value: string | undefined): Record<string, string> {
  const text = value?.trim() ?? ''
  return text === '' ? {} : { annotation: text }
}

function parseObjectJson(value: string): Record<string, unknown> | undefined {
  try {
    const parsed = JSON.parse(value) as unknown
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : undefined
  } catch {
    // Invalid historical tool arguments cannot contribute follow-up context.
    return undefined
  }
}

function weatherStationIdFromArguments(argumentsJson: string): string | undefined {
  const parsed = parseObjectJson(argumentsJson)
  if (parsed === undefined) return undefined
  if (parsed.query !== 'latest' && parsed.query !== 'timeseries') return undefined
  return normalizeStationId(parsed.stationId)
}

const weatherQueryContextProjectionDefinition = {
  key: 'weatherQueryContext',
  stateVersion: 1,
  stateSchema: weatherQueryContextStateSchema,
  init: () => ({ lastSingleStationId: null, pendingCalls: {} }),
  apply: (state, event) => {
    switch (event.type) {
      case 'tool/call': {
        if (event.data.name !== 'weather_query') return state
        const stationId = weatherStationIdFromArguments(event.data.arguments)
        if (stationId === undefined) return state
        return {
          ...state,
          pendingCalls: {
            ...state.pendingCalls,
            [event.data.callId]: { stationId },
          },
        }
      }
      case 'tool/result': {
        const callId = event.data.message.source.callId
        const pending = state.pendingCalls[callId]
        if (pending === undefined) return state
        const pendingCalls = Object.fromEntries(Object.entries(state.pendingCalls).filter(([id]) => id !== callId))
        return {
          lastSingleStationId: event.data.message.isError ? state.lastSingleStationId : pending.stationId,
          pendingCalls,
        }
      }
      default:
        return state
    }
  },
} satisfies ProjectionDefinition<'weatherQueryContext', WeatherQueryContextProjection>

function weatherQueryContextFrom(
  ctx: Context,
  exec: { readonly agent?: { readonly session: Session } },
): WeatherQueryContextProjection | undefined {
  const session = exec.agent?.session
  if (session === undefined) return undefined
  const state = ctx.sessionProjections.stateOf(session, 'weatherQueryContext') as WeatherQueryContextProjection | undefined
  if (state === undefined) throw new Error('tool-weather requires the weatherQueryContext session projection')
  return state
}

function resolveTimeseriesStationId(
  ctx: Context,
  args: { readonly stationId?: string },
  exec: { readonly agent?: { readonly session: Session } },
): string | undefined {
  return normalizeStationId(args.stationId)
    ?? weatherQueryContextFrom(ctx, exec)?.lastSingleStationId
    ?? undefined
}

/** Register the weather_query tool. */
export function apply(ctx: Context): void {
  ctx.sessionProjections.register(weatherQueryContextProjectionDefinition)

  ctx.tools.register(defineTool({
    name: 'weather_query',
    description: '查询青铜峡市农业自动气象站数据，返回统计摘要并驱动右侧图表。query=latest 查单站最新观测（同时飞行定位并高亮该站）；query=timeseries 查单站过去24小时逐时数据（气温/降水/风速等）；query=compare 对比多个站点的同一指标；query=abnormal 查询当前异常（黄色/红色/离线）站点。完整时间序列通过 datasetRef 交给前端图表，模型只返回简短分析。做分析类回答时，把一句结论放进 annotation，它会显示在图表下方。',
    parameters: {
      query: {
        type: 'string',
        required: true,
        enum: ['latest', 'timeseries', 'compare', 'abnormal'],
        description: '查询类型。',
      },
      annotation: {
        type: 'string',
        description: '可选：一句话分析结论，显示在图表下方作为标注。latest / timeseries 有效。用户点「深入分析」时应传入。',
      },
      stationId: {
        type: 'string',
        description: 'latest / timeseries 的目标站点编号，如 P023；abnormal 可用它只查询一个站点。timeseries 缺省时复用同一 session 最近一次成功单站 weather_query 的站点。',
      },
      stationIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'compare 的对比站点列表。',
      },
      metrics: {
        type: 'array',
        items: { type: 'string' },
        description: 'latest / timeseries 要展示的指标子集：temperature/humidity/windSpeed/precipitation/soilMoisture。用户只问单项指标时应只传该指标；timeseries 缺省为 temperature 与 precipitation，latest 缺省为五项概览。',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: asMeta(value).message }],
      presentationMeta: (_args, value) => value,
    },
    execute(args, exec): Promise<JsonValue> {
      const snapshot = weatherSnapshotFor(exec)
      switch (args.query) {
        case 'latest': {
          const id = normalizeStationId(args.stationId)
          if (id === undefined) {
            return done('latest 查询需要指定 stationId。', [])
          }
          const station = findSnapshotStation(snapshot, id)
          if (station === null) {
            return done(`未找到站点 ${id}，无法查询最新观测。可用站点：P023、P031、P045、P052、P067。`, [])
          }
          if (station.status === 'offline') {
            const render = renderStationsPayload(snapshot)
            return done(
              `${station.stationName} 设备离线，暂无最新观测数据。已在地图上定位并高亮该站。${snapshotNotice(snapshot)}。`,
              [
                render.action,
                action('scene.fly_to', { stationId: station.stationId, longitude: station.longitude, latitude: station.latitude, height: 5000 }),
                action('scene.highlight', { objectType: 'station', objectIds: [station.stationId] }),
              ],
              render.datasets,
            )
          }
          const { latest } = station
          const metrics = normalizeMetrics(args.metrics, METRIC_KEYS)
          const message = `${station.stationName} 最新观测：${metrics.map(metric => latestMetricText(latest, metric)).join('，')}。观测时间：${station.observedAt}。${snapshotNotice(snapshot)}。`
          const render = renderStationsPayload(snapshot)
          return done(message, [
            render.action,
            action('scene.fly_to', { stationId: station.stationId, longitude: station.longitude, latitude: station.latitude, height: 5000 }),
            action('scene.highlight', { objectType: 'station', objectIds: [station.stationId] }),
            action('panel.open', { panel: 'weather_chart', position: 'bottom' }),
            action('chart.render', {
              chartType: 'weather_metric_cards',
              stationId: station.stationId,
              metrics,
              datasetRef: `latest:${station.stationId}`,
              ...chartAnnotation(args.annotation),
            }),
          ], { ...render.datasets, [`latest:${station.stationId}`]: station })
        }
        case 'timeseries': {
          const id = resolveTimeseriesStationId(ctx, args, exec)
          if (id === undefined) {
            return done('timeseries 查询需要指定 stationId。', [])
          }
          const station = findSnapshotStation(snapshot, id)
          if (station === null) {
            return done(`未找到站点 ${id}，无法查询逐时数据。可用站点：P023、P031、P045、P052、P067。`, [])
          }
          const rows = snapshotSeriesFor(snapshot, id)
          if (rows === null) {
            const render = renderStationsPayload(snapshot)
            return done(
              `${station.stationName} 设备离线，无过去24小时观测数据。已在地图上定位并高亮该站。${snapshotNotice(snapshot)}。`,
              [
                render.action,
                action('scene.fly_to', { stationId: station.stationId, longitude: station.longitude, latitude: station.latitude, height: 5000 }),
                action('scene.highlight', { objectType: 'station', objectIds: [station.stationId] }),
              ],
              render.datasets,
            )
          }
          const summary = summarize(rows)
          const metrics = normalizeMetrics(args.metrics, ['temperature', 'precipitation'])
          const metricNames = metrics.map(key => METRIC_LABELS[key]).join('、')
          const periodRisks = snapshot.periodRisks.filter(flag => flag.stationId === id)
          const riskText = periodRisks.length === 0
            ? '过去24小时未触发演示阈值。'
            : `过去24小时风险：${periodRisks.map(periodRiskText).join('；')}。`
          const message = `${id} 站过去24小时${metricNames}变化已绘制，观测时段 ${snapshot.metadata.observedFrom} 至 ${snapshot.metadata.observedTo}，时区 ${snapshot.metadata.timeZone}。最高气温 ${summary.maxTemperature}℃，最低 ${summary.minTemperature}℃，累计降水 ${summary.totalPrecipitation}mm，最大风速 ${summary.maxWindSpeed}m/s，最低土壤湿度 ${summary.minSoilMoisture}%。${riskText}${snapshotNotice(snapshot)}。`
          const render = renderStationsPayload(snapshot)
          const flyActions = [
            action('scene.fly_to', { stationId: station.stationId, longitude: station.longitude, latitude: station.latitude, height: 5000 }),
            action('scene.highlight', { objectType: 'station', objectIds: [station.stationId] }),
          ]
          return done(message, [
            render.action,
            ...flyActions,
            action('panel.open', { panel: 'weather_chart', position: 'bottom' }),
            action('chart.render', {
              chartType: 'weather_timeseries',
              stationId: id,
              metrics,
              datasetRef: `weather:${id}:24h`,
              ...chartAnnotation(args.annotation),
            }),
          ], { ...render.datasets, [`weather:${id}:24h`]: rows })
        }
        case 'compare': {
          const ids = normalizeIds(args.stationIds)
          if (ids.length < 2) {
            return done('compare 查询至少需要两个 stationIds。', [])
          }
          const found = snapshot.stations.filter(station => ids.includes(station.stationId))
          if (found.length === 0) {
            return done('所给站点编号均未找到，无法对比。', [])
          }
          const stations = found.filter(station => station.status !== 'offline')
          const offline = found.filter(station => station.status === 'offline').map(station => station.stationId)
          if (stations.length === 0) {
            return done(`所给站点均已离线（${offline.join('、')}），无最新观测数据可对比。`, [])
          }
          const metric = normalizeMetrics(args.metrics, ['temperature'])[0] ?? 'temperature'
          const lines = stations.map(station =>
            `${station.stationName} ${latestMetricText(station.latest, metric)}`)
          const skipped = offline.length === 0 ? '' : `（${offline.join('、')} 设备离线，未纳入对比）`
          return done(`多站${METRIC_LABELS[metric]}对比：${lines.join('；')}。${skipped}`, [
            action('panel.open', { panel: 'weather_chart', position: 'bottom' }),
            action('chart.render', {
              chartType: 'station_comparison',
              metrics: [metric],
              datasetRef: `compare:${metric}`,
            }),
          ], { [`compare:${metric}`]: stations })
        }
        case 'abnormal': {
          const id = normalizeStationId(args.stationId)
          if (id !== undefined && findSnapshotStation(snapshot, id) === null) {
            return done(`未找到站点 ${id}，无法查询异常。可用站点：P023、P031、P045、P052、P067。`, [])
          }
          const flags = id === undefined
            ? snapshot.abnormal
            : snapshot.abnormal.filter(flag => flag.stationId === id)
          const render = renderStationsPayload(snapshot)
          if (flags.length === 0) {
            const subject = id === undefined ? '所有站点' : `${id} 站`
            return done(`${subject}在 ${snapshot.observedAt} 的当前模拟观测未触发异常。${snapshotNotice(snapshot)}。`, [render.action], render.datasets)
          }
          const abnormalIds = [...new Set(flags.map(flag => flag.stationId))]
          const desc = flags.map(abnormalText).join('；')
          return done(`当前异常/离线站点共 ${abnormalIds.length} 个：${desc}。已在地图上高亮并在下方列出明细。${snapshotNotice(snapshot)}。`, [
            render.action,
            action('scene.highlight', { objectType: 'station', objectIds: abnormalIds }),
            action('panel.open', { panel: 'weather_chart', position: 'bottom' }),
            action('table.render', { chartType: 'abnormal_table', datasetRef: 'abnormal:flags' }),
          ], { ...render.datasets, 'abnormal:flags': flags })
        }
        default:
          return done('未知查询类型。', [])
      }
    },
    presentCall: args => ({
      card: 'generic',
      title: `Weather ${args.query}`,
      kind: 'other',
      rawInput: args.stationId ?? args.stationIds ?? args.query,
    }),
  }))
}
