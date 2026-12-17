/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AgriKnowledgeDocument,
  AgriKnowledgeDocumentDetail,
  AgriKnowledgeIndexCanaryResult,
  AgriKnowledgeIndexRelease,
  AgriKnowledgeIndexReleaseListResult,
  AgriKnowledgeListQuery,
  AgriKnowledgeListResult,
  AgriKnowledgeTestRetrieveResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import {
  KnowledgeWorkbenchPage,
  type KnowledgeWorkbenchInjected,
  type KnowledgeWorkbenchPageProps,
} from '../src/client/workbench/knowledge/KnowledgeWorkbenchPage.tsx'

const t = (key: SceneKey): string => zh[key]

const DOC_1: AgriKnowledgeDocument = {
  documentId: 'KDOC-001',
  documentVersion: 'v1',
  category: 'material',
  title: '制种玉米防灾规程',
  originalFilename: 'guide.docx',
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  fileSizeBytes: 24576,
  sourceOrg: '青铜峡市气象局',
  authorityNote: '市级规范',
  fileHash: 'h1',
  areaScope: ['广武镇'],
  growthScope: ['tasseling_silking'],
  hazardType: ['heat_stress'],
  validFrom: '2026-01-01T00:00:00+08:00',
  validTo: null,
  isAuthoritative: true,
  isMock: false,
  lifecycleStatus: 'active',
  reviewStatus: 'approved',
  pipelineStatus: 'completed',
  pipelineError: null,
  chunkCount: 2,
  activeVectorCount: 2,
  embeddingModel: 'bge-m3',
  indexVersion: 'v1',
  createdBy: 'USR-01',
  createdAt: '2026-11-29T10:00:00+08:00',
  updatedAt: '2026-11-29T10:01:00+08:00',
  disabledAt: null,
  disabledBy: null,
  disabledReason: null,
  duplicateOf: 'KDOC-000',
  isExpired: false,
  isSearchable: true,
}

const DOC_DISABLED: AgriKnowledgeDocument = {
  ...DOC_1,
  documentId: 'KDOC-002',
  title: '旧版气象指标手册',
  category: 'indicator',
  isAuthoritative: false,
  lifecycleStatus: 'disabled',
  isSearchable: false,
  activeVectorCount: 0,
  disabledAt: '2026-11-30T08:00:00+08:00',
  disabledReason: '已有新版指标替换',
  duplicateOf: null,
}

const DETAIL_1: AgriKnowledgeDocumentDetail = {
  document: DOC_1,
  latestJob: {
    jobId: 'KJOB-101',
    documentId: 'KDOC-001',
    jobType: 'ingest',
    status: 'completed',
    currentStage: 'completed',
    progressPct: 100,
    chunkSize: 600,
    chunkOverlap: 100,
    stageLogs: [{ stage: 'parsing', status: 'completed', durationMs: 10 }],
    errorStage: null,
    errorMessage: null,
    triggeredBy: 'USR-01',
    startedAt: '2026-11-29T10:00:01+08:00',
    finishedAt: '2026-11-29T10:00:02+08:00',
    createdAt: '2026-11-29T10:00:00+08:00',
  },
  jobs: [
    {
      jobId: 'KJOB-101',
      documentId: 'KDOC-001',
      jobType: 'reprocess',
      status: 'completed',
      currentStage: 'completed',
      progressPct: 100,
      chunkSize: 600,
      chunkOverlap: 100,
      stageLogs: [],
      errorStage: null,
      errorMessage: null,
      triggeredBy: 'USR-01',
      startedAt: null,
      finishedAt: null,
      createdAt: '2026-11-29T10:00:00+08:00',
    },
    {
      jobId: 'KJOB-100',
      documentId: 'KDOC-001',
      jobType: 'ingest',
      status: 'completed',
      currentStage: 'completed',
      progressPct: 100,
      chunkSize: 500,
      chunkOverlap: 80,
      stageLogs: [],
      errorStage: null,
      errorMessage: null,
      triggeredBy: 'USR-01',
      startedAt: null,
      finishedAt: null,
      createdAt: '2026-11-28T10:00:00+08:00',
    },
  ],
  reviewLogs: [],
}

const DETAIL_DISABLED: AgriKnowledgeDocumentDetail = {
  document: DOC_DISABLED,
  latestJob: {
    ...DETAIL_1.latestJob!,
    jobId: 'KJOB-201',
    documentId: 'KDOC-002',
    chunkSize: 350,
    chunkOverlap: 40,
  },
  jobs: [],
  reviewLogs: [],
}

const RETRIEVE_HIT: AgriKnowledgeTestRetrieveResult = {
  query: '高温防御',
  evidence: [
    {
      rank: 1,
      id: 'KDOC-001#c0',
      content: '日最高温≥35℃持续3小时以上采取小水勤灌。',
      documentId: 'KDOC-001',
      documentTitle: '制种玉米防灾规程',
      sourceFile: 'guide.docx',
      category: 'material',
      sourceOrg: '青铜峡市气象局',
      titlePath: '一、高温防御',
      chunkType: 'text',
      anchor: { page_no: 1 },
      parentId: 'KDOC-001#p0',
      parentContent: null,
      verificationStatus: 'verified',
      denseScore: 0.876,
      sparseScore: 3.45,
      rrfScore: 0.0412,
      rerankerScore: 0.94,
    },
  ],
  totalRecords: 10,
  filteredRecords: 4,
  returned: 1,
  totalMs: 25,
  sourceVerificationStatus: 'verified',
}

const REL_V1: AgriKnowledgeIndexRelease = {
  indexVersion: 'v1',
  embeddingModel: 'bge-m3',
  embeddingProfile: 'bge-m3:1024:cpu',
  dimension: 1024,
  status: 'active',
  isActive: true,
  parentIndexVersion: null,
  vectorCount: 20,
  documentCount: 4,
  evalMetrics: {},
  notes: '初始版本',
  createdBy: 'USR-01',
  activatedBy: 'USR-01',
  activatedAt: '2026-11-29T10:00:00+08:00',
  createdAt: '2026-11-29T09:00:00+08:00',
}

const REL_V2: AgriKnowledgeIndexRelease = {
  indexVersion: 'v2',
  embeddingModel: 'bge-m3',
  embeddingProfile: 'bge-m3:1024:cpu',
  dimension: 1024,
  status: 'canary',
  isActive: false,
  parentIndexVersion: 'v1',
  vectorCount: 22,
  documentCount: 5,
  evalMetrics: {},
  notes: '新增资料重建',
  createdBy: 'USR-01',
  activatedBy: null,
  activatedAt: null,
  createdAt: '2026-12-01T10:00:00+08:00',
}

function renderPage(deps: KnowledgeWorkbenchInjected) {
  const runtime = {} as Omit<KnowledgeWorkbenchPageProps, keyof KnowledgeWorkbenchInjected | 't'>
  return render(<KnowledgeWorkbenchPage {...runtime} t={t as KnowledgeWorkbenchPageProps['t']} {...deps} />)
}

afterEach(() => {
  cleanup()
})

describe('KnowledgeManagerView Phase 2 & header cleanup', () => {
  it('omits the removed data query button and supports server pagination, quick filters, metadata editing, restore, and timeline sync', async () => {
    const listKnowledgeDocuments = vi.fn(async (query?: AgriKnowledgeListQuery): Promise<AgriKnowledgeListResult> => ({
      items: query?.page === 2 || query?.lifecycleStatus === 'disabled' ? [DOC_DISABLED] : [DOC_1],
      total: 25,
      page: query?.page ?? 1,
      pageSize: 20,
      stats: {
        totalDocuments: 25,
        searchableDocuments: 20,
        pendingReviewDocuments: 2,
        processingDocuments: 0,
        disabledDocuments: 2,
        expiredDocuments: 1,
        totalActiveVectors: 100,
      },
    }))
    const getKnowledgeDocumentDetail = vi.fn(async (docId: string) =>
      docId === 'KDOC-002' ? DETAIL_DISABLED : DETAIL_1,
    )
    const updateKnowledgeDocument = vi.fn(async (_docId: string, patch) => ({
      ...DETAIL_1,
      document: {
        ...DOC_1,
        category: patch.category ?? DOC_1.category,
        authorityNote: patch.authorityNote ?? DOC_1.authorityNote,
        areaScope: patch.areaScope ? [...patch.areaScope] : DOC_1.areaScope,
        growthScope: patch.growthScope ? [...patch.growthScope] : DOC_1.growthScope,
        hazardType: patch.hazardType ? [...patch.hazardType] : DOC_1.hazardType,
        isAuthoritative: patch.isAuthoritative ?? DOC_1.isAuthoritative,
        updatedAt: '2026-12-02T12:00:00+08:00',
      },
    }))
    const reprocessKnowledgeDocument = vi.fn(async () => DETAIL_DISABLED)

    renderPage({
      listKnowledgeDocuments,
      getKnowledgeDocumentDetail,
      updateKnowledgeDocument,
      reprocessKnowledgeDocument,
    })

    // Removed folded button must not appear
    expect(screen.queryByRole('button', { name: '数据查询与批量导出' })).toBeNull()

    await waitFor(() => {
      expect(screen.getByText('检测到重复文件内容（与 KDOC-000 一致）')).toBeTruthy()
    })
    expect(screen.getAllByText('权威依据').length).toBeGreaterThan(0)
    expect(screen.getAllByText('广武镇').length).toBeGreaterThan(0)

    // Pipeline timeline shows job history & chunk params of DOC_1 (600 / 100)
    fireEvent.click(await screen.findByRole('button', { name: '查看整理详情与高级设置' }))
    expect(screen.getByText('历史整理记录')).toBeTruthy()
    expect((screen.getByLabelText('每段目标字数') as HTMLInputElement).value).toBe('600')

    // Edit full metadata fields
    fireEvent.change(screen.getByLabelText('基本信息与有效期 资料分类'), { target: { value: 'rule' } })
    fireEvent.change(screen.getByLabelText('适用区域（逗号分隔）'), { target: { value: '广武镇, 叶盛镇' } })
    fireEvent.click(screen.getByRole('button', { name: '保存修改' }))
    await waitFor(() => {
      expect(updateKnowledgeDocument).toHaveBeenCalledWith('KDOC-001', expect.objectContaining({
        category: 'rule',
        authorityNote: '市级规范',
        areaScope: ['广武镇', '叶盛镇'],
        growthScope: ['tasseling_silking'],
        hazardType: ['heat_stress'],
        isAuthoritative: true,
      }))
    })

    // Pagination page 1 -> page 2
    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    await waitFor(() => {
      expect(listKnowledgeDocuments).toHaveBeenCalledWith(expect.objectContaining({ page: 2, pageSize: 20 }))
      expect(screen.getByText('下架原因：已有新版指标替换')).toBeTruthy()
    })
    // Re-expand pipeline details for DOC_DISABLED and verify chunk size synced to 350
    fireEvent.click(await screen.findByRole('button', { name: '查看整理详情与高级设置' }))
    await waitFor(() => {
      expect((screen.getByLabelText('每段目标字数') as HTMLInputElement).value).toBe('350')
    })

    // Direct restore button on disabled document
    fireEvent.click(screen.getByRole('button', { name: '恢复并重新整理' }))
    await waitFor(() => {
      expect(reprocessKnowledgeDocument).toHaveBeenCalledWith('KDOC-002', 350, 40)
    })

    // Server-side expired quick filter
    fireEvent.click(screen.getByRole('button', { name: '已过期' }))
    await waitFor(() => {
      expect(listKnowledgeDocuments).toHaveBeenCalledWith(expect.objectContaining({ expiredOnly: true, page: 1 }))
    })
  })

  it('supports test retrieval filters, indexVersion, score breakdown, and full index release lifecycle', async () => {
    const testKnowledgeRetrieve = vi.fn(async () => RETRIEVE_HIT)
    let releasesState = [REL_V1]
    let activeVer = 'v1'

    const listKnowledgeIndexReleases = vi.fn(async (): Promise<AgriKnowledgeIndexReleaseListResult> => ({
      activeIndexVersion: activeVer,
      releases: releasesState,
      workerQuota: { max_batch: 8 },
    }))
    const rebuildKnowledgeIndexRelease = vi.fn(async (): Promise<AgriKnowledgeIndexRelease> => {
      releasesState = [REL_V1, REL_V2]
      return REL_V2
    })
    const canaryEvalKnowledgeIndexRelease = vi.fn(async (): Promise<AgriKnowledgeIndexCanaryResult> => ({
      indexVersion: 'v2',
      baselineVersion: 'v1',
      metrics: { hit_rate: 0.95, avg_latency_ms: 18.4, baseline_version: 'v1' },
      raw: {},
    }))
    const activateKnowledgeIndexRelease = vi.fn(async (): Promise<AgriKnowledgeIndexRelease> => {
      activeVer = 'v2'
      releasesState = [{ ...REL_V1, isActive: false, status: 'archived' }, { ...REL_V2, isActive: true, status: 'active' }]
      return releasesState[1]!
    })
    const rollbackKnowledgeIndexRelease = vi.fn(async (): Promise<AgriKnowledgeIndexRelease> => {
      activeVer = 'v1'
      releasesState = [{ ...REL_V1, isActive: true, status: 'active' }, { ...REL_V2, isActive: false, status: 'rolled_back' }]
      return releasesState[0]!
    })

    renderPage({
      listKnowledgeDocuments: vi.fn(async () => ({
        items: [DOC_1],
        total: 1,
        page: 1,
        pageSize: 20,
        stats: {
          totalDocuments: 1,
          searchableDocuments: 1,
          pendingReviewDocuments: 0,
          processingDocuments: 0,
          disabledDocuments: 0,
          expiredDocuments: 0,
          totalActiveVectors: 2,
        },
      })),
      getKnowledgeDocumentDetail: vi.fn(async () => DETAIL_1),
      testKnowledgeRetrieve,
      listKnowledgeIndexReleases,
      rebuildKnowledgeIndexRelease,
      canaryEvalKnowledgeIndexRelease,
      activateKnowledgeIndexRelease,
      rollbackKnowledgeIndexRelease,
    })

    // Test search with scope filters & indexVersion + score breakdown
    fireEvent.click(screen.getByRole('tab', { name: '试搜验证' }))
    fireEvent.change(screen.getByLabelText('输入一个业务问题，看看智能体能否准确翻到刚启用的资料'), {
      target: { value: '高温防御' },
    })
    fireEvent.change(screen.getByLabelText('限定生育期（逗号分隔）'), { target: { value: 'tasseling_silking' } })
    fireEvent.change(screen.getByLabelText('限定灾种（逗号分隔）'), { target: { value: 'heat_stress' } })
    fireEvent.change(screen.getByLabelText('指定索引版本（可选，如 v2）'), { target: { value: 'v2' } })
    fireEvent.click(screen.getByRole('button', { name: '试搜' }))
    await waitFor(() => {
      expect(testKnowledgeRetrieve).toHaveBeenCalledWith(
        '高温防御',
        5,
        { stages: ['tasseling_silking'], disasterTypes: ['heat_stress'] },
        'v2',
      )
      expect(screen.getByText('语义 0.876')).toBeTruthy()
      expect(screen.getByText('关键词 3.45')).toBeTruthy()
      expect(screen.getByText('综合 0.0412')).toBeTruthy()
    })

    // Switch to Index Versions tab
    fireEvent.click(screen.getByRole('tab', { name: '索引版本' }))
    await waitFor(() => {
      expect(screen.getByText('当前生效版本: v1')).toBeTruthy()
    })

    // Rebuild v2
    fireEvent.click(screen.getByRole('button', { name: '全量重建新版本' }))
    fireEvent.change(screen.getByLabelText('目标版本号（如 v2）'), { target: { value: 'v2' } })
    fireEvent.change(screen.getByLabelText('版本说明（可选）'), { target: { value: '新增资料重建' } })
    const rebuildButtons = screen.getAllByRole('button', { name: '全量重建新版本' })
    fireEvent.click(rebuildButtons[rebuildButtons.length - 1]!)
    await waitFor(() => {
      expect(rebuildKnowledgeIndexRelease).toHaveBeenCalledWith('v2', '新增资料重建')
      expect(screen.getByText('索引版本 v2 重建完成（待灰度评测）')).toBeTruthy()
    })

    // Canary evaluate v2
    const canaryButtons = screen.getAllByRole('button', { name: '灰度评测' })
    fireEvent.click(canaryButtons[canaryButtons.length - 1]!)
    fireEvent.change(screen.getByLabelText('评测问题列表（每行一条） (v2)'), {
      target: { value: '高温防御措施\n大风倒伏阈值' },
    })
    fireEvent.click(screen.getByRole('button', { name: '执行评测' }))
    await waitFor(() => {
      expect(canaryEvalKnowledgeIndexRelease).toHaveBeenCalledWith('v2', ['高温防御措施', '大风倒伏阈值'], 5)
      expect(screen.getByText('基线 v1 · 命中率 0.95 · 平均耗时 18.4 ms')).toBeTruthy()
    })

    // Activate v2
    fireEvent.click(screen.getByRole('button', { name: '切换生效' }))
    await waitFor(() => {
      expect(activateKnowledgeIndexRelease).toHaveBeenCalledWith('v2')
      expect(screen.getByText('已平滑切换生效索引为 v2')).toBeTruthy()
    })

    // Rollback to v1
    fireEvent.click(screen.getByRole('button', { name: '回退上一版本' }))
    await waitFor(() => {
      expect(rollbackKnowledgeIndexRelease).toHaveBeenCalled()
      expect(screen.getByText('已回退生效索引至 v1')).toBeTruthy()
    })
  })

  it('blocks reprocess/restore for imported literature extracts and renders related retrieval context', async () => {
    const importedDoc: AgriKnowledgeDocument = {
      ...DOC_DISABLED,
      documentId: 'KDOC-IMP-01',
      title: '宁夏制种玉米高温文献提取稿',
      sourceKind: 'knowledgebase_extract',
      extractVerificationStatus: 'technical_extract_only',
    }
    const importedDetail: AgriKnowledgeDocumentDetail = {
      ...DETAIL_DISABLED,
      document: importedDoc,
    }
    const hitWithRelated: AgriKnowledgeTestRetrieveResult = {
      ...RETRIEVE_HIT,
      evidence: [
        {
          ...RETRIEVE_HIT.evidence[0]!,
          parentContent: '主章节内容：高温影响授粉。',
          relatedContext: [
            {
              relation: 'condition_parent_ids',
              parentId: 'KBX-COND-1',
              content: '试验条件：2024 年青铜峡田间小区试验。',
              anchor: {},
            },
            {
              relation: 'related_table_parent_ids',
              parentId: 'KBX-TAB-1',
              content: '表 1 不同高温等级结实率对比。',
              anchor: {},
            },
          ],
        },
      ],
    }

    renderPage({
      listKnowledgeDocuments: vi.fn(async () => ({
        items: [importedDoc],
        total: 1,
        page: 1,
        pageSize: 20,
        stats: {
          totalDocuments: 1,
          searchableDocuments: 0,
          pendingReviewDocuments: 0,
          processingDocuments: 0,
          disabledDocuments: 1,
          expiredDocuments: 0,
          totalActiveVectors: 0,
        },
      })),
      getKnowledgeDocumentDetail: vi.fn(async () => importedDetail),
      reprocessKnowledgeDocument: vi.fn(async () => importedDetail),
      testKnowledgeRetrieve: vi.fn(async () => hitWithRelated),
    })

    await waitFor(() => {
      expect(screen.getByText('下架原因：已有新版指标替换')).toBeTruthy()
    })
    expect(screen.queryByRole('button', { name: '恢复并重新整理' })).toBeNull()

    fireEvent.click(await screen.findByRole('button', { name: '查看整理详情与高级设置' }))
    expect(screen.queryByRole('button', { name: '重新整理' })).toBeNull()
    expect(screen.getByText(zh['knowledge.importedNoReprocess'])).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: '试搜验证' }))
    fireEvent.change(screen.getByLabelText('输入一个业务问题，看看智能体能否准确翻到刚启用的资料'), {
      target: { value: '高温结实率' },
    })
    fireEvent.click(screen.getByRole('button', { name: '试搜' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '查看完整章节' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '查看完整章节' }))
    expect(screen.getByText('关联条件说明')).toBeTruthy()
    expect(screen.getByText('试验条件：2024 年青铜峡田间小区试验。')).toBeTruthy()
    expect(screen.getByText('关联参考表格')).toBeTruthy()
    expect(screen.getByText('表 1 不同高温等级结实率对比。')).toBeTruthy()
  })
})
