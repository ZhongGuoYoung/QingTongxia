/** Sidebar entry icon for the standalone knowledge base management workbench. */
import type { ReactNode } from 'react'
import { IconDatabaseOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/**
 * Render the knowledge base navigation glyph at the size requested by the left sidebar.
 * @param props - Sidebar panel-list icon runtime props.
 * @returns The icon element.
 */
export function KnowledgeWorkbenchIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconDatabaseOutlineRegular size={size} />
}
