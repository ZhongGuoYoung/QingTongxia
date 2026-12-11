// @vitest-environment jsdom
/** Tests for configurable/switchable secondary panel placement ('right' vs 'center'). */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { allowAllAccess, bindSnapshotSelector, contextMenuHook, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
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
      useContextMenu={useContextMenu}
      useResource={useResource}
      {...allowAllAccess}
      t={key => key}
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
        {...allowAllAccess}
        t={makeTranslate(settingsZh)}
      />,
    )

    const trigger = getByRole('button', { name: settingsZh['rightbarPosition.right'] })
    fireEvent.click(trigger)
    fireEvent.click(getByRole('menuitem', { name: settingsZh['rightbarPosition.center'] }))

    expect(setRightbarPosition).toHaveBeenCalledWith('center')
    expect(getByRole('button', { name: settingsZh['rightbarPosition.center'] })).toBeTruthy()
  })
})
