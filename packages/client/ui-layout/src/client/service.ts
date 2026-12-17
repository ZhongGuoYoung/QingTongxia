/**
 * LayoutController: the cross-plugin panel-action face behind ctx.layout.
 * Panel geometry and main-panel selection live in the root layout store;
 * the current-session selection lives with the runtime sessions service, and
 * the per-session active view dissolved into ui-conversation's session store
 * (its only consumer). What remains here is the contract other plugins'
 * apply worlds reach for panel transitions (main-panel selection and sidebar toggle,
 * right-panel show/hide from ui-sidebar-right) — writes stay inside the
 * store's declared action set, shared with the root registration.
 */
import type { BoundActions, HostObservable } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { Branded } from '@deepseek-ai/dsh-brand'
import type { RightbarPosition } from '../types.ts'
import type { createLayoutStore } from './stores.ts'

export type { RightbarPosition } from '../types.ts'

/** Identity shared by a sidebar panel entry and its main-slot occupant. */
export type MainPanelId = Branded<'MainPanelId'>

/** Root-scoped navigation state exposed to panel-aware components. */
export interface PanelInfo {
  /** Selected global panel; null displays the current Conversation. */
  readonly activePanelId: MainPanelId | null
}

type FullPanelActions = BoundActions<ReturnType<typeof createLayoutStore>>

/** The layout store's bound action set (framework-baked, draft params peeled). */
export type PanelActions =
  Omit<FullPanelActions, 'openAiDrawer' | 'closeAiDrawer' | 'toggleAiDrawer'>
  & Partial<Pick<FullPanelActions, 'openAiDrawer' | 'closeAiDrawer' | 'toggleAiDrawer'>>

/** Panel navigation and geometry actions exposed through ctx.layout. */
export interface ILayout {
  /** Selected central panel from the same root store used by `usePanelInfo`. */
  readonly panelInfo: HostObservable<PanelInfo>
  /**
   * Select a global central panel without changing the current Session.
   * @param panelId - registered main key, or null to show the Conversation.
   * @throws if the selected main key is not registered; preserves the current selection.
   */
  selectPanel(panelId: MainPanelId | null): void
  /**
   * Start an asynchronous navigation, superseding any earlier pending navigation.
   * @returns a signal aborted by the next navigation or layout disposal; check it before committing UI state.
   */
  beginNavigation(): AbortSignal
  /** Toggle the sidebar panel (closed ⟷ contract default width). */
  toggleSidebar(): void
  /**
   * Report the right panel's presentation without changing its expanded state.
   * @param track - whether the normal panel width reserves a grid track,
   *   including beneath a fullscreen overlay.
   * @param fullscreen - whether the panel covers the frame and hides its outer
   *   resize handle; independent of the underlying grid track.
   */
  openRightbar(track: boolean, fullscreen: boolean): void
  /** Report the right panel as hidden: no track, no handle. */
  closeRightbar(): void
  /** Current column placement of the secondary panel ('right', 'center', or 'main'). */
  readonly rightbarPosition: HostObservable<RightbarPosition>
  /**
   * Place the secondary panel on the right, in the center, or as the full main workspace.
   * @param position - target column placement.
   */
  setRightbarPosition(position: RightbarPosition): void
  /** Switch the secondary panel between right and center placement. */
  toggleRightbarPosition(): void
  /** Whether the right slide-over AI conversation drawer is open in `'main'` mode. */
  readonly aiDrawerOpen?: HostObservable<boolean>
  /** Open the right slide-over AI conversation drawer (no-op outside `'main'` mode). */
  openAiDrawer?(): void
  /** Close the right slide-over AI conversation drawer. */
  closeAiDrawer?(): void
  /** Toggle the right slide-over AI conversation drawer. */
  toggleAiDrawer?(): void
}

const DEFAULT_RIGHTBAR_POSITION: HostObservable<RightbarPosition> = {
  getSnapshot: () => 'right',
  subscribe: () => () => {},
}

const DEFAULT_AI_DRAWER_OPEN: HostObservable<boolean> = {
  getSnapshot: () => false,
  subscribe: () => () => {},
}

/** Cross-plugin panel-action face (ctx.layout). */
export class LayoutController implements ILayout {
  private navigation = new AbortController()

  /**
   * @param panels - actions of the instance shared with the root entry.
   * @param hasMainPanel - checks the live main-slot registry for a panel id.
   * @param panelInfo - root store's shared central-panel selection source.
   * @param rightbarPosition - root store's secondary panel placement source.
   * @param onRightbarPositionChange - optional persistence hook invoked on user updates.
   * @param aiDrawerOpen - root store's right AI drawer visibility source.
   */
  constructor(
    private readonly panels: PanelActions,
    private readonly hasMainPanel: (id: MainPanelId) => boolean,
    readonly panelInfo: HostObservable<PanelInfo>,
    readonly rightbarPosition: HostObservable<RightbarPosition> = DEFAULT_RIGHTBAR_POSITION,
    private readonly onRightbarPositionChange?: (position: RightbarPosition) => void,
    readonly aiDrawerOpen: HostObservable<boolean> = DEFAULT_AI_DRAWER_OPEN,
  ) {}

  /** Select a global panel or return to the Conversation. */
  selectPanel(panelId: MainPanelId | null): void {
    if (panelId !== null && !this.hasMainPanel(panelId)) {
      throw new Error(`layout.selectPanel: main panel "${panelId}" is not registered`)
    }
    this.navigation.abort()
    this.panels.selectPanel(panelId)
  }

  /** @returns the new pending navigation's cancellation signal. */
  beginNavigation(): AbortSignal {
    this.navigation.abort()
    this.navigation = new AbortController()
    return this.navigation.signal
  }

  /** Invalidate pending navigations when the layout owner is unloaded. */
  dispose(): void {
    this.navigation.abort()
  }

  /** Toggle the sidebar panel (closed ⟷ contract default width). */
  toggleSidebar(): void {
    this.panels.toggleSidebar()
  }

  /** Report the right panel's track and fullscreen presentation. */
  openRightbar(track: boolean, fullscreen: boolean): void {
    this.panels.openRightbar(track, fullscreen)
  }

  /** Report the right panel as hidden: no track, no handle. */
  closeRightbar(): void {
    this.panels.closeRightbar()
  }

  /**
   * Place the secondary panel on the right or in the center.
   * @param position - target column placement.
   */
  setRightbarPosition(position: RightbarPosition): void {
    this.panels.setRightbarPosition(position)
    this.onRightbarPositionChange?.(position)
  }

  /** Switch the secondary panel between right and center placement. */
  toggleRightbarPosition(): void {
    this.setRightbarPosition(this.rightbarPosition.getSnapshot() === 'center' ? 'right' : 'center')
  }

  /** Open the right slide-over AI conversation drawer. */
  openAiDrawer(): void {
    this.panels.openAiDrawer?.()
  }

  /** Close the right slide-over AI conversation drawer. */
  closeAiDrawer(): void {
    this.panels.closeAiDrawer?.()
  }

  /** Toggle the right slide-over AI conversation drawer. */
  toggleAiDrawer(): void {
    this.panels.toggleAiDrawer?.()
  }
}
