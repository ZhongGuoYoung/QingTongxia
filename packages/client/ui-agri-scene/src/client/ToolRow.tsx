/**
 * Shared row for agricultural scene and weather calls. Reads the settled
 * result's `meta`, narrows it to the ui_actions envelope, and dispatches it
 * exactly once to the workspace dispatcher. The row never constructs Leaflet or
 * ECharts — it only renders a compact replay-stable summary.
 */
import { useEffect, useRef } from 'react'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import { isUiActionsMeta, type UiActionsMeta } from './ui-protocol.ts'
import css from './SceneToolRow.module.css'

/** Controller injected by the plugin's slot registration. */
export interface SceneToolRowInjected {
  dispatchUiMeta: (meta: UiActionsMeta, callId?: string) => void
}

type ToolRowProps = ToolCallViewProps
    & PropsLocale<'scene'>
    & InjectFace<SceneToolRowInjected>
    & { titleKey: 'row.title' | 'row.weatherTitle' }

/**
 * Render one tool call: state dot, localized title, and the model-facing
 * summary line. Dispatches settled ui_actions once.
 * @param props - toolview data, locale, title key, and dispatcher.
 * @returns the tool row.
 */
export function ToolRow({ block, callId, t, dispatchUiMeta, titleKey }: ToolRowProps) {
  const settled = 'kind' in block
  const meta = settled ? block.meta : undefined
  const actionsMeta = isUiActionsMeta(meta) ? meta : null
  const dispatchedCallId = useRef<string | null>(null)

  useEffect(() => {
    if (actionsMeta === null) return
    if (dispatchedCallId.current === callId) return
    dispatchedCallId.current = callId
    dispatchUiMeta(actionsMeta, callId)
  }, [actionsMeta, callId, dispatchUiMeta])

  const state = !settled ? 'ongoing' : (block as { isError?: boolean }).isError ? 'error' : 'done'

  return (
    <div className={css.row} data-state={state}>
      <span className={css.leading}>
        {state === 'ongoing' ? <StateDot state="ongoing" /> : state === 'error' ? <StateDot state="error" /> : <StateDot state="done" />}
      </span>
      <span className={css.title}>{t(titleKey)}</span>
      {actionsMeta !== null && actionsMeta.message !== '' ? (
        <>
          <span className={css.separator} aria-hidden />
          <span className={css.action}>{actionsMeta.message}</span>
        </>
      ) : null}
    </div>
  )
}
