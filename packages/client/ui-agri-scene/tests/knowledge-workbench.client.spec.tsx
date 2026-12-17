/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AgriKnowledgeChunksResult,
  AgriKnowledgeDocument,
  AgriKnowledgeDocumentDetail,
  AgriKnowledgeListResult,
  AgriKnowledgeTestRetrieveResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import {
  KnowledgeWorkbenchPage,
  type KnowledgeWorkbenchInjected,
  type KnowledgeWorkbenchPageProps,
} from '../src/client/workbench/knowledge/KnowledgeWorkbenchPage.tsx'
import { growthScopeTag } from '../src/client/workbench/knowledge/KnowledgeManagerView.tsx'

const t = (key: SceneKey): string => zh[key]

const BASE_DOC: AgriKnowledgeDocument = {
  documentId: 'KDOC-001',
  documentVersion: 'v1',
  category: 'material',
  title: '青铜峡制种玉米高温热害防御规程',
  originalFilename: 'heat_guide.docx',
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  fileSizeBytes: 24576,
  sourceOrg: '青铜峡市气象局',
  authorityNote: null,
  fileHash: 'abc123',
  areaScope: ['青铜峡市'],
  growthScope: ['tasseling_silking'],
  hazardType: ['heat_stress'],
  validFrom: '2026-01-01T00:00:00+08:00',
  validTo: null,
  isAuthoritative: true,
  isMock: false,
  lifecycleStatus: 'active',
  reviewStatus: 'pending_review',
  pipelineStatus: 'completed',
  pipelineError: null,
  chunkCount: 2,
  activeVectorCount: 2,
  embeddingModel: 'bge-m3',
  indexVersion: 'v1',
  createdBy: 'USR-KB-01',
  createdAt: '2026-11-29T10:00:00+08:00',
  updatedAt: '2026-11-29T10:01:00+08:00',
  disabledAt: null,
  disabledBy: null,
  disabledReason: null,
  duplicateOf: null,
  isExpired: false,
  isSearchable: false,
}

const BASE_DETAIL: AgriKnowledgeDocumentDetail = {
  document: BASE_DOC,
  latestJob: {
    jobId: 'KJOB-001',
    documentId: 'KDOC-001',
    jobType: 'ingest',
    status: 'completed',
    currentStage: 'completed',
    progressPct: 100,
    chunkSize: 500,
    chunkOverlap: 80,
    stageLogs: [
      { stage: 'parsing', status: 'completed', durationMs: 12.4 },
      { stage: 'chunking', status: 'completed', durationMs: 5.1, parentCount: 1, childCount: 2 },
      { stage: 'embedding', status: 'completed', durationMs: 410.0, vectorCount: 2, embeddingModel: 'bge-m3', dimension: 1024 },
    ],
    errorStage: null,
    errorMessage: null,
    triggeredBy: 'USR-KB-01',
    startedAt: '2026-11-29T10:00:01+08:00',
    finishedAt: '2026-11-29T10:00:02+08:00',
    createdAt: '2026-11-29T10:00:00+08:00',
  },
  jobs: [],
  reviewLogs: [],
}

const CHUNKS_CHILD: AgriKnowledgeChunksResult = {
  documentId: 'KDOC-001',
  level: 'child',
  parentCount: 1,
  total: 2,
  page: 1,
  pageSize: 20,
  items: [
    {
      id: 'KDOC-001#c0@v1',
      knowledgeId: 'KDOC-001#c0',
      version: 'v1',
      documentId: 'KDOC-001',
      parentId: 'KDOC-001#p0@v1',
      parentTitlePath: '一、抽雄吐丝期高温防御',
      parentCharCount: 180,
      chunkIndex: 0,
      chunkType: 'text',
      titlePath: '一、抽雄吐丝期高温防御',
      content: '日最高气温超过35℃连续3小时以上应立即小水勤灌降温。',
      charCount: 27,
      tokenCount: 24,
      anchor: { page_no: 2, section: '一、抽雄吐丝期高温防御' },
      reviewStatus: 'pending_review',
      hasVector: true,
      validFrom: null,
      validTo: null,
    },
  ],
}

const RETRIEVE_RESULT: AgriKnowledgeTestRetrieveResult = {
  query: '抽雄吐丝期高温防御',
  evidence: [
    {
      rank: 1,
      id: 'KDOC-001#c0',
      content: '日最高气温超过35℃连续3小时以上应立即小水勤灌降温。',
      documentId: 'KDOC-001',
      documentTitle: '青铜峡制种玉米高温热害防御规程',
      sourceFile: 'heat_guide.docx',
      category: 'material',
      sourceOrg: '青铜峡市气象局',
      titlePath: '一、抽雄吐丝期高温防御',
      chunkType: 'text',
      anchor: { page_no: 2 },
      parentId: 'KDOC-001#p0@v1',
      parentContent: '【一、抽雄吐丝期高温防御】本条款适用于青铜峡市母本授粉关键窗口，日最高气温超过35℃连续3小时以上应立即小水勤灌降温。',
      verificationStatus: 'verified',
      denseScore: 0.842,
      sparseScore: 4.12,
      rrfScore: 0.032,
      rerankerScore: 0.915,
    },
  ],
  totalRecords: 2,
  filteredRecords: 2,
  returned: 1,
  totalMs: 42.5,
  sourceVerificationStatus: 'verified',
}

function makeDeps(overrides: Partial<KnowledgeWorkbenchInjected> = {}): KnowledgeWorkbenchInjected {
  const listResult: AgriKnowledgeListResult = {
    items: [BASE_DOC],
    total: 1,
    page: 1,
    pageSize: 50,
    stats: {
      totalDocuments: 1,
      searchableDocuments: 0,
      pendingReviewDocuments: 1,
      processingDocuments: 0,
      disabledDocuments: 0,
      expiredDocuments: 0,
      totalActiveVectors: 2,
    },
  }
  return {
    listKnowledgeDocuments: vi.fn(async () => listResult),
    getKnowledgeDocumentDetail: vi.fn(async () => BASE_DETAIL),
    listKnowledgeChunks: vi.fn(async () => CHUNKS_CHILD),
    reviewKnowledgeDocument: vi.fn(async () => ({
      ...BASE_DETAIL,
      document: { ...BASE_DOC, reviewStatus: 'approved', isSearchable: true },
    })),
    disableKnowledgeDocument: vi.fn(async () => ({
      ...BASE_DETAIL,
      document: { ...BASE_DOC, lifecycleStatus: 'disabled', activeVectorCount: 0, isSearchable: false },
      purgeSummary: { purgedVectorCount: 2, preservedChunkCount: 2 },
    })),
    reprocessKnowledgeDocument: vi.fn(async () => BASE_DETAIL),
    purgeExpiredKnowledgeVectors: vi.fn(async () => ({ purgedDocumentIds: [], purgedVectorCount: 0 })),
    testKnowledgeRetrieve: vi.fn(async () => RETRIEVE_RESULT),
    ...overrides,
  }
}

function renderKnowledgePage(deps: KnowledgeWorkbenchInjected) {
  const runtime = {} as Omit<KnowledgeWorkbenchPageProps, keyof KnowledgeWorkbenchInjected | 't'>
  return render(<KnowledgeWorkbenchPage {...runtime} t={t as KnowledgeWorkbenchPageProps['t']} {...deps} />)
}

afterEach(() => {
  cleanup()
})

describe('KnowledgeWorkbenchPage', () => {
  it('renders plain-language page and runs approval, split content view, test search, and removal', async () => {
    const deps = makeDeps()
    renderKnowledgePage(deps)

    expect(screen.getByRole('heading', { name: '制种知识规程库' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: zh['gov.tabKnowledge'] })).toBeTruthy()
    expect(screen.getByRole('tab', { name: zh['gov.tabRules'] })).toBeTruthy()
    expect(screen.getByRole('tab', { name: zh['gov.tabTemplates'] })).toBeTruthy()
    expect(screen.queryByRole('tab', { name: zh['gov.tabArchive'] })).toBeNull()

    await waitFor(() => {
      expect(screen.getByText('整理完成')).toBeTruthy()
    })
    expect(deps.listKnowledgeDocuments).toHaveBeenCalled()

    // Expand advanced processing details on demand
    fireEvent.click(screen.getByRole('button', { name: '查看整理详情与高级设置' }))
    expect(screen.getByRole('button', { name: '重新整理' })).toBeTruthy()

    // Approve & enable document
    fireEvent.click(screen.getByRole('button', { name: '通过并启用' }))
    await waitFor(() => {
      expect(deps.reviewKnowledgeDocument).toHaveBeenCalledWith('KDOC-001', 'approve', '')
      expect(screen.getAllByText('已启用').length).toBeGreaterThanOrEqual(1)
    })

    // Inspect split content
    fireEvent.click(screen.getByRole('tab', { name: '拆分内容' }))
    await waitFor(() => {
      expect(screen.getByText('日最高气温超过35℃连续3小时以上应立即小水勤灌降温。')).toBeTruthy()
    })
    expect(screen.getByRole('tab', { name: '按段落查看' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '按章节查看' })).toBeTruthy()

    // Test search & expand full chapter
    fireEvent.click(screen.getByRole('tab', { name: '试搜验证' }))
    fireEvent.change(screen.getByLabelText('输入一个业务问题，看看智能体能否准确翻到刚启用的资料'), {
      target: { value: '抽雄吐丝期高温防御' },
    })
    fireEvent.click(screen.getByRole('button', { name: '试搜' }))
    await waitFor(() => {
      expect(deps.testKnowledgeRetrieve).toHaveBeenCalledWith('抽雄吐丝期高温防御', 5)
      expect(screen.getByText('匹配度 92%')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '查看完整章节' }))
    expect(screen.getByText(/本条款适用于青铜峡市母本授粉关键窗口/)).toBeTruthy()

    // Back to details -> remove from search via plain-language confirmation modal
    fireEvent.click(screen.getByRole('tab', { name: '资料详情' }))
    fireEvent.click(screen.getByRole('button', { name: '下架资料' }))
    fireEvent.change(screen.getByPlaceholderText('填写下架原因（例如：资料已过期、已有新版规程）'), {
      target: { value: '旧规程作废' },
    })
    fireEvent.click(screen.getByRole('button', { name: '确认下架' }))
    await waitFor(() => {
      expect(deps.disableKnowledgeDocument).toHaveBeenCalledWith('KDOC-001', 'disabled', '旧规程作废')
    })
  })

  it('filters the document list through the seven-category shelf', async () => {
    const deps = makeDeps()
    renderKnowledgePage(deps)

    await waitFor(() => {
      expect(screen.getByText('整理完成')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: zh['knowledge.catRule'] }))
    await waitFor(() => {
      expect(deps.listKnowledgeDocuments).toHaveBeenCalledWith(expect.objectContaining({ category: 'rule' }))
    })
    fireEvent.click(screen.getByRole('button', { name: zh['knowledge.filterCategoryAll'] }))
    await waitFor(() => {
      expect(deps.listKnowledgeDocuments).toHaveBeenLastCalledWith({ page: 1, pageSize: 20 })
    })
  })

  it('shows authority, growth-stage, and region badges on document cards and the overview', async () => {
    const deps = makeDeps()
    renderKnowledgePage(deps)

    await waitFor(() => {
      expect(screen.getAllByText(zh['knowledge.authoritativeBadge']).length).toBe(2)
    })
    expect(screen.getAllByText('抽雄吐丝期').length).toBe(2)
    expect(screen.getAllByText('青铜峡市').length).toBe(2)
    expect(screen.getAllByText('heat_stress').length).toBe(2)
    expect(screen.getByText(/适用产季: 2026-01-01 – —/)).toBeTruthy()
    expect(screen.getByText('青铜峡市气象局')).toBeTruthy()
  })

  it('renders stage overflow, neutral tags, and expiry-aware validity on a mixed list', async () => {
    const multiDoc = {
      ...BASE_DOC,
      documentId: 'KDOC-002',
      title: '制种玉米田间管理手册',
      category: 'growth_advice',
      isAuthoritative: false,
      sourceOrg: '',
      authorityNote: '试验站备注',
      growthScope: ['苗期', '抽雄吐丝期', '灌浆期', '成熟期'],
      areaScope: [],
      hazardType: [],
      validFrom: null,
      validTo: '2026-12-31T23:59:59+08:00',
    }
    const plainDoc = {
      ...BASE_DOC,
      documentId: 'KDOC-003',
      title: '无标签资料',
      isAuthoritative: false,
      growthScope: [],
      areaScope: [],
      hazardType: [],
      validTo: null,
    }
    const expiredDoc = {
      ...BASE_DOC,
      documentId: 'KDOC-004',
      title: '过期规程',
      isAuthoritative: false,
      growthScope: ['unknown-tag'],
      isExpired: true,
      validTo: '2026-01-01T00:00:00+08:00',
    }
    const deps = makeDeps({
      listKnowledgeDocuments: vi.fn(async () => ({
        items: [multiDoc, plainDoc, expiredDoc],
        total: 3,
        page: 1,
        pageSize: 50,
        stats: {
          totalDocuments: 3,
          searchableDocuments: 0,
          pendingReviewDocuments: 3,
          processingDocuments: 0,
          disabledDocuments: 0,
          expiredDocuments: 1,
          totalActiveVectors: 6,
        },
      })),
      getKnowledgeDocumentDetail: vi.fn(async () => ({ ...BASE_DETAIL, document: multiDoc })),
    })
    renderKnowledgePage(deps)

    await waitFor(() => {
      expect(screen.getByText('+2')).toBeTruthy()
    })
    await waitFor(() => {
      expect(screen.getAllByText('苗期').length).toBe(2)
    })
    expect(screen.getByText('灌浆期')).toBeTruthy()
    expect(screen.getByText('unknown-tag')).toBeTruthy()
    expect(screen.getByText(/有效期至: 2026-12-31/)).toBeTruthy()
    expect(screen.getByText(/适用产季: — – 2026-12-31/)).toBeTruthy()
    expect(screen.getByText('试验站备注')).toBeTruthy()
    expect(screen.queryByText(/有效期至: 2026-01-01/)).toBeNull()
  })

  it('shows permanent validity and hides the source line when both are absent', async () => {
    const permanentDoc = {
      ...BASE_DOC,
      sourceOrg: '',
      authorityNote: null,
      validFrom: null,
      validTo: null,
    }
    const deps = makeDeps({
      listKnowledgeDocuments: vi.fn(async () => ({
        items: [permanentDoc],
        total: 1,
        page: 1,
        pageSize: 50,
        stats: {
          totalDocuments: 1,
          searchableDocuments: 0,
          pendingReviewDocuments: 1,
          processingDocuments: 0,
          disabledDocuments: 0,
          expiredDocuments: 0,
          totalActiveVectors: 2,
        },
      })),
      getKnowledgeDocumentDetail: vi.fn(async () => ({ ...BASE_DETAIL, document: permanentDoc })),
    })
    renderKnowledgePage(deps)

    await waitFor(() => {
      expect(screen.getByText(/适用产季: 长期有效/)).toBeTruthy()
    })
    expect(screen.queryByText('青铜峡市气象局')).toBeNull()
  })
})

describe('growthScopeTag', () => {
  const t = ((key: SceneKey): string => zh[key]) as TranslateNS<'scene'>

  it('maps every stage code to its localized label and phase', () => {
    expect(growthScopeTag('emergence', t)).toEqual({ label: '出苗期', phase: 'leaf' })
    expect(growthScopeTag('seedling', t)).toEqual({ label: '苗期', phase: 'leaf' })
    expect(growthScopeTag('jointing', t)).toEqual({ label: '拔节期', phase: 'leaf' })
    expect(growthScopeTag('tasseling_silking', t)).toEqual({ label: '抽雄吐丝期', phase: 'gold' })
    expect(growthScopeTag('pollination', t)).toEqual({ label: '散粉授粉期', phase: 'gold' })
    expect(growthScopeTag('grain_filling', t)).toEqual({ label: '灌浆期', phase: 'soil' })
    expect(growthScopeTag('maturity', t)).toEqual({ label: '成熟期', phase: 'soil' })
  })

  it('recognizes localized stage names and leaves unknown tags neutral', () => {
    expect(growthScopeTag('抽雄吐丝期', t)).toEqual({ label: '抽雄吐丝期', phase: 'gold' })
    expect(growthScopeTag('苗期', t)).toEqual({ label: '苗期', phase: 'leaf' })
    expect(growthScopeTag('成熟期', t)).toEqual({ label: '成熟期', phase: 'soil' })
    expect(growthScopeTag('全生育期', t)).toEqual({ label: '全生育期', phase: null })
  })
})
