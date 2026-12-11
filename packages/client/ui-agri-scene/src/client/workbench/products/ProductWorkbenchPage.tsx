/**
 * Service product workbench for comparing saved evidence, citations, AI
 * pre-adoption section proposals (with server lockVersion + local unsaved edit
 * guards and local draft refresh recovery), and draft text.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime, SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {
  AgriAudience,
  AgriKnowledgeAnchorResult,
  AgriProductExportResult,
  AgriProductSection,
  AgriServiceProduct,
  AgriThematicMapImageResult,
  AgriWorkbenchProposalInput,
  AgriWorkbenchSnapshot,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import type { ServiceProductsTabParams } from '../../definition.tsx'
import {
  clearLocalProductDraft,
  computeTextDigest,
  emptyWorkbenchSnapshot,
  readLocalProductDraft,
  resolveProposalEffectiveStatus,
  writeLocalProductDraft,
  type ActivePageFocus,
  type LocalProductDraft,
  type ProductSectionPatchProposal,
  type ResourceInvalidationSignal,
} from '../../workbench-bridge.ts'
import { ModuleShellPlaceholder } from '../ModuleShellPlaceholder.tsx'
import { ProductFacts } from './ProductFacts.tsx'
import pageCss from '../AgriWorkbenchPage.module.css'
import css from './ProductWorkbenchPage.module.css'

type ProductAction = 'submit_review' | 'return' | 'approve' | 'publish' | 'void'
type ProductModuleTab = 'review' | 'stage_analysis' | 'material_gen' | 'history_archive' | 'service_stats'

/** Section-level AI collaboration request passed to the session chat bridge. */
export interface ProductSectionCollabRequest {
  readonly product: AgriServiceProduct
  readonly section: AgriProductSection
  readonly serverBody: string
  readonly promptHint: string
  readonly audience?: AgriAudience
}

/** Product selection, collaboration bridge, and authenticated actions supplied by registration. */
export interface ProductWorkbenchInjected {
  readonly workbenchSessionId?: string
  readonly hooks: {
    readonly workbench: HostObservable<AgriWorkbenchSnapshot>
    readonly proposals: HostObservable<Readonly<Record<string, ProductSectionPatchProposal>>>
    readonly invalidation: HostObservable<ResourceInvalidationSignal>
  }
  readonly selectProduct?: (productId: string) => void
  readonly reportFocus?: (focus: ActivePageFocus | null) => void
  readonly collaborateOnSection?: (request: ProductSectionCollabRequest) => void
  readonly deriveAudienceEdition?: (product: AgriServiceProduct, audience: 'agriculture' | 'grower', prompt: string) => Promise<void>
  readonly recordProposalStatus?: (proposal: AgriWorkbenchProposalInput) => Promise<void>
  readonly listServiceProducts: (status?: string) => Promise<AgriServiceProduct[]>
  readonly getServiceProduct: (productId: string) => Promise<AgriServiceProduct>
  readonly updateServiceProduct: (
    productId: string,
    expectedLockVersion: number,
    sections: readonly AgriProductSection[],
    title?: string,
  ) => Promise<AgriServiceProduct>
  readonly transitionServiceProduct: (
    productId: string,
    action: ProductAction,
    expectedLockVersion: number,
    expectedContentSha256: string,
    comment?: string,
    channel?: string,
  ) => Promise<AgriServiceProduct>
  readonly exportServiceProduct: (productId: string, format: 'docx' | 'pdf') => Promise<AgriProductExportResult>
  readonly fetchThematicMapImage: (artifactId: string) => Promise<AgriThematicMapImageResult>
  readonly fetchKnowledgeAnchor: (documentId: string, chunkId: string) => Promise<AgriKnowledgeAnchorResult>
}

type ProductWorkbenchInjectedFace = InjectFace<ProductWorkbenchInjected>

/** Slot runtime and injected actions of the service product management center tab. */
export type ProductWorkbenchPageProps =
  & Partial<PropsRuntime<'sidebar.right.pane.tab'>>
  & PropsLocale<'scene'>
  & Omit<ProductWorkbenchInjectedFace, 'useWorkbench' | 'useProposals' | 'useInvalidation'>
  & Partial<Pick<ProductWorkbenchInjectedFace, 'useWorkbench' | 'useProposals' | 'useInvalidation'>>
  & {
    readonly useProductSelection?: SnapshotSelectorHook<string | null> | undefined
  }

const statusKeys = new Map<string, SceneKey>([
  ['', 'products.statusAll'],
  ['draft', 'products.statusDraft'],
  ['pending_review', 'products.statusPending'],
  ['returned', 'products.statusReturned'],
  ['approved', 'products.statusApproved'],
  ['published', 'products.statusPublished'],
  ['voided', 'products.statusVoided'],
])

const AUDIENCE_KEYS: Record<AgriAudience, SceneKey> = {
  meteorology: 'collab.audienceMeteorology',
  agriculture: 'collab.audienceAgriculture',
  grower: 'collab.audienceGrower',
}

function readProductNavParams(params: unknown): ServiceProductsTabParams | null {
  if (typeof params !== 'object' || params === null || Array.isArray(params)) return null
  const rec = params as Record<string, unknown>
  return {
    ...(typeof rec.subTab === 'string' ? { subTab: rec.subTab as ProductModuleTab } : {}),
    ...(typeof rec.productId === 'string' && rec.productId !== '' ? { productId: rec.productId } : {}),
    ...(typeof rec.sectionCode === 'string' && rec.sectionCode !== '' ? { sectionCode: rec.sectionCode } : {}),
    ...(typeof rec.proposalId === 'string' && rec.proposalId !== '' ? { proposalId: rec.proposalId } : {}),
  }
}

const EMPTY_WORKBENCH = emptyWorkbenchSnapshot()
const EMPTY_PROPOSALS: Readonly<Record<string, ProductSectionPatchProposal>> = {}
const EMPTY_INVALIDATION: ResourceInvalidationSignal = { seq: 0, resources: [] }

/**
 * Open an exact saved product, including products outside the filtered list.
 * Supports session-scoped deep linking, real-time list refresh without losing
 * local edits, and AI pre-adoption section proposal review.
 * @param props - Workbench queries, current selection, and localized copy.
 * @returns The product list and three-column review.
 */
export function ProductWorkbenchPage(props: ProductWorkbenchPageProps) {
  const {
    t,
    workbenchSessionId,
    sessionId: runtimeSessionId,
    useTabInfo,
    useProductSelection,
    useWorkbench,
    useProposals,
    useInvalidation,
    selectProduct: externalSelectProduct,
    reportFocus,
    listServiceProducts,
    getServiceProduct,
  } = props
  const sessionId = workbenchSessionId ?? (runtimeSessionId === undefined ? 'default' : String(runtimeSessionId))

  const tabInfo = useTabInfo?.()
  const navParams = readProductNavParams(tabInfo?.tab.navigation.params)
  const navRevision = tabInfo?.tab.navigation.revision ?? 0
  const legacySelectedId = useProductSelection?.(value => value) ?? null
  const workbench = useWorkbench?.(value => value) ?? EMPTY_WORKBENCH
  const proposalsMap = useProposals?.(value => value) ?? EMPTY_PROPOSALS
  const invalidation = useInvalidation?.(value => value) ?? EMPTY_INVALIDATION

  const [activeTab, setActiveTab] = useState<ProductModuleTab>(navParams?.subTab ?? 'review')
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(navParams?.productId ?? null)
  const [focusedSectionCode, setFocusedSectionCode] = useState<string | null>(navParams?.sectionCode ?? null)
  const [highlightedProposalId, setHighlightedProposalId] = useState<string | null>(navParams?.proposalId ?? null)
  const [products, setProducts] = useState<AgriServiceProduct[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [revision, setRevision] = useState(0)
  const [listRevision, setListRevision] = useState(0)
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [detail, setDetail] = useState<AgriServiceProduct | null>(null)
  const [failedId, setFailedId] = useState<string | null>(null)
  const [remoteNewerLock, setRemoteNewerLock] = useState<number | null>(null)
  const dirtyRef = useRef(false)
  const lastInvalidationSeqRef = useRef(invalidation.seq)

  // Apply session-scoped deep-link navigation params whenever revision advances.
  useEffect(() => {
    if (navParams === null) return
    if (navParams.subTab !== undefined) setActiveTab(navParams.subTab)
    else if (navParams.productId !== undefined || navParams.proposalId !== undefined) setActiveTab('review')
    if (navParams.productId !== undefined) setLocalSelectedId(navParams.productId)
    if (navParams.sectionCode !== undefined) setFocusedSectionCode(navParams.sectionCode)
    if (navParams.proposalId !== undefined) setHighlightedProposalId(navParams.proposalId)
  }, [navParams?.subTab, navParams?.productId, navParams?.sectionCode, navParams?.proposalId, navRevision])

  useEffect(() => {
    if (legacySelectedId !== null) setActiveTab('review')
  }, [legacySelectedId])

  const selectedId = localSelectedId ?? legacySelectedId ?? products[0]?.productId ?? null
  const selected = detail?.productId === selectedId ? detail : null

  // Real-time resource invalidation: refresh list silently; preserve unsaved edits on open detail.
  useEffect(() => {
    if (invalidation.seq === lastInvalidationSeqRef.current) return
    lastInvalidationSeqRef.current = invalidation.seq
    if (!invalidation.resources.includes('products')) return
    setListRevision(value => value + 1)
    if (selectedId !== null && (invalidation.targetId === undefined || invalidation.targetId === selectedId)) {
      if (dirtyRef.current) {
        void getServiceProduct(selectedId).then(
          latest => {
            if (detail !== null && latest.lockVersion > detail.lockVersion) {
              setRemoteNewerLock(latest.lockVersion)
            }
          },
          () => {},
        )
      } else {
        setRevision(value => value + 1)
      }
    }
  }, [detail, getServiceProduct, invalidation.resources, invalidation.seq, invalidation.targetId, selectedId])

  useEffect(() => {
    let current = true
    setListStatus('loading')
    void listServiceProducts(statusFilter || undefined).then(
      items => {
        if (!current) return
        setProducts(items)
        setListStatus('ready')
      },
      () => { if (current) setListStatus('error') },
    )
    return () => { current = false }
  }, [listServiceProducts, listRevision, revision, statusFilter])

  useEffect(() => {
    if (selectedId === null) return
    let current = true
    setDetail(null)
    setFailedId(null)
    setRemoteNewerLock(null)
    void getServiceProduct(selectedId).then(
      product => { if (current) setDetail(product) },
      () => { if (current) setFailedId(selectedId) },
    )
    return () => { current = false }
  }, [getServiceProduct, revision, selectedId])

  const handleSelectProduct = useCallback((productId: string): void => {
    setLocalSelectedId(productId)
    setFocusedSectionCode(null)
    setHighlightedProposalId(null)
    setRemoteNewerLock(null)
    externalSelectProduct?.(productId)
  }, [externalSelectProduct])

  const updateProduct = (product: AgriServiceProduct): void => {
    setRemoteNewerLock(null)
    setDetail(previous => previous?.productId === product.productId ? product : previous)
    setProducts(previous => previous.flatMap(item => {
      if (item.productId !== product.productId) return [item]
      return statusFilter === '' || product.status === statusFilter ? [product] : []
    }))
  }

  const statusLabel = (status: string): string => {
    const key = statusKeys.get(status)
    return key === undefined ? status : t(key)
  }

  // Report page-level focus when not viewing a specific editable product (ProductReview overrides with section detail).
  useEffect(() => {
    if (reportFocus === undefined) return
    if (activeTab !== 'review' || selected === null) {
      reportFocus({ module: 'products', subTab: activeTab, dirty: false })
    }
  }, [activeTab, reportFocus, selected])

  return <div className={`${pageCss.page} ${css.page}`}>
    <header className={pageCss.pageHead}>
      <div className={pageCss.headingBlock}>
        <h1 className={pageCss.pageTitle}>{t('products.pageTitle')}</h1>
        <p className={pageCss.pageSubtitle}>{t('products.pageSubtitle')}</p>
        <div className={pageCss.govTabs} role="tablist" aria-label={t('products.pageTitle')}>
          {([
            ['review', 'products.tabReview'],
            ['stage_analysis', 'products.tabStageAnalysis'],
            ['material_gen', 'products.tabMaterialGen'],
            ['history_archive', 'products.tabHistoryArchive'],
            ['service_stats', 'products.tabServiceStats'],
          ] as const).map(([id, key]) => (
            <button
              key={id}
              type="button"
              role="tab"
              className={pageCss.secondaryBtn}
              aria-selected={activeTab === id}
              onClick={() => { setActiveTab(id) }}
            >
              {t(key)}
            </button>
          ))}
        </div>
      </div>
      {activeTab === 'review' ? (
        <div className={pageCss.headActions}>
          <select className={css.select} value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label={t('products.filterStatus')}>
            {[...statusKeys].map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
          </select>
          <button type="button" className={pageCss.actionButton} onClick={() => setRevision(value => value + 1)}>{t('knowledge.refresh')}</button>
        </div>
      ) : null}
    </header>
    {activeTab === 'review' ? (
      <div className={css.workspace}>
        <div className={css.layout}>
          <aside className={css.sidebar} aria-label={t('products.navTitle')}>
            {listStatus === 'loading' ? <p role="status">{t('products.loading')}</p> : null}
            {listStatus === 'error' ? <p role="alert">{t('products.loadFailed')}</p> : null}
            {listStatus === 'ready' && products.length === 0 ? <p>{t('products.empty')}</p> : null}
            {products.map(item => <button key={item.productId} type="button" className={css.productItem}
              aria-current={item.productId === selectedId || undefined} onClick={() => handleSelectProduct(item.productId)}>
              <strong>{item.title}</strong>
              <span className={css.productMeta}>
                {statusLabel(item.status)} · {t('products.versionNumber', { number: item.currentVersionNo })} · {t(AUDIENCE_KEYS[item.audience ?? 'meteorology'])}
              </span>
            </button>)}
          </aside>
          {selected !== null ? <ProductReview
            key={`${selected.productId}:${selected.lockVersion}`}
            {...props}
            sessionId={sessionId}
            product={selected}
            workbench={workbench}
            proposalsMap={proposalsMap}
            focusedSectionCode={focusedSectionCode}
            highlightedProposalId={highlightedProposalId}
            remoteNewerLock={remoteNewerLock}
            onFocusSection={setFocusedSectionCode}
            onDirtyChange={(isDirty) => { dirtyRef.current = isDirty }}
            onReloadServer={() => { setRemoteNewerLock(null); setRevision(value => value + 1) }}
            statusLabel={statusLabel(selected.status)}
            onChange={updateProduct}
          />
            : <p className={css.empty} role={failedId !== null && failedId === selectedId ? 'alert' : 'status'}>
              {selectedId === null ? t('products.selectHint') : failedId === selectedId ? t('products.detailFailed') : t('products.loadingDetail')}
            </p>}
        </div>
      </div>
    ) : null}
    {activeTab === 'stage_analysis' ? (
      <ModuleShellPlaceholder
        embedded
        t={t}
        titleKey="products.tabStageAnalysis"
        subtitleKey="products.stageAnalysis.subtitle"
        scopeKey="products.stageAnalysis.scope"
      />
    ) : null}
    {activeTab === 'material_gen' ? (
      <ModuleShellPlaceholder
        embedded
        t={t}
        titleKey="products.tabMaterialGen"
        subtitleKey="products.materialGen.subtitle"
        scopeKey="products.materialGen.scope"
      />
    ) : null}
    {activeTab === 'history_archive' ? (
      <ModuleShellPlaceholder
        embedded
        t={t}
        titleKey="products.tabHistoryArchive"
        subtitleKey="products.historyArchive.subtitle"
        scopeKey="products.historyArchive.scope"
      />
    ) : null}
    {activeTab === 'service_stats' ? (
      <ModuleShellPlaceholder
        embedded
        t={t}
        titleKey="products.tabServiceStats"
        subtitleKey="products.serviceStats.subtitle"
        scopeKey="products.serviceStats.scope"
      />
    ) : null}
  </div>
}

type ReviewProps = Pick<ProductWorkbenchPageProps,
  't'
  | 'updateServiceProduct'
  | 'transitionServiceProduct'
  | 'exportServiceProduct'
  | 'fetchThematicMapImage'
  | 'fetchKnowledgeAnchor'
  | 'reportFocus'
  | 'collaborateOnSection'
  | 'deriveAudienceEdition'
  | 'recordProposalStatus'>
  & {
    sessionId: string
    product: AgriServiceProduct
    workbench: AgriWorkbenchSnapshot
    proposalsMap: Readonly<Record<string, ProductSectionPatchProposal>>
    focusedSectionCode: string | null
    highlightedProposalId: string | null
    remoteNewerLock: number | null
    statusLabel: string
    onFocusSection: (sectionCode: string | null) => void
    onDirtyChange: (dirty: boolean) => void
    onReloadServer: () => void
    onChange: (product: AgriServiceProduct) => void
  }

function ProductReview({
  t,
  sessionId,
  product,
  workbench,
  proposalsMap,
  focusedSectionCode,
  highlightedProposalId,
  remoteNewerLock,
  statusLabel,
  onFocusSection,
  onDirtyChange,
  onReloadServer,
  onChange,
  reportFocus,
  collaborateOnSection,
  deriveAudienceEdition,
  recordProposalStatus,
  updateServiceProduct,
  transitionServiceProduct,
  exportServiceProduct,
  fetchThematicMapImage,
  fetchKnowledgeAnchor,
}: ReviewProps) {
  const version = product.currentVersion
  const serverSections = version?.editedSections ?? []
  const isEditable = product.status === 'draft' || product.status === 'returned'

  // Recover any matching browser-local unsaved draft (including staged AI proposals) on mount.
  const initialDraft = useMemo((): {
    readonly sections: readonly AgriProductSection[]
    readonly stagedProposalIds: readonly string[]
    readonly recovered: boolean
    readonly staleDraft: LocalProductDraft | null
  } => {
    const saved = readLocalProductDraft(sessionId, product.productId)
    if (saved === null) {
      return { sections: serverSections, stagedProposalIds: [], recovered: false, staleDraft: null }
    }
    if (isEditable && saved.baseLockVersion === product.lockVersion) {
      return {
        sections: saved.sections.length > 0 ? saved.sections : serverSections,
        stagedProposalIds: saved.stagedProposalIds,
        recovered: true,
        staleDraft: null,
      }
    }
    return { sections: serverSections, stagedProposalIds: [], recovered: false, staleDraft: saved }
  }, [isEditable, product.lockVersion, product.productId, serverSections, sessionId])

  const [sections, setSections] = useState<readonly AgriProductSection[]>(initialDraft.sections)
  const [stagedProposalIds, setStagedProposalIds] = useState<readonly string[]>(initialDraft.stagedProposalIds)
  const [recoveredFromDraft, setRecoveredFromDraft] = useState(initialDraft.recovered)
  const [staleLocalDraft, setStaleLocalDraft] = useState<LocalProductDraft | null>(initialDraft.staleDraft)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<AgriKnowledgeAnchorResult | null>(null)
  const [loadingAnchor, setLoadingAnchor] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const citations = version?.knowledgeCitations ?? []
  const dirty = sections.some((section, index) => section.body !== serverSections[index]?.body)

  useEffect(() => {
    onDirtyChange(dirty)
    return () => { onDirtyChange(false) }
  }, [dirty, onDirtyChange])

  // Mark stale local draft's staged proposals as `stale` in projection once detected.
  useEffect(() => {
    if (staleLocalDraft === null || recordProposalStatus === undefined) return
    for (const pid of staleLocalDraft.stagedProposalIds) {
      const existing = workbench.proposals[pid]
      if (existing !== undefined && (existing.status === 'staged' || existing.status === 'pending')) {
        void recordProposalStatus({
          proposalId: existing.proposalId,
          targetKind: existing.targetKind,
          targetId: existing.targetId,
          ...(existing.subTargetKey === undefined ? {} : { subTargetKey: existing.subTargetKey }),
          ...(existing.baseLockVersion === undefined ? {} : { baseLockVersion: existing.baseLockVersion }),
          ...(existing.baseLocalDigest === undefined ? {} : { baseLocalDigest: existing.baseLocalDigest }),
          status: 'stale',
        })
      }
    }
  }, [recordProposalStatus, staleLocalDraft, workbench.proposals])

  // Report pure-client ActivePageFocus (0 Session log writes, 0 tokens).
  useEffect(() => {
    if (reportFocus === undefined) return
    const activeSection = sections.find(s => s.section_code === focusedSectionCode) ?? sections[0]
    const serverSection = activeSection === undefined
      ? undefined
      : serverSections.find(s => s.section_code === activeSection.section_code)
    const sectionDirty = activeSection !== undefined && serverSection !== undefined && activeSection.body !== serverSection.body
    reportFocus({
      module: 'products',
      subTab: 'review',
      dirty,
      target: activeSection !== undefined
        ? {
          kind: 'product_section',
          id: product.productId,
          subKey: activeSection.section_code,
          label: `${product.title} · ${activeSection.title}`,
          serverVersion: {
            lockVersion: product.lockVersion,
            versionNo: product.currentVersionNo,
            contentSha256: product.contentSha256,
          },
          localDigest: computeTextDigest(activeSection.body),
          localDirty: sectionDirty,
          ...(sectionDirty ? { unsavedBody: activeSection.body } : {}),
        }
        : {
          kind: 'product',
          id: product.productId,
          label: product.title,
          serverVersion: {
            lockVersion: product.lockVersion,
            versionNo: product.currentVersionNo,
            contentSha256: product.contentSha256,
          },
        },
    })
  }, [
    dirty,
    focusedSectionCode,
    product.contentSha256,
    product.currentVersionNo,
    product.lockVersion,
    product.productId,
    product.title,
    reportFocus,
    sections,
    serverSections,
  ])

  const persistDraftState = (nextSections: readonly AgriProductSection[], nextStaged: readonly string[]): void => {
    const nextDirty = nextSections.some((section, index) => section.body !== serverSections[index]?.body)
    if (nextDirty || nextStaged.length > 0) {
      writeLocalProductDraft(sessionId, {
        productId: product.productId,
        baseLockVersion: product.lockVersion,
        baseVersionNo: product.currentVersionNo,
        sections: nextSections,
        stagedProposalIds: nextStaged,
        updatedAt: Date.now(),
      })
    } else {
      clearLocalProductDraft(sessionId, product.productId)
    }
  }

  const perform = async (action: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError(null)
    try { await action() }
    catch (err) { setError(err instanceof Error ? err.message : t('products.actionFailed')) }
    finally { setBusy(false) }
  }

  const save = (): void => {
    void perform(async () => {
      const updated = await updateServiceProduct(product.productId, product.lockVersion, sections)
      clearLocalProductDraft(sessionId, product.productId)
      const proposalsToMarkSaved = new Set<string>(stagedProposalIds)
      for (const rec of Object.values(workbench.proposals)) {
        if (rec.targetId === product.productId && rec.status === 'staged') {
          proposalsToMarkSaved.add(rec.proposalId)
        }
      }
      if (recordProposalStatus !== undefined) {
        for (const pid of proposalsToMarkSaved) {
          const proposal = proposalsMap[pid]
          const existing = workbench.proposals[pid]
          const subTargetKey = proposal?.subTargetKey ?? existing?.subTargetKey
          const baseLockVersion = proposal?.baseLockVersion ?? existing?.baseLockVersion ?? product.lockVersion
          const baseLocalDigest = proposal?.baseLocalDigest ?? existing?.baseLocalDigest
          await recordProposalStatus({
            proposalId: pid,
            targetKind: 'product_section',
            targetId: product.productId,
            ...(subTargetKey === undefined ? {} : { subTargetKey }),
            baseLockVersion,
            ...(baseLocalDigest === undefined ? {} : { baseLocalDigest }),
            status: 'saved',
            savedVersionNo: updated.currentVersionNo,
            savedLockVersion: updated.lockVersion,
          })
        }
      }
      setStagedProposalIds([])
      setRecoveredFromDraft(false)
      setSections(updated.currentVersion?.editedSections ?? [])
      onChange(updated)
    })
  }

  const discardLocalDraft = (): void => {
    clearLocalProductDraft(sessionId, product.productId)
    setStaleLocalDraft(null)
    setRecoveredFromDraft(false)
    setSections(serverSections)
    if (recordProposalStatus !== undefined) {
      for (const pid of stagedProposalIds) {
        const proposal = proposalsMap[pid]
        const existing = workbench.proposals[pid]
        if (existing?.status === 'staged') {
          const subTargetKey = proposal?.subTargetKey ?? existing.subTargetKey
          const baseLockVersion = proposal?.baseLockVersion ?? existing.baseLockVersion
          const baseLocalDigest = proposal?.baseLocalDigest ?? existing.baseLocalDigest
          void recordProposalStatus({
            proposalId: pid,
            targetKind: 'product_section',
            targetId: product.productId,
            ...(subTargetKey === undefined ? {} : { subTargetKey }),
            ...(baseLockVersion === undefined ? {} : { baseLockVersion }),
            ...(baseLocalDigest === undefined ? {} : { baseLocalDigest }),
            status: 'pending',
          })
        }
      }
    }
    setStagedProposalIds([])
  }

  const stageProposal = (proposal: ProductSectionPatchProposal): void => {
    const nextSections = sections.map(section => (
      section.section_code === proposal.subTargetKey
        ? { ...section, body: proposal.proposedBody }
        : section
    ))
    const nextStaged = stagedProposalIds.includes(proposal.proposalId)
      ? stagedProposalIds
      : [...stagedProposalIds, proposal.proposalId]
    setSections(nextSections)
    setStagedProposalIds(nextStaged)
    persistDraftState(nextSections, nextStaged)
    if (recordProposalStatus !== undefined) {
      void recordProposalStatus({
        proposalId: proposal.proposalId,
        targetKind: proposal.targetKind,
        targetId: proposal.targetId,
        subTargetKey: proposal.subTargetKey,
        baseLockVersion: proposal.baseLockVersion,
        ...(proposal.baseLocalDigest === undefined ? {} : { baseLocalDigest: proposal.baseLocalDigest }),
        status: 'staged',
      })
    }
  }

  const rejectProposal = (proposal: ProductSectionPatchProposal): void => {
    if (recordProposalStatus !== undefined) {
      void recordProposalStatus({
        proposalId: proposal.proposalId,
        targetKind: proposal.targetKind,
        targetId: proposal.targetId,
        subTargetKey: proposal.subTargetKey,
        baseLockVersion: proposal.baseLockVersion,
        ...(proposal.baseLocalDigest === undefined ? {} : { baseLocalDigest: proposal.baseLocalDigest }),
        status: 'rejected',
      })
    }
  }

  const copyProposalText = (proposal: ProductSectionPatchProposal): void => {
    if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined) {
      void navigator.clipboard.writeText(proposal.proposedBody).catch(() => {})
    }
    setCopiedId(proposal.proposalId)
  }

  const transition = (action: ProductAction): void => {
    void perform(async () => {
      const updated = await transitionServiceProduct(product.productId, action, product.lockVersion, product.contentSha256, comment.trim() || undefined)
      onChange(updated)
      setComment('')
    })
  }

  const download = (format: 'docx' | 'pdf'): void => {
    void perform(async () => {
      const result = await exportServiceProduct(product.productId, format)
      const link = document.createElement('a')
      link.href = result.dataUrl
      link.download = result.filename
      link.click()
    })
  }

  const viewAnchor = async (documentId: string, chunkId: string): Promise<void> => {
    setLoadingAnchor(true)
    setAnchor(null)
    setError(null)
    try { setAnchor(await fetchKnowledgeAnchor(documentId, chunkId)) }
    catch (_anchorFailed) { setError(t('card.anchorFailed')) }
    finally { setLoadingAnchor(false) }
  }

  const actionButton = (action: ProductAction, label: SceneKey, primary = false) => (
    <button type="button" className={primary ? `${pageCss.actionButton} ${pageCss.primaryButton}` : pageCss.actionButton}
      disabled={busy || (action === 'submit_review' && dirty)} onClick={() => transition(action)}>{t(label)}</button>
  )

  const proposalsBySection = useMemo(() => {
    const grouped = new Map<string, ProductSectionPatchProposal[]>()
    for (const proposal of Object.values(proposalsMap)) {
      if (proposal.targetId !== product.productId) continue
      const list = grouped.get(proposal.subTargetKey) ?? []
      list.push(proposal)
      grouped.set(proposal.subTargetKey, list)
    }
    return grouped
  }, [product.productId, proposalsMap])

  const triggerDerive = (audience: 'agriculture' | 'grower'): void => {
    if (deriveAudienceEdition === undefined) return
    const audienceName = t(AUDIENCE_KEYS[audience])
    const prompt = t('products.derivePrompt', {
      sourceId: product.productId,
      audience: audienceName,
      audienceCode: audience,
    })
    void deriveAudienceEdition(product, audience, prompt)
  }

  return <div className={css.review}>
    <header className={css.reviewHead}>
      <div>
        <h2>{product.title}</h2>
        <p className={css.productMeta}>
          {statusLabel} · {t('products.versionNumber', { number: product.currentVersionNo })} · {product.productId}
          <span className={css.metaBadge}>{t(AUDIENCE_KEYS[product.audience ?? 'meteorology'])}</span>
          {product.sourceProductId ? (
            <span className={css.metaBadge}>{t('products.derivedFrom', { id: product.sourceProductId })}</span>
          ) : null}
          {dirty ? <span className={css.metaBadge}>{t('products.unsavedBadge')}</span> : null}
        </p>
      </div>
      <div className={css.actions}>
        {deriveAudienceEdition !== undefined ? (
          <>
            <button type="button" className={pageCss.actionButton} disabled={busy} onClick={() => triggerDerive('agriculture')}>
              {t('products.deriveAgriculture')}
            </button>
            <button type="button" className={pageCss.actionButton} disabled={busy} onClick={() => triggerDerive('grower')}>
              {t('products.deriveGrower')}
            </button>
          </>
        ) : null}
        <button type="button" className={pageCss.actionButton} disabled={busy} onClick={() => download('docx')}>{t('products.exportDocx')}</button>
        <button type="button" className={pageCss.actionButton} disabled={busy} onClick={() => download('pdf')}>{t('products.exportPdf')}</button>
      </div>
    </header>
    {error !== null ? <p className={css.error} role="alert">{error}</p> : null}

    {recoveredFromDraft ? (
      <div className={css.noticeBanner} role="status" data-testid="local-draft-recovered-banner">
        <span>{t('products.localDraftRecovered', { count: stagedProposalIds.length })}</span>
        <button type="button" className={css.miniBtn} onClick={discardLocalDraft}>{t('products.discardLocalDraft')}</button>
      </div>
    ) : null}

    {staleLocalDraft !== null ? (
      <div className={`${css.noticeBanner} ${css.noticeBannerWarn}`} role="alert" data-testid="local-draft-stale-banner">
        <span>{t('products.localDraftStale', { lock: staleLocalDraft.baseLockVersion })}</span>
        <button type="button" className={css.miniBtn} onClick={discardLocalDraft}>{t('products.discardLocalDraft')}</button>
      </div>
    ) : null}

    {remoteNewerLock !== null ? (
      <div className={`${css.noticeBanner} ${css.noticeBannerWarn}`} role="status" data-testid="remote-newer-banner">
        <span>{t('products.remoteUpdatedBanner', { lock: remoteNewerLock })}</span>
        <button type="button" className={css.miniBtn} onClick={() => { clearLocalProductDraft(sessionId, product.productId); onReloadServer() }}>
          {t('products.reloadServerVersion')}
        </button>
      </div>
    ) : null}

    <div className={css.threeCol}>
      <section className={css.column} aria-label={t('products.colFacts')}>
        <h3 className={css.columnTitle}>{t('products.colFacts')}</h3>
        <ProductFacts product={product} t={t} />
        {product.mapArtifactIds.map(artifactId => <ProductMap key={artifactId} artifactId={artifactId} fetchImage={fetchThematicMapImage} t={t} />)}
      </section>

      <section className={css.column} aria-label={t('products.colKnowledge')}>
        <h3 className={css.columnTitle}>{t('products.colKnowledge')}</h3>
        {citations.length === 0 ? <p className={css.muted}>{t('products.noCitations')}</p> : null}
        {citations.map((citation, index) => {
          const { document_id: docId, chunk_id: chunkId, title } = citation
          return <div className={css.factCard} key={index}>
            <strong>{typeof title === 'string' ? title : typeof docId === 'string' ? docId : t('products.unknown')}</strong>
            {typeof docId === 'string' && typeof chunkId === 'string' ? (
              <button type="button" className={pageCss.actionButton} disabled={loadingAnchor}
                onClick={() => { void viewAnchor(docId, chunkId) }}>{t('card.viewAnchor')}</button>
            ) : null}
          </div>
        })}
        {loadingAnchor ? <p role="status">{t('card.anchorLoading')}</p> : null}
        {anchor !== null ? <article className={css.factCard}>
          <strong>{anchor.documentTitle} · {anchor.documentVersion}</strong>
          <p className={css.sourceText}>{anchor.content}</p>
        </article> : null}
      </section>

      <section className={css.column} aria-label={t('products.colContent')}>
        <h3 className={css.columnTitle}>{t('products.colContent')}</h3>
        {sections.map((section, index) => {
          const serverBody = serverSections[index]?.body ?? ''
          const sectionProposals = proposalsBySection.get(section.section_code) ?? []
          return <div key={section.section_code} className={css.sectionBlock} data-section-code={section.section_code}>
            <div className={css.sectionHeader}>
              <strong>{section.title}</strong>
              {isEditable && collaborateOnSection !== undefined ? (
                <div className={css.sectionAiActions}>
                  <button
                    type="button"
                    className={css.miniBtn}
                    onClick={() => {
                      onFocusSection(section.section_code)
                      collaborateOnSection({
                        product,
                        section,
                        serverBody,
                        promptHint: t('products.aiPolishPrompt'),
                      })
                    }}
                  >
                    {t('products.aiPolish')}
                  </button>
                  <button
                    type="button"
                    className={css.miniBtn}
                    onClick={() => {
                      onFocusSection(section.section_code)
                      collaborateOnSection({
                        product,
                        section,
                        serverBody,
                        promptHint: t('products.aiFactCheckPrompt'),
                      })
                    }}
                  >
                    {t('products.aiFactCheck')}
                  </button>
                  <button
                    type="button"
                    className={css.miniBtn}
                    onClick={() => {
                      onFocusSection(section.section_code)
                      collaborateOnSection({
                        product,
                        section,
                        serverBody,
                        promptHint: t('products.aiGrowerTonePrompt'),
                        audience: 'grower',
                      })
                    }}
                  >
                    {t('products.aiGrowerTone')}
                  </button>
                </div>
              ) : null}
            </div>

            {sectionProposals.map(proposal => {
              const persisted = workbench.proposals[proposal.proposalId]
              const effectiveStatus = resolveProposalEffectiveStatus(proposal, persisted, {
                status: product.status,
                lockVersion: product.lockVersion,
              })
              const currentDigest = computeTextDigest(section.body)
              const hasMissingBaseline = effectiveStatus === 'pending'
                && (proposal.baseLocalDigest === undefined || proposal.baseLocalDigest.trim() === '')
              const hasLocalConflict = effectiveStatus === 'pending'
                && !hasMissingBaseline
                && proposal.baseLocalDigest !== currentDigest
              const canDirectStage = effectiveStatus === 'pending' && !hasMissingBaseline && !hasLocalConflict
              const statusBadge = effectiveStatus === 'saved'
                ? t('proposal.statusSaved', { version: persisted?.savedVersionNo ?? product.currentVersionNo })
                : effectiveStatus === 'staged'
                  ? t('proposal.statusStaged')
                  : effectiveStatus === 'rejected'
                    ? t('proposal.statusRejected')
                    : effectiveStatus === 'stale'
                      ? t('proposal.statusStale')
                      : t('proposal.statusPending')

              return (
                <div
                  key={proposal.proposalId}
                  className={highlightedProposalId === proposal.proposalId ? `${css.proposalBox} ${css.proposalBoxHighlight}` : css.proposalBox}
                  data-testid={`pre-adopt-diff-${proposal.proposalId}`}
                  data-proposal-effective-status={effectiveStatus}
                >
                  <div className={css.proposalHeader}>
                    <strong>{t('proposal.cardTitle')} · {proposal.summary}</strong>
                    <span className={css.proposalBadge}>{statusBadge}</span>
                  </div>

                  {effectiveStatus === 'stale' ? (
                    <p className={css.proposalWarn} role="alert">{t('proposal.staleWarn')}</p>
                  ) : null}
                  {hasMissingBaseline ? (
                    <p className={css.proposalWarn} role="alert">{t('proposal.missingBaselineWarn')}</p>
                  ) : null}
                  {hasLocalConflict ? (
                    <p className={css.proposalWarn} role="alert">{t('proposal.localConflictWarn')}</p>
                  ) : null}
                  {effectiveStatus === 'staged' ? (
                    <p className={css.muted} role="status">{t('proposal.stagedNotice')}</p>
                  ) : null}
                  {effectiveStatus === 'saved' ? (
                    <p className={css.muted}>
                      {t('proposal.savedNotice', {
                        version: persisted?.savedVersionNo ?? product.currentVersionNo,
                        lock: persisted?.savedLockVersion ?? product.lockVersion,
                      })}
                    </p>
                  ) : null}

                  {effectiveStatus === 'pending' || effectiveStatus === 'stale' ? (
                    <div className={css.proposalDiffGrid}>
                      <div className={css.proposalPane}>
                        <span className={css.proposalPaneLabel}>{t('proposal.currentEditorLabel')}</span>
                        <p className={css.sourceText}>{section.body}</p>
                      </div>
                      <div className={css.proposalPane}>
                        <span className={css.proposalPaneLabel}>{t('proposal.aiSuggestedLabel')}</span>
                        <p className={css.sourceText}>{proposal.proposedBody}</p>
                      </div>
                    </div>
                  ) : null}

                  <div className={css.actions}>
                    {canDirectStage ? (
                      <button type="button" className={`${pageCss.actionButton} ${pageCss.primaryButton}`} disabled={busy}
                        onClick={() => { stageProposal(proposal) }}>
                        {t('proposal.stageToEditor')}
                      </button>
                    ) : null}
                    {hasLocalConflict ? (
                      <button type="button" className={pageCss.actionButton} disabled={busy}
                        onClick={() => { stageProposal(proposal) }}>
                        {t('proposal.overwriteLocalAndStage')}
                      </button>
                    ) : null}
                    {hasMissingBaseline ? (
                      <button type="button" className={pageCss.actionButton} disabled={busy}
                        onClick={() => { stageProposal(proposal) }}>
                        {t('proposal.forceAdoptWithoutBaseline')}
                      </button>
                    ) : null}
                    {effectiveStatus === 'pending' ? (
                      <button type="button" className={pageCss.actionButton} disabled={busy}
                        onClick={() => rejectProposal(proposal)}>
                        {t('proposal.reject')}
                      </button>
                    ) : null}
                    <button type="button" className={css.miniBtn} onClick={() => copyProposalText(proposal)}>
                      {copiedId === proposal.proposalId ? t('proposal.copied') : t('proposal.copySuggestion')}
                    </button>
                  </div>
                </div>
              )
            })}

            {isEditable ? <textarea className={css.field} aria-label={section.title} value={section.body} disabled={busy}
              onFocus={() => onFocusSection(section.section_code)}
              onChange={event => {
                const body = event.target.value
                const nextSections = sections.map((item, current) => current === index ? { ...item, body } : item)
                setSections(nextSections)
                persistDraftState(nextSections, stagedProposalIds)
              }} /> : <p className={css.sourceText}>{section.body}</p>}
          </div>
        })}
        {(version?.diff ?? []).length > 0 ? <details className={css.diff}>
          <summary>{t('products.diffTitle')}</summary>
          {version?.diff.map(change => <div key={change.sectionCode} className={css.sectionBlock}>
            <strong>{change.title}</strong>
            <p className={css.diffOriginal}>{t('products.beforeEdit')} · {change.aiBody}</p>
            <p>{t('products.afterEdit')} · {change.editedBody}</p>
          </div>)}
        </details> : null}
        {!isEditable && product.status !== 'voided' ? <input className={css.field} value={comment} disabled={busy}
          aria-label={t('products.commentPlaceholder')} placeholder={t('products.commentPlaceholder')}
          onChange={event => setComment(event.target.value)} /> : null}
        {dirty ? <p className={css.muted}>{t('products.saveBeforeReview')}</p> : null}
        <div className={css.actions}>
          {isEditable ? <>
            <button type="button" className={pageCss.actionButton} disabled={busy || !dirty} onClick={save}>{t('products.saveDraft')}</button>
            {actionButton('submit_review', 'products.submitReview', true)}
          </> : null}
          {product.status === 'pending_review' ? <>
            {actionButton('return', 'products.returnDraft')}
            {actionButton('approve', 'products.approve', true)}
          </> : null}
          {product.status === 'approved' ? actionButton('publish', 'products.publish', true) : null}
          {product.status === 'approved' || product.status === 'published' ? actionButton('void', 'products.void') : null}
        </div>
      </section>
    </div>
  </div>
}

function ProductMap({ artifactId, fetchImage, t }: PropsLocale<'scene'> & {
  artifactId: string
  fetchImage: ProductWorkbenchInjected['fetchThematicMapImage']
}) {
  const [image, setImage] = useState<AgriThematicMapImageResult | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let current = true
    void fetchImage(artifactId).then(
      result => { if (current) setImage(result) },
      () => { if (current) setFailed(true) },
    )
    return () => { current = false }
  }, [artifactId, fetchImage])
  const caption = t('products.mapCaption', { id: artifactId })
  return <figure className={css.map}>
    <figcaption>{caption}</figcaption>
    {image !== null ? <a href={image.dataUrl} download={image.filename}><img src={image.dataUrl} alt={caption} /></a>
      : <p className={css.muted}>{t(failed ? 'products.mapFailed' : 'card.loadingImage')}</p>}
  </figure>
}
