/** General Settings row for switching the secondary panel between right and center placement. */
import { useState } from 'react'
import { IconChevronDownOutlineRegular, Menu } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { RightbarPosition } from '../types.ts'
import type { LayoutSettingsKey } from './settings-locales.ts'
import css from './RightbarPositionRow.module.css'

/** Registration-side preference face for the secondary panel placement row. */
export interface RightbarPositionRowInjected {
  hooks: {
    /** Active secondary panel placement bound as useRightbarPosition. */
    rightbarPosition: HostObservable<RightbarPosition>
  }
  /** Persist and apply a new secondary panel placement. */
  setRightbarPosition: (position: RightbarPosition) => void
}

/** Full Settings-row props. */
export type RightbarPositionRowProps =
  PropsRuntime<'settings.general.item'>
  & PropsLocale<'settings.layout'>
  & InjectFace<RightbarPositionRowInjected>

const OPTIONS: readonly {
  id: RightbarPosition
  label: LayoutSettingsKey
}[] = [
  { id: 'right', label: 'rightbarPosition.right' },
  { id: 'center', label: 'rightbarPosition.center' },
  { id: 'main', label: 'rightbarPosition.main' },
]

/**
 * Render the secondary panel placement selector in General Settings.
 * @param props - composed Settings slot props.
 * @returns the preference row.
 */
export function RightbarPositionRow({ useRightbarPosition, setRightbarPosition, t }: RightbarPositionRowProps) {
  const position = useRightbarPosition(value => value)
  const [open, setOpen] = useState(false)
  const selectedLabel: LayoutSettingsKey = position === 'main'
    ? 'rightbarPosition.main'
    : position === 'center'
      ? 'rightbarPosition.center'
      : 'rightbarPosition.right'

  return (
    <div className={css.row}>
      <div className={css.rowText}>
        <div className={css.title}>{t('rightbarPosition.title')}</div>
        <div className={css.desc}>{t('rightbarPosition.description')}</div>
      </div>
      <Menu
        open={open}
        onClose={() => { setOpen(false) }}
        items={OPTIONS.map(option => ({ id: option.id, label: t(option.label) }))}
        selectedId={position}
        onSelect={(id) => {
          setOpen(false)
          setRightbarPosition(id as RightbarPosition)
        }}
        align="end"
        portal
        anchor={(
          <button
            type="button"
            className={css.selector}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => { setOpen(value => !value) }}
          >
            {t(selectedLabel)}
            <IconChevronDownOutlineRegular className={css.chevron} />
          </button>
        )}
      />
    </div>
  )
}
