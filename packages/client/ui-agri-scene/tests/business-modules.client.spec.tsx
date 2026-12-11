/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AgriCatalogData,
  AgriGovernanceGrowthStagesResult,
  AgriGovernancePlot,
  AgriGrowthTopicResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { BusinessConfigPage, type BusinessConfigPageProps } from '../src/client/workbench/BusinessConfigPage.tsx'
import {
  DisasterAssessPage,
  FarmingGuidePage,
  GrowthMonitorPage,
} from '../src/client/workbench/ModuleShellPlaceholder.tsx'
import { ProductWorkbenchPage, type ProductWorkbenchInjected, type ProductWorkbenchPageProps } from '../src/client/workbench/products/ProductWorkbenchPage.tsx'

const t = ((key: SceneKey): string => zh[key]) as BusinessConfigPageProps['t']

afterEach(cleanup)

describe('Six agricultural center-pane business modules', () => {
  it('renders BusinessConfigPage defaulting to Plot Archive with 7 tabs and no View Risk jump button', async () => {
    const listGovernancePlots = vi.fn(async (): Promise<readonly AgriGovernancePlot[]> => [{
      plotId: 'P001',
      plotName: '叶盛镇 1 号田',
      town: '叶盛镇',
      village: '叶盛村',
      areaMu: 120,
      cropType: '制种玉米',
      variety: '先玉335',
      enterpriseName: '青铜峡种业',
      sowingDate: '2026-04-20',
      expectedHarvestDate: '2026-09-25',
      primaryStationId: '53617',
      stationRelationStatus: 'confirmed',
      sowingRatio: '1:5',
      parentLines: {},
      status: 'active',
    }])
    const listGovernanceGrowthStages = vi.fn(async (): Promise<AgriGovernanceGrowthStagesResult> => ({
      returned: 0,
      stages: [],
      revisions: [],
    }))
    const fetchGrowthTopic = vi.fn(async (): Promise<AgriGrowthTopicResult> => ({
      queryDate: '2026-07-15',
      plotCount: 0,
      items: [],
      recentRevisions: [],
    }))
    const fetchCatalog = vi.fn(async (): Promise<AgriCatalogData> => ({
      sourceKind: 'real',
      datasetVersion: 'v1',
      traceId: 'trace-1',
      plots: [],
      stations: [],
    }))

    render(
      <BusinessConfigPage
        t={t}
        fetchCatalog={fetchCatalog}
        fetchGrowthTopic={fetchGrowthTopic}
        listGovernancePlots={listGovernancePlots}
        listGovernanceGrowthStages={listGovernanceGrowthStages}
      />,
    )

    expect(screen.getByRole('heading', { name: '业务配置' })).toBeTruthy()
    const tabs = screen.getAllByRole('tab').map(node => node.textContent)
    expect(tabs).toEqual(['地块档案', '知识库', '规则阈值', '模板配置', '周年方案', '服务对象', '渠道配置'])
    expect(screen.getByRole('tab', { name: '地块档案' }).getAttribute('aria-selected')).toBe('true')

    await waitFor(() => {
      expect(screen.getByText('叶盛镇 1 号田')).toBeTruthy()
    })
    expect(screen.queryByRole('button', { name: zh['archive.viewRisk'] })).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: '周年方案' }))
    expect(screen.getByText(zh['config.annualPlan.scope'])).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: '服务对象' }))
    expect(screen.getByText(zh['config.serviceTargets.scope'])).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: '渠道配置' }))
    expect(screen.getByText(zh['config.channels.scope'])).toBeTruthy()
  })

  it('renders ProductWorkbenchPage as Service Product Management with 5 tabs and placeholder shells', async () => {
    const props: ProductWorkbenchPageProps = {
      t,
      useProductSelection: selector => selector(null),
      selectProduct: vi.fn<NonNullable<ProductWorkbenchInjected['selectProduct']>>(),
      listServiceProducts: vi.fn<ProductWorkbenchInjected['listServiceProducts']>(async () => []),
      getServiceProduct: vi.fn<ProductWorkbenchInjected['getServiceProduct']>(),
      updateServiceProduct: vi.fn<ProductWorkbenchInjected['updateServiceProduct']>(),
      transitionServiceProduct: vi.fn<ProductWorkbenchInjected['transitionServiceProduct']>(),
      exportServiceProduct: vi.fn<ProductWorkbenchInjected['exportServiceProduct']>(),
      fetchThematicMapImage: vi.fn<ProductWorkbenchInjected['fetchThematicMapImage']>(),
      fetchKnowledgeAnchor: vi.fn<ProductWorkbenchInjected['fetchKnowledgeAnchor']>(),
    }

    render(<ProductWorkbenchPage {...props} />)

    expect(screen.getByRole('heading', { name: '服务产品管理' })).toBeTruthy()
    const tabs = screen.getAllByRole('tab').map(node => node.textContent)
    expect(tabs).toEqual(['审签发布', '阶段分析与生产总结', '材料生成', '历史档案', '服务统计'])
    expect(screen.getByRole('tab', { name: '审签发布' }).getAttribute('aria-selected')).toBe('true')

    for (const [tabName, scopeKey] of [
      ['阶段分析与生产总结', 'products.stageAnalysis.scope'],
      ['材料生成', 'products.materialGen.scope'],
      ['历史档案', 'products.historyArchive.scope'],
      ['服务统计', 'products.serviceStats.scope'],
    ] as const) {
      fireEvent.click(screen.getByRole('tab', { name: tabName }))
      expect(screen.getByText(zh[scopeKey])).toBeTruthy()
    }
  })

  it('renders standalone shells for growth monitoring, disaster assessment, and farming guidance', () => {
    const { rerender } = render(<GrowthMonitorPage t={t} />)
    expect(screen.getByRole('heading', { level: 1, name: '生育期监测' })).toBeTruthy()
    expect(screen.getByText(zh['module.growthMonitor.scope'])).toBeTruthy()

    rerender(<DisasterAssessPage t={t} />)
    expect(screen.getByRole('heading', { level: 1, name: '灾害监测评估' })).toBeTruthy()
    expect(screen.getByText(zh['module.disasterAssess.scope'])).toBeTruthy()

    rerender(<FarmingGuidePage t={t} />)
    expect(screen.getByRole('heading', { level: 1, name: '农事作业指导' })).toBeTruthy()
    expect(screen.getByText(zh['module.farmingGuide.scope'])).toBeTruthy()
  })
})
