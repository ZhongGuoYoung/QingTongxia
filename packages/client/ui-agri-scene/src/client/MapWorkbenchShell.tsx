/**
 * Shared desktop-first spatial workbench layout shell.
 *
 * Renders a top command bar, primary stage, optional task-adaptive resizable
 * right inspector panel, and lightweight bottom timeline bar on desktop, while
 * falling back to {@link MapBottomSheet} on narrow/mobile viewports.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { IconCloseOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { MapBottomSheet, type MapBottomSheetProps } from './MapBottomSheet.tsx'
import css from './MapWorkbenchShell.module.css'

const MOBILE_BREAKPOINT_QUERY = '(max-width: 899px)'
const DEFAULT_INSPECTOR_WIDTH = 560
const MIN_INSPECTOR_WIDTH = 300
const MAX_INSPECTOR_WIDTH = 560
const MIN_PRIMARY_WIDTH = 360

/** Mobile sheet configuration used when the viewport falls below the desktop breakpoint. */
export interface WorkbenchMobileSheetConfig
  extends Pick<
    MapBottomSheetProps,
    | 'ariaLabel'
    | 'title'
    | 'collapsedBadge'
    | 'titleLeading'
    | 'titleMeta'
    | 'headerActions'
    | 'controls'
    | 'pullUpLabel'
    | 'expandLabel'
    | 'restoreLabel'
    | 'collapseLabel'
    | 'closeOnEscape'
  > {}

/** Props for {@link MapWorkbenchShell}. */
export interface MapWorkbenchShellProps {
  /** Optional root class merged onto the shell container. */
  readonly className?: string
  /** Top command bar containing view tabs, filters, and global tools. */
  readonly topBar?: ReactNode
  /** Main canvas area (map, full-width Gantt, flowering matrix, or dashboard). */
  readonly primary: ReactNode
  /** Right inspector body on desktop (and sheet body on mobile fallback). */
  readonly inspector?: ReactNode
  /** Whether the inspector panel is currently open on desktop (or sheet open on mobile). */
  readonly inspectorOpen: boolean
  /** Callback when the user opens or collapses the inspector panel. */
  readonly onInspectorOpenChange: (open: boolean) => void
  /** Hide the inspector completely (e.g. full-width town dashboard without a side pane). */
  readonly hideInspector?: boolean
  /** Accessible landmark label for the inspector panel. */
  readonly inspectorAriaLabel: string
  /** Inspector title shown in the right panel header. */
  readonly inspectorTitle: ReactNode
  /** Optional leading control before the inspector title (e.g. Back button). */
  readonly inspectorTitleLeading?: ReactNode
  /** Optional metadata badge placed next to the inspector title. */
  readonly inspectorTitleMeta?: ReactNode
  /** Optional header action controls rendered beside the collapse button. */
  readonly inspectorHeaderActions?: ReactNode
  /** Optional secondary controls row inside the inspector header (e.g. panel tabs). */
  readonly inspectorControls?: ReactNode
  /** Localized accessible label for collapsing the right inspector panel. */
  readonly collapseInspectorLabel: string
  /** Localized accessible label for the vertical resize handle. */
  readonly resizeInspectorLabel: string
  /** Controlled or initial desktop inspector width in CSS pixels. */
  readonly defaultInspectorWidth?: number
  readonly minInspectorWidth?: number
  readonly maxInspectorWidth?: number
  /** Close the inspector on Escape when open. Defaults to false for docked inspectors. */
  readonly closeInspectorOnEscape?: boolean
  /** Optional lightweight bottom timeline bar docked below the workspace body. */
  readonly bottomBar?: ReactNode
  /** Optional overlays (e.g. off-season prompt, notices, floating alerts). */
  readonly overlays?: ReactNode
  /** Optional mobile bottom-sheet configuration used below 900px viewport width. */
  readonly mobileSheet?: WorkbenchMobileSheetConfig
}

function readNarrowViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches
}

/**
 * Render the responsive spatial workbench shell with a resizable desktop inspector
 * and automatic mobile bottom-sheet fallback.
 * @param props - Top bar, primary stage, inspector slots, resize bounds, and mobile config.
 * @returns The assembled workbench layout.
 */
export function MapWorkbenchShell({
  className,
  topBar,
  primary,
  inspector,
  inspectorOpen,
  onInspectorOpenChange,
  hideInspector = false,
  inspectorAriaLabel,
  inspectorTitle,
  inspectorTitleLeading,
  inspectorTitleMeta,
  inspectorHeaderActions,
  inspectorControls,
  collapseInspectorLabel,
  resizeInspectorLabel,
  defaultInspectorWidth = DEFAULT_INSPECTOR_WIDTH,
  minInspectorWidth = MIN_INSPECTOR_WIDTH,
  maxInspectorWidth = MAX_INSPECTOR_WIDTH,
  closeInspectorOnEscape = false,
  bottomBar,
  overlays,
  mobileSheet,
}: MapWorkbenchShellProps): ReactNode {
  const [narrow, setNarrow] = useState<boolean>(readNarrowViewport)
  const [inspectorWidth, setInspectorWidth] = useState<number>(defaultInspectorWidth)
  const [mobileExpanded, setMobileExpanded] = useState<boolean>(false)
  const [dragging, setDragging] = useState<boolean>(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const dragStateRef = useRef<{ startX: number; startWidth: number } | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(MOBILE_BREAKPOINT_QUERY)
    setNarrow(media.matches)
    const onChange = (event: MediaQueryListEvent): void => { setNarrow(event.matches) }
    media.addEventListener('change', onChange)
    return () => { media.removeEventListener('change', onChange) }
  }, [])

  useEffect(() => {
    if (!inspectorOpen || !closeInspectorOnEscape || narrow || hideInspector) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onInspectorOpenChange(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown) }
  }, [closeInspectorOnEscape, hideInspector, inspectorOpen, narrow, onInspectorOpenChange])

  const clampWidth = useCallback((candidate: number): number => {
    const containerWidth = bodyRef.current?.clientWidth ?? 0
    const dynamicMax = containerWidth > MIN_PRIMARY_WIDTH + minInspectorWidth
      ? Math.min(maxInspectorWidth, containerWidth - MIN_PRIMARY_WIDTH)
      : maxInspectorWidth
    return Math.round(Math.min(Math.max(candidate, minInspectorWidth), Math.max(minInspectorWidth, dynamicMax)))
  }, [maxInspectorWidth, minInspectorWidth])

  const handleResizePointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    dragStateRef.current = { startX: event.clientX, startWidth: inspectorWidth }
    setDragging(true)
  }, [inspectorWidth])

  const handleResizePointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current
    if (state === null) return
    const delta = state.startX - event.clientX
    setInspectorWidth(clampWidth(state.startWidth + delta))
  }, [clampWidth])

  const handleResizePointerUp = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStateRef.current === null) return
    dragStateRef.current = null
    setDragging(false)
    if (typeof event.currentTarget.releasePointerCapture === 'function' && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }, [])

  const handleResizeKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setInspectorWidth(current => clampWidth(current + 24))
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      setInspectorWidth(current => clampWidth(current - 24))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setInspectorWidth(clampWidth(maxInspectorWidth))
    } else if (event.key === 'End') {
      event.preventDefault()
      setInspectorWidth(clampWidth(minInspectorWidth))
    }
  }, [clampWidth, maxInspectorWidth, minInspectorWidth])

  const openInspector = useCallback(() => { onInspectorOpenChange(true) }, [onInspectorOpenChange])
  const closeInspector = useCallback(() => { onInspectorOpenChange(false) }, [onInspectorOpenChange])
  const toggleMobileExpanded = useCallback(() => { setMobileExpanded(value => !value) }, [])

  const showDesktopInspector = !narrow && !hideInspector && inspectorOpen && inspector !== undefined && inspector !== null
  const showMobileSheet = narrow && !hideInspector && mobileSheet !== undefined && inspector !== undefined && inspector !== null
  const rootClass = className ? `${css.shell} ${className}` : css.shell

  return (
    <div className={rootClass}>
      {topBar !== undefined && topBar !== null && (
        <header className={css.topBar}>{topBar}</header>
      )}

      <div ref={bodyRef} className={css.workspaceBody}>
        <div className={css.primaryStage}>
          {primary}
          {showMobileSheet && (
            <div className={css.mobileSheetDock}>
              <MapBottomSheet
                open={inspectorOpen}
                expanded={mobileExpanded}
                onOpen={openInspector}
                onClose={closeInspector}
                onToggleExpand={toggleMobileExpanded}
                ariaLabel={mobileSheet.ariaLabel}
                title={mobileSheet.title}
                collapsedBadge={mobileSheet.collapsedBadge}
                titleLeading={mobileSheet.titleLeading}
                titleMeta={mobileSheet.titleMeta}
                headerActions={mobileSheet.headerActions}
                controls={mobileSheet.controls}
                pullUpLabel={mobileSheet.pullUpLabel}
                expandLabel={mobileSheet.expandLabel}
                restoreLabel={mobileSheet.restoreLabel}
                collapseLabel={mobileSheet.collapseLabel}
                {...(mobileSheet.closeOnEscape === undefined ? {} : { closeOnEscape: mobileSheet.closeOnEscape })}
              >
                {inspector}
              </MapBottomSheet>
            </div>
          )}
        </div>

        {showDesktopInspector && (
          <>
            <button
              type="button"
              role="separator"
              aria-orientation="vertical"
              aria-label={resizeInspectorLabel}
              aria-valuemin={minInspectorWidth}
              aria-valuemax={maxInspectorWidth}
              aria-valuenow={inspectorWidth}
              className={dragging ? `${css.resizeHandle} ${css.resizeHandleActive}` : css.resizeHandle}
              onPointerDown={handleResizePointerDown}
              onPointerMove={handleResizePointerMove}
              onPointerUp={handleResizePointerUp}
              onPointerCancel={handleResizePointerUp}
              onKeyDown={handleResizeKeyDown}
            />
            <aside
              className={css.inspectorPane}
              style={{ width: `${inspectorWidth}px` }}
              aria-label={inspectorAriaLabel}
            >
              <header className={css.inspectorHeader}>
                <div className={css.inspectorTitleRow}>
                  <div className={css.inspectorTitleBlock}>
                    {inspectorTitleLeading ?? null}
                    <h2 className={css.inspectorTitle}>{inspectorTitle}</h2>
                    {inspectorTitleMeta ?? null}
                  </div>
                  <div className={css.inspectorActions}>
                    {inspectorHeaderActions ?? null}
                    <button
                      type="button"
                      className={css.inspectorCloseBtn}
                      aria-label={collapseInspectorLabel}
                      onClick={closeInspector}
                    >
                      <IconCloseOutlineRegular size={12} />
                      <span>{collapseInspectorLabel}</span>
                    </button>
                  </div>
                </div>
                {inspectorControls !== undefined && inspectorControls !== null && (
                  <div className={css.inspectorControlsRow}>{inspectorControls}</div>
                )}
              </header>
              <div className={css.inspectorBody}>{inspector}</div>
            </aside>
          </>
        )}
      </div>

      {bottomBar !== undefined && bottomBar !== null && (
        <footer className={css.bottomBar}>{bottomBar}</footer>
      )}

      {overlays !== undefined && overlays !== null && (
        <div className={css.floatingOverlay}>{overlays}</div>
      )}
    </div>
  )
}
