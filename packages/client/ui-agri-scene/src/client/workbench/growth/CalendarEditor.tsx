/** Business configuration owns the growth calendar and optional overlap threshold. */
import { useState, type ReactNode } from 'react'
import type { SceneT } from '../knowledge/governance-types.ts'
import { today, useMonitor, type MonitorActions } from './monitor.ts'
import css from './Growth.module.css'

/**
 * @param props - Authenticated monitor actions and locale.
 * @returns Editable rule parameters with revision checks.
 */
export function CalendarEditor(props: MonitorActions & { t: SceneT }): ReactNode {
  const { t } = props
  const { data, error, notice, busy, save, reload } = useMonitor(props, today(), t)
  const [variety, select] = useState('')
  const choices = [...new Set(Object.values(data?.items_by_id ?? {}).flatMap(p => p.variety ? [p.variety] : []))]
  const custom = data?.variety_rules?.find(r => r.variety === variety)
  const rules = custom ?? data?.rules
  return <section className={css.drawer}><h3>{t('growth.rules')}</h3><p>{t('growth.ruleHelp')}</p>
    {error && <p role="alert">{error}</p>}{notice}
    <button onClick={reload}>{t('growth.refresh')}</button>
    <label>{t('growth.scope')}
      <select value={variety} disabled={busy} onChange={e => { select(e.target.value) }}>
        <option value="">{t('growth.variety')}</option>
        {choices.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    {variety && !custom && <p>{t('growth.inherit')}</p>}
    {data && rules && <form key={data.version + ':' + variety} onSubmit={event => {
      event.preventDefault()
      const f = new FormData(event.currentTarget)
      void save({ ...rules, kind: 'rules', ...(variety ? { variety } : {}), durations: f.getAll('duration').map(Number), male_delay: Number(f.get('male_delay')),
        pollen: Number(f.get('pollen')), silk: Number(f.get('silk')), window: Number(f.get('window')),
        minimum: f.get('minimum') ? Number(f.get('minimum')) : null })
    }}>
      <fieldset className={css.row} disabled={busy || !data.permissions.configure}>
        {Object.values(data.stages).map((name, i) => <label key={name}>{name}
          <input type="number" name="duration" required min="1" defaultValue={rules.durations[i]} /></label>)}
        {(['male_delay', 'pollen', 'silk', 'window', 'minimum'] as const).map(k =>
          <label key={k}>{t(k === 'pollen' || k === 'silk' ? `growth.${k}Offset` : `growth.${k}`)}
            <input type="number" name={k} required={k !== 'minimum'} defaultValue={rules[k] ?? ''} /></label>)}
        <button>{data.permissions.configure ? t('growth.save') : t('growth.readOnly')}</button>
      </fieldset>
    </form>}
  </section>
}
