/**
 * The unified UI-action wire protocol both demo tools emit. The model chooses
 * an action and its parameters; the browser's whitelisted dispatcher turns
 * them into Leaflet / panel / chart work. No JavaScript, HTML, or ECharts config
 * crosses the wire — only these tagged payloads.
 *
 * @module @deepseek-ai/dsh-experimental-tool-agri-service/ui-protocol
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
  | 'scene.render_grid_overlay'
  | 'scene.render_risk_layer'
  | 'scene.set_timeline'
  | 'map_artifact.render'
  | 'panel.open'
  | 'panel.close'
  | 'panel.expand'
  | 'chart.render'
  | 'chart.clear'
  | 'table.render'
  | 'report.render'
  | 'workbench.navigate'
  | 'workbench.propose_patch'
  | 'resource.invalidate'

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

/**
 * Build one action without losing its discriminator.
 * @param type - Browser action discriminator.
 * @param payload - Action-specific fields.
 * @returns The tagged browser action.
 */
export function action(type: UiActionType, payload: Readonly<Record<string, unknown>>): UiAction {
  return { type, payload }
}

/**
 * Assemble presentation metadata for the tool result.
 * @param message - Human-readable result summary.
 * @param uiActions - Ordered browser actions.
 * @param datasets - Optional payloads referenced by the actions.
 * @returns A JSON-compatible presentation envelope.
 */
export function meta(message: string, uiActions: readonly UiAction[], datasets?: Readonly<Record<string, unknown>>): JsonValue {
  const envelope = datasets === undefined
    ? { type: 'ui_actions', message, ui_actions: uiActions }
    : { type: 'ui_actions', message, ui_actions: uiActions, datasets }
  return envelope as unknown as JsonValue
}
