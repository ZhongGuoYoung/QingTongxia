/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AgriArchiveExcelExportResult,
  AgriArchiveExcelImportResult,
  AgriCatalogData,
  AgriGovernanceGrowthStage,
  AgriGovernanceGrowthStagesResult,
  AgriGovernanceGrowthStageUpsertRequest,
  AgriGovernancePlot,
  AgriGovernancePlotUpsertRequest,
  AgriGrowthTopicResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { SeedArchiveTab } from '../src/client/workbench/knowledge/SeedArchiveTab.tsx'

const t = ((key: SceneKey, params?: Readonly<Record<string, string | number>>): string => {
  let out: string = zh[key]
  if (params !== undefined) {
    for (const [name, value] of Object.entries(params)) {
      out = out.replaceAll(`{${name}}`, String(value))
    }
  }
  return out
}) as ComponentProps<typeof SeedArchiveTab>['t']

const PLOT_P001: AgriGovernancePlot = {
  plotId: 'P001',
  plotName: '青铜峡示范基地P001',
  town: '广武镇',
  village: '示范村',
  areaMu: 320.5,
  cropType: '制种玉米',
  variety: '先玉335制种',
  enterpriseName: '青铜峡种业公司',
  sowingDate: '2026-04-20',
  expectedHarvestDate: '2026-09-25',
  primaryStationId: 'S001',
  stationRelationStatus: 'confirmed',
  sowingRatio: '1:5',
  parentLines: { female_parent: 'PH6WC', male_parent: 'PH4CV' },
  status: 'active',
}

const TOPIC_RESULT: AgriGrowthTopicResult = {
  queryDate: '2026-07-15',
  plotCount: 1,
  items: [
    {
      plotId: 'P001',
      plotName: '青铜峡示范基地P001',
      town: '广武镇',
      variety: '先玉335制种',
      enterpriseName: '青铜峡种业公司',
      sowingDate: '2026-04-20',
      sowingRatio: '1:5',
      parentLines: { female_parent: 'PH6WC', male_parent: 'PH4CV' },
      currentStage: {
        growth_record_id: 'GP-P001-01',
        stage_code: 'tasseling_silking',
        stage_name: '抽雄吐丝期',
        start_date: '2026-07-10',
        end_date: '2026-07-28',
      },
      landStatus: 'planted',
      stageCount: 2,
    },
  ],
  recentRevisions: [
    {
      revision_id: 'GSR-001',
      growth_record_id: 'GP-P001-01',
      plot_id: 'P001',
      action: 'update',
      before_snapshot: { stage_name: '抽雄吐丝期', start_date: '2026-07-10', end_date: '2026-07-26' },
      after_snapshot: { stage_name: '抽雄吐丝期', start_date: '2026-07-10', end_date: '2026-07-28' },
      reason: '田间复核顺延2天',
      actor_id: 'USR-01',
      created_at: '2026-07-11T09:30:00+08:00',
    },
  ],
}

const STAGE_LIST_RESULT: AgriGovernanceGrowthStagesResult = {
  returned: 1,
  stages: [
    {
      growthRecordId: 'GP-P001-01',
      plotId: 'P001',
      cropType: '制种玉米',
      stageCode: 'tasseling_silking',
      stageName: '抽雄吐丝期',
      startDate: '2026-07-10',
      endDate: '2026-07-28',
      sourceType: 'manual_confirmed',
      confirmedBy: 'USR-01',
    },
  ],
  revisions: [
    {
      revisionId: 'GSR-001',
      growthRecordId: 'GP-P001-01',
      plotId: 'P001',
      action: 'update',
      beforeSnapshot: { stage_name: '抽雄吐丝期', start_date: '2026-07-10', end_date: '2026-07-26' },
      afterSnapshot: { stage_name: '抽雄吐丝期', start_date: '2026-07-10', end_date: '2026-07-28' },
      reason: '田间复核顺延2天',
      actorId: 'USR-01',
      createdAt: '2026-07-11T09:30:00+08:00',
    },
  ],
}

afterEach(() => {
  cleanup()
})

describe('SeedArchiveTab', () => {
  it('renders full archive columns, revision log, search filter, and query date switching', async () => {
    const fetchGrowthTopic = vi.fn(async (dateValue?: string): Promise<AgriGrowthTopicResult> => ({
      ...TOPIC_RESULT,
      queryDate: dateValue ?? TOPIC_RESULT.queryDate,
    }))
    const listGovernancePlots = vi.fn(async (): Promise<readonly AgriGovernancePlot[]> => [PLOT_P001])

    render(
      <SeedArchiveTab
        t={t}
        fetchGrowthTopic={fetchGrowthTopic}
        listGovernancePlots={listGovernancePlots}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('青铜峡示范基地P001')).toBeTruthy()
    })
    expect(screen.getByText('广武镇 · 示范村')).toBeTruthy()
    expect(screen.getByText('320.5')).toBeTruthy()
    expect(screen.getByText('S001')).toBeTruthy()
    expect(screen.getByText('预计收获: 2026-09-25')).toBeTruthy()
    expect(screen.getByText('抽雄吐丝期 (2026-07-10~2026-07-28)')).toBeTruthy()
    expect(screen.getByText('2 个阶段')).toBeTruthy()
    expect(screen.getByText('田间复核顺延2天')).toBeTruthy()

    // Change query date
    fireEvent.change(screen.getByLabelText('查询日期'), { target: { value: '2026-08-15' } })
    await waitFor(() => {
      expect(fetchGrowthTopic).toHaveBeenCalledWith('2026-08-15')
    })

    // Filter out by search
    fireEvent.change(screen.getByLabelText('搜索地块、乡镇、品种、企业或站点'), { target: { value: '不存在' } })
    expect(screen.getByText('暂无符合条件的制种地块档案')).toBeTruthy()
  })

  it('validates and creates/edits a plot archive via modal', async () => {
    const upsertGovernancePlot = vi.fn(
      async (payload: AgriGovernancePlotUpsertRequest): Promise<AgriGovernancePlot> => ({
        ...PLOT_P001,
        plotId: payload.plotId,
        plotName: payload.plotName,
      }),
    )

    render(
      <SeedArchiveTab
        t={t}
        fetchGrowthTopic={vi.fn(async () => TOPIC_RESULT)}
        listGovernancePlots={vi.fn(async () => [PLOT_P001])}
        upsertGovernancePlot={upsertGovernancePlot}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '新增地块' })).toBeTruthy()
    })

    // Open create modal & validate invalid date order
    fireEvent.click(screen.getByRole('button', { name: '新增地块' }))
    fireEvent.change(screen.getByLabelText('地块编号'), { target: { value: 'p002' } })
    fireEvent.change(screen.getByLabelText('地块名称'), { target: { value: '叶盛镇基地P002' } })
    fireEvent.change(screen.getByLabelText('播期'), { target: { value: '2026-05-01' } })
    fireEvent.change(screen.getByLabelText('预计收获期'), { target: { value: '2026-04-01' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(screen.getByText('预计收获期不能早于播期')).toBeTruthy()
    expect(upsertGovernancePlot).not.toHaveBeenCalled()

    // Fix date order & save
    fireEvent.change(screen.getByLabelText('预计收获期'), { target: { value: '2026-09-28' } })
    fireEvent.change(screen.getByLabelText('面积（亩）'), { target: { value: '180' } })
    fireEvent.change(screen.getByLabelText('母本'), { target: { value: 'F1' } })
    fireEvent.change(screen.getByLabelText('父本'), { target: { value: 'M1' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => {
      expect(upsertGovernancePlot).toHaveBeenCalledWith(expect.objectContaining({
        plotId: 'P002',
        plotName: '叶盛镇基地P002',
        areaMu: 180,
        sowingDate: '2026-05-01',
        expectedHarvestDate: '2026-09-28',
        parentLines: { female_parent: 'F1', male_parent: 'M1' },
      }))
    })
    await waitFor(() => {
      expect(screen.getByText('地块档案已保存')).toBeTruthy()
    })
  })

  it('manages growth stages and preserves form on backend overlap error', async () => {
    const upsertGovernanceGrowthStage = vi.fn(
      async (payload: AgriGovernanceGrowthStageUpsertRequest): Promise<AgriGovernanceGrowthStage> => {
        if (payload.startDate === '2026-07-15') {
          throw new Error('地块 P001 生育期重叠')
        }
        return {
          growthRecordId: 'GP-P001-02',
          plotId: payload.plotId,
          cropType: '制种玉米',
          stageCode: payload.stageCode,
          stageName: payload.stageName,
          startDate: payload.startDate,
          endDate: payload.endDate,
          sourceType: payload.sourceType ?? 'manual_confirmed',
          confirmedBy: 'USR-01',
        }
      },
    )

    render(
      <SeedArchiveTab
        t={t}
        fetchGrowthTopic={vi.fn(async () => TOPIC_RESULT)}
        listGovernancePlots={vi.fn(async () => [PLOT_P001])}
        listGovernanceGrowthStages={vi.fn(async () => STAGE_LIST_RESULT)}
        upsertGovernanceGrowthStage={upsertGovernanceGrowthStage}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '生育期排期' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '生育期排期' }))
    await waitFor(() => {
      expect(screen.getByText('生育期排期 — 青铜峡示范基地P001 (P001)')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: '新增生育期' }))
    fireEvent.change(screen.getByLabelText('生育期代码'), { target: { value: 'grain_filling' } })
    fireEvent.change(screen.getByLabelText('开始日期'), { target: { value: '2026-07-15' } })
    fireEvent.change(screen.getByLabelText('结束日期'), { target: { value: '2026-08-20' } })
    fireEvent.change(screen.getByLabelText('修订原因'), { target: { value: '补充灌浆期' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => {
      expect(screen.getByText('地块 P001 生育期重叠')).toBeTruthy()
    })
    // Form stays open with non-overlapping correction
    fireEvent.change(screen.getByLabelText('开始日期'), { target: { value: '2026-07-29' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => {
      expect(upsertGovernanceGrowthStage).toHaveBeenLastCalledWith(expect.objectContaining({
        plotId: 'P001',
        stageCode: 'grain_filling',
        stageName: '灌浆期',
        startDate: '2026-07-29',
        endDate: '2026-08-20',
        reason: '补充灌浆期',
      }))
      expect(screen.getByText('生育期排期已保存')).toBeTruthy()
    })
  })

  it('surfaces excel import validation errors and handles template export', async () => {
    const exportArchiveExcel = vi.fn(async (): Promise<AgriArchiveExcelExportResult> => ({
      filename: 'tpl.xlsx',
      dataUrl: 'data:application/octet-stream;base64,QQ==',
    }))
    const importArchiveExcel = vi.fn(async (): Promise<AgriArchiveExcelImportResult> => ({
      imported: false,
      plotsUpserted: 0,
      stagesUpserted: 0,
      errors: [{ sheet: 'growth_stages', row: 2, field: 'start_date', message: '日期重叠' }],
    }))

    render(
      <SeedArchiveTab
        t={t}
        fetchGrowthTopic={vi.fn(async () => TOPIC_RESULT)}
        exportArchiveExcel={exportArchiveExcel}
        importArchiveExcel={importArchiveExcel}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '下载 Excel 模板' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '下载 Excel 模板' }))
    await waitFor(() => {
      expect(exportArchiveExcel).toHaveBeenCalledWith(true)
    })

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['dummy'], 'archive.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    Object.defineProperty(file, 'arrayBuffer', { value: async () => new Uint8Array([80, 75]).buffer })
    fireEvent.change(fileInput, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByText('批量导入校验未通过，已阻断入库 (1)')).toBeTruthy()
      expect(screen.getByText('[growth_stages #2] start_date: 日期重叠')).toBeTruthy()
    })
  })

  it('filters pending plots, selects representative station by name, and opens plot risk', async () => {
    const pendingPlot: AgriGovernancePlot = {
      ...PLOT_P001,
      plotId: 'P002',
      plotName: '叶盛镇待确认基地',
      primaryStationId: null,
      stationRelationStatus: 'pending',
    }
    const topicWithPending: AgriGrowthTopicResult = {
      ...TOPIC_RESULT,
      plotCount: 2,
      items: [
        ...TOPIC_RESULT.items,
        {
          plotId: 'P002',
          plotName: '叶盛镇待确认基地',
          town: '叶盛镇',
          variety: '先玉335制种',
          enterpriseName: '青铜峡种业公司',
          sowingDate: '2026-04-22',
          sowingRatio: '1:5',
          parentLines: {},
          currentStage: null,
          landStatus: 'planted',
          stageCount: 0,
        },
      ],
    }
    const catalog: AgriCatalogData = {
      sourceKind: 'real',
      datasetVersion: 'v1',
      traceId: 'trace-cat',
      plots: [],
      stations: [
        {
          stationId: 'S001',
          stationName: '广武镇气象站',
          longitude: 106,
          latitude: 38,
          snapshotTime: '2026-07-15T08:00:00+08:00',
          deviceStatus: 'online',
          status: 'normal',
          observedAt: '2026-07-15T08:00:00+08:00',
          latest: null,
        },
        {
          stationId: 'S003',
          stationName: '叶盛镇气象站',
          longitude: 106.04,
          latitude: 37.93,
          snapshotTime: '2026-07-15T08:00:00+08:00',
          deviceStatus: 'online',
          status: 'normal',
          observedAt: '2026-07-15T08:00:00+08:00',
          latest: null,
        },
      ],
    }
    const upsertGovernancePlot = vi.fn(
      async (payload: AgriGovernancePlotUpsertRequest): Promise<AgriGovernancePlot> => ({
        ...pendingPlot,
        primaryStationId: payload.primaryStationId ?? null,
      }),
    )
    const openPlotRisk = vi.fn()

    render(
      <SeedArchiveTab
        t={t}
        fetchGrowthTopic={vi.fn(async () => topicWithPending)}
        listGovernancePlots={vi.fn(async () => [PLOT_P001, pendingPlot])}
        upsertGovernancePlot={upsertGovernancePlot}
        fetchCatalog={vi.fn(async () => catalog)}
        openPlotRisk={openPlotRisk}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('广武镇气象站')).toBeTruthy()
    })
    expect(screen.getByText('叶盛镇待确认基地')).toBeTruthy()
    expect(screen.getByText(zh['archive.stationMissing'])).toBeTruthy()
    expect(screen.getByText(zh['archive.stageMissing'])).toBeTruthy()

    // Filter to pending-only plots
    fireEvent.click(screen.getByRole('checkbox', { name: zh['archive.onlyPending'] }))
    expect(screen.queryByText('青铜峡示范基地P001')).toBeNull()
    expect(screen.getByText('叶盛镇待确认基地')).toBeTruthy()

    // Edit pending plot and search station by name
    fireEvent.click(screen.getByRole('button', { name: zh['gov.editPlot'] }))
    fireEvent.change(screen.getByLabelText(zh['archive.searchStation']), { target: { value: '叶盛' } })
    const stationSelect = screen.getByLabelText(zh['gov.primaryStationLabel']) as HTMLSelectElement
    expect(Array.from(stationSelect.options).map(opt => opt.value)).toEqual(['', 'S003'])
    fireEvent.change(stationSelect, { target: { value: 'S003' } })
    fireEvent.click(screen.getByRole('button', { name: zh['gov.saveRule'] }))
    await waitFor(() => {
      expect(upsertGovernancePlot).toHaveBeenCalledWith(expect.objectContaining({
        plotId: 'P002',
        primaryStationId: 'S003',
      }))
    })

    // Navigate directly to weather risk assessment for the plot
    fireEvent.click(screen.getByRole('button', { name: zh['archive.viewRisk'] }))
    expect(openPlotRisk).toHaveBeenCalledWith('P002')
  })
})
