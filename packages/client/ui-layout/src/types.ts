/** Shared layout configuration types exchanged between the Host Loader and the browser client. */
import type { Volatile } from '@deepseek-ai/cordis'

/**
 * Column placement for the secondary panel (`rightbar` slot).
 * - `'right'`: left sidebar | conversation (center) | side panel (right).
 * - `'center'`: left sidebar | side panel (middle) | conversation (right).
 * - `'main'`: left sidebar | business pages fill main area | conversation slides out from the right via floating button.
 */
export type RightbarPosition = 'right' | 'center' | 'main'

/** Validated layout plugin configuration synced to the browser. */
export interface LayoutConfig {
  /** Default column placement for the secondary panel when no browser-local override is saved. */
  rightbarPosition: Volatile<RightbarPosition>
}
