/** Standalone seed-corn archive page in the main panel. */
import type { ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { GovernanceTabsActions } from './governance-types.ts'
import { SeedArchiveTab } from './SeedArchiveTab.tsx'
import css from '../AgriWorkbenchPage.module.css'

/** Archive data and navigation supplied by the plugin registration. */
export interface SeedArchiveInjected extends GovernanceTabsActions {
  openPlotRisk(plotId: string): void
}

/** Props of the standalone archive page. */
export type SeedArchivePageProps = PropsRuntime<'main'> & PropsLocale<'scene'> & InjectFace<SeedArchiveInjected>

/** Render the archive as a primary business page. */
export function SeedArchivePage({ t, openPlotRisk, ...actions }: SeedArchivePageProps): ReactNode {
  return <div className={css.page}>
    <header className={css.pageHead} data-window-drag=""><div className={css.headingBlock}>
      <h1 className={css.pageTitle}>{t('archive.pageTitle')}</h1>
      <p className={css.pageSubtitle}>{t('archive.pageSubtitle')}</p>
    </div></header>
    <SeedArchiveTab t={t} openPlotRisk={openPlotRisk} {...actions} />
  </div>
}
