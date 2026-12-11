/**
 * Plain-language test search panel allowing staff to verify which enabled
 * documents the assistant will find for a real question, with optional
 * scope filters, target index version, and score breakdown.
 */
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { AgriKnowledgeTestRetrieveResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import { analysisPrompt } from '../../contract/analysis.ts'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './KnowledgeManagerView.module.css'

/** Scope filters accepted by live knowledge retrieval verification. */
export interface KnowledgeRetrieveFilters {
  readonly stages?: readonly string[]
  readonly disasterTypes?: readonly string[]
  readonly regions?: readonly string[]
}

/** Props for KnowledgeTestRetrievePanel. */
export interface KnowledgeTestRetrievePanelProps {
  readonly t: TranslateNS<'scene'>
  readonly indexVersions?: readonly string[] | undefined
  readonly testKnowledgeRetrieve: (
    query: string,
    topK?: number,
    filters?: KnowledgeRetrieveFilters,
    indexVersion?: string,
  ) => Promise<AgriKnowledgeTestRetrieveResult>
}

function splitTags(raw: string): string[] {
  return raw
    .split(/[,，\s]+/)
    .map(part => part.trim())
    .filter(part => part.length > 0)
}

/**
 * Render a search box with optional scope/version filters to preview what
 * enabled knowledge the assistant can find.
 * @param props - Locale helper, optional version list, and live retrieval test callback.
 * @returns Test search panel.
 */
export function KnowledgeTestRetrievePanel({
  t,
  indexVersions,
  testKnowledgeRetrieve,
}: KnowledgeTestRetrievePanelProps): ReactNode {
  const [query, setQuery] = useState('')
  const [topK, setTopK] = useState(5)
  const [stagesInput, setStagesInput] = useState('')
  const [hazardsInput, setHazardsInput] = useState('')
  const [regionsInput, setRegionsInput] = useState('')
  const [indexVersionInput, setIndexVersionInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AgriKnowledgeTestRetrieveResult | null>(null)
  const [expandedParents, setExpandedParents] = useState<ReadonlySet<string>>(new Set())

  const handleSearch = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const trimmed = query.trim()
    if (trimmed.length === 0) return
    const stages = splitTags(stagesInput)
    const disasterTypes = splitTags(hazardsInput)
    const regions = splitTags(regionsInput)
    const ver = indexVersionInput.trim()
    const hasFilters = stages.length > 0 || disasterTypes.length > 0 || regions.length > 0
    const filters: KnowledgeRetrieveFilters | undefined = hasFilters
      ? {
          ...(stages.length > 0 ? { stages } : {}),
          ...(disasterTypes.length > 0 ? { disasterTypes } : {}),
          ...(regions.length > 0 ? { regions } : {}),
        }
      : undefined

    setLoading(true)
    setError(null)
    try {
      const response = hasFilters || ver.length > 0
        ? await testKnowledgeRetrieve(trimmed, topK, filters, ver.length > 0 ? ver : undefined)
        : await testKnowledgeRetrieve(trimmed, topK)
      setResult(response)
      setExpandedParents(new Set())
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setLoading(false)
    }
  }

  const toggleParent = (id: string): void => {
    setExpandedParents((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <section className={pageCss.chartCard}>
      <div className={pageCss.sectionHeader}>
        <h3 className={pageCss.sectionTitle}>{t('knowledge.retrieveTitle')}</h3>
        {result === null ? null : (
          <span className={pageCss.metaInline}>
            {analysisPrompt(t('knowledge.retrieveSummary'), {
              returned: String(result.returned),
              filtered: String(result.filteredRecords),
              total: String(result.totalRecords),
              ms: String(Math.round(result.totalMs)),
            })}
          </span>
        )}
      </div>

      <form className={css.chunkList} onSubmit={(event) => { void handleSearch(event) }}>
        <div className={css.toolbar}>
          <input
            type="search"
            className={css.textInput}
            style={{ flex: '1 1 280px' }}
            value={query}
            onChange={(event) => { setQuery(event.target.value) }}
            placeholder={t('knowledge.retrievePlaceholder')}
            aria-label={t('knowledge.retrievePlaceholder')}
          />
          <div className={css.toolbarGroup}>
            <select
              className={css.selectInput}
              value={topK}
              onChange={(event) => { setTopK(Number.parseInt(event.target.value, 10) || 5) }}
            >
              {[3, 5, 8, 10].map(k => (
                <option key={k} value={k}>{analysisPrompt(t('knowledge.retrieveTopK'), { k: String(k) })}</option>
              ))}
            </select>
            <button
              type="submit"
              className={`${pageCss.actionButton} ${pageCss.primaryButton}`}
              disabled={loading || query.trim().length === 0}
            >
              {loading ? t('knowledge.retrieveRunning') : t('knowledge.retrieveAction')}
            </button>
          </div>
        </div>

        <div className={css.filterRow}>
          <input
            type="text"
            className={css.textInput}
            value={stagesInput}
            onChange={(event) => { setStagesInput(event.target.value) }}
            placeholder={t('knowledge.retrieveFilterStages')}
            aria-label={t('knowledge.retrieveFilterStages')}
          />
          <input
            type="text"
            className={css.textInput}
            value={hazardsInput}
            onChange={(event) => { setHazardsInput(event.target.value) }}
            placeholder={t('knowledge.retrieveFilterHazards')}
            aria-label={t('knowledge.retrieveFilterHazards')}
          />
          <input
            type="text"
            className={css.textInput}
            value={regionsInput}
            onChange={(event) => { setRegionsInput(event.target.value) }}
            placeholder={t('knowledge.retrieveFilterRegions')}
            aria-label={t('knowledge.retrieveFilterRegions')}
          />
          {indexVersions !== undefined && indexVersions.length > 0 ? (
            <select
              className={css.selectInput}
              aria-label={t('knowledge.retrieveFilterIndexVersion')}
              value={indexVersionInput}
              onChange={(event) => { setIndexVersionInput(event.target.value) }}
            >
              <option value="">{t('knowledge.retrieveFilterIndexVersion')}</option>
              {indexVersions.map(ver => (
                <option key={ver} value={ver}>{ver}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              className={css.textInput}
              value={indexVersionInput}
              onChange={(event) => { setIndexVersionInput(event.target.value) }}
              placeholder={t('knowledge.retrieveFilterIndexVersion')}
              aria-label={t('knowledge.retrieveFilterIndexVersion')}
            />
          )}
        </div>
      </form>

      {error === null ? null : (
        <div className={pageCss.noticeBar} role="alert">
          <span>{error}</span>
        </div>
      )}

      {result === null ? null : result.evidence.length === 0 ? (
        <p className={pageCss.emptyText}>{t('knowledge.retrieveEmpty')}</p>
      ) : (
        <div className={css.chunkList}>
          {result.evidence.map((hit) => {
            const pageNo = typeof hit.anchor.page_no === 'number' ? hit.anchor.page_no : null
            const expanded = expandedParents.has(hit.id)
            const matchPct = Math.max(1, Math.min(100, Math.round(hit.rerankerScore * 100)))
            return (
              <article key={`${hit.rank}-${hit.id}`} className={css.chunkCard}>
                <div className={pageCss.sectionHeader}>
                  <div className={pageCss.titleRow}>
                    <span className={`${pageCss.badge} ${pageCss.badgeSuccess} ${pageCss.mono}`}>#{hit.rank}</span>
                    <span className={css.docTitle}>{hit.documentTitle ?? hit.sourceFile ?? hit.documentId ?? hit.id}</span>
                    {pageNo === null ? null : (
                      <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                        {t('knowledge.chunksPageLabel')} {pageNo}
                      </span>
                    )}
                  </div>
                  <div className={css.tagRow}>
                    {hit.denseScore !== null ? (
                      <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                        {analysisPrompt(t('knowledge.retrieveDenseScore'), { score: hit.denseScore.toFixed(3) })}
                      </span>
                    ) : null}
                    {hit.sparseScore !== null ? (
                      <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                        {analysisPrompt(t('knowledge.retrieveSparseScore'), { score: hit.sparseScore.toFixed(2) })}
                      </span>
                    ) : null}
                    <span className={`${pageCss.badge} ${pageCss.badgeNeutral} ${pageCss.mono}`}>
                      {analysisPrompt(t('knowledge.retrieveFinalScore'), { score: hit.rrfScore.toFixed(4) })}
                    </span>
                    <span className={`${pageCss.badge} ${pageCss.badgeSuccess}`}>
                      {analysisPrompt(t('knowledge.retrieveMatchPct'), { pct: String(matchPct) })}
                    </span>
                  </div>
                </div>
                {hit.titlePath ? <div className={css.fieldLabel}>{hit.titlePath}</div> : null}
                <pre className={css.chunkBody}>{hit.content}</pre>
                {hit.parentContent || (hit.relatedContext !== undefined && hit.relatedContext.length > 0) ? (
                  <div>
                    <button
                      type="button"
                      className={pageCss.chip}
                      onClick={() => { toggleParent(hit.id) }}
                    >
                      {expanded ? t('knowledge.retrieveHideParent') : t('knowledge.retrieveShowParent')}
                    </button>
                    {expanded ? (
                      <>
                        {hit.parentContent ? (
                          <div className={css.parentBox} style={{ marginTop: 8 }}>
                            <div className={css.fieldLabel} style={{ marginBottom: 4 }}>{t('knowledge.retrieveParentLabel')}</div>
                            <pre className={css.chunkBody}>{hit.parentContent}</pre>
                          </div>
                        ) : null}
                        {(hit.relatedContext ?? []).map(ctx => (
                          <div key={`${ctx.relation}-${ctx.parentId}`} className={css.parentBox} style={{ marginTop: 8 }}>
                            <div className={css.fieldLabel} style={{ marginBottom: 4 }}>
                              {ctx.relation === 'related_table_parent_ids'
                                ? t('knowledge.retrieveRelatedTable')
                                : t('knowledge.retrieveRelatedCondition')}
                            </div>
                            <pre className={css.chunkBody}>{ctx.content}</pre>
                          </div>
                        ))}
                      </>
                    ) : null}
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
