/**
 * The scene type's chip title. Registered under
 * `sidebar.right.pane.tab.title`; without it the chip shows the bare label.
 */
import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './ScenePanel.module.css'

/**
 * The title as the chip and a floating panel's header show it.
 * @param props - the tab information hook.
 * @returns the tab's title text.
 */
export function SceneTitle({ useTabInfo }: PropsRuntime<'sidebar.right.pane.tab.title'>): ReactNode {
  const { tab } = useTabInfo()
  return (
    <span className={css.titleText}>{tab.title}</span>
  )
}
