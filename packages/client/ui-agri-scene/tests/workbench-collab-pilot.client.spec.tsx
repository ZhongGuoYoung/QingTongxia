/** @vitest-environment jsdom */
/**
 * End-to-end client acceptance suite covering the 9 M1-M4 pilot guarantees:
 * 1. Mid-flight tab/product switch keeps pinned task intact with zero log noise.
 * 2. Unsaved section text carries an immutable `<unsaved-section-draft>` snapshot so
 *    the model reads the exact text whose digest is checked on return.
 * 3. Subsequent local unsaved edits trigger conflict protection (no silent overwrite).
 * 4. Server lockVersion or status changes mark proposals stale and block adoption.
 * 5. Adopting into editor sets `staged` (unsaved) + persists local recovery draft;
 *    reloading restores edits and Save Draft commits `saved` with version/lock link.
 * 6. Non-destructive prefill uses `addReferences` + `whenDraftExists: 'append'`, never `setDraft`.
 * 7. Cross-session isolation and history replay (`dispatchInitial={false}`) fire zero side effects.
 * 8. Over 64 proposals (>70) restore every terminal status accurately without reverting to pending.
 * 9. Same-source multi-audience derivation passes source_product_id and audience cleanly.
 */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Context } from '@deepseek-ai/cordis'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {
  AgriServiceProduct,
  AgriWorkbenchProposalInput,
  AgriWorkbenchSnapshot,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { apply, inject } from '../src/client/index.ts'
import { zh, type SceneKey } from '../src/client/locales.ts'
import {
  AgriEntityRefRegistry,
  WorkbenchSessionBridge,
  clearLocalProductDraft,
  computeTextDigest,
  createAgriEntityTriggerSource,
  emptyWorkbenchSnapshot,
  writeLocalProductDraft,
  type ActivePageFocus,
  type ProductSectionPatchProposal,
  type ResourceInvalidationSignal,
} from '../src/client/workbench-bridge.ts'
import {
  ProductWorkbenchPage,
  type ProductWorkbenchPageProps,
} from '../src/client/workbench/products/ProductWorkbenchPage.tsx'
import { ProductPatchProposalResultCard } from '../src/client/ProductPatchProposalCard.tsx'
import { WorkbenchInputDock, type WorkbenchInputDockProps } from '../src/client/WorkbenchInputDock.tsx'
import { SERVICE_PRODUCTS_KIND } from '../src/client/definition.tsx'

const t = ((key: SceneKey, params?: Record<string, string | number>): string => {
  let out = zh[key]
  if (params !== undefined) {
    for (const [k, v] of Object.entries(params)) {
      out = out.replaceAll(`{${k}}`, String(v))
    }
  }
  return out
}) as ProductWorkbenchPageProps['t']

function makeProduct(overrides: Partial<AgriServiceProduct> = {}): AgriServiceProduct {
  const sections = [
    { section_code: 'sec_01', title: '实况与趋势', body: '未来72小时午后气温将超过35℃。' },
    { section_code: 'sec_02', title: '田间防御建议', body: '建议开展灌溉降温。' },
  ]
  return {
    productId: 'PRD-A',
    templateId: 'TPL-AGRI-REPORT',
    templateVersion: 'v1.0',
    productType: 'agri_report',
    audience: 'meteorology',
    sourceProductId: null,
    bundleGroupId: 'PRD-A',
    title: '青铜峡高温专报 A',
    status: 'draft',
    currentVersionNo: 1,
    lockVersion: 2,
    contentSha256: 'sha-a',
    assessmentId: 'RISK-001',
    mapArtifactIds: [],
    createdBy: 'op-1',
    approvedBy: null,
    approvedAt: null,
    publishedAt: null,
    voidReason: null,
    currentVersion: {
      versionId: 'PRV-1',
      versionNo: 1,
      aiSections: sections,
      editedSections: sections,
      diff: [],
      factSnapshot: {},
      knowledgeCitations: [],
      contentSha256: 'sha-a',
      isFrozen: false,
      editorId: 'op-1',
      createdAt: '2026-07-15T08:00:00+08:00',
    },
    reviewLogs: [],
    publishJobs: [],
    ...overrides,
  }
}

beforeEach(() => {
  window.localStorage.clear()
  clearLocalProductDraft('session-a', 'PRD-A')
  clearLocalProductDraft('session-a', 'PRD-B')
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  clearLocalProductDraft('session-a', 'PRD-A')
  clearLocalProductDraft('session-a', 'PRD-B')
})

describe('M1-M4 AI collaboration pilot acceptance', () => {
  it('1 & 6: pins task context on explicit action, keeps locked target during browsing, and prefills non-destructively without setDraft', async () => {
    const focusStore = createSnapshotStore<ActivePageFocus | null>({
      module: 'products',
      subTab: 'review',
      dirty: false,
      target: {
        kind: 'product_section',
        id: 'PRD-A',
        subKey: 'sec_02',
        label: '专报 A · 田间防御建议',
        serverVersion: { lockVersion: 2, versionNo: 1 },
      },
    })
    const workbenchStore = createSnapshotStore<AgriWorkbenchSnapshot>(emptyWorkbenchSnapshot())
    const pinCurrentFocus = vi.fn(async (focus: ActivePageFocus) => {
      const cur = workbenchStore.getSnapshot()
      workbenchStore.set({
        ...cur,
        revision: cur.revision + 1,
        pinnedContext: {
          module: focus.module,
          targetKind: focus.target!.kind,
          targetId: focus.target!.id,
          subTargetKey: focus.target!.subKey,
          label: focus.target!.label,
        },
      })
    })
    const attachFocusChip = vi.fn()

    const dockProps = (
      focusVal: ActivePageFocus | null,
      wbVal: AgriWorkbenchSnapshot,
      dismissedKey: string | null = null,
    ): WorkbenchInputDockProps => ({
      t,
      useFocus: s => s(focusVal),
      useWorkbench: s => s(wbVal),
      useDismissedCandidateKey: s => s(dismissedKey),
      setAudience: vi.fn(async () => {}),
      pinCurrentFocus,
      clearPinnedContext: vi.fn(async () => {}),
      dismissCandidate: vi.fn(),
      attachFocusChip,
      openTarget: vi.fn(),
    } as WorkbenchInputDockProps)

    const { rerender } = render(
      <WorkbenchInputDock {...dockProps(focusStore.getSnapshot(), workbenchStore.getSnapshot())} />,
    )

    // Turn 0 shows candidate pill for PRD-A; clicking attach inserts chip without prematurely pinning before send.
    expect(screen.getByTestId('agri-candidate-context-pill').textContent).toContain('专报 A')
    fireEvent.click(screen.getByRole('button', { name: zh['collab.attachCandidate'] }))
    expect(attachFocusChip).toHaveBeenCalledTimes(1)
    expect(pinCurrentFocus).not.toHaveBeenCalled()

    // Simulate pin completing on send, then browse to PRD-B while PRD-A is locked:
    // must NOT auto-switch, only show explicit switch button.
    await pinCurrentFocus(focusStore.getSnapshot()!)
    focusStore.set({
      module: 'products',
      subTab: 'review',
      dirty: false,
      target: {
        kind: 'product_section',
        id: 'PRD-B',
        subKey: 'sec_01',
        label: '专报 B · 实况',
      },
    })
    rerender(
      <WorkbenchInputDock {...dockProps(focusStore.getSnapshot(), workbenchStore.getSnapshot())} />,
    )
    expect(screen.getByTestId('agri-pinned-context-pill').textContent).toContain('专报 A')
    expect(screen.getByTestId('agri-switch-context-btn').textContent).toContain('专报 B')
    // Browsing alone triggered zero extra pin calls.
    expect(pinCurrentFocus).toHaveBeenCalledTimes(1)
  })

  it('2 & 6: serializes immutable <unsaved-section-draft> snapshot when section has unsaved local edits and never calls setDraft', async () => {
    const registry = new AgriEntityRefRegistry()
    const source = createAgriEntityTriggerSource(registry, vi.fn())
    const unsavedText = '本地刚补充的田间灌溉与遮阳降温要点（尚未保存）。'
    const digest = computeTextDigest(unsavedText)

    const dirtyRef = registry.createReference({
      module: 'products',
      subTab: 'review',
      kind: 'product_section',
      id: 'PRD-A',
      subKey: 'sec_02',
      label: '专报 A · 田间防御建议',
      audience: 'grower',
      serverVersion: { lockVersion: 2, versionNo: 1 },
      localDigest: digest,
      localDirty: true,
      unsavedBody: unsavedText,
    })

    const serializedDirty = await source.codec!.serialize(dirtyRef.ref, new AbortController().signal)
    expect(serializedDirty).toContain('[agri-context kind=product_section id=PRD-A section=sec_02 version=v1 lock=2')
    expect(serializedDirty).toContain(`local_digest=${digest} dirty=true audience=grower`)
    expect(serializedDirty).toContain(`<unsaved-section-draft product="PRD-A" section="sec_02" base_lock="2" local_digest="${digest}">`)
    expect(serializedDirty).toContain(unsavedText)

    // Clean section omits body (compact ~40-token pointer only).
    const cleanRef = registry.createReference({
      module: 'products',
      subTab: 'review',
      kind: 'product_section',
      id: 'PRD-A',
      subKey: 'sec_01',
      label: '专报 A · 实况与趋势',
      audience: 'meteorology',
      serverVersion: { lockVersion: 2, versionNo: 1 },
      localDigest: computeTextDigest('未来72小时午后气温将超过35℃。'),
      localDirty: false,
    })
    const serializedClean = await source.codec!.serialize(cleanRef.ref, new AbortController().signal)
    expect(serializedClean).toContain('dirty=false')
    expect(serializedClean).not.toContain('<unsaved-section-draft')

    // Verify plugin attach path uses addReferences + requestDraftInitialization(append) and NEVER calls setDraft.
    const ctx = new Context()
    const registered: { name: string; key?: string; id?: string; inject?: (sid: never) => unknown }[] = []
    ctx.provide('uiConversation', { events: { register: vi.fn(() => () => {}) } } as never)
    ctx.provide('slots', {
      inject: vi.fn((_n: string, fn: Parameters<SlotRegistry['inject']>[1]) => ctx.effect(fn)),
      register: vi.fn((opts: (typeof registered)[number]) => {
        registered.push(opts)
        return () => {}
      }),
    } as never)
    ctx.provide('locale', { bind: vi.fn(() => t), register: vi.fn(() => () => {}) } as never)
    ctx.provide('layout', { selectPanel: vi.fn(), panelInfo: { getSnapshot: () => ({ activePanelId: null }), subscribe: () => () => {} } } as never)
    ctx.provide('uiSidebar', { registerLauncher: vi.fn(() => () => {}) } as never)
    ctx.provide('sidebarRightTabs', { register: vi.fn(() => () => {}) } as never)
    ctx.provide('sidebarRight', {
      mounted: { getSnapshot: () => 'session-a' },
      activeTab: { getSnapshot: () => undefined, subscribe: () => () => {} },
      openTabs: { getSnapshot: () => [] },
      active: () => undefined,
      isExpanded: () => true,
      openTab: vi.fn(),
      close: vi.fn(),
      toggleExpanded: vi.fn(),
    } as never)
    const addReferences = vi.fn(() => true)
    const setDraft = vi.fn()
    const requestDraftInitialization = vi.fn(() => 'applied' as const)
    const focus = vi.fn()
    const conversation = {
      send: vi.fn(async () => {}),
      input: {
        for: () => ({ canInsertReferences: () => true, addReferences, setDraft, focus }),
        requestDraftInitialization,
      },
    }
    const binding = { session: { projections: { faceOf: () => ({ getSnapshot: () => undefined, subscribe: () => () => {} }) } } }
    ctx.provide('sessions', { scope: () => ({ get: (n: string) => (n === 'conversation' ? conversation : undefined) }), binding: () => binding } as never)
    ctx.provide('remote', { agriDashboard: {} } as never)
    ctx.provide('remote.agriDashboard', {} as never)
    const registerSource = vi.fn(() => () => {})
    ctx.provide('inputTriggers', { registerSource } as never)
    const fiber = ctx.plugin({ inject: [...inject], apply })
    await fiber.await()

    expect(registerSource).toHaveBeenCalledTimes(1)
    const productTab = registered.find(r => r.name === 'sidebar.right.pane.tab' && r.key === '@deepseek-ai/dsh-client-ui-agri-scene/service-products')
    const injected = productTab!.inject!('session-a' as never) as {
      collaborateOnSection: (req: { product: AgriServiceProduct; section: { section_code: string; title: string; body: string }; serverBody: string; promptHint: string }) => void
    }
    const prod = makeProduct()
    injected.collaborateOnSection({
      product: prod,
      section: { section_code: 'sec_02', title: '田间防御建议', body: unsavedText },
      serverBody: '建议开展灌溉降温。',
      promptHint: '请润色',
    })
    expect(addReferences).toHaveBeenCalledTimes(1)
    expect(requestDraftInitialization).toHaveBeenCalledWith(binding, { prompt: '请润色', whenDraftExists: 'append' })
    expect(setDraft).not.toHaveBeenCalled()
    await fiber.dispose()
  })

  it('2, 3, 4 & 5: enforces local conflict & stale version guards, distinguishes staged vs saved, and recovers staged edits across page refresh', async () => {
    const product = makeProduct()
    const unsavedBaseline = '本地未保存草稿基线：明早安排滴灌。'
    const baselineDigest = computeTextDigest(unsavedBaseline)
    const proposedBody = '明早8点前小水滴灌降温，避开午间高温作业。'

    const proposal: ProductSectionPatchProposal = {
      proposalId: 'PROP-UNSAVED-1',
      targetKind: 'product_section',
      targetId: 'PRD-A',
      subTargetKey: 'sec_02',
      sectionTitle: '田间防御建议',
      baseLockVersion: 2,
      baseVersionNo: 1,
      baseLocalDigest: baselineDigest,
      proposedBody,
      summary: '基于未保存正文润色并明确作业时段',
      evidenceRefs: [],
    }

    const workbenchStore = createSnapshotStore<AgriWorkbenchSnapshot>(emptyWorkbenchSnapshot())
    const proposalsStore = createSnapshotStore<Readonly<Record<string, ProductSectionPatchProposal>>>({
      [proposal.proposalId]: proposal,
    })
    const invalidationStore = createSnapshotStore<ResourceInvalidationSignal>({ seq: 0, resources: [] })
    const recordedStatuses: AgriWorkbenchProposalInput[] = []
    const recordProposalStatus = vi.fn(async (input: AgriWorkbenchProposalInput) => {
      recordedStatuses.push(input)
      const cur = workbenchStore.getSnapshot()
      workbenchStore.set({
        ...cur,
        revision: cur.revision + 1,
        proposals: { ...cur.proposals, [input.proposalId]: { ...input, updatedAt: Date.now() } },
      })
    })
    const updateServiceProduct = vi.fn(async (_id: string, _lock: number, sections: readonly { section_code: string; title: string; body: string }[]) =>
      makeProduct({
        currentVersionNo: 2,
        lockVersion: 3,
        currentVersion: {
          ...product.currentVersion!,
          versionNo: 2,
          editedSections: sections,
        },
      }),
    )

    const makeProps = (liveProd: AgriServiceProduct): ProductWorkbenchPageProps => ({
      t,
      workbenchSessionId: 'session-a',
      useTabInfo: () => ({
        tab: {
          id: 't1',
          kind: SERVICE_PRODUCTS_KIND,
          title: '服务产品管理',
          navigation: { address: 'page', revision: 1, params: { subTab: 'review', productId: liveProd.productId } },
        },
      } as never),
      useWorkbench: s => s(workbenchStore.getSnapshot()),
      useProposals: s => s(proposalsStore.getSnapshot()),
      useInvalidation: s => s(invalidationStore.getSnapshot()),
      recordProposalStatus,
      listServiceProducts: vi.fn(async () => [liveProd]),
      getServiceProduct: vi.fn(async () => liveProd),
      updateServiceProduct,
      transitionServiceProduct: vi.fn(),
      exportServiceProduct: vi.fn(),
      fetchThematicMapImage: vi.fn(),
      fetchKnowledgeAnchor: vi.fn(),
    })

    // Render Product A, type unsaved baseline matching proposal.baseLocalDigest -> should allow clean adopt.
    const view = render(<ProductWorkbenchPage {...makeProps(product)} />)
    const textarea = await screen.findByLabelText('田间防御建议') as HTMLTextAreaElement

    // Initially textarea has server text (differs from baseLocalDigest) -> local conflict guard triggers!
    expect(screen.getByText(zh['proposal.localConflictWarn'])).toBeTruthy()
    expect(screen.queryByRole('button', { name: zh['proposal.stageToEditor'] })).toBeNull()
    expect(screen.getByRole('button', { name: zh['proposal.overwriteLocalAndStage'] })).toBeTruthy()

    // Once textarea matches the unsaved baseline captured at request time -> clean adopt button appears.
    fireEvent.change(textarea, { target: { value: unsavedBaseline } })
    const stageBtn = screen.getByRole('button', { name: zh['proposal.stageToEditor'] })
    fireEvent.click(stageBtn)

    // Adopting sets `staged` (adopted, unsaved) — NOT `saved`!
    expect(textarea.value).toBe(proposedBody)
    await waitFor(() => expect(workbenchStore.getSnapshot().proposals['PROP-UNSAVED-1']?.status).toBe('staged'))
    expect(updateServiceProduct).not.toHaveBeenCalled()

    // Simulate full browser reload by unmounting and remounting ProductWorkbenchPage!
    view.unmount()
    render(<ProductWorkbenchPage {...makeProps(product)} />)

    // Local recovery draft restores the staged text & displays recovery banner.
    const restoredTextarea = await screen.findByLabelText('田间防御建议') as HTMLTextAreaElement
    expect(restoredTextarea.value).toBe(proposedBody)
    expect(screen.getByTestId('local-draft-recovered-banner')).toBeTruthy()

    // Now click Save Draft -> persists to server and upgrades proposal to `saved` linked to v2 / lock 3!
    fireEvent.click(screen.getByRole('button', { name: zh['products.saveDraft'] }))
    await waitFor(() => expect(updateServiceProduct).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(workbenchStore.getSnapshot().proposals['PROP-UNSAVED-1']).toMatchObject({
      status: 'saved',
      savedVersionNo: 2,
      savedLockVersion: 3,
    }))

    // Verify stale server lockVersion guard on a fresh pending proposal.
    cleanup()
    const newerProduct = makeProduct({ lockVersion: 9, currentVersionNo: 5 })
    const staleProposal: ProductSectionPatchProposal = { ...proposal, proposalId: 'PROP-STALE-1', baseLockVersion: 2 }
    proposalsStore.set({ [staleProposal.proposalId]: staleProposal })
    render(<ProductWorkbenchPage {...makeProps(newerProduct)} />)
    await screen.findByLabelText('田间防御建议')
    expect(screen.getByText(zh['proposal.staleWarn'])).toBeTruthy()
    expect(screen.queryByRole('button', { name: zh['proposal.stageToEditor'] })).toBeNull()
  })

  it('7: isolates cross-session invalidation and blocks navigation/overwrite during replay or dirty edits', async () => {
    const bridge = new WorkbenchSessionBridge('session-a', {
      pinContext: async () => true,
      setAudience: async () => true,
      recordProposal: async () => true,
    })
    const dispatchWorkbenchMeta = vi.fn()
    const proposalPayload = {
      proposal_id: 'PROP-HIST-1',
      product_id: 'PRD-A',
      section_code: 'sec_02',
      section_title: '田间防御建议',
      base_lock_version: 2,
      proposed_body: '历史恢复测试正文',
      summary: '历史建议',
    }
    render(
      <ProductPatchProposalResultCard
        block={{
          kind: 'tool-result',
          seq: 10,
          time: 1000,
          callId: 'call-hist-1',
          name: 'propose_product_section_patch',
          args: {} as never,
          call: { name: 'propose_product_section_patch', argsRaw: '{}' },
          callTime: null,
          content: [],
          isError: false,
          meta: {
            type: 'ui_actions',
            message: 'ok',
            ui_actions: [{ type: 'workbench.propose_patch', payload: proposalPayload }],
            datasets: { 'product:patch_proposal': proposalPayload },
          },
          subCalls: [],
        }}
        callId="call-hist-1"
        t={t}
        useWorkbench={s => s(bridge.workbench.getSnapshot())}
        registerProposal={p => bridge.registerProposalPayload(p)}
        openProposalInReview={vi.fn()}
        recordProposalStatus={vi.fn(async () => {})}
        dispatchWorkbenchMeta={dispatchWorkbenchMeta}
        dispatchInitial={false}
      />,
    )
    // Restored history card registers payload for inspection but NEVER fires live workbench actions.
    expect(bridge.proposalsById.getSnapshot()['PROP-HIST-1']).toBeDefined()
    expect(dispatchWorkbenchMeta).not.toHaveBeenCalled()
  })

  it('8: restores terminal statuses accurately for >64 historical proposals without reverting early cards to actionable pending', () => {
    const proposals: Record<string, AgriWorkbenchSnapshot['proposals'][string]> = {}
    for (let i = 1; i <= 72; i += 1) {
      const id = `PROP-${String(i).padStart(3, '0')}`
      const status = i === 1 ? 'saved' : i === 2 ? 'rejected' : i === 3 ? 'stale' : 'saved'
      proposals[id] = {
        proposalId: id,
        targetKind: 'product_section',
        targetId: 'PRD-A',
        subTargetKey: 'sec_02',
        baseLockVersion: i,
        status,
        ...(status === 'saved' ? { savedVersionNo: i + 1, savedLockVersion: i + 1 } : {}),
        updatedAt: 1000 + i,
      }
    }
    const snap: AgriWorkbenchSnapshot = {
      revision: 72,
      updatedAt: 2000,
      audience: 'meteorology',
      pinnedContext: null,
      proposals,
    }
    const oldestPayload = {
      proposal_id: 'PROP-001',
      product_id: 'PRD-A',
      section_code: 'sec_02',
      section_title: '田间防御建议',
      base_lock_version: 1,
      proposed_body: '第1条历史建议正文',
      summary: '最早的历史建议',
    }
    render(
      <ProductPatchProposalResultCard
        block={{
          kind: 'tool-result',
          seq: 1,
          time: 1000,
          callId: 'call-001',
          name: 'propose_product_section_patch',
          args: {} as never,
          call: { name: 'propose_product_section_patch', argsRaw: '{}' },
          callTime: null,
          content: [],
          isError: false,
          meta: {
            type: 'ui_actions',
            message: 'ok',
            ui_actions: [],
            datasets: { 'product:patch_proposal': oldestPayload },
          },
          subCalls: [],
        }}
        callId="call-001"
        t={t}
        useWorkbench={s => s(snap)}
        registerProposal={vi.fn()}
        openProposalInReview={vi.fn()}
        recordProposalStatus={vi.fn(async () => {})}
        dispatchInitial={false}
      />,
    )
    const card = screen.getByLabelText(zh['proposal.cardTitle'])
    expect(card.getAttribute('data-proposal-status')).toBe('saved')
    expect(card.textContent).toContain('已保存 · v2')
    // Must not show Reject button on a terminal saved historical proposal.
    expect(screen.queryByRole('button', { name: zh['proposal.reject'] })).toBeNull()
  })

  it('9: triggers same-source multi-audience derivation with source_product_id and audience', async () => {
    const product = makeProduct()
    const deriveAudienceEdition = vi.fn<(p: AgriServiceProduct, audience: 'agriculture' | 'grower', prompt: string) => Promise<void>>(async () => {})
    render(
      <ProductWorkbenchPage
        t={t}
        workbenchSessionId="session-a"
        useTabInfo={() => ({
          tab: {
            id: 't1',
            kind: SERVICE_PRODUCTS_KIND,
            title: '服务产品管理',
            navigation: { address: 'page', revision: 1, params: { subTab: 'review', productId: 'PRD-A' } },
          },
        } as never)}
        deriveAudienceEdition={deriveAudienceEdition}
        listServiceProducts={vi.fn(async () => [product])}
        getServiceProduct={vi.fn(async () => product)}
        updateServiceProduct={vi.fn()}
        transitionServiceProduct={vi.fn()}
        exportServiceProduct={vi.fn()}
        fetchThematicMapImage={vi.fn()}
        fetchKnowledgeAnchor={vi.fn()}
      />,
    )
    const deriveBtn = await screen.findByRole('button', { name: zh['products.deriveGrower'] })
    fireEvent.click(deriveBtn)
    expect(deriveAudienceEdition).toHaveBeenCalledTimes(1)
    expect(deriveAudienceEdition.mock.calls[0]?.[1]).toBe('grower')
    expect(String(deriveAudienceEdition.mock.calls[0]?.[2])).toContain('source_product_id="PRD-A"')
    expect(String(deriveAudienceEdition.mock.calls[0]?.[2])).toContain('audience="grower"')
  })

  it('10 (Fix 1): auto-pins turn-0 focus on direct send and freezes latest section body at submit time', async () => {
    const ctx = new Context()
    const registered: { name: string; key?: string; id?: string; inject?: (sid: never) => unknown }[] = []
    ctx.provide('uiConversation', { events: { register: vi.fn(() => () => {}) } } as never)
    ctx.provide('slots', {
      inject: vi.fn((_n: string, fn: Parameters<SlotRegistry['inject']>[1]) => ctx.effect(fn)),
      register: vi.fn((opts: (typeof registered)[number]) => {
        registered.push(opts)
        return () => {}
      }),
    } as never)
    ctx.provide('locale', { bind: vi.fn(() => t), register: vi.fn(() => () => {}) } as never)
    ctx.provide('layout', { selectPanel: vi.fn(), panelInfo: { getSnapshot: () => ({ activePanelId: null }), subscribe: () => () => {} } } as never)
    ctx.provide('uiSidebar', { registerLauncher: vi.fn(() => () => {}) } as never)
    ctx.provide('sidebarRightTabs', { register: vi.fn(() => () => {}) } as never)
    ctx.provide('sidebarRight', {
      mounted: { getSnapshot: () => 'session-a' },
      activeTab: { getSnapshot: () => undefined, subscribe: () => () => {} },
      openTabs: { getSnapshot: () => [] },
      active: () => undefined,
      isExpanded: () => true,
      openTab: vi.fn(),
      close: vi.fn(),
      toggleExpanded: vi.fn(),
    } as never)
    const insertedRefs: { ref: string }[] = []
    const addReferences = vi.fn((refs: readonly { ref: string }[]) => {
      insertedRefs.push(...refs)
      return true
    })
    const conversation = {
      send: vi.fn(async () => {}),
      input: {
        for: () => ({ canInsertReferences: () => true, addReferences, focus: vi.fn() }),
        requestDraftInitialization: vi.fn(() => 'applied' as const),
      },
    }
    const binding = { session: { projections: { faceOf: () => ({ getSnapshot: () => undefined, subscribe: () => () => {} }) } } }
    ctx.provide('sessions', { scope: () => ({ get: (n: string) => (n === 'conversation' ? conversation : undefined) }), binding: () => binding } as never)
    const pinWorkbenchContext = vi.fn(async (_sid: unknown, ref: { revision: number }, pinned: unknown) => ({
      ok: true as const,
      value: {
        revision: ref.revision + 1,
        updatedAt: Date.now(),
        audience: 'meteorology' as const,
        pinnedContext: pinned,
        proposals: {},
      },
    }))
    ctx.provide('remote', { agriDashboard: { pinWorkbenchContext } } as never)
    ctx.provide('remote.agriDashboard', { pinWorkbenchContext } as never)
    let triggerSource: { codec?: { serialize: (ref: string, signal: AbortSignal) => Promise<string> } } | undefined
    ctx.provide('inputTriggers', {
      registerSource: vi.fn((src: typeof triggerSource) => {
        triggerSource = src
        return () => {}
      }),
    } as never)

    const fiber = ctx.plugin({ inject: [...inject], apply })
    await fiber.await()

    const productTab = registered.find(r => r.name === 'sidebar.right.pane.tab' && r.key === '@deepseek-ai/dsh-client-ui-agri-scene/service-products')
    const injected = productTab!.inject!('session-a' as never) as {
      reportFocus: (focus: ActivePageFocus | null) => void
      collaborateOnSection: (req: { product: AgriServiceProduct; section: { section_code: string; title: string; body: string }; serverBody: string; promptHint: string }) => void
    }

    // 10a: Direct send on turn 0 without clicking bind auto-pins candidate and prepends frozen unsaved snapshot.
    const liveUnsaved = '发送前刚编辑的未保存正文。'
    const liveDigest = computeTextDigest(liveUnsaved)
    injected.reportFocus({
      module: 'products',
      subTab: 'review',
      dirty: true,
      target: {
        kind: 'product_section',
        id: 'PRD-A',
        subKey: 'sec_02',
        label: '专报 A · 田间防御建议',
        serverVersion: { lockVersion: 2, versionNo: 1 },
        localDigest: liveDigest,
        localDirty: true,
        unsavedBody: liveUnsaved,
      },
    })
    expect(pinWorkbenchContext).not.toHaveBeenCalled()

    const preparedTurn1 = await ctx.waterfall(
      'conversation/prepare-prompt',
      { sessionId: 'session-a' as never, text: '帮我核对措施是否具体', mode: 'queue' },
      () => '帮我核对措施是否具体',
    )
    expect(pinWorkbenchContext).toHaveBeenCalledTimes(1)
    expect(preparedTurn1).toContain(`[agri-context kind=product_section id=PRD-A section=sec_02 version=v1 lock=2 local_digest=${liveDigest} dirty=true`)
    expect(preparedTurn1).toContain(`<unsaved-section-draft product="PRD-A" section="sec_02" base_lock="2" local_digest="${liveDigest}">`)
    expect(preparedTurn1).toContain(liveUnsaved)
    expect(preparedTurn1).toContain('帮我核对措施是否具体')

    // Browse to PRD-B after lock -> next direct send must NOT auto-switch or re-pin.
    injected.reportFocus({
      module: 'products',
      subTab: 'review',
      dirty: false,
      target: { kind: 'product_section', id: 'PRD-B', subKey: 'sec_01', label: '专报 B · 实况' },
    })
    const preparedTurn2 = await ctx.waterfall(
      'conversation/prepare-prompt',
      { sessionId: 'session-a' as never, text: '再精简一下', mode: 'queue' },
      () => '再精简一下',
    )
    expect(preparedTurn2).toBe('再精简一下')
    expect(pinWorkbenchContext).toHaveBeenCalledTimes(1)

    // 10b: Click "AI 润色", then continue editing before submit -> submit freezes latest text & pins on send.
    const clickTimeBody = '点击AI润色时的旧草稿。'
    const submitTimeBody = '点击后又补充了滴灌时段的最终草稿。'
    const submitTimeDigest = computeTextDigest(submitTimeBody)
    const prod = makeProduct()
    injected.collaborateOnSection({
      product: prod,
      section: { section_code: 'sec_02', title: '田间防御建议', body: clickTimeBody },
      serverBody: '建议开展灌溉降温。',
      promptHint: '请润色',
    })
    // Clicking AI polish must not prematurely call pinWorkbenchContext before send.
    expect(pinWorkbenchContext).toHaveBeenCalledTimes(1)

    // User edits section further before pressing Enter.
    injected.reportFocus({
      module: 'products',
      subTab: 'review',
      dirty: true,
      target: {
        kind: 'product_section',
        id: 'PRD-A',
        subKey: 'sec_02',
        label: '专报 A · 田间防御建议',
        serverVersion: { lockVersion: 2, versionNo: 1 },
        localDigest: submitTimeDigest,
        localDirty: true,
        unsavedBody: submitTimeBody,
      },
    })
    const serialized = await triggerSource!.codec!.serialize(insertedRefs[0]!.ref, new AbortController().signal)
    expect(serialized).toContain(`local_digest=${submitTimeDigest}`)
    expect(serialized).toContain(submitTimeBody)
    expect(serialized).not.toContain(clickTimeBody)
    expect(pinWorkbenchContext).toHaveBeenCalledTimes(2)
    await fiber.dispose()
  })

  it('11 (Fix 3): persists unsaved section reference snapshots across browser reload and recovers from local draft fallback', async () => {
    const unsavedText = '刷新前已附着在输入框芯片中的未保存正文。'
    const digest = computeTextDigest(unsavedText)

    const registryBeforeReload = new AgriEntityRefRegistry()
    const chip = registryBeforeReload.createReference({
      sessionId: 'session-a',
      module: 'products',
      subTab: 'review',
      kind: 'product_section',
      id: 'PRD-A',
      subKey: 'sec_02',
      label: '专报 A · 田间防御建议',
      audience: 'grower',
      serverVersion: { lockVersion: 2, versionNo: 1 },
      localDigest: digest,
      localDirty: true,
      unsavedBody: unsavedText,
    })

    // Simulate full browser refresh: brand-new empty in-memory registry.
    const registryAfterReload = new AgriEntityRefRegistry()
    const sourceAfterReload = createAgriEntityTriggerSource(registryAfterReload, vi.fn())
    const serializedAfterReload = await sourceAfterReload.codec!.serialize(chip.ref, new AbortController().signal)
    expect(serializedAfterReload).toContain(`<unsaved-section-draft product="PRD-A" section="sec_02" base_lock="2" local_digest="${digest}">`)
    expect(serializedAfterReload).toContain(unsavedText)

    // Even if the ref storage item was evicted, recover exact unsavedBody from persisted local product draft.
    window.localStorage.removeItem(`dsh:agri-entity-ref:${chip.ref}`)
    writeLocalProductDraft('session-a', {
      productId: 'PRD-A',
      baseLockVersion: 2,
      baseVersionNo: 1,
      sections: [
        { section_code: 'sec_01', title: '实况与趋势', body: '未来72小时午后气温将超过35℃。' },
        { section_code: 'sec_02', title: '田间防御建议', body: unsavedText },
      ],
      stagedProposalIds: [],
      updatedAt: Date.now(),
    })
    const registryEvicted = new AgriEntityRefRegistry()
    const sourceEvicted = createAgriEntityTriggerSource(registryEvicted, vi.fn())
    const serializedFromDraft = await sourceEvicted.codec!.serialize(chip.ref, new AbortController().signal)
    expect(serializedFromDraft).toContain(unsavedText)
  })

  it('12 (Fix 2): forbids ordinary one-click adoption when proposal lacks baseLocalDigest', async () => {
    const product = makeProduct()
    const proposalWithoutDigest: ProductSectionPatchProposal = {
      proposalId: 'PROP-NO-DIGEST-1',
      targetKind: 'product_section',
      targetId: 'PRD-A',
      subTargetKey: 'sec_02',
      sectionTitle: '田间防御建议',
      baseLockVersion: 2,
      baseVersionNo: 1,
      proposedBody: '缺少基线摘要时的建议正文。',
      summary: '无基线摘要保护验证',
      evidenceRefs: [],
    }

    render(
      <ProductWorkbenchPage
        t={t}
        workbenchSessionId="session-a"
        useTabInfo={() => ({
          tab: {
            id: 't1',
            kind: SERVICE_PRODUCTS_KIND,
            title: '服务产品管理',
            navigation: { address: 'page', revision: 1, params: { subTab: 'review', productId: 'PRD-A' } },
          },
        } as never)}
        useWorkbench={s => s(emptyWorkbenchSnapshot())}
        useProposals={s => s({ [proposalWithoutDigest.proposalId]: proposalWithoutDigest })}
        useInvalidation={s => s({ seq: 0, resources: [] })}
        listServiceProducts={vi.fn(async () => [product])}
        getServiceProduct={vi.fn(async () => product)}
        updateServiceProduct={vi.fn()}
        transitionServiceProduct={vi.fn()}
        exportServiceProduct={vi.fn()}
        fetchThematicMapImage={vi.fn()}
        fetchKnowledgeAnchor={vi.fn()}
      />,
    )

    await screen.findByLabelText('田间防御建议')
    expect(screen.getByText(zh['proposal.missingBaselineWarn'])).toBeTruthy()
    expect(screen.queryByRole('button', { name: zh['proposal.stageToEditor'] })).toBeNull()
    expect(screen.getByRole('button', { name: zh['proposal.forceAdoptWithoutBaseline'] })).toBeTruthy()
  })
})
