/**
 * The unified UI-action wire protocol both demo tools emit. The model chooses
 * an action and its parameters; the browser's whitelisted dispatcher turns
 * them into Cesium / panel / chart work. No JavaScript, HTML, or ECharts config
 * crosses the wire — only these tagged payloads.
 *
 * @module @deepseek-ai/dsh-experimental-tool-scene/ui-protocol
 */
import type { JsonValue } from '@deepseek-ai/dsh-util-values'

/** Every action the browser dispatcher accepts. Anything else is rejected. */
export type UiActionType =
  | 'scene.fly_to'
  | 'scene.highlight'
  | 'scene.render_stations'
  | 'scene.clear'
  | 'scene.render_geojson'
  | 'scene.set_layer_visibility'
  | 'panel.open'
  | 'panel.close'
  | 'panel.expand'
  | 'chart.render'
  | 'chart.clear'
  | 'table.render'
  | 'report.render'

/** One tagged instruction for the browser. */
export interface UiAction {
  readonly type: UiActionType
  readonly payload: Readonly<Record<string, unknown>>
}

/**
 * Structured tool result traveling in `presentationMeta`. `message` is the
 * human/one-line summary; `ui_actions` drives the workspace; `datasets` carries
 * full payloads the model does not need (keyed by `datasetRef`).
 */
export interface UiActionsMeta {
  readonly type: 'ui_actions'
  readonly message: string
  readonly ui_actions: readonly UiAction[]
  readonly datasets?: Readonly<Record<string, unknown>>
}

/** Build one action without losing the tagged-union shape. */
export function action(type: UiActionType, payload: Readonly<Record<string, unknown>>): UiAction {
  return { type, payload }
}

/** Assemble a meta envelope. Casts through unknown to the tool-framework JsonValue contract. */
export function meta(message: string, uiActions: readonly UiAction[], datasets?: Readonly<Record<string, unknown>>): JsonValue {
  const envelope = datasets === undefined
    ? { type: 'ui_actions', message, ui_actions: uiActions }
    : { type: 'ui_actions', message, ui_actions: uiActions, datasets }
  return envelope as unknown as JsonValue
}
