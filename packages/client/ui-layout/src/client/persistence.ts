/** Browser-local persistence for the user's secondary panel placement override. */
import type { RightbarPosition } from '../types.ts'

/** Storage key for the saved secondary panel placement. */
export const RIGHTBAR_POSITION_STORAGE_KEY = 'dsh.layout.rightbar-position'

/**
 * Read a validated secondary panel placement from browser storage.
 * @returns the saved placement, or undefined when absent, inaccessible, or invalid.
 */
export function readRightbarPosition(): RightbarPosition | undefined {
  if (typeof localStorage === 'undefined') return undefined
  let raw: string | null
  try {
    raw = localStorage.getItem(RIGHTBAR_POSITION_STORAGE_KEY)
  } catch (_storageUnavailable) {
    // Private browsing or blocked storage falls back to the configured default.
    return undefined
  }
  return raw === 'right' || raw === 'center' || raw === 'main' ? raw : undefined
}

/**
 * Persist the user's secondary panel placement override to browser storage.
 * @param position - validated placement to store.
 */
export function writeRightbarPosition(position: RightbarPosition): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(RIGHTBAR_POSITION_STORAGE_KEY, position)
  } catch (_storageUnavailable) {
    // Best-effort persistence: in-memory layout state stays authoritative.
  }
}
