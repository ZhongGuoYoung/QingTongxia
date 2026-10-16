/**
 * Stage one of this package's registration: what the `scene` tab type IS.
 *
 * The type is a page that claims the `scene://panel` address. The toolview
 * opens it through `ctx.sidebarRight.openTab()`; the guide page offers it as
 * an entry box.
 */
import type { SidebarRightTabDefinition } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type {} from './locales.ts'

/** The tab kind this package owns. */
export const SCENE_KIND = 'scene'

/** This implementation's identity in the tab system, and the key its body registers under. */
export const SCENE_TAB_ID = '@deepseek-ai/dsh-client-ui-agri-scene'

/** Address the scene panel claims. */
export const SCENE_ADDRESS = 'scene://panel'

/**
 * The scene type's registry definition.
 * @param t - namespace-bound translate, read fresh on every label call.
 * @returns the definition to register.
 */
export function sceneTabDefinition(t: TranslateNS<'scene'>): SidebarRightTabDefinition {
  return {
    id: SCENE_TAB_ID,
    kind: SCENE_KIND,
    priority: 'extension',
    title: () => t('panel.title'),
    guide: [{
      id: 'default',
      order: 20,
      title: () => t('panel.title'),
      description: () => t('panel.guideDescription'),
    }],
  }
}
