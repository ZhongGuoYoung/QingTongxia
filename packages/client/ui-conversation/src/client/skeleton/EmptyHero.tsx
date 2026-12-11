// The composer remains in ConversationRoot so switching out of the blank-draft
// phase does not remount its textarea.

import { useState } from 'react'
import type { ReactNode, Ref } from 'react'
import {
  FISH_LOGO_PATH, FISH_LOGO_VIEWBOX, IconChevronDownOutlineRegular, IconFolderCloseRegular, IconFolderOpenRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import { workspaceTitleOf } from '@deepseek-ai/dsh-util-workspace-path'
import type { ConversationContentProps } from '../contract/slots.ts'
import css from './HeroShell.module.css'

/** The owner's locale seat type, passed to hero chrome as a plain prop. */
type HeroTranslate = ConversationContentProps['t']

/**
 * Basename label for the workspace chip (the shared derivation);
 * separator-only paths echo the raw cwd.
 * @param cwd - workspace directory path (non-empty).
 * @returns chip label.
 */
export function workspaceLabel(cwd: string): string {
  const base = workspaceTitleOf(cwd)
  return base !== '' ? base : cwd
}

/**
 * The workspace chip (folder + label + chevron), always interactive: before
 * the first message the workspace stays switchable — picking another one
 * moves the New Session flow to that workspace's blank session. Without a
 * label the chip renders its placeholder state: closed folder + the
 * "Choose workspace" call to action.
 * @param props.label - chip label (see {@link workspaceLabel}); omitted → placeholder.
 * @param props.menuOpen - menu expansion echo.
 * @param props.onClick - menu toggle.
 * @returns the chip button element.
 */
export function WorkspaceChip({ buttonRef, label, menuOpen = false, onClick, t }: {
  buttonRef?: Ref<HTMLButtonElement>
  label?: string | undefined
  menuOpen?: boolean
  onClick?: () => void
  t: HeroTranslate
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={css.workspace}
      aria-label={t('hero.chooseWorkspace')}
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      onClick={onClick}
    >
      {label === undefined
        ? <IconFolderCloseRegular className={css.folder} size={16} />
        : <IconFolderOpenRegular className={css.folder} size={16} />}
      <span className={css.workspaceLabel}>{label ?? t('hero.chooseWorkspace')}</span>
      <IconChevronDownOutlineRegular className={css.chevron} size={12} />
    </button>
  )
}

/** Hero chrome props. The workspace row rides the InputBar accessory hole, not here. */
export interface HeroShellProps {
  /** The owner's locale seat, passed down as a plain prop. */
  t: HeroTranslate
  /** Authorized renderer for the hero brand-mark slot. */
  renderSlot: ConversationContentProps['renderSlot']
  /** Text shown instead of the default headline and preview badge. */
  headline?: string | undefined
  /** Overlay content after the stack (modals). */
  children?: ReactNode
}

/* Hover swim morph targets: the resting FISH_LOGO_PATH with weighted
   regional deformation baked in (generated programmatically — parse the
   path's absolute M/C/L/Z commands, displace points with smoothstep falloff
   weights, emit the same command structure so SMIL can interpolate `d`
   between them). Tail: rotation about (15.6, 5.2) with weight growing toward
   the tail tip (x>15, y<8.5) — UP -7°, DOWN +6°. Mouth/fin swoosh: a bend,
   not a rotation — vertical lift with weight-squared falloff from the body
   anchor (14.1, 15.0), so the near end stays seated and the mouth corner
   sweeps most, a smile lift (UP -0.7 units at the tip, DOWN +0.5). The eye
   subpaths carry zero weight and stay fixed. */
const HERO_SWIM_UP_PATH =
  'M10.244 0.692C8.056 0.922 6.983 3.146 7.359 6.727C7.683 9.81 9.159 12.369 11.666 14.218C13.733 11.889 14.645 9.078 14.321 5.995C13.944 2.415 12.432 0.462 10.244 0.692ZM8.542 2.681C8.49 2.184 8.846 1.7 9.343 1.648C9.84 1.596 10.28 1.952 10.332 2.449C10.384 2.946 10.028 3.43 9.531 3.482C9.034 3.534 8.594 3.178 8.542 2.681ZM10.631 2.462C10.579 1.965 10.935 1.481 11.432 1.429C11.929 1.377 12.369 1.733 12.421 2.23C12.473 2.727 12.117 3.211 11.62 3.263C11.123 3.315 10.683 2.959 10.631 2.462ZM8.186 5.153C8.134 4.656 8.49 4.172 8.987 4.12C9.484 4.068 9.924 4.424 9.976 4.921C10.028 5.418 9.672 5.902 9.175 5.954C8.678 6.006 8.238 5.65 8.186 5.153ZM9.777 4.986C9.725 4.489 10.081 4.005 10.578 3.953C11.075 3.901 11.515 4.257 11.567 4.754C11.619 5.251 11.263 5.735 10.766 5.787C10.269 5.839 9.829 5.483 9.777 4.986ZM11.368 4.819C11.316 4.322 11.672 3.838 12.169 3.786C12.666 3.734 13.106 4.09 13.158 4.587C13.21 5.084 12.854 5.568 12.357 5.62C11.86 5.672 11.42 5.316 11.368 4.819ZM8.426 7.441C8.374 6.944 8.73 6.46 9.227 6.408C9.724 6.356 10.164 6.712 10.216 7.209C10.268 7.706 9.912 8.19 9.415 8.242C8.918 8.294 8.478 7.938 8.426 7.441ZM10.017 7.274C9.965 6.777 10.321 6.293 10.818 6.241C11.315 6.189 11.755 6.545 11.807 7.042C11.859 7.539 11.503 8.023 11.006 8.075C10.509 8.127 10.069 7.771 10.017 7.274ZM11.608 7.107C11.556 6.61 11.912 6.126 12.409 6.074C12.906 6.022 13.346 6.378 13.398 6.875C13.45 7.372 13.094 7.856 12.597 7.908C12.1 7.96 11.66 7.604 11.608 7.107ZM2.467 7.213C6.063 7.941 9.062 10.643 11.583 17.358C7.236 16.206 3.936 12.531 2.467 7.213ZM19.175 5.467C18.854 11.031 16.357 15.316 12.345 17.358C13.403 10.207 15.773 6.94 19.175 5.467Z'
const HERO_SWIM_DOWN_PATH =
  'M13.756 0.692C11.568 0.462 10.056 2.415 9.679 5.995C9.355 9.078 10.267 11.889 12.334 14.218C14.841 12.369 16.317 9.81 16.641 6.727C17.017 3.146 15.944 0.922 13.756 0.692ZM10.458 2.681C10.406 3.178 10.846 3.534 11.343 3.482C11.84 3.43 12.196 2.946 12.144 2.449C12.092 1.952 11.652 1.596 11.155 1.648C10.658 1.7 10.306 2.184 10.458 2.681ZM12.369 2.462C12.317 2.959 12.757 3.315 13.254 3.263C13.751 3.211 14.107 2.727 14.055 2.23C14.003 1.733 13.563 1.377 13.066 1.429C12.569 1.481 12.213 1.965 12.369 2.462ZM10.842 4.819C10.79 5.316 11.23 5.672 11.727 5.62C12.224 5.568 12.58 5.084 12.528 4.587C12.476 4.09 12.036 3.734 11.539 3.786C11.042 3.838 10.686 4.322 10.842 4.819ZM12.433 4.986C12.381 5.483 12.821 5.839 13.318 5.787C13.815 5.735 14.171 5.251 14.119 4.754C14.067 4.257 13.627 3.901 13.13 3.953C12.633 4.005 12.277 4.489 12.433 4.986ZM14.024 5.153C13.972 5.65 14.412 6.006 14.909 5.954C15.406 5.902 15.762 5.418 15.71 4.921C15.658 4.424 15.218 4.068 14.721 4.12C14.224 4.172 13.868 4.656 14.024 5.153ZM10.602 7.107C10.55 7.604 10.99 7.96 11.487 7.908C11.984 7.856 12.34 7.372 12.288 6.875C12.236 6.378 11.796 6.022 11.299 6.074C10.802 6.126 10.446 6.61 10.602 7.107ZM12.193 7.274C12.141 7.771 12.581 8.127 13.078 8.075C13.575 8.023 13.931 7.539 13.879 7.042C13.827 6.545 13.387 6.189 12.89 6.241C12.393 6.293 12.037 6.777 12.193 7.274ZM13.784 7.441C13.732 7.938 14.172 8.294 14.669 8.242C15.166 8.19 15.522 7.706 15.47 7.209C15.418 6.712 14.978 6.356 14.481 6.408C13.984 6.46 13.628 6.944 13.784 7.441ZM4.825 5.467C8.227 6.94 10.597 10.207 11.655 17.358C7.643 15.316 5.146 11.031 4.825 5.467ZM21.533 7.213C20.064 12.531 16.764 16.206 12.417 17.358C14.938 10.643 17.937 7.941 21.533 7.213Z'

/**
 * The hero fish (34px wide), static at rest. Hovering swims the whale in
 * place: a gentle head-up sway (CSS, on the hitbox hover) while the body
 * itself morphs — SMIL interpolates `d` through the tail-up and tail-down
 * targets on the same 1.6s period, so the tail wags and the fin flutters in
 * real curve deformation. Decorative — hidden from the accessibility tree;
 * reduced motion keeps the static filled logo on hover (sampled at
 * mouseenter; a mid-hover preference change takes effect on the next enter).
 * @param props.hovering - driven by the hitbox parent's pointer state.
 * @returns the fish svg element.
 */
function HeroFish({ hovering }: { hovering: boolean }) {
  return (
    <svg
      className={css.fish}
      width={34}
      height={(34 * FISH_LOGO_VIEWBOX.height) / FISH_LOGO_VIEWBOX.width}
      viewBox={`0 0 ${FISH_LOGO_VIEWBOX.width} ${FISH_LOGO_VIEWBOX.height}`}
      fill="none"
      aria-hidden="true"
    >
      <path d={FISH_LOGO_PATH} fill="currentColor">
        {hovering && (
          <animate
            attributeName="d"
            values={`${FISH_LOGO_PATH};${HERO_SWIM_UP_PATH};${FISH_LOGO_PATH};${HERO_SWIM_DOWN_PATH};${FISH_LOGO_PATH}`}
            keyTimes="0;0.35;0.55;0.75;1"
            calcMode="spline"
            keySplines="0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1"
            dur="1.6s"
            repeatCount="indefinite"
          />
        )}
      </path>
    </svg>
  )
}

/**
 * Render the hero chrome (headline only; no composer, no workspace row).
 * @param props - see {@link HeroShellProps}.
 * @returns the centered hero element tree.
 */
export function HeroShell({ t, renderSlot, headline, children }: HeroShellProps) {
  const [hovering, setHovering] = useState(false)
  return (
    <div className={css.root}>
      <div className={css.stack}>
        <div className={css.headline}>
          {/* figma 34:10412: fish 34×25 leading the headline, gap 10. */}
          <span
            className={css.fishHitbox}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch'
                && window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
                setHovering(true)
              }
            }}
            onPointerLeave={() => { setHovering(false) }}
          >
            {renderSlot('conversation.hero.brand.mark', { size: 34 }, {
              fallback: <HeroFish hovering={hovering} />,
            })}
          </span>
          <span className={css.titleGroup}>
            {/* Own element: keeps the headline text addressable apart from the badge. */}
            <span>{headline ?? t('hero.headline')}</span>
            {headline === undefined && <span className={css.previewBadge}>{t('hero.preview')}</span>}
          </span>
        </div>
        <div className={css.body}>
          {/* The composer remains mounted outside this component. */}
        </div>
      </div>
      {children}
    </div>
  )
}
