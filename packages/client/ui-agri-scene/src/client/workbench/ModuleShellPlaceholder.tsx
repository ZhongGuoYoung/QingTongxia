/**
 * Shared placeholder shell for planned agricultural modules and sub-tabs,
 * plus sidebar icons for the newly added primary modules.
 */
import type { ReactNode } from 'react'
import {
  IconChecklistOutlineRegular,
  IconDatabaseOutlineRegular,
  IconGaugeOutlineRegular,
  IconWarningTriangleOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { SceneKey } from '../locales.ts'
import css from './AgriWorkbenchPage.module.css'

/** Props for {@link ModuleShellPlaceholder}. */
export interface ModuleShellPlaceholderProps {
  readonly t: TranslateNS<'scene'>
  readonly titleKey: SceneKey
  readonly subtitleKey: SceneKey
  readonly scopeKey: SceneKey
  readonly embedded?: boolean
}

/**
 * Render a clean module overview shell for planned primary modules or sub-tabs.
 * @param props - Locale helper, title/description keys, and embedded mode flag.
 * @returns The placeholder card or full page shell.
 */
export function ModuleShellPlaceholder({
  t,
  titleKey,
  subtitleKey,
  scopeKey,
  embedded = false,
}: ModuleShellPlaceholderProps): ReactNode {
  const card = (
    <section className={css.placeholderCard} aria-label={t(titleKey)}>
      <div className={css.titleRow}>
        <h2 className={css.sectionTitle}>{t(titleKey)}</h2>
        <span className={`${css.badge} ${css.badgeNeutral}`}>{t('module.placeholderBadge')}</span>
      </div>
      <p className={css.placeholderDesc}>{t(subtitleKey)}</p>
      <div className={css.placeholderScope}>
        <span className={css.placeholderScopeLabel}>{t('module.placeholderScopeLabel')}</span>
        <span className={css.placeholderScopeText}>{t(scopeKey)}</span>
      </div>
      <p className={css.placeholderHint}>{t('module.placeholderHint')}</p>
    </section>
  )

  if (embedded) return card

  return (
    <div className={css.page}>
      <header className={css.pageHead}>
        <div className={css.headingBlock}>
          <h1 className={css.pageTitle}>{t(titleKey)}</h1>
          <p className={css.pageSubtitle}>{t(subtitleKey)}</p>
        </div>
      </header>
      {card}
    </div>
  )
}

/** Props for center-pane placeholder module pages. */
export type ModulePlaceholderPageProps = Partial<PropsRuntime<'sidebar.right.pane.tab'>> & PropsLocale<'scene'>

/** Module 2 shell: growth stage monitoring. */
export function GrowthMonitorPage({ t }: ModulePlaceholderPageProps): ReactNode {
  return (
    <ModuleShellPlaceholder
      t={t}
      titleKey="module.growthMonitor.pageTitle"
      subtitleKey="module.growthMonitor.pageSubtitle"
      scopeKey="module.growthMonitor.scope"
    />
  )
}

/** Module 3 shell: disaster monitoring and assessment. */
export function DisasterAssessPage({ t }: ModulePlaceholderPageProps): ReactNode {
  return (
    <ModuleShellPlaceholder
      t={t}
      titleKey="module.disasterAssess.pageTitle"
      subtitleKey="module.disasterAssess.pageSubtitle"
      scopeKey="module.disasterAssess.scope"
    />
  )
}

/** Module 4 shell: farming operation guidance. */
export function FarmingGuidePage({ t }: ModulePlaceholderPageProps): ReactNode {
  return (
    <ModuleShellPlaceholder
      t={t}
      titleKey="module.farmingGuide.pageTitle"
      subtitleKey="module.farmingGuide.pageSubtitle"
      scopeKey="module.farmingGuide.scope"
    />
  )
}

/** Sidebar icon for module 2: growth stage monitoring. */
export function GrowthMonitorIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconGaugeOutlineRegular size={size} />
}

/** Sidebar icon for module 3: disaster monitoring and assessment. */
export function DisasterAssessIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconWarningTriangleOutlineRegular size={size} />
}

/** Sidebar icon for module 4: farming operation guidance. */
export function FarmingGuideIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconChecklistOutlineRegular size={size} />
}

/** Sidebar icon for module 6: business configuration. */
export function BusinessConfigIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconDatabaseOutlineRegular size={size} />
}
