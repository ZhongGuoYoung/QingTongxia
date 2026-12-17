// @vitest-environment jsdom
/** Tests for configurable/switchable secondary panel placement ('right' vs 'center'). */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { responsiveHooks, themeHooks, allowAllAccess, bindSnapshotSelector, contextMenuHook, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalStandardProps, RenderOpts } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { WorkspaceSnapshot } from '@deepseek-ai/dsh-api-workspace-controller/client'
import { AppFrame, type AppFrameProps } from '../src/client/AppFrame.tsx'
import { RIGHTBAR_POSITION_STORAGE_KEY, readRightbarPosition, writeRightbarPosition } from '../src/client/persistence.ts'
import { RightbarPositionRow } from '../src/client/RightbarPositionRow.tsx'
import { LayoutController, type PanelActions } from '../src/client/service.ts'
import { zh as settingsZh } from '../src/client/settings-locales.ts'
import { createLayoutStore } from '../src/client/stores.ts'
import type { RightbarPosition } from '../src/types.ts'

const useResource = (() => ({ status: 'none' as const, value: undefined, failure: undefined })) as GlobalStandardProps['useResource']
type AttentionSnapshot = Parameters<Parameters<AppFrameProps['useSessionStatus']>[0]>[0]
const noAttention: AttentionSnapshot = new Map()
const useSessionStatus: AppFrameProps['useSessionStatus'] = selector => selector(noAttention)

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

function mountFrame(windowWidth: number, initialPosition: RightbarPosition = 'right') {
  vi.stubGlobal('innerWidth', windowWidth)
  const instance = createLayoutStore(initialPosition).create()
  const renderSlot: AppFrameProps['renderSlot'] = (key, _owner, options?: RenderOpts) => (
    <div data-testid={`${key}-content`} data-entry-key={options?.entryKey} />
  )
  const useSessions: AppFrameProps['useSessions'] = sel => sel({ ids: [], byId: {}, phase: 'ready', projectionsBySession: {} })
  const useWorkspaces: AppFrameProps['useWorkspaces'] = sel => sel({
    ids: [], byId: {}, ready: true, defaultId: undefined,
  } as unknown as WorkspaceSnapshot)
  const usePanelInfo: AppFrameProps['usePanelInfo'] = sel => sel(instance.getSnapshot().panelInfo)
  const useFoldedLandscape = bindSnapshotSelector(createSnapshotStore(false))
  const useStore = bindSnapshotSelector(instance)
  const useContextMenu = contextMenuHook()
  const view = render(
    <AppFrame
      useStore={useStore}
      actions={instance.actions}
      renderSlot={renderSlot}
      useSessions={useSessions}
      useWorkspaces={useWorkspaces}
      useSessionStatus={useSessionStatus}
      useSessionRetainInfo={() => undefined}
      usePanelInfo={usePanelInfo}
      useFoldedLandscape={useFoldedLandscape}
      useSidebarOccupied={bindSnapshotSelector(createSnapshotStore(true))}
      useContextMenu={useContextMenu}
      useResource={useResource}
      {...responsiveHooks()} {...themeHooks()}
      {...allowAllAccess}
      t={key => key}
      aiDrawerLabels={() => ({ assistant: 'AI 助手', open: '打开 AI 助手', close: '关闭 AI 助手' })}
    />,
  )
  return { view, instance }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
    width: window.innerWidth, height: 800, top: 0, left: 0, right: window.innerWidth, bottom: 800, x: 0, y: 0,
    toJSON: () => ({}),
  }))
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => true)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('rightbarPosition persistence', () => {
  it('returns undefined when absent or invalid, and round-trips valid positions', () => {
    expect(readRightbarPosition()).toBeUndefined()
    localStorage.setItem(RIGHTBAR_POSITION_STORAGE_KEY, 'invalid')
    expect(readRightbarPosition()).toBeUndefined()
    writeRightbarPosition('center')
    expect(readRightbarPosition()).toBe('center')
    writeRightbarPosition('right')
    expect(readRightbarPosition()).toBe('right')
    writeRightbarPosition('main')
    expect(readRightbarPosition()).toBe('main')
  })

  it('tolerates localStorage exceptions', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readRightbarPosition()).toBeUndefined()
    expect(() => { writeRightbarPosition('center') }).not.toThrow()
  })
})

describe('LayoutController rightbarPosition', () => {
  it('sets and toggles position while invoking the persistence callback', () => {
    const positionStore = createSnapshotStore<RightbarPosition>('right')
    const persisted: RightbarPosition[] = []
    const panels: PanelActions = {
      selectPanel: vi.fn(),
      retainMainPanels: vi.fn(),
      setSidebar: vi.fn(),
      toggleSidebar: vi.fn(),
      setViewportWidth: vi.fn(),
      setRightbar: vi.fn(),
      openRightbar: vi.fn(),
      closeRightbar: vi.fn(),
      setRightbarPosition: vi.fn((pos) => { positionStore.set(pos) }),
    }
    const controller = new LayoutController(
      panels,
      () => true,
      createSnapshotStore({ activePanelId: null }),
      positionStore,
      (pos) => { persisted.push(pos) },
    )

    controller.toggleRightbarPosition()
    expect(positionStore.getSnapshot()).toBe('center')
    expect(persisted).toEqual(['center'])

    controller.toggleRightbarPosition()
    expect(positionStore.getSnapshot()).toBe('right')
    expect(persisted).toEqual(['center', 'right'])
  })
})

describe('AppFrame center-positioned secondary panel', () => {
  it('swaps grid tracks, handle coordinate, and drag direction when placed in center', () => {
    const { view, instance } = mountFrame(1400, 'center')
    act(() => { instance.actions.openRightbar(true, false) })

    const frame = view.container.firstElementChild as HTMLElement
    expect(frame.dataset.rightbarPosition).toBe('center')
    // 1400px viewport: sidebar 280px, rightbar default 45% = 630px, center protected min 400px.
    expect(frame.style.gridTemplateColumns).toBe('280px minmax(0px, 630px) minmax(400px, 1fr)')

    const handle = frame.querySelector('[data-side="rightbar"]') as HTMLElement
    expect(handle).not.toBeNull()
    // Right edge of the middle column = sidebar (280) + rightbar (630) = 910.
    expect(handle.style.left).toBe('910px')

    // Dragging right (+50px) widens the middle panel from 630px to 680px.
    act(() => {
      fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 910 })
      fireEvent.pointerUp(handle, { button: 0, pointerId: 1, clientX: 960 })
    })
    expect(instance.getSnapshot().layoutInfo.rightbar).toBe(680)

    // Switching back to 'right' restores the default track order and handle coordinate.
    act(() => { instance.actions.setRightbarPosition('right') })
    expect(frame.dataset.rightbarPosition).toBe('right')
    expect(frame.style.gridTemplateColumns).toBe('280px minmax(400px, 1fr) minmax(0px, 680px)')
    const rightHandle = frame.querySelector('[data-side="rightbar"]') as HTMLElement
    expect(rightHandle.style.left).toBe(`${1400 - 680}px`)
  })
})

describe('AppFrame business-first main mode and AI drawer', () => {
  it('gives business pages full main width and pushes them narrower when opening the right AI column', () => {
    const { view, instance } = mountFrame(1400, 'main')
    const frame = view.container.firstElementChild as HTMLElement

    expect(frame.dataset.rightbarPosition).toBe('main')
    expect(frame.style.gridTemplateColumns).toBe('280px minmax(0px, 1fr) 0px')
    expect(frame.querySelector('[data-side="rightbar"]')).toBeNull()
    expect(frame.dataset.aiDrawerOpen).toBeUndefined()

    // Floating AI button opens the right AI column and narrows the middle business column.
    const fab = frame.querySelector('[data-ai-drawer-fab]') as HTMLButtonElement
    expect(fab).not.toBeNull()
    act(() => { fireEvent.click(fab) })
    expect(frame.dataset.aiDrawerOpen).toBe('true')
    expect(frame.dataset.aiDrawerOverlay).toBeUndefined()
    // 1400 * 0.32 = 448px AI column on the right; business page fills remaining 1fr.
    expect(frame.style.gridTemplateColumns).toBe('280px minmax(0px, 1fr) 448px')
    expect(frame.querySelector('[data-ai-drawer-fab]')).toBeNull()

    // Dragging the divider left widens the AI column smoothly.
    const divider = frame.querySelector('[data-side="rightbar"]') as HTMLElement
    expect(divider).not.toBeNull()
    act(() => {
      fireEvent.pointerDown(divider, { button: 0, pointerId: 2, clientX: 1400 - 448 })
      fireEvent.pointerUp(divider, { button: 0, pointerId: 2, clientX: 1400 - 500 })
    })
    expect(frame.style.gridTemplateColumns).toBe('280px minmax(0px, 1fr) 500px')

    // Non-modal: no blocking backdrop, and the business workspace stays interactive (not inert).
    expect(frame.querySelector('[data-ai-drawer-backdrop]')).toBeNull()
    const rightbarCol = frame.querySelector('[data-rightbar-col]') as HTMLElement
    expect(rightbarCol.hasAttribute('inert')).toBe(false)

    // Escape outside the drawer leaves the drawer open; Escape inside the drawer closes it.
    act(() => { fireEvent.keyDown(document, { key: 'Escape' }) })
    expect(frame.dataset.aiDrawerOpen).toBe('true')

    const closeBtn = frame.querySelector('[data-ai-drawer-close]') as HTMLButtonElement
    closeBtn.focus()
    act(() => { fireEvent.keyDown(document, { key: 'Escape' }) })
    expect(frame.dataset.aiDrawerOpen).toBeUndefined()
    expect(frame.style.gridTemplateColumns).toBe('280px minmax(0px, 1fr) 0px')
    expect(frame.querySelector('[data-ai-drawer-fab]')).not.toBeNull()

    // Close button dismisses an open drawer.
    act(() => { instance.actions.openAiDrawer() })
    expect(frame.dataset.aiDrawerOpen).toBe('true')
    act(() => { fireEvent.click(frame.querySelector('[data-ai-drawer-close]') as HTMLButtonElement) })
    expect(frame.dataset.aiDrawerOpen).toBeUndefined()

    // Switching away from 'main' resets aiDrawerOpen.
    act(() => { instance.actions.openAiDrawer() })
    act(() => { instance.actions.setRightbarPosition('right') })
    expect(instance.getSnapshot().layoutInfo.aiDrawerOpen).toBe(false)
  })
})

describe('RightbarPositionRow', () => {
  it('renders current selection and forwards user selection', () => {
    const positionStore = createSnapshotStore<RightbarPosition>('right')
    const setRightbarPosition = vi.fn((pos: RightbarPosition) => { positionStore.set(pos) })
    const useRightbarPosition = bindSnapshotSelector(positionStore)
    const { getByRole } = render(
      <RightbarPositionRow
        useRightbarPosition={useRightbarPosition}
        setRightbarPosition={setRightbarPosition}
        useSessions={sel => sel({ ids: [], byId: {}, phase: 'ready', projectionsBySession: {} })}
        useWorkspaces={sel => sel({ ids: [], byId: {}, ready: true, defaultId: undefined } as unknown as WorkspaceSnapshot)}
        useSessionStatus={useSessionStatus}
        useSessionRetainInfo={() => undefined}
        usePanelInfo={sel => sel({ activePanelId: null })}
        useContextMenu={contextMenuHook()}
        useResource={useResource}
        {...responsiveHooks()} {...themeHooks()}
        {...allowAllAccess}
        t={makeTranslate(settingsZh)}
      />,
    )

    const trigger = getByRole('button', { name: settingsZh['rightbarPosition.right'] })
    fireEvent.click(trigger)
    fireEvent.click(getByRole('menuitem', { name: settingsZh['rightbarPosition.center'] }))

    expect(setRightbarPosition).toHaveBeenCalledWith('center')
    expect(getByRole('button', { name: settingsZh['rightbarPosition.center'] })).toBeTruthy()

    fireEvent.click(getByRole('button', { name: settingsZh['rightbarPosition.center'] }))
    fireEvent.click(getByRole('menuitem', { name: settingsZh['rightbarPosition.main'] }))
    expect(setRightbarPosition).toHaveBeenCalledWith('main')
    expect(getByRole('button', { name: settingsZh['rightbarPosition.main'] })).toBeTruthy()
  })

  it('allows dragging the global AI assistant button without opening the drawer, while clean clicks open it', () => {
    const { view, instance } = mountFrame(1440, 'main')
    const fab = view.container.querySelector('[data-ai-drawer-fab]') as HTMLButtonElement | null
    expect(fab).not.toBeNull()

    // Dragging >= 5px moves the button and suppresses the trailing click.
    fireEvent.pointerDown(fab!, { button: 0, pointerId: 1, clientX: 1200, clientY: 700 })
    fireEvent.pointerMove(fab!, { pointerId: 1, clientX: 600, clientY: 320 })
    fireEvent.pointerUp(fab!, { pointerId: 1, clientX: 600, clientY: 320 })
    fireEvent.click(fab!)

    expect(instance.getSnapshot().layoutInfo.aiDrawerOpen).toBe(false)
    expect(fab!.style.left).not.toBe('')
    expect(fab!.style.top).not.toBe('')
    expect(localStorage.getItem('dsh.layout.aiFabPos.v1')).not.toBeNull()

    // A clean click opens the AI drawer directly.
    fireEvent.click(fab!)
    expect(instance.getSnapshot().layoutInfo.aiDrawerOpen).toBe(true)
  })
})
