/** Sidebar entry icon for the standalone agricultural weather & risk workbench. */
import type { ReactNode } from 'react'
import { IconDataOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/**
 * Render the standalone dashboard glyph at the size requested by the left sidebar.
 * @param props - Sidebar panel-list icon runtime props.
 * @returns The icon element.
 */
export function AgriWorkbenchIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconDataOutlineRegular size={size} />
}
