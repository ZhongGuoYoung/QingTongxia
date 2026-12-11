/**
 * Collapsible document processing progress, job history & advanced re-organization panel.
 * Stays compact when processing succeeded, and auto-expands when organizing,
 * failed, or when parser warnings need attention.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriKnowledgeDocument, AgriKnowledgeIngestionJob } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import { analysisPrompt } from '../../contract/analysis.ts'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './KnowledgeManagerView.module.css'

function stageLabelKey(stage: string): SceneKey {
  if (stage === 'queued') return 'knowledge.statusQueued'
  if (stage === 'parsing') return 'knowledge.statusParsing'
  if (stage === 'chunking') return 'knowledge.statusChunking'
  if (stage === 'embedding') return 'knowledge.statusEmbedding'
  if (stage === 'completed') return 'knowledge.statusCompleted'
  return 'knowledge.statusFailed'
}

function isRunning(status: string): boolean {
  return status === 'queued' || status === 'parsing' || status === 'chunking' || status === 'embedding'
}

/** Props for KnowledgePipelineTimeline. */
export interface KnowledgePipelineTimelineProps {
  readonly t: TranslateNS<'scene'>
  readonly document: AgriKnowledgeDocument
  readonly latestJob: AgriKnowledgeIngestionJob | null
  readonly jobs?: readonly AgriKnowledgeIngestionJob[] | undefined
  readonly busy: boolean
  readonly onReprocess: (chunkSize: number, chunkOverlap: number) => Promise<void>
}

/**
 * Render the collapsible processing progress, historical jobs, and re-organization card.
 * @param props - Document state, latest job, historical jobs, and reprocess handler.
 * @returns Processing details card.
 */
export function KnowledgePipelineTimeline({
  t,
  document,
  latestJob,
  jobs,
  busy,
  onReprocess,
}: KnowledgePipelineTimelineProps): ReactNode {
  const [chunkSize, setChunkSize] = useState(String(latestJob?.chunkSize ?? 500))
  const [chunkOverlap, setChunkOverlap] = useState(String(latestJob?.chunkOverlap ?? 80))

  const progressPct = latestJob?.progressPct ?? (document.pipelineStatus === 'completed' ? 100 : 0)
  const isFailed = document.pipelineStatus === 'failed' || latestJob?.status === 'failed'
  const running = isRunning(document.pipelineStatus)
  const warnings = (latestJob?.stageLogs ?? []).flatMap(log => log.warnings ?? [])
  const shouldAutoExpand = running || isFailed || warnings.length > 0

  const [expanded, setExpanded] = useState(shouldAutoExpand)

  useEffect(() => {
    setExpanded(shouldAutoExpand)
  }, [document.documentId, shouldAutoExpand])

  useEffect(() => {
    setChunkSize(String(latestJob?.chunkSize ?? 500))
    setChunkOverlap(String(latestJob?.chunkOverlap ?? 80))
  }, [document.documentId, latestJob?.jobId, latestJob?.chunkSize, latestJob?.chunkOverlap])

  const handleReprocess = (): void => {
    const size = Number.parseInt(chunkSize, 10)
    const overlap = Number.parseInt(chunkOverlap, 10)
    void onReprocess(
      Number.isFinite(size) ? size : 500,
      Number.isFinite(overlap) ? overlap : 80,
    )
  }

  return (
    <section className={pageCss.chartCard}>
      <div className={pageCss.sectionHeader}>
        <div className={pageCss.titleRow}>
          <h3 className={pageCss.sectionTitle}>{t('knowledge.pipelineTitle')}</h3>
          <span className={`${pageCss.badge} ${isFailed ? pageCss.badgeDanger : document.pipelineStatus === 'completed' ? pageCss.badgeSuccess : pageCss.badgeWarn}`}>
            {t(stageLabelKey(document.pipelineStatus))}
          </span>
          {running ? (
            <span className={pageCss.mono}>{`${progressPct}%`}</span>
          ) : null}
        </div>
        <button
          type="button"
          className={pageCss.chip}
          onClick={() => { setExpanded(current => !current) }}
        >
          {expanded ? t('knowledge.pipelineToggleHide') : t('knowledge.pipelineToggleShow')}
        </button>
      </div>

      {running || isFailed ? (
        <div className={css.progressTrack} aria-label={t('knowledge.pipelineProgress')}>
          <div
            className={isFailed ? `${css.progressFill} ${css.progressFillError}` : css.progressFill}
            style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
          />
        </div>
      ) : null}

      {document.pipelineError ? (
        <div className={pageCss.noticeBar} role="alert">
          <span>{document.pipelineError}</span>
        </div>
      ) : null}

      {warnings.length > 0 ? (
        <div>
          <div className={css.fieldLabel}>{t('knowledge.pipelineWarnings')}</div>
          <ul className={css.warningList}>
            {warnings.map((warning, idx) => (
              <li key={`${idx}-${warning}`}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {expanded ? (
        <>
          {latestJob !== null && latestJob.stageLogs.length > 0 ? (
            <ul className={css.stageList}>
              {latestJob.stageLogs
                .filter(log => log.status !== 'started')
                .map((log, index) => (
                  <li key={`${log.stage}-${log.status}-${index}`} className={css.stageItem}>
                    <div className={css.stageHeader}>
                      <div className={pageCss.titleRow}>
                        <span className={`${pageCss.badge} ${log.status === 'failed' ? pageCss.badgeDanger : pageCss.badgeSuccess}`}>
                          {t(stageLabelKey(log.stage))}
                        </span>
                        {log.durationMs === undefined ? null : (
                          <span className={pageCss.mono}>{analysisPrompt(t('knowledge.stageDuration'), { ms: String(log.durationMs) })}</span>
                        )}
                        {log.parentCount === undefined ? null : (
                          <span>{analysisPrompt(t('knowledge.stageChunkStats'), { parents: String(log.parentCount), children: String(log.childCount ?? 0) })}</span>
                        )}
                        {log.vectorCount === undefined ? null : (
                          <span>{analysisPrompt(t('knowledge.stageVectorStats'), { vectors: String(log.vectorCount), dim: String(log.dimension ?? 1024) })}</span>
                        )}
                      </div>
                      {log.timestamp ? <span className={pageCss.mono}>{log.timestamp.slice(0, 19).replace('T', ' ')}</span> : null}
                    </div>
                    {log.error ? <div className={pageCss.mono}>{log.error}</div> : null}
                  </li>
                ))}
            </ul>
          ) : null}

          {document.sourceKind === 'knowledgebase_extract' ? (
            <div className={css.noticeWarn} role="status">
              <span>{t('knowledge.importedNoReprocess')}</span>
            </div>
          ) : (
            <div className={css.toolbar}>
              <div className={css.toolbarGroup}>
                <label className={pageCss.controlGroup}>
                  <span className={pageCss.controlLabel}>{t('knowledge.chunkSizeLabel')}</span>
                  <input
                    type="number"
                    min={150}
                    max={2000}
                    className={pageCss.dateInput}
                    aria-label={t('knowledge.chunkSizeLabel')}
                    value={chunkSize}
                    onChange={(event) => { setChunkSize(event.target.value) }}
                  />
                </label>
                <label className={pageCss.controlGroup}>
                  <span className={pageCss.controlLabel}>{t('knowledge.chunkOverlapLabel')}</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    className={pageCss.dateInput}
                    aria-label={t('knowledge.chunkOverlapLabel')}
                    value={chunkOverlap}
                    onChange={(event) => { setChunkOverlap(event.target.value) }}
                  />
                </label>
              </div>
              <button
                type="button"
                className={pageCss.actionButton}
                disabled={busy}
                onClick={handleReprocess}
              >
                {busy ? t('knowledge.pipelineReprocessing') : t('knowledge.pipelineReprocess')}
              </button>
            </div>
          )}

          {jobs !== undefined && jobs.length > 1 ? (
            <div className={css.chunkList}>
              <div className={css.fieldLabel}>{t('knowledge.jobHistoryTitle')}</div>
              <ul className={css.stageList}>
                {jobs.map(job => (
                  <li key={job.jobId} className={css.stageItem}>
                    <div className={css.stageHeader}>
                      <div className={pageCss.titleRow}>
                        <span className={pageCss.mono}>{job.jobId}</span>
                        <span className={`${pageCss.badge} ${job.status === 'failed' ? pageCss.badgeDanger : job.status === 'completed' ? pageCss.badgeSuccess : pageCss.badgeWarn}`}>
                          {t(stageLabelKey(job.currentStage))}
                        </span>
                        <span className={pageCss.mono}>{`${job.chunkSize}/${job.chunkOverlap}`}</span>
                      </div>
                      {job.createdAt ? <span className={pageCss.mono}>{job.createdAt.slice(0, 19).replace('T', ' ')}</span> : null}
                    </div>
                    {job.errorMessage ? <div className={pageCss.mono}>{job.errorMessage}</div> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
