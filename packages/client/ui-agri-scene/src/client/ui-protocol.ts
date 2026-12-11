/**
 * Browser-side mirror of the host ui-action wire protocol. The client never
 * generates configuration code — it narrows the persisted `meta` defensively
 * and only executes action types on the whitelist below. Anything outside the
 * list, or with a malformed payload, is dropped with a console warning.
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/ui-protocol
 */

/** Every action the dispatcher accepts. Mirrors the host enum. */
export const UI_ACTION_TYPES = [
  'scene.fly_to',
  'scene.highlight',
  'scene.render_stations',
  'scene.clear',
  'scene.render_geojson',
  'scene.set_layer_visibility',
  'scene.render_grid_overlay',
  'scene.render_risk_layer',
  'scene.set_timeline',
  'map_artifact.render',
  'panel.open',
  'panel.close',
  'panel.expand',
  'chart.render',
  'chart.clear',
  'table.render',
  'report.render',
  'workbench.navigate',
  'workbench.propose_patch',
  'resource.invalidate',
] as const

/** One whitelisted action type. */
export type UiActionType = (typeof UI_ACTION_TYPES)[number]

/** One tagged instruction payload. */
export interface UiAction {
  readonly type: UiActionType
  readonly payload: Readonly<Record<string, unknown>>
}

/** The structured tool result carried as `meta`. */
export interface UiActionsMeta {
  readonly type: 'ui_actions'
  readonly message: string
  readonly ui_actions: readonly UiAction[]
  readonly datasets?: Readonly<Record<string, unknown>>
}

/**
 * Narrow unknown meta to the ui_actions discriminator.
 * @param meta - Untrusted persisted tool metadata.
 * @returns Whether the discriminator and required fields are present.
 */
export function isUiActionsMeta(meta: unknown): meta is UiActionsMeta {
  if (typeof meta !== 'object' || meta === null) return false
  const candidate = meta as { type?: unknown; ui_actions?: unknown; message?: unknown }
  if (candidate.type !== 'ui_actions') return false
  if (!Array.isArray(candidate.ui_actions)) return false
  return typeof candidate.message === 'string'
}

const WHITELIST: ReadonlySet<string> = new Set<string>(UI_ACTION_TYPES)

/**
 * Keep only whitelisted actions with object payloads.
 * @param actions - Untrusted action list.
 * @returns Actions safe for the scene dispatcher.
 */
export function sanitizeActions(actions: readonly unknown[]): UiAction[] {
  const kept: UiAction[] = []
  for (const item of actions) {
    if (typeof item !== 'object' || item === null) continue
    const action = item as { type?: unknown; payload?: unknown }
    if (typeof action.type !== 'string' || !WHITELIST.has(action.type)) {
      console.warn(`[ui-agri-scene] dropping non-whitelisted action: ${String(action.type)}`)
      continue
    }
    if (typeof action.payload !== 'object' || action.payload === null || Array.isArray(action.payload)) {
      console.warn(`[ui-agri-scene] dropping ${action.type}: payload must be an object`)
      continue
    }
    kept.push({ type: action.type as UiActionType, payload: action.payload as Record<string, unknown> })
  }
  return kept
}
