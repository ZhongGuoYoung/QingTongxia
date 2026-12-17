/** Host Loader entry declaring layout defaults; the frame and service belong to the browser client. */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { LayoutConfig } from './types.ts'

export type { LayoutConfig, RightbarPosition } from './types.ts'

/** Validated layout configuration synced to the browser. */
export type Config = LayoutConfig

/** Layout defaults synced to the browser as volatile fields. */
export const Config = z.object({
  rightbarPosition: z.union(['right', 'center', 'main']).default('right').volatile(),
})

/**
 * Register the browser plugin without Host behavior; the Loader validates the
 * entry's Config, and the browser face receives its volatile fields.
 * @param _ctx - Host context; unused.
 * @param _config - validated Config; unused on the Host.
 */
export function apply(_ctx?: Context, _config?: Config): void {}
