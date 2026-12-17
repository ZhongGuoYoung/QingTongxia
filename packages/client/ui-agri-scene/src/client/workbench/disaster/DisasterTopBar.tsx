/**
 * Top command bar for module 3: workspace/view switching, scan batch selector,
 * track/horizon controls, attribute filters, and manual scan execution.
 */
import type { ReactNode } from 'react'
import type { AgriRiskScanSummary, AgriRiskScenarioOption } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import {
  DISASTER_HAZARD_CODES,
  DISASTER_LEVEL_ORDER,
  type DisasterFilters,
  type DisasterMonitorView,
  type DisasterT,
  type DisasterTrackFilter,
  type DisasterWorkspaceTab,
} from './types.ts'
import css from './Disaster.module.css'

/** Props for {@link DisasterTopBar}. */
export interface DisasterTopBarProps {
  readonly t: DisasterT
  readonly workspace: DisasterWorkspaceTab
  readonly onWorkspaceChange: (next: DisasterWorkspaceTab) => void
  readonly view: DisasterMonitorView
  readonly onViewChange: (next: DisasterMonitorView) => void
  readonly scans: readonly AgriRiskScanSummary[]
  readonly activeScan: AgriRiskScanSummary | null
  readonly onSelectScan: (scanId: string) => void
  readonly towns: readonly string[]
  readonly filters: DisasterFilters
  readonly onFiltersChange: (patch: Partial<DisasterFilters>) => void
  readonly onRunScan: () => void
  readonly scanning: boolean
  readonly loading: boolean
  readonly error: string | null
  readonly handoffNotice?: ReactNode
  readonly warningBar?: ReactNode
  readonly scenarios?: readonly AgriRiskScenarioOption[] | undefined
  readonly failureCount?: number | undefined
  readonly retrying?: boolean | undefined
  readonly onRetryFailed?: (() => void) | undefined
}

function statusBadgeClass(status: string): string {
  if (status === 'completed') return css.badgeCompleted ?? ''
  if (status === 'partial' || status === 'running' || status === 'pending') return css.badgeModerate ?? ''
  if (status === 'failed' || status === 'timed_out') return css.badgeHigh ?? ''
  return ''
}

/**
 * Map a backend hazard code to its localized scene key.
 * @param code - Hazard type identifier.
 * @returns Matching localized label key.
 */
export function hazardLabelKey(code: string): SceneKey {
  switch (code) {
    case 'heat_stress': return 'disaster.hazard.heat_stress'
    case 'low_temperature': return 'disaster.hazard.low_temperature'
    case 'early_frost': return 'disaster.hazard.early_frost'
    case 'continuous_rain': return 'disaster.hazard.continuous_rain'
    case 'heavy_rain': return 'disaster.hazard.heavy_rain'
    case 'high_wind': return 'disaster.hazard.high_wind'
    case 'wind_rain_lodging': return 'disaster.hazard.wind_rain_lodging'
    case 'drought': return 'disaster.hazard.drought'
    default: return 'disaster.hazard.heat_stress'
  }
}

/**
 * Map a backend risk level or sentinel status code to its localized scene key.
 * @param code - Risk level or land-status code.
 * @returns Matching localized label key.
 */
export function levelLabelKey(code: string): SceneKey {
  switch (code) {
    case 'critical': return 'disaster.level.critical'
    case 'high': return 'disaster.level.high'
    case 'moderate': return 'disaster.level.moderate'
    case 'low': return 'disaster.level.low'
    case 'pending_missing_data': return 'disaster.level.insufficient'
    case 'not_sown': return 'disaster.level.preSowing'
    case 'not_applicable': return 'disaster.level.notApplicable'
    default: return 'disaster.level.none'
  }
}

function statusLabelKey(status: string): SceneKey {
  switch (status) {
    case 'completed': return 'disaster.scanStatus.completed'
    case 'partial': return 'disaster.scanStatus.partial'
    case 'running': return 'disaster.scanStatus.running'
    case 'pending': return 'disaster.scanStatus.pending'
    case 'timed_out': return 'disaster.scanStatus.timedOut'
    case 'cancelled': return 'disaster.scanStatus.cancelled'
    default: return 'disaster.scanStatus.failed'
  }
}

function formatScanOption(scan: AgriRiskScanSummary, t: DisasterT): string {
  const anchor = scan.anchorTime.replace('T', ' ').slice(0, 16)
  const sc = scan.scenarioId ? ` · ${scan.scenarioId}` : ''
  return `${anchor} · ${t(statusLabelKey(scan.status))}${sc}`
}

/**
 * Render the module 3 command bar with dual-workspace tabs and scan filters.
 * @param props - Active workspace/view, scan batches, filter values, and callbacks.
 * @returns The header command bar node.
 */
export function DisasterTopBar({
  t,
  workspace,
  onWorkspaceChange,
  view,
  onViewChange,
  scans,
  activeScan,
  onSelectScan,
  towns,
  filters,
  onFiltersChange,
  onRunScan,
  scanning,
  loading,
  error,
  handoffNotice,
  warningBar,
  scenarios = [],
  failureCount = 0,
  retrying = false,
  onRetryFailed,
}: DisasterTopBarProps): ReactNode {
  const canRetry = Boolean(
    onRetryFailed
    && activeScan
    && failureCount > 0
    && (activeScan.status === 'partial' || activeScan.status === 'failed' || activeScan.status === 'timed_out'),
  )
  return (
    <div className={css.topBar}>
      <div className={css.topRow}>
        <div className={css.group}>
          <h1 className={css.title}>{t('module.disasterAssess.pageTitle')}</h1>
          <div className={css.segmented} role="tablist" aria-label={t('disaster.workspaceTabsLabel')}>
            <button
              type="button"
              role="tab"
              aria-selected={workspace === 'monitoring'}
              className={workspace === 'monitoring' ? `${css.segBtn} ${css.segBtnActive}` : css.segBtn}
              onClick={() => onWorkspaceChange('monitoring')}
            >
              {t('disaster.workspace.monitoring')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspace === 'events'}
              className={workspace === 'events' ? `${css.segBtn} ${css.segBtnActive}` : css.segBtn}
              onClick={() => onWorkspaceChange('events')}
            >
              {t('disaster.workspace.events')}
            </button>
          </div>
          {activeScan && (
            <span className={[css.badge, statusBadgeClass(activeScan.status)].filter(Boolean).join(' ')}>
              {t(statusLabelKey(activeScan.status))}
            </span>
          )}
          {activeScan?.scenarioId && (
            <span className={`${css.badge} ${css.badgeInfo}`}>
              {t('disaster.scenarioClockBadge', {
                scenario: activeScan.scenarioId,
                time: activeScan.anchorTime.replace('T', ' ').slice(0, 16),
              })}
            </span>
          )}
        </div>

        <div className={css.group}>
          {workspace === 'monitoring' && (
            <>
              <div className={css.segmented} role="tablist" aria-label={t('disaster.viewTabsLabel')}>
                {(['map', 'list', 'towns'] as const).map(v => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={view === v}
                    className={view === v ? `${css.segBtn} ${css.segBtnActive}` : css.segBtn}
                    onClick={() => onViewChange(v)}
                  >
                    {t(v === 'map' ? 'disaster.view.map' : v === 'list' ? 'disaster.view.list' : 'disaster.view.towns')}
                  </button>
                ))}
              </div>
              {canRetry && (
                <button
                  type="button"
                  className={css.warnBtn}
                  disabled={retrying || scanning || loading}
                  onClick={onRetryFailed}
                >
                  {retrying ? t('disaster.retryingFailed') : t('disaster.retryFailed', { count: failureCount })}
                </button>
              )}
              <button
                type="button"
                className={css.primaryBtn}
                disabled={scanning || loading}
                onClick={onRunScan}
              >
                {scanning ? t('disaster.scanning') : t('disaster.runScan')}
              </button>
            </>
          )}
        </div>
      </div>

      {workspace === 'monitoring' && (
        <div className={css.topRow}>
          <div className={css.group}>
            <label className={css.filterLabel}>
              {t('disaster.filter.scenario')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.scenario')}
                value={filters.scenarioId}
                disabled={loading || scanning}
                onChange={e => onFiltersChange({ scenarioId: e.target.value })}
              >
                <option value="">{t('disaster.scenario.liveOption')}</option>
                {scenarios.map(sc => (
                  <option key={sc.scenarioId} value={sc.scenarioId}>
                    {sc.kind === 'panoramic' ? t('disaster.scenario.panoramicTag') : t('disaster.scenario.singleTag')}{' '}
                    {sc.scenarioName}
                  </option>
                ))}
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.batch')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.batch')}
                value={activeScan?.scanId ?? ''}
                disabled={scans.length === 0 || loading}
                onChange={e => onSelectScan(e.target.value)}
              >
                {scans.length === 0 ? (
                  <option value="">{t('disaster.noScansOption')}</option>
                ) : (
                  scans.map(scan => (
                    <option key={scan.scanId} value={scan.scanId}>
                      {formatScanOption(scan, t)}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.track')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.track')}
                value={filters.track}
                onChange={e => onFiltersChange({ track: e.target.value as DisasterTrackFilter })}
              >
                <option value="all">{t('disaster.track.all')}</option>
                <option value="forecast">{t('disaster.track.forecast')}</option>
                <option value="observation">{t('disaster.track.observation')}</option>
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.forecastWindow')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.forecastWindow')}
                value={filters.forecastHours}
                onChange={e => onFiltersChange({ forecastHours: Number(e.target.value) as 72 | 168 | 360 })}
              >
                <option value={72}>{t('disaster.window.fc72')}</option>
                <option value={168}>{t('disaster.window.fc168')}</option>
                <option value={360}>{t('disaster.window.fc360')}</option>
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.obsWindow')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.obsWindow')}
                value={filters.obsHours}
                onChange={e => onFiltersChange({ obsHours: Number(e.target.value) as 24 | 72 | 168 })}
              >
                <option value={24}>{t('disaster.window.obs24')}</option>
                <option value={72}>{t('disaster.window.obs72')}</option>
                <option value={168}>{t('disaster.window.obs168')}</option>
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.hazard')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.hazard')}
                value={filters.hazard}
                onChange={e => onFiltersChange({ hazard: e.target.value })}
              >
                <option value="">{t('disaster.filter.allOption')}</option>
                {DISASTER_HAZARD_CODES.map(code => (
                  <option key={code} value={code}>{t(hazardLabelKey(code))}</option>
                ))}
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.town')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.town')}
                value={filters.town}
                onChange={e => onFiltersChange({ town: e.target.value })}
              >
                <option value="">{t('disaster.filter.allOption')}</option>
                {towns.map(town => (
                  <option key={town} value={town}>{town}</option>
                ))}
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.level')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.level')}
                value={filters.level}
                onChange={e => onFiltersChange({ level: e.target.value })}
              >
                <option value="">{t('disaster.filter.allOption')}</option>
                {DISASTER_LEVEL_ORDER.map(code => (
                  <option key={code} value={code}>{t(levelLabelKey(code))}</option>
                ))}
              </select>
            </label>

            <label className={css.filterLabel}>
              {t('disaster.filter.landStatus')}
              <select
                className={css.select}
                aria-label={t('disaster.filter.landStatus')}
                value={filters.landStatus}
                onChange={e => onFiltersChange({ landStatus: e.target.value })}
              >
                <option value="">{t('disaster.filter.allOption')}</option>
                <option value="sown">{t('disaster.land.sown')}</option>
                <option value="not_sown">{t('disaster.land.notSown')}</option>
                <option value="sowing_unconfirmed">{t('disaster.land.sowingUnconfirmed')}</option>
                <option value="harvested">{t('disaster.land.harvested')}</option>
                <option value="fallow">{t('disaster.land.fallow')}</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {handoffNotice}

      {workspace === 'monitoring' && warningBar}

      {workspace === 'monitoring' && activeScan?.status === 'timed_out' && activeScan.errorMessage && (
        <div className={css.noticeBanner} role="status">
          <span>{activeScan.errorMessage}</span>
        </div>
      )}

      {workspace === 'monitoring' && (filters.forecastHours === 360 || activeScan?.coverageNote) && (
        <div className={css.noticeBanner} role="status">
          <span>{activeScan?.coverageNote ?? t('disaster.forecast15dNotice')}</span>
        </div>
      )}

      {error && (
        <div className={`${css.noticeBanner} ${css.errorBanner}`} role="alert">
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
