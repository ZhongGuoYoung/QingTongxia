/** Session sidebar adapter for the shared agricultural map. */
import type { ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { AgriMap, type AgriMapServices } from './AgriMap.tsx'

/** Session-bound map services injected by the sidebar registration. */
export type ScenePanelInjected = AgriMapServices

type ScenePanelProps = PropsRuntime<'sidebar.right.pane.tab'> & InjectFace<ScenePanelInjected> & PropsLocale<'scene'>

/**
 * Render the session map with its weather chart dock.
 * @param props - Sidebar runtime, locale, and session-bound map services.
 * @returns The agricultural map for this session.
 */
export function ScenePanel(props: ScenePanelProps): ReactNode {
  return <AgriMap {...props} variant="sidebar" />
}
