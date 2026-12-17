/**
 * Full-width adaptive Bento town situation dashboard (no side inspector by default).
 */
import { useMemo, useState, type ReactNode } from 'react'
import type { GrowthAction, GrowthMonitor, GrowthPlot } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneT } from '../knowledge/governance-types.ts'
import { Towns, type TownDrillFilter } from './Details.tsx'
import { label, type Role } from './monitor.ts'
import { Statistics } from './Weather.tsx'
import growthCss from './Growth.module.css'
import css from './GrowthViews.module.css'

type TownsSubTab = 'overview' | 'weather'

/** Props for {@link GrowthTownsDashboard}. */
export interface GrowthTownsDashboardProps {
  readonly data: GrowthMonitor
  readonly plots: GrowthPlot[]
  readonly role: Role
  readonly day: string
  readonly t: SceneT
  readonly inFieldArea: number
  readonly inFieldCount: number
  readonly riskCount: number
  readonly imminentCount: number
  readonly save: (action: GrowthAction) => Promise<boolean>
  readonly draft?: (prompt: string) => void
  readonly onDrillTown: (townName: string, filter?: TownDrillFilter) => void
  readonly onOpenFloweringRisk: () => void
  readonly onOpenReminders: () => void
}

/**
 * Render the full-width Bento town situation dashboard with sowing reports,
 * deduplicated transition area metrics, map drill-down,
 * and a dedicated sub-tab for exportable per-plot stage weather statistics.
 * @param props - Monitor snapshot, town KPI totals, save/draft callbacks, and drill-down handlers.
 * @returns Full-width town dashboard stage.
 */
export function GrowthTownsDashboard({
  data,
  plots,
  role,
  t,
  inFieldArea,
  inFieldCount,
  riskCount,
  imminentCount,
  save,
  draft,
  onDrillTown,
  onOpenFloweringRisk,
  onOpenReminders,
}: GrowthTownsDashboardProps): ReactNode {
  const [subTab, setSubTab] = useState<TownsSubTab>('overview')
  const stageRowCount = useMemo(
    () => plots.reduce((sum, plot) => sum + (plot[role].statistics?.length ?? 0), 0),
    [plots, role],
  )

  return (
    <section className={css.fullViewStage} aria-label={t('growth.townsTitle')}>
      <header className={css.viewHeader}>
        <div className={css.viewTitleRow}>
          <h2 className={css.viewTitle}>{t('growth.includedPlotsScope')}</h2>
          <span className={css.metaPill}>{label(t, role)} · {plots.length} {t('growth.plotCountMeta')}</span>
        </div>

        <div className={css.townsSubTabs} role="tablist" aria-label={t('growth.townsTitle')}>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'overview'}
            className={subTab === 'overview' ? `${css.townsSubTab} ${css.townsSubTabActive}` : css.townsSubTab}
            onClick={() => { setSubTab('overview') }}
          >
            {t('growth.townsTabOverview')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'weather'}
            className={subTab === 'weather' ? `${css.townsSubTab} ${css.townsSubTabActive}` : css.townsSubTab}
            onClick={() => { setSubTab('weather') }}
          >
            <span>{t('growth.townsTabWeather')}</span>
            {stageRowCount > 0 && <span className={css.townsSubTabCount}>{stageRowCount}</span>}
          </button>
        </div>
      </header>

      <div className={css.viewScrollBody}>
        <div className={css.townsBento}>
          {subTab === 'overview' ? (
            <>
              <div className={css.townsKpiRow}>
                <div className={css.kpiCardLarge}>
                  <span className={css.kpiLabelLarge}>{t('growth.kpiInField')}</span>
                  <span className={css.kpiNumberLarge}>
                    {inFieldArea.toFixed(0)}
                    <small className={css.kpiUnitLarge}>{t('growth.mu')} · {inFieldCount}{t('growth.plotsUnit')}</small>
                  </span>
                </div>

                <button type="button" className={css.kpiCardLarge} onClick={onOpenFloweringRisk}>
                  <span className={css.kpiLabelLarge}>
                    <i className={growthCss.kpiDot} style={{ background: '#de5934' }} aria-hidden="true" />
                    <span>{t('growth.kpiFlowerRisk')}</span>
                  </span>
                  <span className={riskCount > 0 ? `${css.kpiNumberLarge} ${css.kpiNumberRisk}` : css.kpiNumberLarge}>
                    {riskCount}
                    <small className={css.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
                  </span>
                </button>

                <button type="button" className={css.kpiCardLarge} onClick={onOpenReminders}>
                  <span className={css.kpiLabelLarge}>
                    <i className={growthCss.kpiDot} style={{ background: '#d97706' }} aria-hidden="true" />
                    <span>{t('growth.kpiImminent')}</span>
                  </span>
                  <span className={imminentCount > 0 ? `${css.kpiNumberLarge} ${css.kpiNumberWarn}` : css.kpiNumberLarge}>
                    {imminentCount}
                    <small className={css.kpiUnitLarge}>{t('growth.plotsUnit')}</small>
                  </span>
                </button>
              </div>

              <Towns
                draft={draft}
                data={data}
                plots={plots}
                role={role}
                t={t}
                save={save}
                drill={onDrillTown}
              />
            </>
          ) : (
            <Statistics plots={plots} data={data} role={role} t={t} variant="towns" />
          )}
        </div>
      </div>
    </section>
  )
}
