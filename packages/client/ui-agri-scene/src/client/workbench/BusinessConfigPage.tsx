/**
 * Unified Business Configuration module (module 6) mounted in the center pane.
 * Consolidates plot archive, knowledge base, rule thresholds, service templates,
 * plus placeholder tabs for annual plan, service targets, and delivery channels.
 */
import { AnnualPlanTab } from './growth/AnnualPlanTab.tsx'
import { CalendarEditor } from './growth/CalendarEditor.tsx'
import type { MonitorActions } from './growth/monitor.ts'
import { useState, type ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { KnowledgeManagerView, type KnowledgeManagerActions } from './knowledge/KnowledgeManagerView.tsx'
import {
  RulesConfigTab,
  TemplatesConfigTab,
  type GovernanceTabsActions,
} from './knowledge/GovernanceTabs.tsx'
import { SeedArchiveTab } from './knowledge/SeedArchiveTab.tsx'
import { ModuleShellPlaceholder } from './ModuleShellPlaceholder.tsx'
import css from './AgriWorkbenchPage.module.css'

/** Host RPC callbacks injected into the Business Configuration center tab. */
export type BusinessConfigInjected = KnowledgeManagerActions & GovernanceTabsActions & Partial<MonitorActions>

/** Props received by {@link BusinessConfigPage}. */
export type BusinessConfigPageProps =
  & Partial<PropsRuntime<'sidebar.right.pane.tab'>>
  & PropsLocale<'scene'>
  & InjectFace<BusinessConfigInjected>

type BusinessConfigTabId =
  | 'archive'
  | 'knowledge'
  | 'rules'
  | 'templates'
  | 'annual_plan'
  | 'service_targets'
  | 'channels'

/**
 * Render the consolidated Business Configuration workspace defaulting to the plot archive tab.
 * @param props - Locale helper and Host RPC callbacks for archive, knowledge, rules, and templates.
 * @returns The business configuration page.
 */
export function BusinessConfigPage({
  t,
  listKnowledgeDocuments,
  uploadKnowledgeDocument,
  getKnowledgeDocumentDetail,
  listKnowledgeChunks,
  updateKnowledgeDocument,
  reviewKnowledgeDocument,
  disableKnowledgeDocument,
  reprocessKnowledgeDocument,
  purgeExpiredKnowledgeVectors,
  testKnowledgeRetrieve,
  listKnowledgeIndexReleases,
  rebuildKnowledgeIndexRelease,
  canaryEvalKnowledgeIndexRelease,
  activateKnowledgeIndexRelease,
  rollbackKnowledgeIndexRelease,
  fetchGrowthMonitor,
  saveGrowthMonitor,
  fetchGrowthTopic,
  listGovernancePlots,
  upsertGovernancePlot,
  listGovernanceGrowthStages,
  upsertGovernanceGrowthStage,
  exportArchiveExcel,
  importArchiveExcel,
  listRiskRules,
  createRiskRule,
  createRiskRuleVersion,
  activateRiskRuleVersion,
  patchRiskRuleEnabled,
  updateRiskRule,
  replayRiskRule,
  listServiceTemplates,
  createServiceTemplate,
  updateServiceTemplate,
  fetchCatalog,
  fetchStationObservations,
}: BusinessConfigPageProps): ReactNode {
  const [activeTab, setActiveTab] = useState<BusinessConfigTabId>('archive')

  return (
    <div className={css.page}>
      <header className={css.pageHead}>
        <div className={css.headingBlock}>
          <div className={css.titleRow}>
            <h1 className={css.pageTitle}>{t('config.pageTitle')}</h1>
          </div>
          <p className={css.pageSubtitle}>{t('config.pageSubtitle')}</p>
          <div className={css.govTabs} role="tablist" aria-label={t('config.pageTitle')}>
            {([
              ['archive', 'config.tabArchive'],
              ['knowledge', 'config.tabKnowledge'],
              ['rules', 'config.tabRules'],
              ['templates', 'config.tabTemplates'],
              ['annual_plan', 'config.tabAnnualPlan'],
              ['service_targets', 'config.tabServiceTargets'],
              ['channels', 'config.tabChannels'],
            ] as const).map(([id, key]) => (
              <button
                key={id}
                type="button"
                role="tab"
                className={css.secondaryBtn}
                aria-selected={activeTab === id}
                onClick={() => { setActiveTab(id) }}
              >
                {t(key)}
              </button>
            ))}
          </div>
        </div>
      </header>

      {activeTab === 'archive' ? (
        <SeedArchiveTab
          t={t}
          fetchCatalog={fetchCatalog}
          fetchGrowthTopic={fetchGrowthTopic}
          listGovernancePlots={listGovernancePlots}
          upsertGovernancePlot={upsertGovernancePlot}
          listGovernanceGrowthStages={listGovernanceGrowthStages}
          upsertGovernanceGrowthStage={upsertGovernanceGrowthStage}
          exportArchiveExcel={exportArchiveExcel}
          importArchiveExcel={importArchiveExcel}
        />
      ) : null}

      {activeTab === 'knowledge' ? (
        <KnowledgeManagerView
          t={t}
          listKnowledgeDocuments={listKnowledgeDocuments}
          uploadKnowledgeDocument={uploadKnowledgeDocument}
          getKnowledgeDocumentDetail={getKnowledgeDocumentDetail}
          listKnowledgeChunks={listKnowledgeChunks}
          updateKnowledgeDocument={updateKnowledgeDocument}
          reviewKnowledgeDocument={reviewKnowledgeDocument}
          disableKnowledgeDocument={disableKnowledgeDocument}
          reprocessKnowledgeDocument={reprocessKnowledgeDocument}
          purgeExpiredKnowledgeVectors={purgeExpiredKnowledgeVectors}
          testKnowledgeRetrieve={testKnowledgeRetrieve}
          listKnowledgeIndexReleases={listKnowledgeIndexReleases}
          rebuildKnowledgeIndexRelease={rebuildKnowledgeIndexRelease}
          canaryEvalKnowledgeIndexRelease={canaryEvalKnowledgeIndexRelease}
          activateKnowledgeIndexRelease={activateKnowledgeIndexRelease}
          rollbackKnowledgeIndexRelease={rollbackKnowledgeIndexRelease}
        />
      ) : null}

      {activeTab === 'rules' && fetchGrowthMonitor && saveGrowthMonitor && (
        <CalendarEditor t={t} fetchGrowthMonitor={fetchGrowthMonitor} saveGrowthMonitor={saveGrowthMonitor} />
      )}
      {activeTab === 'rules' ? (
        <RulesConfigTab
          t={t}
          listRiskRules={listRiskRules}
          createRiskRule={createRiskRule}
          createRiskRuleVersion={createRiskRuleVersion}
          activateRiskRuleVersion={activateRiskRuleVersion}
          patchRiskRuleEnabled={patchRiskRuleEnabled}
          updateRiskRule={updateRiskRule}
          replayRiskRule={replayRiskRule}
          fetchCatalog={fetchCatalog}
          fetchStationObservations={fetchStationObservations}
        />
      ) : null}

      {activeTab === 'templates' ? (
        <TemplatesConfigTab
          t={t}
          listServiceTemplates={listServiceTemplates}
          createServiceTemplate={createServiceTemplate}
          updateServiceTemplate={updateServiceTemplate}
        />
      ) : null}

      {activeTab === 'annual_plan' ? (
        fetchGrowthMonitor && saveGrowthMonitor ? (
          <AnnualPlanTab
            t={t}
            fetchGrowthMonitor={fetchGrowthMonitor}
            saveGrowthMonitor={saveGrowthMonitor}
          />
        ) : (
          <ModuleShellPlaceholder
            embedded
            t={t}
            titleKey="config.tabAnnualPlan"
            subtitleKey="config.annualPlan.subtitle"
            scopeKey="config.annualPlan.scope"
          />
        )
      ) : null}

      {activeTab === 'service_targets' ? (
        <ModuleShellPlaceholder
          embedded
          t={t}
          titleKey="config.tabServiceTargets"
          subtitleKey="config.serviceTargets.subtitle"
          scopeKey="config.serviceTargets.scope"
        />
      ) : null}

      {activeTab === 'channels' ? (
        <ModuleShellPlaceholder
          embedded
          t={t}
          titleKey="config.tabChannels"
          subtitleKey="config.channels.subtitle"
          scopeKey="config.channels.scope"
        />
      ) : null}
    </div>
  )
}
