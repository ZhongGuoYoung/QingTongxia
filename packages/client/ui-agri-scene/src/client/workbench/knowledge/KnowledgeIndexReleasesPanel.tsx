/**
 * Search index version management panel for rebuilding candidate pgvector
 * releases, running canary retrieval evaluations, switching the active
 * index version, and rolling back.
 */
import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type {
  AgriKnowledgeIndexCanaryResult,
  AgriKnowledgeIndexRelease,
  AgriKnowledgeIndexReleaseListResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { analysisPrompt } from '../../contract/analysis.ts'
import type { SceneKey } from '../../locales.ts'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './KnowledgeManagerView.module.css'

/** Props for KnowledgeIndexReleasesPanel. */
export interface KnowledgeIndexReleasesPanelProps {
  readonly t: TranslateNS<'scene'>
  readonly listKnowledgeIndexReleases: () => Promise<AgriKnowledgeIndexReleaseListResult>
  readonly rebuildKnowledgeIndexRelease?: ((targetVersion: string, notes?: string) => Promise<AgriKnowledgeIndexRelease>) | undefined
  readonly canaryEvalKnowledgeIndexRelease?: (
    (indexVersion: string, queries: readonly string[], topK?: number) => Promise<AgriKnowledgeIndexCanaryResult>
  ) | undefined
  readonly activateKnowledgeIndexRelease?: ((indexVersion: string) => Promise<AgriKnowledgeIndexRelease>) | undefined
  readonly rollbackKnowledgeIndexRelease?: ((targetVersion?: string) => Promise<AgriKnowledgeIndexRelease>) | undefined
  readonly onReleasesLoaded?: ((versions: readonly string[]) => void) | undefined
}

function statusMeta(status: string): { readonly key: SceneKey; readonly className: string } {
  if (status === 'active') return { key: 'knowledge.indexStatusActive', className: pageCss.badgeSuccess ?? '' }
  if (status === 'canary') return { key: 'knowledge.indexStatusCanary', className: pageCss.badgeWarn ?? '' }
  if (status === 'building') return { key: 'knowledge.indexStatusBuilding', className: pageCss.badgeWarn ?? '' }
  if (status === 'failed') return { key: 'knowledge.indexStatusFailed', className: pageCss.badgeDanger ?? '' }
  if (status === 'rolled_back') return { key: 'knowledge.indexStatusRolledBack', className: pageCss.badgeNeutral ?? '' }
  return { key: 'knowledge.indexStatusArchived', className: pageCss.badgeNeutral ?? '' }
}

function readMetricString(metrics: Readonly<Record<string, JsonValue>>, key: string): string | null {
  const val = metrics[key]
  if (typeof val === 'number') return String(val)
  if (typeof val === 'string' && val.length > 0) return val
  return null
}

function formatQuotaSummary(quota: Readonly<Record<string, JsonValue>> | null): string | null {
  if (quota === null) return null
  const parts: string[] = []
  for (const [k, v] of Object.entries(quota)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      parts.push(`${k}=${String(v)}`)
    }
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

/**
 * Render the pgvector index release lifecycle & canary evaluation workspace.
 * @param props - Locale helper and index release governance RPC callbacks.
 * @returns Index releases management panel.
 */
export function KnowledgeIndexReleasesPanel({
  t,
  listKnowledgeIndexReleases,
  rebuildKnowledgeIndexRelease,
  canaryEvalKnowledgeIndexRelease,
  activateKnowledgeIndexRelease,
  rollbackKnowledgeIndexRelease,
  onReleasesLoaded,
}: KnowledgeIndexReleasesPanelProps): ReactNode {
  const [data, setData] = useState<AgriKnowledgeIndexReleaseListResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyVersion, setBusyVersion] = useState<string | null>(null)

  const [rebuildOpen, setRebuildOpen] = useState(false)
  const [targetVersion, setTargetVersion] = useState('')
  const [rebuildNotes, setRebuildNotes] = useState('')
  const [rebuilding, setRebuilding] = useState(false)

  const [canaryVersion, setCanaryVersion] = useState<string | null>(null)
  const [canaryQueriesText, setCanaryQueriesText] = useState('')
  const [canaryTopK, setCanaryTopK] = useState(5)
  const [canaryResults, setCanaryResults] = useState<Record<string, AgriKnowledgeIndexCanaryResult>>({})

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const res = await listKnowledgeIndexReleases()
      setData(res)
      onReleasesLoaded?.(res.releases.map(rel => rel.indexVersion))
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [listKnowledgeIndexReleases, onReleasesLoaded, t])

  useEffect(() => {
    void load()
  }, [load])

  const handleRebuild = async (): Promise<void> => {
    if (rebuildKnowledgeIndexRelease === undefined) return
    const version = targetVersion.trim()
    if (version.length === 0) {
      setError(t('knowledge.indexVersionRequired'))
      return
    }
    setRebuilding(true)
    setError(null)
    setNotice(null)
    try {
      const created = await rebuildKnowledgeIndexRelease(version, rebuildNotes.trim() || undefined)
      setTargetVersion('')
      setRebuildNotes('')
      setRebuildOpen(false)
      setNotice(analysisPrompt(t('knowledge.indexRebuildOk'), { version: created.indexVersion }))
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setRebuilding(false)
    }
  }

  const handleActivate = async (version: string): Promise<void> => {
    if (activateKnowledgeIndexRelease === undefined) return
    setBusyVersion(version)
    setError(null)
    setNotice(null)
    try {
      const active = await activateKnowledgeIndexRelease(version)
      setNotice(analysisPrompt(t('knowledge.indexActivateOk'), { version: active.indexVersion }))
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setBusyVersion(null)
    }
  }

  const handleRollback = async (): Promise<void> => {
    if (rollbackKnowledgeIndexRelease === undefined) return
    setBusyVersion('__rollback__')
    setError(null)
    setNotice(null)
    try {
      const active = await rollbackKnowledgeIndexRelease()
      setNotice(analysisPrompt(t('knowledge.indexRollbackOk'), { version: active.indexVersion }))
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setBusyVersion(null)
    }
  }

  const handleRunCanary = async (version: string): Promise<void> => {
    if (canaryEvalKnowledgeIndexRelease === undefined) return
    const queries = canaryQueriesText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length > 0)
    if (queries.length === 0) {
      setError(t('knowledge.indexCanaryRequired'))
      return
    }
    setBusyVersion(version)
    setError(null)
    try {
      const res = await canaryEvalKnowledgeIndexRelease(version, queries, canaryTopK)
      setCanaryResults(prev => ({ ...prev, [version]: res }))
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setBusyVersion(null)
    }
  }

  const quotaText = formatQuotaSummary(data?.workerQuota ?? null)

  return (
    <section className={pageCss.chartCard}>
      <div className={pageCss.sectionHeader}>
        <div className={pageCss.titleRow}>
          <h3 className={pageCss.sectionTitle}>{t('knowledge.indexTitle')}</h3>
          {data === null ? null : (
            <span className={`${pageCss.badge} ${pageCss.badgeSuccess} ${pageCss.mono}`}>
              {t('knowledge.indexActiveLabel')}: {data.activeIndexVersion}
            </span>
          )}
        </div>
        <div className={css.toolbarGroup}>
          <button type="button" className={pageCss.actionButton} disabled={loading} onClick={() => { void load() }}>
            {t('knowledge.refresh')}
          </button>
          {rollbackKnowledgeIndexRelease !== undefined && (data?.releases.length ?? 0) > 1 ? (
            <button
              type="button"
              className={pageCss.actionButton}
              disabled={busyVersion !== null}
              onClick={() => { void handleRollback() }}
            >
              {t('knowledge.indexRollback')}
            </button>
          ) : null}
          {rebuildKnowledgeIndexRelease !== undefined ? (
            <button
              type="button"
              className={`${pageCss.actionButton} ${pageCss.primaryButton}`}
              onClick={() => { setRebuildOpen(current => !current) }}
            >
              {t('knowledge.indexRebuild')}
            </button>
          ) : null}
        </div>
      </div>

      {quotaText === null ? null : (
        <div className={css.docMeta}>
          <span>{analysisPrompt(t('knowledge.indexQuota'), { details: quotaText })}</span>
        </div>
      )}

      {error === null ? null : (
        <div className={pageCss.noticeBar} role="alert">
          <span>{error}</span>
          <button type="button" className={pageCss.actionButton} onClick={() => { void load() }}>
            {t('workbench.retry')}
          </button>
        </div>
      )}

      {notice === null ? null : (
        <div className={css.noticeOk} role="status">
          <span>{notice}</span>
          <button type="button" className={pageCss.chip} onClick={() => { setNotice(null) }}>
            {t('panel.close')}
          </button>
        </div>
      )}

      {rebuildOpen ? (
        <div className={css.releaseCard}>
          <div className={css.formGrid}>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.indexTargetVersion')}</span>
              <input
                type="text"
                className={css.textInput}
                aria-label={t('knowledge.indexTargetVersion')}
                value={targetVersion}
                onChange={(event) => { setTargetVersion(event.target.value) }}
              />
            </label>
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('knowledge.indexNotes')}</span>
              <input
                type="text"
                className={css.textInput}
                aria-label={t('knowledge.indexNotes')}
                value={rebuildNotes}
                onChange={(event) => { setRebuildNotes(event.target.value) }}
              />
            </label>
          </div>
          <div className={css.toolbarGroup}>
            <button
              type="button"
              className={`${pageCss.actionButton} ${pageCss.primaryButton}`}
              disabled={rebuilding}
              onClick={() => { void handleRebuild() }}
            >
              {rebuilding ? t('knowledge.indexRebuilding') : t('knowledge.indexRebuild')}
            </button>
            <button
              type="button"
              className={pageCss.actionButton}
              disabled={rebuilding}
              onClick={() => { setRebuildOpen(false) }}
            >
              {t('knowledge.cancel')}
            </button>
          </div>
        </div>
      ) : null}

      {loading && data === null ? (
        <p className={pageCss.emptyText}>{t('knowledge.indexLoading')}</p>
      ) : data === null || data.releases.length === 0 ? (
        <p className={pageCss.emptyText}>{t('knowledge.indexEmpty')}</p>
      ) : (
        <div className={css.releaseList}>
          {data.releases.map((rel) => {
            const st = statusMeta(rel.status)
            const evalHitRate = readMetricString(rel.evalMetrics, 'hit_rate')
            const evalLatency = readMetricString(rel.evalMetrics, 'avg_latency_ms')
            const evalBaseline = readMetricString(rel.evalMetrics, 'baseline_version')
            const canary = canaryResults[rel.indexVersion]
            const canActivate = activateKnowledgeIndexRelease !== undefined
              && !rel.isActive
              && rel.status !== 'building'
              && rel.status !== 'failed'
            const canCanary = canaryEvalKnowledgeIndexRelease !== undefined
              && (rel.status === 'canary' || rel.status === 'active' || rel.status === 'archived')

            return (
              <article key={rel.indexVersion} className={css.releaseCard}>
                <div className={pageCss.sectionHeader}>
                  <div className={pageCss.titleRow}>
                    <strong className={pageCss.mono}>{rel.indexVersion}</strong>
                    <span className={`${pageCss.badge} ${st.className}`}>{t(st.key)}</span>
                    <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                      {`${rel.embeddingModel} (${rel.dimension})`}
                    </span>
                  </div>
                  <div className={css.toolbarGroup}>
                    {canCanary ? (
                      <button
                        type="button"
                        className={pageCss.actionButton}
                        disabled={busyVersion === rel.indexVersion}
                        onClick={() => {
                          setCanaryVersion(current => current === rel.indexVersion ? null : rel.indexVersion)
                        }}
                      >
                        {t('knowledge.indexCanaryOpen')}
                      </button>
                    ) : null}
                    {canActivate ? (
                      <button
                        type="button"
                        className={`${pageCss.actionButton} ${css.successButton}`}
                        disabled={busyVersion === rel.indexVersion}
                        onClick={() => { void handleActivate(rel.indexVersion) }}
                      >
                        {busyVersion === rel.indexVersion ? t('knowledge.indexActivating') : t('knowledge.indexActivate')}
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className={css.docMeta}>
                  <span>
                    {analysisPrompt(t('knowledge.indexStats'), {
                      vectors: String(rel.vectorCount),
                      docs: String(rel.documentCount),
                    })}
                  </span>
                  {rel.parentIndexVersion ? (
                    <span>{analysisPrompt(t('knowledge.indexParent'), { version: rel.parentIndexVersion })}</span>
                  ) : null}
                  {rel.createdAt ? <span className={pageCss.mono}>{rel.createdAt.slice(0, 19).replace('T', ' ')}</span> : null}
                </div>

                {rel.notes ? <div className={css.fieldLabel}>{rel.notes}</div> : null}

                {evalHitRate !== null && evalLatency !== null ? (
                  <div className={css.docMeta}>
                    <span>
                      {analysisPrompt(t('knowledge.indexCanarySummary'), {
                        baseline: evalBaseline ?? '—',
                        hitRate: evalHitRate,
                        ms: evalLatency,
                      })}
                    </span>
                  </div>
                ) : null}

                {canaryVersion === rel.indexVersion ? (
                  <div className={css.parentBox}>
                    <div className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.indexCanaryQueries')}</span>
                      <textarea
                        className={css.textareaInput}
                        aria-label={`${t('knowledge.indexCanaryQueries')} (${rel.indexVersion})`}
                        value={canaryQueriesText}
                        onChange={(event) => { setCanaryQueriesText(event.target.value) }}
                      />
                    </div>
                    <div className={css.toolbar} style={{ marginTop: 8 }}>
                      <select
                        className={css.selectInput}
                        value={canaryTopK}
                        onChange={(event) => { setCanaryTopK(Number.parseInt(event.target.value, 10) || 5) }}
                      >
                        {[3, 5, 8, 10].map(k => (
                          <option key={k} value={k}>{analysisPrompt(t('knowledge.retrieveTopK'), { k: String(k) })}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={`${pageCss.actionButton} ${pageCss.primaryButton}`}
                        disabled={busyVersion === rel.indexVersion}
                        onClick={() => { void handleRunCanary(rel.indexVersion) }}
                      >
                        {busyVersion === rel.indexVersion ? t('knowledge.indexCanaryRunning') : t('knowledge.indexCanaryRun')}
                      </button>
                    </div>
                  </div>
                ) : null}

                {canary !== undefined ? (
                  <div className={css.noticeOk}>
                    <span>
                      {analysisPrompt(t('knowledge.indexCanarySummary'), {
                        baseline: canary.baselineVersion || '—',
                        hitRate: readMetricString(canary.metrics, 'hit_rate') ?? '—',
                        ms: readMetricString(canary.metrics, 'avg_latency_ms') ?? '—',
                      })}
                    </span>
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
