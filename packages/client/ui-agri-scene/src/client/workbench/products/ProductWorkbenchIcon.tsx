/** Sidebar icon for the service product management module. */
import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/**
 * Render a crisp document-check icon at the size requested by the sidebar.
 * @param props - Sidebar panel-list icon runtime props.
 * @returns The icon element.
 */
export function ProductWorkbenchIcon({ size = 16 }: Partial<PropsRuntime<'sidebar.panellist'>>): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 2.5h6l3 3v8a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.5 8.5l1.6 1.6 3.4-3.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
