/** Shared frosted-glass pull-up bottom sheet docked inside the unified agricultural map. */
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import {
  IconChevronDownOutlineRegular,
  IconChevronUpOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './MapBottomSheet.module.css'

/** Props for {@link MapBottomSheet}. */
export interface MapBottomSheetProps {
  readonly open: boolean
  readonly expanded: boolean
  /** Visual geometry: centered floating card ('floating') or full-width edge-to-edge dock ('docked'). */
  readonly variant?: 'floating' | 'docked'
  readonly onOpen: () => void
  readonly onClose: () => void
  readonly onToggleExpand: () => void
  readonly ariaLabel: string
  readonly title: ReactNode
  /** Optional quick badge or reading shown beside the title in the collapsed handle bar. */
  readonly collapsedBadge?: ReactNode
  /** Optional leading control before the expanded title (e.g. a back button). */
  readonly titleLeading?: ReactNode
  /** Optional badges or buttons placed beside the expanded title. */
  readonly titleMeta?: ReactNode
  /** Optional extra controls placed beside the expand/collapse buttons. */
  readonly headerActions?: ReactNode
  /** Optional controls row rendered inside the header below the title row. */
  readonly controls?: ReactNode
  /** Localized action labels for the sheet handle and header buttons. */
  readonly pullUpLabel: string
  readonly expandLabel: string
  readonly restoreLabel: string
  readonly collapseLabel: string
  /** Close the sheet on Escape when open. Defaults to true. */
  readonly closeOnEscape?: boolean
  /** Scrollable body content shown while open. */
  readonly children: ReactNode
}

/**
 * Render the collapsible and expandable frosted-glass detail sheet overlaid on {@link AgriMap}.
 * @param props - Sheet visibility, header slots, localized button labels, and body content.
 * @returns The docked bottom sheet section.
 */
export function MapBottomSheet({
  open,
  expanded,
  variant = 'floating',
  onOpen,
  onClose,
  onToggleExpand,
  ariaLabel,
  title,
  collapsedBadge,
  titleLeading,
  titleMeta,
  headerActions,
  controls,
  pullUpLabel,
  expandLabel,
  restoreLabel,
  collapseLabel,
  closeOnEscape = true,
  children,
}: MapBottomSheetProps): ReactNode {
  useEffect(() => {
    if (!open || !closeOnEscape) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown) }
  }, [closeOnEscape, onClose, open])

  const isDocked = variant === 'docked'
  const baseClass = isDocked ? `${css.bottomSheet} ${css.bottomSheetDocked}` : css.bottomSheet
  const sheetClass = !open
    ? `${baseClass} ${css.bottomSheetCollapsed}`
    : expanded
      ? `${baseClass} ${css.bottomSheetOpen} ${css.bottomSheetTall}`
      : `${baseClass} ${css.bottomSheetOpen}`

  return (
    <section className={sheetClass} aria-label={ariaLabel}>
      {!open ? (
        <button
          type="button"
          className={css.sheetHandleBar}
          aria-expanded={false}
          onClick={onOpen}
        >
          <span className={css.sheetGrabber} aria-hidden="true" />
          <span className={css.sheetHandleSummary}>
            <span className={css.sheetHandleTitle}>
              <span>{title}</span>
              {collapsedBadge ?? null}
            </span>
            <span className={css.sheetHandleAction}>
              <IconChevronUpOutlineRegular size={13} />
              <span>{pullUpLabel}</span>
            </span>
          </span>
        </button>
      ) : (
        <>
          <header className={css.sheetHeader}>
            {isDocked ? null : (
              <div className={css.sheetGrabberRow}>
                <span className={css.sheetGrabber} aria-hidden="true" />
              </div>
            )}
            <div className={css.sheetTitleRow}>
              <div className={css.sheetTitleBlock}>
                {titleLeading ?? null}
                <h2 className={css.sheetTitle}>{title}</h2>
                {titleMeta ?? null}
              </div>
              <div className={css.sheetHeaderActions}>
                {headerActions ?? null}
                <button
                  type="button"
                  className={css.sheetIconBtn}
                  onClick={onToggleExpand}
                >
                  {expanded ? restoreLabel : expandLabel}
                </button>
                <button
                  type="button"
                  className={css.sheetIconBtn}
                  aria-label={collapseLabel}
                  onClick={onClose}
                >
                  <IconChevronDownOutlineRegular size={13} />
                  <span>{collapseLabel}</span>
                </button>
              </div>
            </div>
            {controls === undefined || controls === null ? null : (
              <div className={css.sheetControlsRow}>{controls}</div>
            )}
          </header>
          <div className={css.sheetBody}>{children}</div>
        </>
      )}
    </section>
  )
}
