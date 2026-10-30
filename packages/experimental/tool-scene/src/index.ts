/**
 * Experimental model-facing tools for the Qingtongxia agri-scene demo.
 *
 * - `scene_control` drives the Cesium workspace: open the scene, render the
 *   weather-station layer, fly to / highlight a station, locate a GeoJSON
 *   parcel, clear the canvas, or render / toggle GeoJSON overlay layers.
 *
 * The tool layer never touches Cesium or the DOM: it only emits the whitelisted
 * {@link UiAction} payloads the browser dispatcher executes.
 *
 * @module @deepseek-ai/dsh-experimental-tool-scene
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import {
  findSnapshotStation,
  weatherSnapshotFor,
  type WeatherSnapshot,
} from '@deepseek-ai/dsh-experimental-weather-data'
import {
  action,
  meta,
  type UiAction,
  type UiActionsMeta,
} from './ui-protocol.ts'

export { action, meta } from './ui-protocol.ts'
import { GEOJSON_LAYERS, type GeoFeature, type GeoJsonLayer } from './geojson-data.ts'

/** Actions the scene_control tool accepts. */
export type SceneAction =
  | 'open_scene'
  | 'close_scene'
  | 'render_stations'
  | 'fly_to'
  | 'highlight'
  | 'highlight_abnormal'
  | 'clear'
  | 'render_geojson'
  | 'set_layer_visibility'

/** Cordis plugin name. */
export const name = 'tool-scene'

/** Services required by this plugin. */
export const inject = ['tools']

const SCENE_ACTIONS: readonly SceneAction[] = [
  'open_scene',
  'close_scene',
  'render_stations',
  'fly_to',
  'highlight',
  'highlight_abnormal',
  'clear',
  'render_geojson',
  'set_layer_visibility',
]

/** Center of the Qingtongxia demo area; used for the overview camera. */
const OVERVIEW = { longitude: 105.95, latitude: 37.92, height: 60_000 } as const

/** Normalize a station id list argument. */
function normalizeIds(ids: readonly unknown[] | undefined): string[] {
  if (!Array.isArray(ids)) return []
  return ids
    .filter((id): id is string => typeof id === 'string' && id.trim() !== '')
    .map(id => id.trim().toUpperCase())
}

/** Resolve the JSON tool value the framework hands back to render/meta. */
function asMeta(value: JsonValue): UiActionsMeta {
  return value as unknown as UiActionsMeta
}

/** Wrap a meta envelope in the framework's Promise<JsonValue> contract. */
function done(message: string, actions: readonly UiAction[], datasets?: Record<string, unknown>): Promise<JsonValue> {
  return Promise.resolve(meta(message, actions, datasets))
}

function snapshotNotice(snapshot: WeatherSnapshot): string {
  return `数据来源：模拟气象数据；规则版本：${snapshot.metadata.ruleVersion}`
}

/** Build the scene.render_stations action + catalog datasets from the mock set. */
function renderStationsPayload(snapshot: WeatherSnapshot): { readonly action: UiAction; readonly datasets: Record<string, unknown> } {
  const stations = snapshot.stations
  const datasets: Record<string, unknown> = { 'catalog:stations': stations }
  // Ship every station's 24h series with the catalog: a click on the map then
  // draws that station's curve straight from the browser, with no round trip
  // through the model. A later weather_query timeseries overwrites the same key.
  // Offline stations yield no rows, so they ship no key at all — the browser
  // then has nothing to draw for them rather than a fabricated curve.
  for (const station of stations) {
    const rows = snapshot.series[station.stationId]
    if (rows !== undefined) datasets[`weather:${station.stationId}:24h`] = rows
  }
  return {
    action: action('scene.render_stations', { objectType: 'station', stations }),
    datasets,
  }
}

/** Station ids that should stand out when the catalog is first rendered. */
function abnormalStationIds(snapshot: WeatherSnapshot): string[] {
  return [...new Set(snapshot.abnormal.map(flag => flag.stationId))]
}

/** Resolve a GeoJSON layer id argument, or null for empty/unknown ids. */
function resolveLayer(layer: string | undefined): GeoJsonLayer | null {
  const id = layer?.trim() ?? ''
  return GEOJSON_LAYERS[id] ?? null
}

/** Known GeoJSON layer ids, used in unknown-layer messages. */
const GEOJSON_LAYER_IDS: readonly string[] = Object.keys(GEOJSON_LAYERS)

type FlyTargetType = 'station' | 'parcel'

interface ParcelTarget {
  readonly name: string
  readonly longitude: number
  readonly latitude: number
  readonly layer: GeoJsonLayer
}

function normalizeFlyTargetType(value: unknown): FlyTargetType | undefined {
  return value === 'station' || value === 'parcel' ? value : undefined
}

function looksLikeStationId(target: string): boolean {
  return /^P\d+$/iu.test(target.trim())
}

function parcelNameMatches(name: string, target: string): boolean {
  const normalizedName = name.trim().toLocaleLowerCase()
  const normalizedTarget = target.trim().toLocaleLowerCase()
  if (normalizedName === normalizedTarget) return true
  return normalizedName.replace(/^地块/u, '') === normalizedTarget.replace(/^地块/u, '')
}

function polygonCenter(feature: GeoFeature): { readonly longitude: number; readonly latitude: number } | null {
  const ring = feature.geometry.coordinates[0]
  if (ring === undefined || ring.length === 0) return null
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const [longitude, latitude] of ring) {
    minLon = Math.min(minLon, longitude)
    maxLon = Math.max(maxLon, longitude)
    minLat = Math.min(minLat, latitude)
    maxLat = Math.max(maxLat, latitude)
  }
  if (!Number.isFinite(minLon) || !Number.isFinite(maxLon) || !Number.isFinite(minLat) || !Number.isFinite(maxLat)) return null
  return { longitude: (minLon + maxLon) / 2, latitude: (minLat + maxLat) / 2 }
}

function findParcel(target: string): ParcelTarget | null {
  const layer = resolveLayer('parcels')
  if (layer === null) return null
  for (const feature of layer.featureCollection.features) {
    if (!parcelNameMatches(feature.properties.name, target)) continue
    const center = polygonCenter(feature)
    if (center === null) return null
    return { name: feature.properties.name, layer, ...center }
  }
  return null
}

function parcelNames(): string[] {
  return resolveLayer('parcels')?.featureCollection.features.map(feature => feature.properties.name) ?? []
}

/** Register the demo tools. */
export function apply(ctx: Context): void {
  // ── scene_control ──────────────────────────────────────────────────────────
  ctx.tools.register(defineTool({
    name: 'scene_control',
    description: '控制浏览器中的三维农业场景，返回结构化的 ui_actions 指令。当用户要求打开/关闭三维场景、显示所有气象站、定位到某个站点、高亮站点、清空场景、叠加 GeoJSON 图层或控制图层显隐时调用。中文映射："打开三维场景"→open_scene，"显示所有气象站"→render_stations，"定位到P023"→fly_to 且 target 为 P023，"高亮异常站"→highlight_abnormal，"清空场景"→clear，"显示农田地块"→render_geojson 且 layer 为 parcels，"隐藏风险区域"→set_layer_visibility 且 layer 为 risk_zone、visible 为 false。图层 id：parcels（农田地块）、risk_zone（风险区域）。工具只下发指令，不直接操作 Cesium。',
    parameters: {
      action: {
        type: 'string',
        required: true,
        enum: [...SCENE_ACTIONS],
        description: '场景动作：open_scene / close_scene / render_stations / fly_to / highlight / highlight_abnormal / clear / render_geojson / set_layer_visibility。',
      },
      target: {
        type: 'string',
        description: 'fly_to 或 highlight 的单个目标。站点示例：P023；地块示例：地块A 或 A。',
      },
      targetType: {
        type: 'string',
        enum: ['station', 'parcel'],
        description: 'fly_to 目标类型。station 定位气象站；parcel 定位 GeoJSON 农田地块。省略时先按站点匹配，再按地块匹配。',
      },
      stationIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'highlight 动作要高亮的多个站点编号；fly_to 也可用它替代 target。',
      },
      layer: {
        type: 'string',
        description: 'GeoJSON 图层 id（render_geojson / set_layer_visibility 使用）：parcels（农田地块）、risk_zone（风险区域）。',
      },
      visible: {
        type: 'boolean',
        description: 'set_layer_visibility 是否显示该图层。',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: asMeta(value).message }],
      presentationMeta: (_args, value) => value,
    },
    execute(args, exec): Promise<JsonValue> {
      const snapshot = weatherSnapshotFor(exec)
      const stations = normalizeIds(args.stationIds)
      switch (args.action) {
        case 'open_scene': {
          const render = renderStationsPayload(snapshot)
          return done(
            `已打开三维场景并加载青铜峡市全部气象站，视角已调整到可同时看到所有站点。${snapshotNotice(snapshot)}。`,
            [render.action, action('scene.fly_to', { stationId: 'overview', ...OVERVIEW })],
            render.datasets,
          )
        }
        case 'render_stations': {
          const render = renderStationsPayload(snapshot)
          const abnormalIds = abnormalStationIds(snapshot)
          return done(
            `已加载 ${snapshot.stations.length} 个气象站，按当前模拟观测与演示规则着色。${snapshotNotice(snapshot)}。`,
            abnormalIds.length === 0
              ? [render.action, action('scene.fly_to', { stationId: 'overview', ...OVERVIEW })]
              : [
                render.action,
                action('scene.fly_to', { stationId: 'overview', ...OVERVIEW }),
                action('scene.highlight', { objectType: 'station', objectIds: abnormalIds }),
              ],
            render.datasets,
          )
        }
        case 'fly_to': {
          const target = args.target?.trim() ?? stations[0]
          if (target === undefined || target === '') {
            return done('fly_to 需要指定站点编号或地块名称（target 或 stationIds）。', [])
          }
          const targetType = normalizeFlyTargetType(args.targetType)
          if (targetType !== 'parcel') {
            const id = target.toUpperCase()
            const station = findSnapshotStation(snapshot, id)
            if (station !== null) {
              return done(
                `已定位到 ${station.stationName}（${station.latitude}°, ${station.longitude}°）。`,
                [
                  action('scene.fly_to', { stationId: station.stationId, longitude: station.longitude, latitude: station.latitude, height: 5000 }),
                  action('scene.highlight', { objectType: 'station', objectIds: [station.stationId] }),
                ],
              )
            }
            if (targetType === 'station') {
              return done(`未找到站点 ${id}，无法定位。可用站点：P023、P031、P045、P052、P067。`, [])
            }
            if (targetType === undefined && looksLikeStationId(target)) {
              return done(`未找到站点 ${id}，无法定位。可用站点：P023、P031、P045、P052、P067。`, [])
            }
          }
          const parcel = findParcel(target)
          if (parcel === null) {
            return done(`未找到地块 ${target}，无法定位。可用地块：${parcelNames().join('、')}。`, [])
          }
          const ref = `geojson:${parcel.layer.layerId}`
          return done(
            `已定位到 ${parcel.name}（${parcel.latitude}°, ${parcel.longitude}°）。`,
            [
              action('scene.render_geojson', { layerId: parcel.layer.layerId, datasetRef: ref, visible: true }),
              action('scene.fly_to', {
                targetType: 'parcel',
                layerId: parcel.layer.layerId,
                featureName: parcel.name,
                longitude: parcel.longitude,
                latitude: parcel.latitude,
                height: 5000,
              }),
            ],
            { [ref]: parcel.layer.featureCollection },
          )
        }
        case 'highlight': {
          const ids = stations.length > 0 ? stations : normalizeIds(args.target === undefined ? undefined : [args.target])
          if (ids.length === 0) {
            return done('highlight 需要指定要高亮的站点编号。', [])
          }
          return done(`已高亮 ${ids.join('、')}。`, [action('scene.highlight', { objectType: 'station', objectIds: ids })])
        }
        case 'highlight_abnormal': {
          const render = renderStationsPayload(snapshot)
          const ids = abnormalStationIds(snapshot)
          if (ids.length === 0) {
            return done('当前所有站点运行正常，无需高亮异常站点。', [render.action], render.datasets)
          }
          return done(
            `已高亮 ${ids.length} 个异常或离线气象站：${ids.join('、')}。${snapshotNotice(snapshot)}。`,
            [
              render.action,
              action('scene.fly_to', { stationId: 'overview', ...OVERVIEW }),
              action('scene.highlight', { objectType: 'station', objectIds: ids }),
            ],
            render.datasets,
          )
        }
        case 'clear':
          return done('已清空场景图层。', [action('scene.clear', {})])
        case 'render_geojson': {
          const layer = resolveLayer(args.layer)
          if (layer === null) {
            return done(`未知图层 ${args.layer ?? ''}。可用图层：${GEOJSON_LAYER_IDS.join('、')}。`, [])
          }
          const ref = `geojson:${layer.layerId}`
          return done(
            `已加载「${layer.name}」图层。`,
            [action('scene.render_geojson', { layerId: layer.layerId, datasetRef: ref, visible: true })],
            { [ref]: layer.featureCollection },
          )
        }
        case 'set_layer_visibility': {
          const layer = resolveLayer(args.layer)
          if (layer === null) {
            return done(`未知图层 ${args.layer ?? ''}。`, [])
          }
          const visible = args.visible !== false
          return done(
            `图层「${layer.name}」已${visible ? '显示' : '隐藏'}。`,
            [action('scene.set_layer_visibility', { layerId: layer.layerId, visible })],
          )
        }
        case 'close_scene':
          return done('已关闭三维场景。', [])
        default:
          return done('未知场景动作。', [])
      }
    },
    presentCall: args => ({
      card: 'generic',
      title: `Scene ${args.action}`,
      kind: 'other',
      rawInput: args.target ?? args.action,
    }),
  }))

}
