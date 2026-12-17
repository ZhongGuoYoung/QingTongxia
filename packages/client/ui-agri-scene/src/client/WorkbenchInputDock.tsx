/**
 * Composer-top agricultural workbench dock (`conversation.input.dock`).
 *
 * Implements the "first-turn preselect -> lock on send -> explicit switch on
 * tab change" policy: browsing never mutates the Session log or sends tokens;
 * users see their active audience (`meteorology` / `agriculture` / `grower`)
 * and can explicitly attach or switch the bound business object via
 * non-destructive `addReferences()`.
 */

import type { ReactNode } from 'react'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { AgriAudience, AgriModuleId, AgriWorkbenchSnapshot } from '@deepseek-ai/dsh-agri-dashboard/client'
import {
  focusCandidateKey,
  focusToPinnedContext,
  isSameFocusTarget,
  type ActivePageFocus,
} from './workbench-bridge.ts'
import type { SceneKey } from './locales.ts'
import css from './WorkbenchInputDock.module.css'

/** Host callbacks and observables injected into {@link WorkbenchInputDock}. */
export interface WorkbenchInputDockInjected {
  readonly hooks: {
    readonly focus: HostObservable<ActivePageFocus | null>
    readonly workbench: HostObservable<AgriWorkbenchSnapshot>
    readonly dismissedCandidateKey: HostObservable<string | null>
  }
  readonly setAudience: (audience: AgriAudience) => Promise<void>
  readonly pinCurrentFocus: (focus: ActivePageFocus) => Promise<void>
  readonly clearPinnedContext: () => Promise<void>
  readonly dismissCandidate: (key: string | null) => void
  readonly attachFocusChip: (focus: ActivePageFocus, promptHint?: string) => void
  readonly openTarget: (module: AgriModuleId, targetId?: string, subKey?: string) => void
}

/** Full props of the `conversation.input.dock` registration. */
export type WorkbenchInputDockProps =
  & PropsRuntime<'conversation.input.dock'>
  & PropsLocale<'scene'>
  & InjectFace<WorkbenchInputDockInjected>

const AUDIENCES: readonly { readonly id: AgriAudience; readonly key: SceneKey }[] = [
  { id: 'meteorology', key: 'collab.audienceMeteorology' },
  { id: 'agriculture', key: 'collab.audienceAgriculture' },
  { id: 'grower', key: 'collab.audienceGrower' },
]

/**
 * Render the compact context-binding, audience-selector, and quick-action bar
 * above the conversation composer.
 * @param props - InputZone runtime props, locale helper, and workbench bridge hooks.
 * @returns Dock bar or null when neither focus nor durable workbench state is active.
 */
export function WorkbenchInputDock({
  t,
  useFocus,
  useWorkbench,
  useDismissedCandidateKey,
  setAudience,
  pinCurrentFocus,
  clearPinnedContext,
  dismissCandidate,
  attachFocusChip,
  openTarget,
}: WorkbenchInputDockProps): ReactNode {
  const focus = useFocus(value => value)
  const workbench = useWorkbench(value => value)
  const dismissedCandidateKey = useDismissedCandidateKey(value => value)

  const pinned = workbench.pinnedContext
  const focusTarget = focus?.target
  const candidateKey = focusCandidateKey(focus)

  const candidateFocus = pinned === null
    && focus !== null
    && focusTarget !== undefined
    && candidateKey !== dismissedCandidateKey
    ? { focus, target: focusTarget }
    : null
  const switchFocus = pinned !== null
    && focus !== null
    && focusTarget !== undefined
    && !isSameFocusTarget(pinned, focus)
    ? { focus, target: focusTarget }
    : null

  const activeModule: AgriModuleId | null = pinned?.module ?? focus?.module ?? null
  const quickChips: readonly { readonly labelKey: SceneKey; readonly promptKey: SceneKey }[] = activeModule === 'products'
    ? [
      { labelKey: 'collab.quickProductCheck', promptKey: 'collab.quickProductCheckPrompt' },
      { labelKey: 'collab.quickProductGrower', promptKey: 'collab.quickProductGrowerPrompt' },
      { labelKey: 'collab.quickProductDeriveAgri', promptKey: 'collab.quickProductDeriveAgriPrompt' },
    ]
    : activeModule === 'weather'
      ? [
        { labelKey: 'collab.quickWeatherExplain', promptKey: 'collab.quickWeatherExplainPrompt' },
        { labelKey: 'collab.quickWeatherDraft', promptKey: 'collab.quickWeatherDraftPrompt' },
      ]
      : activeModule === 'growth'
        ? [
          { labelKey: 'growth.quick', promptKey: 'growth.prompt' },
          { labelKey: 'growth.draft', promptKey: 'growth.draftPrompt' },
        ]
        : []

  return (
    <div className={css.dock} data-testid="agri-workbench-input-dock">
      <div className={css.topRow}>
        <div className={css.contextGroup}>
          {pinned !== null ? (
            <span className={`${css.pill} ${css.pillLocked}`} data-testid="agri-pinned-context-pill">
              <button
                type="button"
                className={css.pillBtn}
                onClick={() => { openTarget(pinned.module, pinned.targetId, pinned.subTargetKey) }}
              >
                <span className={css.pillLabel}>
                  {t('collab.pinnedContextLabel', { label: pinned.label })}
                </span>
              </button>
              <button
                type="button"
                className={css.pillBtn}
                aria-label={t('collab.unbindContext')}
                onClick={() => { void clearPinnedContext() }}
              >
                ×
              </button>
            </span>
          ) : candidateFocus !== null ? (
            <span className={`${css.pill} ${css.pillCandidate}`} data-testid="agri-candidate-context-pill">
              <span className={css.pillLabel}>
                {t('collab.candidateContextLabel', { label: candidateFocus.target.label })}
              </span>
              <button
                type="button"
                className={css.pillBtn}
                onClick={() => {
                  attachFocusChip(candidateFocus.focus)
                }}
              >
                {t('collab.attachCandidate')}
              </button>
              <button
                type="button"
                className={css.pillBtn}
                aria-label={t('collab.dismissCandidate')}
                onClick={() => { dismissCandidate(candidateKey) }}
              >
                ×
              </button>
            </span>
          ) : (
            <span className={css.pill}>
              <span className={css.pillLabel}>{t('collab.globalContextLabel')}</span>
            </span>
          )}

          {switchFocus !== null ? (
            <button
              type="button"
              className={css.switchBtn}
              data-testid="agri-switch-context-btn"
              onClick={() => {
                if (focusToPinnedContext(switchFocus.focus) !== null) {
                  void pinCurrentFocus(switchFocus.focus)
                  attachFocusChip(switchFocus.focus)
                }
              }}
            >
              {t('collab.switchToCurrentPage', { label: switchFocus.target.label })}
            </button>
          ) : null}
        </div>

        <div className={css.audienceGroup} role="group" aria-label={t('collab.audienceGroupLabel')}>
          {AUDIENCES.map(item => (
            <button
              key={item.id}
              type="button"
              className={css.audienceBtn}
              aria-pressed={workbench.audience === item.id}
              onClick={() => { void setAudience(item.id) }}
            >
              {t(item.key)}
            </button>
          ))}
        </div>
      </div>

      {quickChips.length > 0 && focus !== null && focus.target !== undefined ? (
        <div className={css.quickRow}>
          {quickChips.map(chip => (
            <button
              key={chip.labelKey}
              type="button"
              className={css.quickChip}
              onClick={() => {
                attachFocusChip(focus, t(chip.promptKey))
              }}
            >
              {t(chip.labelKey)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
