/**
 * Plain-language split content viewer allowing staff to inspect paragraphs or
 * full chapters extracted from an uploaded document.
 */
import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriKnowledgeChunksResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import { analysisPrompt } from '../../contract/analysis.ts'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './KnowledgeManagerView.module.css'

/** Props for KnowledgeChunksPanel. */
export interface KnowledgeChunksPanelProps {
  readonly t: TranslateNS<'scene'>
  readonly documentId: string
  readonly refreshKey: number
  readonly listKnowledgeChunks: (
    documentId: string,
    level?: 'child' | 'parent',
    page?: number,
    pageSize?: number,
  ) => Promise<AgriKnowledgeChunksResult>
}

/**
 * Render the paginated paragraph / chapter viewer for one document.
 * @param props - Document identifier, refresh counter, and chunk listing callback.
 * @returns Split content inspection panel.
 */
export function KnowledgeChunksPanel({
  t,
  documentId,
  refreshKey,
  listKnowledgeChunks,
}: KnowledgeChunksPanelProps): ReactNode {
  const [level, setLevel] = useState<'child' | 'parent'>('child')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<AgriKnowledgeChunksResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const result = await listKnowledgeChunks(documentId, level, page, 20)
      setData(result)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [documentId, level, listKnowledgeChunks, page, t])

  useEffect(() => {
    setPage(1)
  }, [documentId, level])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const totalPages = data === null ? 1 : Math.max(1, Math.ceil(data.total / data.pageSize))

  return (
    <section className={pageCss.chartCard}>
      <div className={pageCss.sectionHeader}>
        <div className={css.subTabs} role="tablist" aria-label={t('knowledge.tabChunks')}>
          <button
            type="button"
            role="tab"
            aria-selected={level === 'child'}
            className={level === 'child' ? `${css.subTab} ${css.subTabActive}` : css.subTab}
            onClick={() => { setLevel('child') }}
          >
            {t('knowledge.chunksLevelChild')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={level === 'parent'}
            className={level === 'parent' ? `${css.subTab} ${css.subTabActive}` : css.subTab}
            onClick={() => { setLevel('parent') }}
          >
            {t('knowledge.chunksLevelParent')}
          </button>
        </div>
        {data === null ? null : (
          <span className={pageCss.metaInline}>
            {analysisPrompt(t('knowledge.chunksPageInfo'), {
              page: String(data.page),
              totalPages: String(totalPages),
              total: String(data.total),
            })}
          </span>
        )}
      </div>

      {error === null ? null : (
        <div className={pageCss.noticeBar} role="alert">
          <span>{error}</span>
        </div>
      )}

      {loading && data === null ? (
        <p className={pageCss.emptyText}>{t('workbench.loading')}</p>
      ) : data === null || data.items.length === 0 ? (
        <p className={pageCss.emptyText}>{t('knowledge.chunksEmpty')}</p>
      ) : (
        <div className={css.chunkList}>
          {data.items.map((chunk) => {
            const pageNo = typeof chunk.anchor.page_no === 'number' ? chunk.anchor.page_no : null
            const typeLabel = chunk.chunkType === 'table'
              ? t('knowledge.chunksTypeTable')
              : chunk.chunkType === 'parent'
                ? t('knowledge.chunksTypeParent')
                : t('knowledge.chunksTypeText')
            return (
              <article key={chunk.id} className={css.chunkCard}>
                <div className={pageCss.sectionHeader}>
                  <div className={pageCss.titleRow}>
                    <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                      #{chunk.chunkIndex >= 0 ? chunk.chunkIndex + 1 : Math.abs(chunk.chunkIndex)}
                    </span>
                    <span className={`${pageCss.badge} ${chunk.chunkType === 'table' ? pageCss.badgeWarn : pageCss.badgeNeutral}`}>
                      {typeLabel}
                    </span>
                    {pageNo === null ? null : (
                      <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                        {t('knowledge.chunksPageLabel')} {pageNo}
                      </span>
                    )}
                    {chunk.titlePath ? (
                      <span className={css.fieldLabel}>{chunk.titlePath}</span>
                    ) : null}
                  </div>
                </div>
                <pre className={css.chunkBody}>{chunk.content}</pre>
              </article>
            )
          })}
        </div>
      )}

      {data !== null && totalPages > 1 ? (
        <div className={css.pager}>
          <button
            type="button"
            className={pageCss.actionButton}
            disabled={page <= 1 || loading}
            onClick={() => { setPage(current => Math.max(1, current - 1)) }}
          >
            {t('knowledge.chunksPrev')}
          </button>
          <span className={pageCss.mono}>{page} / {totalPages}</span>
          <button
            type="button"
            className={pageCss.actionButton}
            disabled={page >= totalPages || loading}
            onClick={() => { setPage(current => Math.min(totalPages, current + 1)) }}
          >
            {t('knowledge.chunksNext')}
          </button>
        </div>
      ) : null}
    </section>
  )
}
