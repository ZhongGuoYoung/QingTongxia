/** Full-width platform title bar rendered in AppFrame's `shell.header` slot. */
import type { ReactNode } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './ShellHeaderBar.module.css'

/** Props supplied by the slot runtime for the platform header bar. */
export type ShellHeaderBarProps = PropsLocale<'scene'>

/**
 * Render the single-row platform title bar across the top of the application frame.
 * @param props - Scene locale binding from the slot runtime.
 * @returns The rendered platform title banner.
 */
export function ShellHeaderBar({ t }: ShellHeaderBarProps): ReactNode {
  return (
    <header className={css.bar} aria-label={t('platform.title')}>
      <h1 className={css.title}>{t('platform.title')}</h1>
    </header>
  )
}
