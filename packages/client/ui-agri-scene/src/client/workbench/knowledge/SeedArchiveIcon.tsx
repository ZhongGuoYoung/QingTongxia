/** Sidebar icon for the seed-corn archive. */
import type { ReactNode } from 'react'
import { IconArchiveOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/** Render the archive navigation icon. */
export function SeedArchiveIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <IconArchiveOutlineRegular size={size} />
}
