/**
 * Plain-language knowledge base management workspace.
 * Keeps daily operations (upload, inspect split content, approve/enable,
 * remove from search, restore, test search, and index release governance)
 * clear while hiding technical processing details behind progressive disclosure.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  IconRefreshOutlineRegular,
  Modal,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type {
  AgriKnowledgeCategory,
  AgriKnowledgeChunksResult,
  AgriKnowledgeDocument,
  AgriKnowledgeDocumentDetail,
  AgriKnowledgeIndexCanaryResult,
  AgriKnowledgeIndexRelease,
  AgriKnowledgeIndexReleaseListResult,
  AgriKnowledgeListQuery,
  AgriKnowledgeListResult,
  AgriKnowledgePurgeExpiredResult,
  AgriKnowledgeTestRetrieveResult,
  AgriKnowledgeUpdateRequest,
  AgriKnowledgeUploadRequest,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import { analysisPrompt } from '../../contract/analysis.ts'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './KnowledgeManagerView.module.css'
import { KnowledgeUploadModal } from './KnowledgeUploadModal.tsx'
import { KnowledgePipelineTimeline } from './KnowledgePipelineTimeline.tsx'
import { KnowledgeChunksPanel } from './KnowledgeChunksPanel.tsx'
import { KnowledgeTestRetrievePanel, type KnowledgeRetrieveFilters } from './KnowledgeTestRetrievePanel.tsx'
import { KnowledgeIndexReleasesPanel } from './KnowledgeIndexReleasesPanel.tsx'

/** Injected Host RPC methods for knowledge management. */
export interface KnowledgeManagerActions {
  readonly listKnowledgeDocuments?: ((query?: AgriKnowledgeListQuery) => Promise<AgriKnowledgeListResult>) | undefined
  readonly uploadKnowledgeDocument?: ((request: AgriKnowledgeUploadRequest) => Promise<AgriKnowledgeDocumentDetail>) | undefined
  readonly getKnowledgeDocumentDetail?: ((documentId: string) => Promise<AgriKnowledgeDocumentDetail>) | undefined
  readonly listKnowledgeChunks?: ((
    documentId: string,
    level?: 'child' | 'parent',
    page?: number,
    pageSize?: number,
  ) => Promise<AgriKnowledgeChunksResult>) | undefined
  readonly updateKnowledgeDocument?: ((
    documentId: string,
    patch: AgriKnowledgeUpdateRequest,
  ) => Promise<AgriKnowledgeDocumentDetail>) | undefined
  readonly reviewKnowledgeDocument?: ((
    documentId: string,
    action: 'approve' | 'reject',
    comment?: string,
  ) => Promise<AgriKnowledgeDocumentDetail>) | undefined
  readonly disableKnowledgeDocument?: ((
    documentId: string,
    mode?: 'disabled' | 'deleted',
    reason?: string,
  ) => Promise<AgriKnowledgeDocumentDetail>) | undefined
  readonly reprocessKnowledgeDocument?: ((
    documentId: string,
    chunkSize?: number,
    chunkOverlap?: number,
  ) => Promise<AgriKnowledgeDocumentDetail>) | undefined
  readonly purgeExpiredKnowledgeVectors?: (() => Promise<AgriKnowledgePurgeExpiredResult>) | undefined
  readonly testKnowledgeRetrieve?: ((
    query: string,
    topK?: number,
    filters?: KnowledgeRetrieveFilters,
    indexVersion?: string,
  ) => Promise<AgriKnowledgeTestRetrieveResult>) | undefined
  readonly listKnowledgeIndexReleases?: (() => Promise<AgriKnowledgeIndexReleaseListResult>) | undefined
  readonly rebuildKnowledgeIndexRelease?: ((targetVersion: string, notes?: string) => Promise<AgriKnowledgeIndexRelease>) | undefined
  readonly canaryEvalKnowledgeIndexRelease?: (
    (indexVersion: string, queries: readonly string[], topK?: number) => Promise<AgriKnowledgeIndexCanaryResult>
  ) | undefined
  readonly activateKnowledgeIndexRelease?: ((indexVersion: string) => Promise<AgriKnowledgeIndexRelease>) | undefined
  readonly rollbackKnowledgeIndexRelease?: ((targetVersion?: string) => Promise<AgriKnowledgeIndexRelease>) | undefined
}

/** Props for KnowledgeManagerView. */
export interface KnowledgeManagerViewProps extends KnowledgeManagerActions {
  readonly t: TranslateNS<'scene'>
}

type DetailTab = 'overview' | 'chunks' | 'retrieve' | 'indexes'
type QuickStatusFilter = 'all' | 'active' | 'pending' | 'disabled' | 'expired'

const PAGE_SIZE = 20

const CATEGORIES: readonly { readonly value: AgriKnowledgeCategory; readonly labelKey: SceneKey }[] = [
  { value: 'material', labelKey: 'knowledge.catMaterial' },
  { value: 'rule', labelKey: 'knowledge.catRule' },
  { value: 'growth_advice', labelKey: 'knowledge.catGrowthAdvice' },
  { value: 'case', labelKey: 'knowledge.catCase' },
  { value: 'expert_exp', labelKey: 'knowledge.catExpertExp' },
  { value: 'template', labelKey: 'knowledge.catTemplate' },
  { value: 'indicator', labelKey: 'knowledge.catIndicator' },
]

function categoryLabelKey(category: string): SceneKey {
  const found = CATEGORIES.find(item => item.value === category)
  return found?.labelKey ?? 'knowledge.catMaterial'
}

const GROWTH_STAGE_KEYS: Record<string, SceneKey> = {
  emergence: 'gov.stageEmergence', seedling: 'gov.stageSeedling', jointing: 'gov.stageJointing',
  tasseling_silking: 'gov.stageTasseling', pollination: 'gov.stagePollination',
  grain_filling: 'gov.stageFilling', maturity: 'gov.stageMaturity',
}

/**
 * Resolve the display label and growth-phase accent of one free-form growth-scope tag.
 * @param tag - Growth-scope tag as stored on the document, either a stage code or a stage name.
 * @param t - Scene locale translator used to recognize localized stage names.
 * @returns Readable stage label plus the leaf/gold/soil phase, or a null phase for unrecognized tags.
 */
export function growthScopeTag(
  tag: string,
  t: TranslateNS<'scene'>,
): { readonly label: string; readonly phase: 'leaf' | 'gold' | 'soil' | null } {
  const key = GROWTH_STAGE_KEYS[tag]
  const label = key === undefined ? tag : t(key)
  const leaf = new Set(['emergence', 'seedling', 'jointing', t('gov.stageEmergence'), t('gov.stageSeedling'), t('gov.stageJointing')])
  const gold = new Set(['tasseling_silking', 'pollination', t('gov.stageTasseling'), t('gov.stagePollination')])
  const soil = new Set(['grain_filling', 'maturity', t('gov.stageFilling'), t('gov.stageMaturity')])
  const phase = leaf.has(tag) ? 'leaf' : gold.has(tag) ? 'gold' : soil.has(tag) ? 'soil' : null
  return { label, phase }
}

function stageChipClass(phase: 'leaf' | 'gold' | 'soil' | null): string {
  const base = pageCss.stageChip ?? ''
  if (phase === 'leaf') return `${base} ${pageCss.stageChipLeaf ?? ''}`
  if (phase === 'gold') return `${base} ${pageCss.stageChipGold ?? ''}`
  if (phase === 'soil') return `${base} ${pageCss.stageChipSoil ?? ''}`
  return base
}

function isProcessingStatus(status: string): boolean {
  return status === 'queued' || status === 'parsing' || status === 'chunking' || status === 'embedding'
}

function primaryStatusBadge(doc: AgriKnowledgeDocument): { readonly labelKey: SceneKey; readonly className: string } {
  if (isProcessingStatus(doc.pipelineStatus)) {
    return { labelKey: 'knowledge.kpiProcessing', className: pageCss.badgeWarn ?? '' }
  }
  if (doc.pipelineStatus === 'failed') {
    return { labelKey: 'knowledge.statusFailed', className: pageCss.badgeDanger ?? '' }
  }
  if (doc.lifecycleStatus !== 'active') {
    return { labelKey: 'knowledge.statusDisabled', className: pageCss.badgeNeutral ?? '' }
  }
  if (doc.isExpired) {
    return { labelKey: 'knowledge.statusExpired', className: pageCss.badgeDanger ?? '' }
  }
  if (doc.isSearchable) {
    return { labelKey: 'knowledge.statusSearchable', className: pageCss.badgeSuccess ?? '' }
  }
  if (doc.reviewStatus === 'rejected') {
    return { labelKey: 'knowledge.statusRejected', className: pageCss.badgeDanger ?? '' }
  }
  return { labelKey: 'knowledge.statusPendingReview', className: pageCss.badgeWarn ?? '' }
}

function reviewActionLabelKey(action: string): SceneKey {
  if (action === 'approve') return 'knowledge.actionApproveLog'
  if (action === 'reject') return 'knowledge.actionRejectLog'
  if (action === 'disable' || action === 'soft_delete') return 'knowledge.actionDisableLog'
  if (action === 'restore') return 'knowledge.actionRestoreLog'
  return 'knowledge.actionPurgeLog'
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  return iso.slice(0, 16)
}

function toOffsetIso(localValue: string): string {
  const trimmed = localValue.trim()
  if (trimmed.length === 16) return `${trimmed}:00+08:00`
  return trimmed
}

function splitTags(raw: string): string[] {
  return raw
    .split(/[,，\s]+/)
    .map(part => part.trim())
    .filter(part => part.length > 0)
}

function formatFileSize(bytes: number | null): string | null {
  if (bytes === null || bytes < 0) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function buildListQuery(
  categoryFilter: string,
  quickFilter: QuickStatusFilter,
  search: string,
  page: number,
): AgriKnowledgeListQuery {
  return {
    ...(categoryFilter ? { category: categoryFilter } : {}),
    ...(quickFilter === 'active' ? { lifecycleStatus: 'active', reviewStatus: 'approved' } : {}),
    ...(quickFilter === 'pending' ? { lifecycleStatus: 'active', reviewStatus: 'pending_review' } : {}),
    ...(quickFilter === 'disabled' ? { lifecycleStatus: 'disabled' } : {}),
    ...(quickFilter === 'expired' ? { expiredOnly: true } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    page,
    pageSize: PAGE_SIZE,
  }
}

/**
 * Render the plain-language knowledge base administration workspace.
 * @param props - Locale helper and Host knowledge management RPC methods.
 * @returns Knowledge management view.
 */
export function KnowledgeManagerView({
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
}: KnowledgeManagerViewProps): ReactNode {
  const [listData, setListData] = useState<AgriKnowledgeListResult | null>(null)
  const [listLoading, setListLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [quickFilter, setQuickFilter] = useState<QuickStatusFilter>('all')
  const [page, setPage] = useState(1)

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)
  const [detail, setDetail] = useState<AgriKnowledgeDocumentDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailTab, setDetailTab] = useState<DetailTab>('overview')
  const [chunksRefreshKey, setChunksRefreshKey] = useState(0)
  const [knownIndexVersions, setKnownIndexVersions] = useState<readonly string[]>([])

  const [uploadOpen, setUploadOpen] = useState(false)
  const [disableModalOpen, setDisableModalOpen] = useState(false)
  const [disableReason, setDisableReason] = useState('')
  const [reviewComment, setReviewComment] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [purgingExpired, setPurgingExpired] = useState(false)

  const [editTitle, setEditTitle] = useState('')
  const [editCategory, setEditCategory] = useState<AgriKnowledgeCategory>('material')
  const [editSourceOrg, setEditSourceOrg] = useState('')
  const [editAuthorityNote, setEditAuthorityNote] = useState('')
  const [editValidFrom, setEditValidFrom] = useState('')
  const [editValidTo, setEditValidTo] = useState('')
  const [editAreaScope, setEditAreaScope] = useState('')
  const [editGrowthScope, setEditGrowthScope] = useState('')
  const [editHazardType, setEditHazardType] = useState('')
  const [editIsAuthoritative, setEditIsAuthoritative] = useState(false)
  const [savingMeta, setSavingMeta] = useState(false)

  const listSeqRef = useRef(0)
  const detailSeqRef = useRef(0)

  const loadList = useCallback(async (silent = false): Promise<void> => {
    if (listKnowledgeDocuments === undefined) return
    const seq = ++listSeqRef.current
    if (!silent) setListLoading(true)
    setError(null)
    try {
      const result = await listKnowledgeDocuments(buildListQuery(categoryFilter, quickFilter, search, page))
      if (listSeqRef.current !== seq) return
      setListData(result)
      setSelectedDocId(current => {
        if (current !== null && result.items.some(item => item.documentId === current)) {
          return current
        }
        return result.items[0]?.documentId ?? null
      })
    } catch (err: unknown) {
      if (listSeqRef.current !== seq) return
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.loadFailed'))
    } finally {
      if (!silent && listSeqRef.current === seq) setListLoading(false)
    }
  }, [categoryFilter, listKnowledgeDocuments, page, quickFilter, search, t])

  const loadDetail = useCallback(async (docId: string, silent = false): Promise<void> => {
    if (getKnowledgeDocumentDetail === undefined) return
    const seq = ++detailSeqRef.current
    if (!silent) setDetailLoading(true)
    try {
      const data = await getKnowledgeDocumentDetail(docId)
      if (detailSeqRef.current !== seq) return
      setDetail(data)
    } catch (err: unknown) {
      if (detailSeqRef.current !== seq) return
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.loadFailed'))
    } finally {
      if (!silent && detailSeqRef.current === seq) setDetailLoading(false)
    }
  }, [getKnowledgeDocumentDetail, t])

  useEffect(() => {
    void loadList()
  }, [loadList])

  useEffect(() => {
    if (selectedDocId === null) {
      setDetail(null)
      return
    }
    void loadDetail(selectedDocId)
  }, [loadDetail, selectedDocId])

  useEffect(() => {
    if (detail === null) return
    const doc = detail.document
    setEditTitle(doc.title)
    setEditCategory((CATEGORIES.some(c => c.value === doc.category) ? doc.category : 'material') as AgriKnowledgeCategory)
    setEditSourceOrg(doc.sourceOrg)
    setEditAuthorityNote(doc.authorityNote ?? '')
    setEditValidFrom(toDatetimeLocalValue(doc.validFrom))
    setEditValidTo(toDatetimeLocalValue(doc.validTo))
    setEditAreaScope(doc.areaScope.join(', '))
    setEditGrowthScope(doc.growthScope.join(', '))
    setEditHazardType(doc.hazardType.join(', '))
    setEditIsAuthoritative(doc.isAuthoritative)
  }, [detail?.document.documentId, detail?.document.updatedAt])

  const hasRunningJobs = (listData?.items.some(item => isProcessingStatus(item.pipelineStatus)) ?? false)
    || (detail !== null && isProcessingStatus(detail.document.pipelineStatus))

  useEffect(() => {
    if (!hasRunningJobs) return
    const timer = setInterval(() => {
      void loadList(true)
      if (selectedDocId !== null) {
        void loadDetail(selectedDocId, true)
      }
    }, 2000)
    return () => { clearInterval(timer) }
  }, [hasRunningJobs, loadDetail, loadList, selectedDocId])

  if (listKnowledgeDocuments === undefined) {
    return <div className={pageCss.centeredState}>{t('knowledge.unavailable')}</div>
  }

  const handleUpload = async (request: AgriKnowledgeUploadRequest): Promise<void> => {
    if (uploadKnowledgeDocument === undefined) return
    const created = await uploadKnowledgeDocument(request)
    setQuickFilter('all')
    setPage(1)
    setSelectedDocId(created.document.documentId)
    setDetail(created)
    setDetailTab('overview')
    setChunksRefreshKey(value => value + 1)
    await loadList(true)
  }

  const handleReview = async (action: 'approve' | 'reject'): Promise<void> => {
    if (reviewKnowledgeDocument === undefined || detail === null) return
    setActionBusy(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await reviewKnowledgeDocument(detail.document.documentId, action, reviewComment)
      setDetail(updated)
      setReviewComment('')
      setChunksRefreshKey(value => value + 1)
      await loadList(true)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setActionBusy(false)
    }
  }

  const handleConfirmDisable = async (): Promise<void> => {
    if (disableKnowledgeDocument === undefined || detail === null) return
    setActionBusy(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await disableKnowledgeDocument(detail.document.documentId, 'disabled', disableReason)
      setDetail(updated)
      setDisableModalOpen(false)
      setDisableReason('')
      setChunksRefreshKey(value => value + 1)
      await loadList(true)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setActionBusy(false)
    }
  }

  const handleReprocess = async (chunkSize: number, chunkOverlap: number): Promise<void> => {
    if (reprocessKnowledgeDocument === undefined || detail === null) return
    setActionBusy(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await reprocessKnowledgeDocument(detail.document.documentId, chunkSize, chunkOverlap)
      setDetail(updated)
      setChunksRefreshKey(value => value + 1)
      await loadList(true)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setActionBusy(false)
    }
  }

  const handleSaveMeta = async (): Promise<void> => {
    if (updateKnowledgeDocument === undefined || detail === null) return
    setSavingMeta(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateKnowledgeDocument(detail.document.documentId, {
        title: editTitle.trim() || detail.document.title,
        category: editCategory,
        sourceOrg: editSourceOrg.trim(),
        authorityNote: editAuthorityNote.trim(),
        areaScope: splitTags(editAreaScope),
        growthScope: splitTags(editGrowthScope),
        hazardType: splitTags(editHazardType),
        isAuthoritative: editIsAuthoritative,
        ...(editValidFrom.trim() === ''
          ? { clearValidFrom: true }
          : { validFrom: toOffsetIso(editValidFrom) }),
        ...(editValidTo.trim() === ''
          ? { clearValidTo: true }
          : { validTo: toOffsetIso(editValidTo) }),
      })
      setDetail(updated)
      setNotice(t('knowledge.metaSaved'))
      await loadList(true)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setSavingMeta(false)
    }
  }

  const handlePurgeExpired = async (): Promise<void> => {
    if (purgeExpiredKnowledgeVectors === undefined) return
    setPurgingExpired(true)
    setError(null)
    setNotice(null)
    try {
      const res = await purgeExpiredKnowledgeVectors()
      setNotice(
        analysisPrompt(t('knowledge.purgeResult'), {
          docs: String(res.purgedDocumentIds.length),
          vectors: String(res.purgedVectorCount),
        }),
      )
      setChunksRefreshKey(value => value + 1)
      await loadList(true)
      if (selectedDocId !== null) await loadDetail(selectedDocId, true)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message !== '' ? err.message : t('knowledge.actionFailed'))
    } finally {
      setPurgingExpired(false)
    }
  }

  const stats = listData?.stats
  const totalPages = listData === null ? 1 : Math.max(1, Math.ceil(listData.total / Math.max(1, listData.pageSize)))
  const doc = detail?.document ?? null
  const formattedSize = doc === null ? null : formatFileSize(doc.fileSizeBytes)

  return (
    <>
      <div className={css.categoryShelf}>
        <button
          type="button"
          className={categoryFilter === '' ? `${pageCss.chip} ${pageCss.chipActive}` : pageCss.chip}
          onClick={() => { setCategoryFilter(''); setPage(1) }}
        >
          {t('knowledge.filterCategoryAll')}
        </button>
        {CATEGORIES.map(item => (
          <button
            key={item.value}
            type="button"
            className={categoryFilter === item.value ? `${pageCss.chip} ${pageCss.chipActive}` : pageCss.chip}
            onClick={() => { setCategoryFilter(item.value); setPage(1) }}
          >
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      <div className={css.toolbar}>
        <div className={css.toolbarGroup}>
          {([
            ['all', 'knowledge.filterQuickAll'],
            ['active', 'knowledge.filterQuickActive'],
            ['pending', 'knowledge.filterQuickPending'],
            ['disabled', 'knowledge.filterQuickDisabled'],
            ['expired', 'knowledge.filterQuickExpired'],
          ] as const).map(([key, labelKey]) => (
            <button
              key={key}
              type="button"
              className={quickFilter === key ? `${pageCss.chip} ${pageCss.chipActive}` : pageCss.chip}
              onClick={() => {
                setQuickFilter(key)
                setPage(1)
              }}
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
        <div className={css.toolbarGroup}>
          <button
            type="button"
            className={pageCss.actionButton}
            disabled={listLoading}
            onClick={() => {
              void loadList()
              if (selectedDocId !== null) void loadDetail(selectedDocId)
            }}
          >
            <IconRefreshOutlineRegular size={14} />
            <span>{t('knowledge.refresh')}</span>
          </button>
          {purgeExpiredKnowledgeVectors !== undefined && (stats?.expiredDocuments ?? 0) > 0 ? (
            <button
              type="button"
              className={pageCss.actionButton}
              disabled={purgingExpired}
              onClick={() => { void handlePurgeExpired() }}
            >
              {purgingExpired ? t('knowledge.purging') : t('knowledge.purgeExpired')}
            </button>
          ) : null}
          {uploadKnowledgeDocument === undefined ? null : (
            <button
              type="button"
              className={`${pageCss.actionButton} ${pageCss.primaryButton}`}
              onClick={() => { setUploadOpen(true) }}
            >
              {t('knowledge.upload')}
            </button>
          )}
        </div>
      </div>

      {stats === undefined ? null : (
        <section className={pageCss.kpiStrip}>
          <button
            type="button"
            className={`${pageCss.kpiCard} ${pageCss.kpiCardInteractive}`}
            onClick={() => { setQuickFilter('all'); setPage(1) }}
          >
            <span className={pageCss.kpiLabel}>{t('knowledge.kpiTotal')}</span>
            <span className={pageCss.kpiValue}>{stats.totalDocuments}</span>
          </button>
          <button
            type="button"
            className={`${pageCss.kpiCard} ${pageCss.kpiCardInteractive}`}
            onClick={() => { setQuickFilter('active'); setPage(1) }}
          >
            <span className={pageCss.kpiLabel}>{t('knowledge.kpiSearchable')}</span>
            <span className={pageCss.kpiValue}>{stats.searchableDocuments}</span>
          </button>
          <button
            type="button"
            className={`${pageCss.kpiCard} ${pageCss.kpiCardInteractive}`}
            onClick={() => { setQuickFilter('pending'); setPage(1) }}
          >
            <span className={pageCss.kpiLabel}>{t('knowledge.kpiPendingReview')}</span>
            <span className={pageCss.kpiValue}>{stats.pendingReviewDocuments}</span>
          </button>
          <button
            type="button"
            className={`${pageCss.kpiCard} ${pageCss.kpiCardInteractive}`}
            onClick={() => {
              setQuickFilter(stats.disabledDocuments > 0 ? 'disabled' : 'expired')
              setPage(1)
            }}
          >
            <span className={pageCss.kpiLabel}>{t('knowledge.kpiDisabledExpired')}</span>
            <span className={pageCss.kpiValue}>{stats.disabledDocuments + stats.expiredDocuments}</span>
          </button>
        </section>
      )}

      {error === null ? null : (
        <div className={pageCss.noticeBar} role="alert">
          <span>{error}</span>
          <button type="button" className={pageCss.actionButton} onClick={() => { void loadList() }}>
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

      <div className={pageCss.bodyGrid}>
        <aside className={pageCss.rail}>
          <input
            type="search"
            className={pageCss.searchInput}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder={t('knowledge.searchPlaceholder')}
            aria-label={t('knowledge.searchPlaceholder')}
          />
          <div className={pageCss.catalogList}>
            {listLoading && listData === null ? (
              <p className={pageCss.emptyText}>{t('workbench.loading')}</p>
            ) : listData === null || listData.items.length === 0 ? (
              <p className={pageCss.emptyText}>{t('knowledge.emptyDocs')}</p>
            ) : listData.items.map((item) => {
              const selected = selectedDocId === item.documentId
              const status = primaryStatusBadge(item)
              return (
                <button
                  key={item.documentId}
                  type="button"
                  className={selected ? `${css.docCard} ${css.docCardSelected}` : css.docCard}
                  onClick={() => { setSelectedDocId(item.documentId) }}
                >
                  <div className={pageCss.catalogTop}>
                    <span className={css.docTitle}>{item.title}</span>
                    {item.isAuthoritative ? (
                      <span className={`${pageCss.badge} ${pageCss.badgeSuccess}`}>{t('knowledge.authoritativeBadge')}</span>
                    ) : null}
                    <span className={`${pageCss.badge} ${status.className}`}>{t(status.labelKey)}</span>
                  </div>
                  {item.growthScope.length > 0 || item.areaScope.length > 0 || item.hazardType.length > 0 ? (
                    <div className={css.tagRow}>
                      {item.growthScope.slice(0, 2).map((tag) => {
                        const stage = growthScopeTag(tag, t)
                        return (
                          <span key={`growth-${tag}`} className={stageChipClass(stage.phase)}>{stage.label}</span>
                        )
                      })}
                      {item.growthScope.length > 2 ? (
                        <span className={pageCss.metaInline}>+{item.growthScope.length - 2}</span>
                      ) : null}
                      {item.areaScope.slice(0, 2).map(tag => (
                        <span key={`area-${tag}`} className={`${pageCss.badge} ${pageCss.badgeNeutral}`}>{tag}</span>
                      ))}
                      {item.hazardType.slice(0, 2).map(tag => (
                        <span key={`hazard-${tag}`} className={`${pageCss.badge} ${pageCss.badgeWarn}`}>{tag}</span>
                      ))}
                    </div>
                  ) : null}
                  <div className={css.docMeta}>
                    <span>
                      {analysisPrompt(t('knowledge.docParagraphSummary'), {
                        category: t(categoryLabelKey(item.category)),
                        count: String(item.chunkCount),
                      })}
                    </span>
                    {item.validTo !== null && !item.isExpired ? (
                      <span>{t('knowledge.validUntil')}: {item.validTo.slice(0, 10)}</span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
          {listData !== null && totalPages > 1 ? (
            <div className={css.pager}>
              <button
                type="button"
                className={pageCss.actionButton}
                disabled={page <= 1 || listLoading}
                onClick={() => { setPage(current => Math.max(1, current - 1)) }}
              >
                {t('knowledge.chunksPrev')}
              </button>
              <span className={pageCss.mono}>
                {analysisPrompt(t('knowledge.chunksPageInfo'), {
                  page: String(page),
                  totalPages: String(totalPages),
                  total: String(listData.total),
                })}
              </span>
              <button
                type="button"
                className={pageCss.actionButton}
                disabled={page >= totalPages || listLoading}
                onClick={() => { setPage(current => Math.min(totalPages, current + 1)) }}
              >
                {t('knowledge.chunksNext')}
              </button>
            </div>
          ) : null}
        </aside>

        <main className={pageCss.workspace}>
          <div className={pageCss.sectionHeader}>
            <div className={css.subTabs} role="tablist" aria-label={t('knowledge.navTitle')}>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'overview'}
                className={detailTab === 'overview' ? `${css.subTab} ${css.subTabActive}` : css.subTab}
                onClick={() => { setDetailTab('overview') }}
              >
                {t('knowledge.tabOverview')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'chunks'}
                className={detailTab === 'chunks' ? `${css.subTab} ${css.subTabActive}` : css.subTab}
                onClick={() => { setDetailTab('chunks') }}
              >
                {t('knowledge.tabChunks')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'retrieve'}
                className={detailTab === 'retrieve' ? `${css.subTab} ${css.subTabActive}` : css.subTab}
                onClick={() => { setDetailTab('retrieve') }}
              >
                {t('knowledge.tabRetrieve')}
              </button>
              {listKnowledgeIndexReleases !== undefined ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'indexes'}
                  className={detailTab === 'indexes' ? `${css.subTab} ${css.subTabActive}` : css.subTab}
                  onClick={() => { setDetailTab('indexes') }}
                >
                  {t('knowledge.tabIndexes')}
                </button>
              ) : null}
            </div>
          </div>

          {detailTab === 'indexes' && listKnowledgeIndexReleases !== undefined ? (
            <KnowledgeIndexReleasesPanel
              t={t}
              listKnowledgeIndexReleases={listKnowledgeIndexReleases}
              rebuildKnowledgeIndexRelease={rebuildKnowledgeIndexRelease}
              canaryEvalKnowledgeIndexRelease={canaryEvalKnowledgeIndexRelease}
              activateKnowledgeIndexRelease={activateKnowledgeIndexRelease}
              rollbackKnowledgeIndexRelease={rollbackKnowledgeIndexRelease}
              onReleasesLoaded={setKnownIndexVersions}
            />
          ) : detailTab === 'retrieve' ? (
            testKnowledgeRetrieve === undefined ? (
              <div className={pageCss.centeredState}>{t('knowledge.unavailable')}</div>
            ) : (
              <KnowledgeTestRetrievePanel
                t={t}
                indexVersions={knownIndexVersions}
                testKnowledgeRetrieve={testKnowledgeRetrieve}
              />
            )
          ) : detail === null || doc === null ? (
            <div className={pageCss.centeredState}>
              {detailLoading ? t('workbench.loading') : t('knowledge.selectDocHint')}
            </div>
          ) : detailTab === 'chunks' ? (
            listKnowledgeChunks === undefined ? (
              <div className={pageCss.centeredState}>{t('knowledge.unavailable')}</div>
            ) : (
              <KnowledgeChunksPanel
                t={t}
                documentId={doc.documentId}
                refreshKey={chunksRefreshKey}
                listKnowledgeChunks={listKnowledgeChunks}
              />
            )
          ) : (
            <>
              <section className={pageCss.riskCard}>
                <div className={pageCss.sectionHeader}>
                  <div className={pageCss.titleRow}>
                    <h2 className={pageCss.sectionTitle}>{doc.title}</h2>
                    <span className={`${pageCss.badge} ${primaryStatusBadge(doc).className}`}>
                      {t(primaryStatusBadge(doc).labelKey)}
                    </span>
                    <span className={`${pageCss.badge} ${pageCss.badgeNeutral}`}>
                      {t(categoryLabelKey(doc.category))}
                    </span>
                    {doc.isAuthoritative ? (
                      <span className={`${pageCss.badge} ${pageCss.badgeSuccess}`}>
                        {t('knowledge.authoritativeBadge')}
                      </span>
                    ) : null}
                  </div>
                  {doc.originalFilename ? (
                    <span className={pageCss.metaInline}>{doc.originalFilename}</span>
                  ) : null}
                </div>

                {doc.sourceOrg !== '' || (doc.authorityNote !== null && doc.authorityNote !== '') ? (
                  <div className={css.docSource}>
                    {doc.sourceOrg !== '' ? <span className={css.docSourceOrg}>{doc.sourceOrg}</span> : null}
                    {doc.authorityNote !== null && doc.authorityNote !== '' ? (
                      <span className={pageCss.metaInline}>{doc.authorityNote}</span>
                    ) : null}
                  </div>
                ) : null}

                <div className={css.docMeta}>
                  <span>
                    {t('knowledge.validityWindow')}: {doc.validFrom === null && doc.validTo === null
                      ? t('knowledge.validityPermanent')
                      : `${doc.validFrom === null ? '—' : doc.validFrom.slice(0, 10)} – ${doc.validTo === null ? '—' : doc.validTo.slice(0, 10)}`}
                  </span>
                  <span className={pageCss.mono}>{t('knowledge.metaIndexVersion')}: {doc.indexVersion}</span>
                  {doc.embeddingModel ? <span className={pageCss.mono}>{doc.embeddingModel}</span> : null}
                  {formattedSize !== null ? <span>{t('knowledge.metaFileSize')}: {formattedSize}</span> : null}
                  {doc.createdBy ? <span className={pageCss.mono}>{t('knowledge.metaCreatedBy')}: {doc.createdBy}</span> : null}
                </div>

                {doc.areaScope.length > 0 || doc.growthScope.length > 0 || doc.hazardType.length > 0 ? (
                  <div className={css.tagRow}>
                    {doc.areaScope.map(tag => (
                      <span key={`area-${tag}`} className={`${pageCss.badge} ${pageCss.badgeNeutral}`}>{tag}</span>
                    ))}
                    {doc.growthScope.map((tag) => {
                      const stage = growthScopeTag(tag, t)
                      return (
                        <span key={`growth-${tag}`} className={stageChipClass(stage.phase)}>{stage.label}</span>
                      )
                    })}
                    {doc.hazardType.map(tag => (
                      <span key={`hazard-${tag}`} className={`${pageCss.badge} ${pageCss.badgeWarn}`}>{tag}</span>
                    ))}
                  </div>
                ) : null}

                {doc.duplicateOf !== null ? (
                  <div className={css.noticeWarn} role="status">
                    <span>{analysisPrompt(t('knowledge.duplicateNotice'), { id: doc.duplicateOf })}</span>
                  </div>
                ) : null}

                {doc.lifecycleStatus !== 'active' ? (
                  <div className={css.noticeWarn} role="status">
                    <span>{analysisPrompt(t('knowledge.disabledInfo'), { reason: doc.disabledReason || '—' })}</span>
                    {doc.disabledAt ? <span className={pageCss.mono}>{doc.disabledAt.slice(0, 19).replace('T', ' ')}</span> : null}
                  </div>
                ) : null}

                {doc.lifecycleStatus === 'active' && reviewKnowledgeDocument !== undefined ? (
                  <div className={css.field}>
                    <span className={css.fieldLabel}>{t('knowledge.reviewTitle')}</span>
                    <input
                      type="text"
                      className={css.textInput}
                      value={reviewComment}
                      onChange={(event) => { setReviewComment(event.target.value) }}
                      placeholder={t('knowledge.reviewCommentPlaceholder')}
                    />
                  </div>
                ) : null}

                <div className={css.toolbarGroup}>
                  {reviewKnowledgeDocument !== undefined && doc.lifecycleStatus === 'active' && !doc.isSearchable ? (
                    <button
                      type="button"
                      className={`${pageCss.actionButton} ${css.successButton}`}
                      disabled={
                        actionBusy
                        || doc.pipelineStatus !== 'completed'
                        || doc.activeVectorCount <= 0
                      }
                      onClick={() => { void handleReview('approve') }}
                    >
                      {t('knowledge.reviewApprove')}
                    </button>
                  ) : null}
                  {reviewKnowledgeDocument !== undefined && doc.lifecycleStatus === 'active' && doc.reviewStatus === 'pending_review' ? (
                    <button
                      type="button"
                      className={pageCss.actionButton}
                      disabled={actionBusy}
                      onClick={() => { void handleReview('reject') }}
                    >
                      {t('knowledge.reviewReject')}
                    </button>
                  ) : null}
                  {disableKnowledgeDocument !== undefined && doc.lifecycleStatus === 'active' ? (
                    <button
                      type="button"
                      className={`${pageCss.actionButton} ${css.dangerButton}`}
                      disabled={actionBusy}
                      onClick={() => { setDisableModalOpen(true) }}
                    >
                      {t('knowledge.actionDisable')}
                    </button>
                  ) : null}
                  {reprocessKnowledgeDocument !== undefined
                    && doc.lifecycleStatus !== 'active'
                    && doc.sourceKind !== 'knowledgebase_extract' ? (
                    <button
                      type="button"
                      className={`${pageCss.actionButton} ${css.successButton}`}
                      disabled={actionBusy}
                      onClick={() => {
                        void handleReprocess(detail.latestJob?.chunkSize ?? 500, detail.latestJob?.chunkOverlap ?? 80)
                      }}
                    >
                      {t('knowledge.actionRestore')}
                    </button>
                  ) : null}
                </div>
              </section>

              {updateKnowledgeDocument === undefined ? null : (
                <section className={pageCss.chartCard}>
                  <div className={pageCss.sectionHeader}>
                    <h3 className={pageCss.sectionTitle}>{t('knowledge.metaTitle')}</h3>
                    <button
                      type="button"
                      className={pageCss.actionButton}
                      disabled={savingMeta}
                      onClick={() => { void handleSaveMeta() }}
                    >
                      {savingMeta ? t('knowledge.metaSaving') : t('knowledge.metaSave')}
                    </button>
                  </div>
                  <div className={css.formGrid}>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.uploadTitleLabel')}</span>
                      <input
                        type="text"
                        className={css.textInput}
                        value={editTitle}
                        onChange={(event) => { setEditTitle(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.uploadCategoryLabel')}</span>
                      <select
                        className={css.textInput}
                        aria-label={t('knowledge.metaTitle') + ' ' + t('knowledge.uploadCategoryLabel')}
                        value={editCategory}
                        onChange={(event) => { setEditCategory(event.target.value as AgriKnowledgeCategory) }}
                      >
                        {CATEGORIES.map(item => (
                          <option key={item.value} value={item.value}>{t(item.labelKey)}</option>
                        ))}
                      </select>
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaSourceOrg')}</span>
                      <input
                        type="text"
                        className={css.textInput}
                        value={editSourceOrg}
                        onChange={(event) => { setEditSourceOrg(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaAuthorityNote')}</span>
                      <input
                        type="text"
                        className={css.textInput}
                        value={editAuthorityNote}
                        onChange={(event) => { setEditAuthorityNote(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaValidFrom')}</span>
                      <input
                        type="datetime-local"
                        className={css.textInput}
                        value={editValidFrom}
                        onChange={(event) => { setEditValidFrom(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaValidTo')}</span>
                      <input
                        type="datetime-local"
                        className={css.textInput}
                        value={editValidTo}
                        onChange={(event) => { setEditValidTo(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaAreaScope')}</span>
                      <input
                        type="text"
                        className={css.textInput}
                        value={editAreaScope}
                        onChange={(event) => { setEditAreaScope(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaGrowthScope')}</span>
                      <input
                        type="text"
                        className={css.textInput}
                        value={editGrowthScope}
                        onChange={(event) => { setEditGrowthScope(event.target.value) }}
                      />
                    </label>
                    <label className={css.field}>
                      <span className={css.fieldLabel}>{t('knowledge.metaHazardType')}</span>
                      <input
                        type="text"
                        className={css.textInput}
                        value={editHazardType}
                        onChange={(event) => { setEditHazardType(event.target.value) }}
                      />
                    </label>
                    <label className={css.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={editIsAuthoritative}
                        onChange={(event) => { setEditIsAuthoritative(event.target.checked) }}
                      />
                      <span>{t('knowledge.metaAuthoritative')}</span>
                    </label>
                  </div>
                </section>
              )}

              <KnowledgePipelineTimeline
                t={t}
                document={doc}
                latestJob={detail.latestJob}
                jobs={detail.jobs}
                busy={actionBusy}
                onReprocess={handleReprocess}
              />

              <section className={pageCss.evidenceCard}>
                <h3 className={pageCss.sectionTitle}>{t('knowledge.reviewLogsTitle')}</h3>
                {detail.reviewLogs.length === 0 ? (
                  <p className={pageCss.emptyText}>{t('knowledge.reviewLogsEmpty')}</p>
                ) : (
                  <ul className={pageCss.evidenceList}>
                    {detail.reviewLogs.map(log => (
                      <li key={log.reviewId} className={pageCss.evidenceRow}>
                        <span className={`${pageCss.badge} ${pageCss.badgeNeutral}`}>{t(reviewActionLabelKey(log.action))}</span>
                        <span className={pageCss.evidenceDesc}>{log.comment ?? '—'}</span>
                        {log.createdAt ? <span className={pageCss.mono}>{log.createdAt.slice(0, 19).replace('T', ' ')}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      <KnowledgeUploadModal
        open={uploadOpen}
        t={t}
        onClose={() => { setUploadOpen(false) }}
        onUpload={handleUpload}
      />

      <Modal
        open={disableModalOpen}
        tone="warning"
        onClose={() => { if (!actionBusy) setDisableModalOpen(false) }}
        title={t('knowledge.disableModalTitle')}
        description={t('knowledge.disableModalDesc')}
        closeLabel={t('panel.close')}
        footer={(
          <div className={css.modalFooter}>
            <button
              type="button"
              className={pageCss.actionButton}
              disabled={actionBusy}
              onClick={() => { setDisableModalOpen(false) }}
            >
              {t('knowledge.cancel')}
            </button>
            <button
              type="button"
              className={`${pageCss.actionButton} ${css.dangerButton}`}
              disabled={actionBusy}
              onClick={() => { void handleConfirmDisable() }}
            >
              {t('knowledge.disableConfirm')}
            </button>
          </div>
        )}
      >
        <textarea
          data-modal-autofocus=""
          className={css.textareaInput}
          value={disableReason}
          onChange={(event) => { setDisableReason(event.target.value) }}
          placeholder={t('knowledge.disableReasonPlaceholder')}
        />
      </Modal>
    </>
  )
}
