/**
 * UI-action envelopes emitted by the weather_query tool. The browser's
 * agri-scene dispatcher owns execution and rejects non-whitelisted actions.
 *
 * @module @deepseek-ai/dsh-experimental-tool-weather/ui-protocol
 */
import type { JsonValue } from '@deepseek-ai/dsh-util-values'

/** Every action the browser dispatcher accepts from the weather tool. */
export type UiActionType =
  | 'scene.fly_to'
  | 'scene.highlight'
  | 'scene.render_stations'
  | 'panel.open'
  | 'chart.render'
  | 'table.render'

/** One tagged instruction for the browser. */
export interface UiAction {
  readonly type: UiActionType
  readonly payload: Readonly<Record<string, unknown>>
}

/**
 * Structured tool result traveling in `presentationMeta`. `message` is the
 * human summary; `ui_actions` drives the workspace; `datasets` carries payloads
 * keyed by `datasetRef`.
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
