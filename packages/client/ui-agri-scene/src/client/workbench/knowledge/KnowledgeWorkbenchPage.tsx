/**
 * Full-page standalone knowledge base management workbench mounted in the global
 * `main` slot parallel to the agricultural weather dashboard.
 */
import { useState, type ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { KnowledgeManagerView, type KnowledgeManagerActions } from './KnowledgeManagerView.tsx'
import {
  RulesConfigTab,
  TemplatesConfigTab,
  type GovernanceTabsActions,
} from './GovernanceTabs.tsx'
import css from '../AgriWorkbenchPage.module.css'

/** Host RPC callbacks injected into the unified Governance Center workbench page. */
export type KnowledgeWorkbenchInjected = KnowledgeManagerActions & GovernanceTabsActions

/** Props received by KnowledgeWorkbenchPage from the `main` slot registration. */
export type KnowledgeWorkbenchPageProps = PropsRuntime<'main'> & PropsLocale<'scene'> & InjectFace<KnowledgeWorkbenchInjected>

/**
 * Render the standalone knowledge base management page.
 * @param props - `main` slot runtime props, locale helper, and Host knowledge RPC methods.
 * @returns The rendered knowledge workbench page.
 */
export function KnowledgeWorkbenchPage({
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
}: KnowledgeWorkbenchPageProps): ReactNode {
  const [activeTab, setActiveTab] = useState<'knowledge' | 'rules' | 'templates'>('knowledge')

  return (
    <div className={css.page}>
      <header className={css.pageHead} data-window-drag="">
        <div className={css.headingBlock}>
          <div className={css.titleRow}>
            <h1 className={css.pageTitle}>{t('knowledge.pageTitle')}</h1>
          </div>
          <p className={css.pageSubtitle}>{t('knowledge.pageSubtitle')}</p>
          <div className={css.govTabs} role="tablist" aria-label={t('knowledge.pageTitle')}>
            {([
              ['knowledge', 'gov.tabKnowledge'],
              ['rules', 'gov.tabRules'],
              ['templates', 'gov.tabTemplates'],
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
    </div>
  )
}
