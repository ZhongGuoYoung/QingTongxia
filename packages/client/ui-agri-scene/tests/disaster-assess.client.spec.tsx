/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type {
  AgriCatalogData,
  AgriDisasterEventDetail,
  AgriDisasterEventListResult,
  AgriDisasterImpactDraft,
  AgriRiskAssessmentDetail,
  AgriRiskScanDetail,
  AgriRiskScanListResult,
  AgriRiskScanRunRequest,
  AgriRiskScanSummary,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { PlotStyleResolver } from '../src/client/layer-render.ts'
import type { LayerSpec } from '../src/client/layer-util.ts'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { selectRiskMapRegion, selectRiskPlots } from '../src/client/workbench/disaster/risk-selection.ts'
import { DisasterAssessPage, type DisasterAssessPageProps } from '../src/client/workbench/disaster/DisasterAssessPage.tsx'

const DUMMY_LAYER_SPEC: LayerSpec = { entityId: 'P023', ring: [] }
let latestStyleResolver: PlotStyleResolver | undefined

vi.mock('../src/client/AgriMap.tsx', () => ({
  AgriMap: (props: {
    readonly plotStyleResolver?: PlotStyleResolver
    readonly onPlotSelect?: (plotId: string) => void
    readonly legendOverlay?: ReactNode
  }) => {
    latestStyleResolver = props.plotStyleResolver
    return (
      <div data-testid="mock-agri-map">
        <button type="button" onClick={() => props.onPlotSelect?.('P023')}>
          select-P023-on-map
        </button>
        {props.legendOverlay}
      </div>
    )
  },
}))

const t = ((key: SceneKey, params?: Record<string, unknown>): string =>
  zh[key].replace(/\{(\w+)\}/g, (match, name: string) => {
    if (params && name in params) return String(params[name])
    return match
  })
) as DisasterAssessPageProps['t']

function makeScanSummary(overrides: Partial<AgriRiskScanSummary> = {}): AgriRiskScanSummary {
  return {
    scanId: 'SCAN-001',
    idempotencyKey: 'idem-001',
    triggerMode: 'manual',
    scopeType: 'global',
    tracks: ['observation', 'forecast'],
    anchorTime: '2026-07-18T08:00:00+08:00',
    obsWindowHours: 72,
    forecastWindowHours: 72,
    obsContextHours: 72,
    scenarioId: 'scene-demo-heat',
    sourceKind: 'mock',
    datasetVersion: 'v1',
    status: 'completed',
    startedAt: '2026-07-18T08:00:01+08:00',
    heartbeatAt: '2026-07-18T08:00:02+08:00',
    finishedAt: '2026-07-18T08:00:03+08:00',
    coverageNote: null,
    errorMessage: null,
    inputArchiveUri: 'local://archive/risk_scans/SCAN-001.json.gz',
    inputSha256: 'abc123',
    archiveRetentionPolicy: 'immutable_retain',
    counters: {
      observation: {
        totalAssessments: 1,
        triggeredCount: 1,
        approachingCount: 0,
        insufficientDataCount: 0,
        notApplicableCount: 0,
        preSowingCount: 0,
        failedCount: 0,
      },
      forecast: {
        totalAssessments: 1,
        triggeredCount: 1,
        approachingCount: 0,
        insufficientDataCount: 0,
        notApplicableCount: 0,
        preSowingCount: 0,
        failedCount: 0,
      },
    },
    createdBy: 'tester',
    createdAt: '2026-07-18T08:00:00+08:00',
    ...overrides,
  }
}

function makeScanDetail(summaryOverrides: Partial<AgriRiskScanSummary> = {}): AgriRiskScanDetail {
  const scan = makeScanSummary(summaryOverrides)
  return {
    scan,
    observationTriggers: [{
      assessmentId: 'ASM-OBS-1',
      scanId: scan.scanId,
      track: 'observation',
      parentRole: 'female',
      plotId: 'P023',
      plotName: '大坝镇 23 号田',
      town: '大坝镇',
      growthStage: 'tasseling_silking',
      stageWindowStart: '2026-07-15T00:00:00+08:00',
      stageWindowEnd: '2026-07-18T08:00:00+08:00',
      landStatus: 'sown',
      ruleId: 'RULE-HEAT-HIGH',
      ruleVersion: 'v2.0',
      ruleName: '高温热害高风险',
      hazard: 'heat_stress',
      hazardLabel: '高温热害',
      riskLevel: 'high',
      originalRiskLevel: 'high',
      matchTier: 'exceeded',
      approachingStatus: 'unconfigured',
      proofState: 'proven_triggered',
      peakValue: 36.8,
      peakTime: '2026-07-17T15:00:00+08:00',
      matchedStart: '2026-07-17T13:00:00+08:00',
      matchedEnd: '2026-07-17T16:00:00+08:00',
      detail: '实况连续 4 小时 ≥ 35℃',
      reviewStatus: 'unreviewed',
      parameterStatus: 'demo_unverified',
    }],
    forecastTriggers: [{
      assessmentId: 'ASM-FC-1',
      scanId: scan.scanId,
      track: 'forecast',
      parentRole: 'male',
      plotId: 'P011',
      plotName: '小坝镇 11 号田',
      town: '小坝镇',
      growthStage: 'tasseling_silking',
      stageWindowStart: '2026-07-18T08:00:00+08:00',
      stageWindowEnd: '2026-07-21T08:00:00+08:00',
      landStatus: 'sown',
      ruleId: 'RULE-WIND-MOD',
      ruleVersion: 'v2.0',
      ruleName: '大风中风险',
      hazard: 'high_wind',
      hazardLabel: '大风',
      riskLevel: 'moderate',
      originalRiskLevel: 'moderate',
      matchTier: 'met',
      approachingStatus: 'unconfigured',
      proofState: 'proven_triggered',
      peakValue: 11.4,
      peakTime: '2026-07-19T14:00:00+08:00',
      matchedStart: '2026-07-19T13:00:00+08:00',
      matchedEnd: '2026-07-19T15:00:00+08:00',
      detail: '预报最大风速 11.4 m/s',
      reviewStatus: 'unreviewed',
      parameterStatus: 'demo_unverified',
    }],
    plotSummaries: [
      {
        plotId: 'P023',
        track: 'observation',
        plotSnapshot: {
          plotId: 'P023',
          plotName: '大坝镇 23 号田',
          town: '大坝镇',
          village: '大坝村',
          areaMu: 150,
          cropType: '制种玉米',
          variety: '先玉335',
          enterpriseId: 'ENT-1',
          primaryStationId: '53617',
        },
        landStatus: 'sown',
        overallRiskLevel: 'high',
        overallStatus: 'triggered',
        triggeredHazardCount: 1,
        hazards: ['heat_stress'],
        assessmentIds: ['ASM-OBS-1'],
        femaleAssessmentIds: ['ASM-OBS-1'],
        maleAssessmentIds: [],
        hasCrossStageSplit: true,
        missingElements: [],
        reviewStatus: 'unreviewed',
      },
      {
        plotId: 'P011',
        track: 'forecast',
        plotSnapshot: {
          plotId: 'P011',
          plotName: '小坝镇 11 号田',
          town: '小坝镇',
          village: '小坝村',
          areaMu: 80,
          cropType: '制种玉米',
          variety: '先玉335',
          enterpriseId: 'ENT-1',
          primaryStationId: '53617',
        },
        landStatus: 'sown',
        overallRiskLevel: 'moderate',
        overallStatus: 'triggered',
        triggeredHazardCount: 1,
        hazards: ['high_wind'],
        assessmentIds: ['ASM-FC-1'],
        femaleAssessmentIds: [],
        maleAssessmentIds: ['ASM-FC-1'],
        hasCrossStageSplit: false,
        missingElements: [],
        reviewStatus: 'unreviewed',
      },
    ],
    townSummaries: [],
    assessments: [{
      assessmentId: 'ASM-OBS-1',
      scanId: scan.scanId,
      track: 'observation',
      parentRole: 'female',
      plotId: 'P023',
      plotSnapshot: {
        plotId: 'P023',
        plotName: '大坝镇 23 号田',
        town: '大坝镇',
        village: '大坝村',
        areaMu: 150,
        cropType: '制种玉米',
        variety: '先玉335',
        enterpriseId: 'ENT-1',
        primaryStationId: '53617',
      },
      stationId: '53617',
      growthStage: 'tasseling_silking',
      stageWindowStart: '2026-07-15T00:00:00+08:00',
      stageWindowEnd: '2026-07-18T08:00:00+08:00',
      landStatus: 'sown',
      stageSource: 'field_observed',
      windowStart: '2026-07-15T08:00:00+08:00',
      windowEnd: '2026-07-18T08:00:00+08:00',
      windowHours: 72,
      overallStatus: 'triggered',
      overallRiskLevel: 'high',
      triggeredCount: 1,
      approachingCount: 0,
      missingElements: [],
      parameterStatus: 'demo_unverified',
      sourceKind: 'mock',
      scenarioId: 'scene-demo-heat',
      reviewStatus: 'unreviewed',
      overrideLevel: null,
      createdAt: '2026-07-18T08:00:02+08:00',
    }],
    plotFailures: [],
  }
}

function makeCatalog(): AgriCatalogData {
  return {
    sourceKind: 'mock',
    datasetVersion: 'v1',
    traceId: 'trace-disaster-1',
    plots: [],
    stations: [],
  }
}

afterEach(() => {
  cleanup()
  latestStyleResolver = undefined
  vi.clearAllMocks()
})

describe('DisasterAssessPage (S1)', () => {
  it('loads latest scan, keeps observation and forecast triggers strictly separated, and filters by track/hazard', async () => {
    const detail = makeScanDetail()
    const listRiskScans = vi.fn(async (): Promise<AgriRiskScanListResult> => ({
      scans: [detail.scan],
      total: 1,
      returned: 1,
    }))
    const getRiskScan = vi.fn(async () => detail)
    const fetchCatalog = vi.fn(async () => makeCatalog())

    render(
      <DisasterAssessPage
        t={t}
        fetchCatalog={fetchCatalog}
        listRiskScans={listRiskScans}
        getRiskScan={getRiskScan}
      />,
    )

    await waitFor(() => {
      expect(getRiskScan).toHaveBeenCalledWith('SCAN-001')
    })

    // Scenario clock badge and map legend render on the initial map view.
    expect(screen.getByText(/^场景 scene-demo-heat/)).toBeTruthy()
    expect(screen.getByLabelText(zh['disaster.map.legendLabel'])).toBeTruthy()
    const style = latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)
    expect(style?.tooltipCard?.badges?.map(b => b.label)).toEqual([
      zh['disaster.level.high'],
      '1 类灾种',
      zh['disaster.crossStageBadge'],
    ])

    // Switch to separated dual-track trigger list view.
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.list'] }))

    const obsSection = screen.getByRole('region', { name: zh['disaster.list.observationTitle'] })
    const fcSection = screen.getByRole('region', { name: zh['disaster.list.forecastTitle'] })

    expect(within(obsSection).getByText('大坝镇 23 号田')).toBeTruthy()
    expect(within(obsSection).queryByText('小坝镇 11 号田')).toBeNull()
    expect(within(obsSection).getByText(zh['disaster.approachingUnconfigured'])).toBeTruthy()

    expect(within(fcSection).getByText('小坝镇 11 号田')).toBeTruthy()
    expect(within(fcSection).queryByText('大坝镇 23 号田')).toBeNull()

    // Filter to observation track only hides the forecast section.
    fireEvent.change(screen.getByLabelText(zh['disaster.filter.track']), { target: { value: 'observation' } })
    expect(screen.queryByRole('region', { name: zh['disaster.list.forecastTitle'] })).toBeNull()

    // Filter by hazard high_wind leaves observation list empty.
    fireEvent.change(screen.getByLabelText(zh['disaster.filter.hazard']), { target: { value: 'high_wind' } })
    expect(screen.getByText(zh['disaster.list.emptyTrack'])).toBeTruthy()
  })

  it('shows the 15-day coverage notice, runs a new scan with selected horizons, and handles S2/S4 placeholders', async () => {
    const initial = makeScanDetail()
    const created = makeScanDetail({
      scanId: 'SCAN-002',
      forecastWindowHours: 360,
      coverageNote: '预报资料仅覆盖至第 10 天，其余时段按资料不足处理。',
    })
    const listRiskScans = vi.fn(async (): Promise<AgriRiskScanListResult> => ({
      scans: [initial.scan],
      total: 1,
      returned: 1,
    }))
    const getRiskScan = vi.fn(async () => initial)
    const runRiskScan = vi.fn(async () => created)

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={listRiskScans}
        getRiskScan={getRiskScan}
        runRiskScan={runRiskScan}
      />,
    )

    await waitFor(() => {
      expect(getRiskScan).toHaveBeenCalledTimes(1)
    })

    // Selecting 15-day horizon reveals the explicit coverage-limit notice before scanning.
    fireEvent.change(screen.getByLabelText(zh['disaster.filter.forecastWindow']), { target: { value: '360' } })
    expect(screen.getByRole('status').textContent).toContain(zh['disaster.forecast15dNotice'])

    fireEvent.click(screen.getByRole('button', { name: zh['disaster.runScan'] }))
    await waitFor(() => {
      expect(runRiskScan).toHaveBeenCalledWith({
        tracks: ['observation', 'forecast'],
        obsWindowHours: 72,
        forecastWindowHours: 360,
      })
    })
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('预报资料仅覆盖至第 10 天')
    })

    // Switch to towns summary view (S2) and events workspace placeholder (S4).
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.towns'] }))
    expect(screen.getByText(zh['disaster.towns.policyHint'])).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.workspace.events'] }))
    expect(screen.getByRole('region', { name: zh['disaster.events.ledgerTitle'] })).toBeTruthy()
    expect(screen.getByText(zh['disaster.events.selectPrompt'])).toBeTruthy()
  })

  it('opens the plot inspector on selection and wires reportFocus, openGrowth, and openFarming', async () => {
    const detail = makeScanDetail()
    const reportFocus = vi.fn()
    const openGrowth = vi.fn()
    const openFarming = vi.fn()

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [detail.scan], total: 1, returned: 1 })}
        getRiskScan={async () => detail}
        reportFocus={reportFocus}
        openGrowth={openGrowth}
        openFarming={openFarming}
      />,
    )

    await waitFor(() => {
      expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)).not.toBeNull()
    })

    fireEvent.click(screen.getByRole('button', { name: 'select-P023-on-map' }))

    expect(reportFocus).toHaveBeenCalledWith(expect.objectContaining({
      module: 'disaster',
      subTab: 'map',
      target: expect.objectContaining({ kind: 'plot', id: 'P023', label: '大坝镇 23 号田' }),
    }))
    expect(screen.getByText('150 亩')).toBeTruthy()
    expect(screen.getByText('已触发 1 项 · 接近 0 项')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: zh['disaster.action.openGrowth'] }))
    expect(openGrowth).toHaveBeenCalledWith({ plotId: 'P023' })

    fireEvent.click(screen.getByRole('button', { name: zh['disaster.action.openFarming'] }))
    expect(openFarming).toHaveBeenCalledWith({ plotId: 'P023' })
  })

  it('renders township summary without down-ranking, drills down to map, exports thematic map, and retries failed plots', async () => {
    const partial: AgriRiskScanDetail = {
      ...makeScanDetail({ status: 'partial' }),
      townSummaries: [{
        town: '大坝镇',
        track: 'observation' as const,
        totalPlotCount: 10,
        totalAreaMu: 1000,
        highestRiskLevel: 'critical' as const,
        byLevel: {
          critical: { plotCount: 1, areaMu: 50, areaRatio: 0.05 },
          none: { plotCount: 7, areaMu: 750, areaRatio: 0.75 },
        },
        assessedPlotCount: 8,
        assessedAreaMu: 800,
        unassessedPlotCount: 2,
        unassessedAreaMu: 200,
        preSowingPlotCount: 0,
        preSowingAreaMu: 0,
        notApplicablePlotCount: 0,
        notApplicableAreaMu: 0,
        hazards: ['heat_stress'],
        stages: ['tasseling_silking'],
      }],
      plotSummaries: [...makeScanDetail().plotSummaries, {
        ...makeScanDetail().plotSummaries[0]!, plotId: 'P099', overallRiskLevel: 'pending_missing_data',
        overallStatus: 'partial', triggeredHazardCount: 0, hazards: [], assessmentIds: [],
        femaleAssessmentIds: [], maleAssessmentIds: [],
        plotSnapshot: { ...makeScanDetail().plotSummaries[0]!.plotSnapshot, plotId: 'P099', areaMu: 200 },
      }],
      plotFailures: [{
        plotId: 'P099',
        parentRole: 'female' as const,
        track: 'observation' as const,
        errorCode: 'OBSERVATION_FETCH_FAILED',
        errorMessage: 'station timeout',
        retryable: true,
        attempts: 1,
        lastFailedAt: '2026-07-18T08:00:02+08:00',
      }],
    }
    const recovered = makeScanDetail({ status: 'completed' })
    const retryRiskScanFailed = vi.fn(async () => recovered)
    const exportRiskThematicMap = vi.fn(async () => ({
      artifactId: 'MAP-1',
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      filename: 'MAP-1.png',
      sha256: 'abc',
    }))

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [partial.scan], total: 1, returned: 1 })}
        getRiskScan={async () => partial}
        retryRiskScanFailed={retryRiskScanFailed}
        exportRiskThematicMap={exportRiskThematicMap}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '重试失败项（1）' })).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.towns'] }))
    const obsTownRegion = screen.getByRole('region', { name: zh['disaster.towns.observationTitle'] })
    // 5% critical area must NOT be down-ranked; highest level stays 极高风险, and unassessed 200 亩 is visible.
    expect(within(obsTownRegion).getByText('50 亩 · 5.0%')).toBeTruthy()
    expect(within(obsTownRegion).getByText('200 亩 · 20.0%')).toBeTruthy()
    expect(within(obsTownRegion).getAllByText(zh['disaster.level.critical']).length).toBeGreaterThanOrEqual(2)

    // Export thematic map passes 1 assessment per plot + unassessed failed plot id.
    fireEvent.click(within(obsTownRegion).getByRole('button', { name: zh['disaster.towns.exportMap'] }))
    await waitFor(() => {
      expect(exportRiskThematicMap).toHaveBeenCalledWith(
        expect.stringContaining('实况'),
        { assessmentIds: ['ASM-OBS-1'], unassessedPlotIds: ['P099'] },
        72,
      )
    })
    await waitFor(() => {
      expect(screen.getByRole('link', { name: zh['disaster.towns.downloadMap'] })).toBeTruthy()
    })

    // Drill down to town returns to map filtered by 大坝镇.
    fireEvent.click(within(obsTownRegion).getByRole('button', { name: '大坝镇' }))
    expect((screen.getByLabelText(zh['disaster.filter.town']) as HTMLSelectElement).value).toBe('大坝镇')
    expect(screen.getByTestId('mock-agri-map')).toBeTruthy()

    // Trigger targeted retry for failed plot.
    fireEvent.click(screen.getByRole('button', { name: '重试失败项（1）' }))
    await waitFor(() => {
      expect(retryRiskScanFailed).toHaveBeenCalledWith('SCAN-001')
    })
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: '重试失败项（1）' })).toBeNull()
    })
  })

  it('loads full rule evidence, submits manual review, and opens historical plot snapshots in the inspector', async () => {
    const scanDetail = makeScanDetail()
    const baseAssessment = scanDetail.assessments[0]!
    const fullDetail: AgriRiskAssessmentDetail = {
      ...baseAssessment,
      growthRecordId: 'GR-1',
      forecastRunId: null,
      obsLookbackHours: 72,
      hazardsRequested: ['heat_stress'],
      hasConflict: false,
      conflictDetails: [],
      triggeredRules: [],
      approachingRules: [],
      allRuleResults: [{
        ruleId: 'RULE-HEAT-HIGH',
        ruleVersion: 'v2.0',
        ruleName: '高温热害高风险',
        hazard: 'heat_stress',
        hazardLabel: '高温热害',
        riskLevel: 'high',
        priority: 100,
        parameterStatus: 'demonstration_unverified',
        status: 'triggered',
        proofState: 'proven_triggered',
        matchTier: 'exceeded',
        approachingStatus: 'unconfigured',
        missingElements: [],
        matchedStart: '2026-07-17T13:00:00+08:00',
        matchedEnd: '2026-07-17T16:00:00+08:00',
        matchedHours: 4,
        matchedDays: 0,
        peakValue: 36.8,
        peakTime: '2026-07-17T15:00:00+08:00',
        resolutionNotes: [],
        recommendationCodes: [],
        sourceRef: { doc: '参考文档第 3.2 节' },
        assumptionNotes: ['持续 3 小时为演示假设'],
        advisoryConditions: ['地温与灌水记录缺失'],
        detail: '实况连续 4 小时 ≥ 35℃',
      }],
      ruleSnapshots: [],
      metricsSummary: {},
      resolutionNotes: [],
      inputRef: {
        inputArchiveUri: 'local://archive/risk_scans/SCAN-001/inputs.json.gz',
        inputArchiveKey: 'observations.53617',
        inputSha256: '0123456789abcdef',
        archiveRetentionPolicy: 'immutable_retain',
        forecastRunId: null,
        stationId: '53617',
        obsTimeRange: null,
        forecastTimeRange: null,
        obsContextHours: 0,
      },
      evidence: [],
      datasetVersion: 'v1',
      traceId: 'trace-1',
      createdBy: 'tester',
      parameterStatus: 'demonstration_unverified',
      review: {
        reviewStatus: 'unreviewed',
        reviewedBy: null,
        reviewedAt: null,
        overrideLevel: null,
        comment: null,
        history: [],
      },
    }
    const histItem = { ...baseAssessment, assessmentId: 'ASM-OLD-9', scanId: 'SCAN-000', createdAt: '2026-07-10T08:00:00+08:00' }
    const histDetail: AgriRiskAssessmentDetail = { ...fullDetail, assessmentId: 'ASM-OLD-9', scanId: 'SCAN-000' }

    const getRiskScan = vi.fn(async () => scanDetail)
    const getRiskAssessment = vi.fn(async (id: string) => (id === 'ASM-OLD-9' ? histDetail : fullDetail))
    const listRiskAssessments = vi.fn(async () => ({ assessments: [histItem], total: 1, returned: 1 }))
    const reviewRiskAssessment = vi.fn(async () => ({
      ...fullDetail,
      reviewStatus: 'overridden' as const,
      overrideLevel: 'critical',
      review: {
        reviewStatus: 'overridden' as const,
        reviewedBy: 'analyst-1',
        reviewedAt: '2026-07-18T10:00:00+08:00',
        overrideLevel: 'critical',
        comment: '田间抽检偏重',
        history: [{
          reviewedBy: 'analyst-1',
          reviewedAt: '2026-07-18T10:00:00+08:00',
          reviewStatus: 'overridden' as const,
          overrideLevel: 'critical',
          comment: '田间抽检偏重',
        }],
      },
    }))

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [scanDetail.scan], total: 1, returned: 1 })}
        getRiskScan={getRiskScan}
        getRiskAssessment={getRiskAssessment}
        listRiskAssessments={listRiskAssessments}
        reviewRiskAssessment={reviewRiskAssessment}
      />,
    )

    await waitFor(() => {
      expect(getRiskScan).toHaveBeenCalledTimes(1)
    })

    fireEvent.click(screen.getByRole('button', { name: 'select-P023-on-map' }))
    await waitFor(() => {
      expect(getRiskAssessment).toHaveBeenCalledWith('ASM-OBS-1')
    })

    expect(screen.getByText(zh['disaster.proof.provenTriggered'])).toBeTruthy()
    expect(screen.getByText(zh['disaster.approachingUnconfigured'])).toBeTruthy()
    expect(screen.getByText(/参考文档第 3\.2 节/)).toBeTruthy()
    expect(screen.getByText(/持续 3 小时为演示假设/)).toBeTruthy()
    expect(screen.getByText(/inputs\.json\.gz/)).toBeTruthy()

    // Submit overridden manual review.
    fireEvent.change(screen.getByLabelText(zh['disaster.inspector.reviewStatus']), { target: { value: 'overridden' } })
    fireEvent.change(screen.getByLabelText(zh['disaster.inspector.overrideLevel']), { target: { value: 'critical' } })
    fireEvent.change(screen.getByLabelText(zh['disaster.inspector.reviewComment']), { target: { value: '田间抽检偏重' } })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.inspector.submitReview'] }))

    await waitFor(() => {
      expect(reviewRiskAssessment).toHaveBeenCalledWith('ASM-OBS-1', {
        reviewStatus: 'overridden',
        overrideLevel: 'critical',
        comment: '田间抽检偏重',
      })
    })
    await waitFor(() => {
      expect(screen.getByText(zh['disaster.inspector.reviewSaved'])).toBeTruthy()
      expect(screen.getByText('田间抽检偏重')).toBeTruthy()
    })

    // Switch to History tab and inspect older snapshot.
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.inspector.tabHistory'] }))
    await waitFor(() => {
      expect(listRiskAssessments).toHaveBeenCalledWith({ plotId: 'P023', limit: 20 })
    })
    fireEvent.click(screen.getByText(/SCAN-000/))
    await waitFor(() => {
      expect(getRiskAssessment).toHaveBeenCalledWith('ASM-OLD-9')
      expect(screen.getByText(/ASM-OLD-9/)).toBeTruthy()
    })
  })

  it('shows official warning bar with county granularity note, scenario selector, and draft actions', async () => {
    const scanDetail = makeScanDetail({ scenarioId: 'SCENE-FLOWER-ALL-20260718' })
    const listRiskScenarios = vi.fn(async () => [{
      scenarioId: 'SCENE-FLOWER-ALL-20260718',
      scenarioName: '开花授粉期全景演练',
      mockCurrentTime: '2026-07-18T08:00:00+08:00',
      kind: 'panoramic' as const,
      forecastHours: 168,
    }])
    const fetchWeatherWarnings = vi.fn(async () => ({
      traceId: 'trace-w1',
      warnings: [{
        warningId: 'WARN-MOCK-1',
        hazardType: 'heat_stress',
        severity: 'orange',
        areaCode: '640381',
        areaName: '青铜峡市',
        issuedAt: '2026-07-18T07:30:00+08:00',
        expiresAt: '2026-07-20T08:00:00+08:00',
        status: 'active',
        headline: '【模拟】高温橙色预警信号',
        content: '预计未来48小时最高气温35℃至37℃。',
        sourceKind: 'mock' as const,
        isMock: true,
      }],
    }))
    const draftPrompt = vi.fn()
    const runRiskScan = vi.fn(async (_request?: AgriRiskScanRunRequest) => scanDetail)

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [scanDetail.scan], total: 1, returned: 1 })}
        getRiskScan={async () => scanDetail}
        listRiskScenarios={listRiskScenarios}
        fetchWeatherWarnings={fetchWeatherWarnings}
        draftPrompt={draftPrompt}
        runRiskScan={runRiskScan}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('【模拟】高温橙色预警信号')).toBeTruthy()
    })
    expect(fetchWeatherWarnings).toHaveBeenCalledWith('640381', 'SCENE-FLOWER-ALL-20260718')
    expect(screen.getByText(zh['disaster.warning.mockBadge'])).toBeTruthy()

    // Expand warning bar and verify county-level granularity notice & original text.
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.warning.expand'] }))
    expect(screen.getByText(/预计未来48小时最高气温35℃至37℃/)).toBeTruthy()
    expect(screen.getByText(/尚未做乡镇码或预警面空间叠加/)).toBeTruthy()

    // Draft impact assessment from warning bar.
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.warning.draftAction'] }))
    expect(draftPrompt).toHaveBeenCalledTimes(1)
    expect(draftPrompt.mock.calls[0]?.[0]).toContain('高温橙色预警信号')
    expect(draftPrompt.mock.calls[0]?.[0]).toContain('非真实官方发布')

    // Select panoramic scenario and run scan passing scenarioId.
    const scenarioSelect = screen.getByLabelText(zh['disaster.filter.scenario'])
    fireEvent.change(scenarioSelect, { target: { value: 'SCENE-FLOWER-ALL-20260718' } })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.runScan'] }))
    await waitFor(() => {
      expect(runRiskScan).toHaveBeenCalled()
    })
    expect(runRiskScan.mock.calls[0]?.[0]).toMatchObject({ scenarioId: 'SCENE-FLOWER-ALL-20260718' })

    // Switch to trigger list and click one-page trigger brief button.
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.list'] }))
    const briefButtons = screen.getAllByRole('button', { name: zh['disaster.action.draftBrief'] })
    fireEvent.click(briefButtons[0]!)
    expect(draftPrompt).toHaveBeenCalledTimes(2)
    expect(draftPrompt.mock.calls[1]?.[0]).toContain('P023')
  })
})

describe('Disaster assessment regression coverage', () => {
  it('keeps both tracks hazards and uses the selected hazard level on the map', async () => {
    const base = makeScanDetail()
    const forecast = {
      ...base.plotSummaries[0]!, track: 'forecast' as const, overallRiskLevel: 'moderate' as const,
      hazards: ['high_wind'], assessmentIds: ['ASM-FC-WIND'], hasCrossStageSplit: false,
    }
    const wind = { ...base.forecastTriggers[0]!, plotId: 'P023', assessmentId: 'ASM-FC-WIND' }
    const detail = { ...base, plotSummaries: [base.plotSummaries[0]!, forecast], forecastTriggers: [wind] }
    render(<DisasterAssessPage t={t}
      listRiskScans={async () => ({ scans: [detail.scan], total: 1, returned: 1 })}
      getRiskScan={async () => detail} />)
    await waitFor(() => expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)?.tooltipCard?.badges).toHaveLength(3))
    expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)?.tooltipCard?.badges?.map(b => b.label)).toContain('2 类灾种')
    fireEvent.change(screen.getByLabelText(zh['disaster.filter.hazard']), { target: { value: 'high_wind' } })
    expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)?.interactive).toBe(true)
    expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)?.fillColor).toBe('#d97706')
    fireEvent.change(screen.getByLabelText(zh['disaster.filter.level']), { target: { value: 'high' } })
    expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)?.interactive).toBe(false)
    fireEvent.change(screen.getByLabelText(zh['disaster.filter.level']), { target: { value: 'moderate' } })
    expect(latestStyleResolver?.('P023', DUMMY_LAYER_SPEC)?.interactive).toBe(true)
  })

  it.each(['town', 'hazard', 'level', 'landStatus'] as const)(
    'uses the %s filter for both town totals and thematic export', async (filter) => {
      const base = makeScanDetail()
      const otherPlot = {
        ...base.plotSummaries[1]!, track: 'observation' as const,
        landStatus: 'not_sown' as const, assessmentIds: ['ASM-OTHER'],
      }
      const other = {
        ...base.assessments[0]!, assessmentId: 'ASM-OTHER', plotId: otherPlot.plotId,
        landStatus: otherPlot.landStatus, overallRiskLevel: 'moderate' as const, plotSnapshot: otherPlot.plotSnapshot,
      }
      const detail = {
        ...base, plotSummaries: [base.plotSummaries[0]!, otherPlot], assessments: [...base.assessments, other],
        observationTriggers: [...base.observationTriggers, { ...base.forecastTriggers[0]!,
          assessmentId: 'ASM-OTHER', track: 'observation' as const, landStatus: 'not_sown' as const }],
      }
      const exported = vi.fn(async () => ({ artifactId: 'MAP', dataUrl: 'data:image/png;base64,AA==', filename: 'map.png', sha256: 'x' }))
      render(<DisasterAssessPage t={t}
        listRiskScans={async () => ({ scans: [detail.scan], total: 1, returned: 1 })}
        getRiskScan={async () => detail} exportRiskThematicMap={exported} />)
      await waitFor(() => expect((screen.getByLabelText(zh['disaster.filter.batch']) as HTMLSelectElement).value).toBe('SCAN-001'))
      const values = { town: '大坝镇', hazard: 'heat_stress', level: 'high', landStatus: 'sown' }
      const labels = { town: 'disaster.filter.town', hazard: 'disaster.filter.hazard', level: 'disaster.filter.level', landStatus: 'disaster.filter.landStatus' } as const
      fireEvent.change(screen.getByLabelText(zh[labels[filter]]), { target: { value: values[filter] } })
      fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.towns'] }))
      const region = screen.getByRole('region', { name: zh['disaster.towns.observationTitle'] })
      expect(within(region).getByRole('button', { name: '大坝镇' })).toBeTruthy()
      expect(within(region).queryByRole('button', { name: '小坝镇' })).toBeNull()
      expect(within(region).getAllByText('150 亩 · 100.0%')).toHaveLength(2)
      fireEvent.click(within(region).getByRole('button', { name: zh['disaster.towns.exportMap'] }))
      await waitFor(() => expect(exported).toHaveBeenCalledWith(expect.any(String), {
        assessmentIds: ['ASM-OBS-1'], unassessedPlotIds: [], ...(filter === 'hazard' ? { hazard: 'heat_stress' } : {}),
      }, 72))
    },
  )

  it('shows reviewed and original levels separately and includes both in the brief draft', async () => {
    const base = makeScanDetail()
    const detail = { ...base, observationTriggers: [{ ...base.observationTriggers[0]!,
      riskLevel: 'moderate' as const, originalRiskLevel: 'high' as const, reviewStatus: 'overridden' as const }],
    plotSummaries: [{ ...base.plotSummaries[0]!, overallRiskLevel: 'moderate' as const }] }
    const draft = vi.fn()
    render(<DisasterAssessPage t={t} draftPrompt={draft}
      listRiskScans={async () => ({ scans: [detail.scan], total: 1, returned: 1 })}
      getRiskScan={async () => detail} />)
    await waitFor(() => expect((screen.getByLabelText(zh['disaster.filter.batch']) as HTMLSelectElement).value).toBe('SCAN-001'))
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.list'] }))
    const region = screen.getByRole('region', { name: zh['disaster.list.observationTitle'] })
    expect(within(region).getByText('原规则等级：高风险')).toBeTruthy()
    expect(within(region).getByText('已调整')).toBeTruthy()
    fireEvent.click(within(region).getByRole('button', { name: zh['disaster.action.draftBrief'] }))
    expect(draft.mock.calls[0]?.[0]).toContain('有效等级/档位：moderate / exceeded')
    expect(draft.mock.calls[0]?.[0]).toContain('原规则等级：high')
    expect(draft.mock.calls[0]?.[0]).toContain('人工复核：overridden')
  })
})

it('exports a proven moderate process instead of a higher-severity approaching process for the same hazard', () => {
  const base = makeScanDetail()
  const high = base.assessments[0]!
  const moderate = { ...high, assessmentId: 'ASM-MODERATE', overallRiskLevel: 'moderate' as const }
  const detail = { ...base,
    assessments: [high, moderate],
    plotSummaries: [{ ...base.plotSummaries[0]!, overallRiskLevel: 'moderate' as const,
      assessmentIds: [high.assessmentId, moderate.assessmentId] }],
    observationTriggers: [
      { ...base.observationTriggers[0]!, matchTier: 'approaching' as const, proofState: 'proven_not_triggered' as const },
      { ...base.observationTriggers[0]!, assessmentId: moderate.assessmentId, riskLevel: 'moderate' as const },
    ],
  }
  const selected = selectRiskPlots(detail.plotSummaries, {
    track: 'observation', hazard: 'heat_stress', town: '', level: '', landStatus: '',
    forecastHours: 72, obsHours: 72, scenarioId: '',
  }, detail.observationTriggers)
  expect(selected[0]?.overallRiskLevel).toBe('moderate')
  expect(selectRiskMapRegion(detail, selected, 'observation', 'heat_stress')).toEqual({
    assessmentIds: ['ASM-MODERATE'], unassessedPlotIds: [], hazard: 'heat_stress',
  })
})

function makeImpactDraft(overrides: Partial<AgriDisasterImpactDraft> = {}): AgriDisasterImpactDraft {
  return {
    templateId: 'TPL-DISASTER-IMPACT',
    generatedAt: '2026-07-18T12:00:00+08:00',
    forecastScanId: 'SCAN-001',
    sections: [
      { sectionNo: 1, sectionCode: 'event_overview', title: '灾情概况', origin: 'auto', needsReview: false, body: '确认受灾 1 块，合计 80 亩' },
      { sectionNo: 2, sectionCode: 'indicator_comparison', title: '实况与指标对照', origin: 'auto', needsReview: false, body: '实况连续 4 小时 ≥ 35℃' },
      { sectionNo: 3, sectionCode: 'stage_impact_analysis', title: '生育期影响分析', origin: 'auto', needsReview: false, body: '抽雄吐丝期花粉活力受抑' },
      { sectionNo: 4, sectionCode: 'yield_quality_impact', title: '产量与品质影响', origin: 'manual', needsReview: false, body: '' },
      { sectionNo: 5, sectionCode: 'recovery_measures', title: '田间恢复与补救措施', origin: 'manual', needsReview: false, body: '' },
      { sectionNo: 6, sectionCode: 'secondary_risk_outlook', title: '后续天气趋势与二次风险提示', origin: 'auto_forecast', needsReview: true, body: '未来 72 小时仍有 35℃ 高温风险' },
    ],
    ...overrides,
  }
}

function makeDisasterEventDetail(overrides: Partial<AgriDisasterEventDetail> = {}): AgriDisasterEventDetail {
  return {
    eventId: 'EVT-001',
    title: '大坝镇 23 号田高温热害灾情核实',
    hazard: 'heat_stress',
    status: 'pending_verification',
    sourceType: 'scan',
    scanId: 'SCAN-001',
    warningId: null,
    startedAt: '2026-07-17T13:00:00+08:00',
    endedAt: '2026-07-17T16:00:00+08:00',
    summaryNote: '来自实况触发',
    productId: null,
    createdBy: 'tester',
    createdAt: '2026-07-18T09:00:00+08:00',
    updatedAt: '2026-07-18T09:00:00+08:00',
    totalPlotCount: 1,
    confirmedPlotCount: 0,
    notAffectedPlotCount: 0,
    pendingPlotCount: 1,
    confirmedAffectedAreaMu: 0,
    totalPlotAreaMu: 150,
    towns: ['大坝镇'],
    evidenceSnapshot: { peakValue: 36.8, ruleId: 'RULE-HEAT-HIGH' },
    impactDraftJson: null,
    plots: [{
      id: 'EVP-1',
      eventId: 'EVT-001',
      plotId: 'P023',
      parentRole: 'female',
      plotSnapshot: {
        plotId: 'P023',
        plotName: '大坝镇 23 号田',
        town: '大坝镇',
        village: '大坝村',
        areaMu: 150,
        cropType: '制种玉米',
        variety: '先玉335',
        enterpriseId: 'ENT-1',
        primaryStationId: '53617',
      },
      verificationStatus: 'pending',
      affectedAreaMu: null,
      severity: null,
      stageCode: 'tasseling_silking',
      stageName: '抽雄吐丝期',
      fieldNotes: null,
      verifiedBy: null,
      verifiedAt: null,
      revisionHistory: [],
    }],
    ...overrides,
  }
}

describe('DisasterAssessPage (S4 events & Template B)', () => {
  it('registers events from observation triggers only (not forecast triggers) and from official warnings', async () => {
    const scanDetail = makeScanDetail()
    const createdFromTrigger = makeDisasterEventDetail({ eventId: 'EVT-TRIG-1' })
    const createdFromWarning = makeDisasterEventDetail({
      eventId: 'EVT-WARN-1',
      title: '【模拟】高温橙色预警信号灾情核实',
      sourceType: 'warning',
      warningId: 'WARN-MOCK-1',
    })
    const createDisasterEvent = vi.fn(async req => (req.sourceType === 'warning' ? createdFromWarning : createdFromTrigger))
    const listDisasterEvents = vi.fn(async (): Promise<AgriDisasterEventListResult> => ({
      events: [createdFromTrigger],
      total: 1,
      returned: 1,
    }))
    const fetchWeatherWarnings = vi.fn(async () => ({
      traceId: 'trace-w2',
      warnings: [{
        warningId: 'WARN-MOCK-1',
        hazardType: 'heat_stress',
        severity: 'orange',
        areaCode: '640381',
        areaName: '青铜峡市',
        issuedAt: '2026-07-18T07:30:00+08:00',
        expiresAt: '2026-07-20T08:00:00+08:00',
        status: 'active',
        headline: '【模拟】高温橙色预警信号',
        content: '预计未来48小时最高气温35℃至37℃。',
        sourceKind: 'mock' as const,
        isMock: true,
      }],
    }))

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [scanDetail.scan], total: 1, returned: 1 })}
        getRiskScan={async () => scanDetail}
        fetchWeatherWarnings={fetchWeatherWarnings}
        createDisasterEvent={createDisasterEvent}
        listDisasterEvents={listDisasterEvents}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('【模拟】高温橙色预警信号')).toBeTruthy()
    })

    // Switch to trigger list and confirm "发起灾情登记" appears ONLY on observation rows, not forecast rows.
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.view.list'] }))
    const obsSection = screen.getByRole('region', { name: zh['disaster.list.observationTitle'] })
    const fcSection = screen.getByRole('region', { name: zh['disaster.list.forecastTitle'] })
    expect(within(obsSection).getByRole('button', { name: zh['disaster.action.registerEvent'] })).toBeTruthy()
    expect(within(fcSection).queryByRole('button', { name: zh['disaster.action.registerEvent'] })).toBeNull()

    fireEvent.click(within(obsSection).getByRole('button', { name: zh['disaster.action.registerEvent'] }))
    await waitFor(() => {
      expect(createDisasterEvent).toHaveBeenCalledWith(expect.objectContaining({
        hazard: 'heat_stress',
        sourceType: 'scan',
        scanId: 'SCAN-001',
        plotIds: ['P023'],
        assessmentIds: ['ASM-OBS-1'],
      }))
    })
    await waitFor(() => {
      expect(screen.getByRole('region', { name: zh['disaster.verify.sectionTitle'] })).toBeTruthy()
      expect(screen.getByText(/EVT-TRIG-1/)).toBeTruthy()
    })

    // Switch back to monitoring workspace, register from official warning bar, and confirm warningId + linked plotIds are forwarded.
    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.workspace.monitoring'] }))
    const warnRegion = screen.getByRole('region', { name: zh['disaster.warning.barLabel'] })
    fireEvent.click(within(warnRegion).getByRole('button', { name: zh['disaster.action.registerEvent'] }))
    await waitFor(() => {
      expect(createDisasterEvent).toHaveBeenCalledWith(expect.objectContaining({
        sourceType: 'warning',
        warningId: 'WARN-MOCK-1',
        hazard: 'heat_stress',
        plotIds: expect.arrayContaining(['P023', 'P011']),
      }))
    })
    await waitFor(() => {
      expect(screen.getByText(/EVT-WARN-1/)).toBeTruthy()
    })
  })

  it('filters ledger events, creates manual events, enforces plot area cap, drafts Template B preserving manual sections, and submits draft product', async () => {
    const scanDetail = makeScanDetail()
    const baseEvent = makeDisasterEventDetail()
    const verifiedEvent = makeDisasterEventDetail({
      status: 'verifying',
      confirmedPlotCount: 1,
      pendingPlotCount: 0,
      confirmedAffectedAreaMu: 80,
      plots: [{
        ...baseEvent.plots[0]!,
        verificationStatus: 'confirmed_affected',
        affectedAreaMu: 80,
        severity: 'moderate',
        fieldNotes: '抽检花丝略干',
        verifiedBy: 'analyst-2',
        verifiedAt: '2026-07-18T11:30:00+08:00',
        revisionHistory: [{
          revised_by: 'analyst-2',
          revised_at: '2026-07-18T11:30:00+08:00',
          action: 'update',
          before: { verification_status: 'pending', affected_area_mu: null, severity: null, field_notes: null },
          after: {
            verification_status: 'confirmed_affected',
            affected_area_mu: 80,
            severity: 'moderate',
            field_notes: '抽检花丝略干',
          },
        }],
      }],
    })
    const draftedInitial = { ...verifiedEvent, impactDraftJson: makeImpactDraft() }
    const savedManual = {
      ...verifiedEvent,
      impactDraftJson: makeImpactDraft({
        sections: makeImpactDraft().sections.map(s => (
          s.sectionCode === 'yield_quality_impact'
            ? { ...s, body: '人工核定：预计减产约 8%' }
            : s.sectionCode === 'recovery_measures'
              ? { ...s, body: '人工核定：傍晚喷水降温并追施磷酸二氢钾' }
              : s
        )),
      }),
    }
    const redraftedPreserved = {
      ...savedManual,
      impactDraftJson: {
        ...savedManual.impactDraftJson,
        generatedAt: '2026-07-18T13:00:00+08:00',
        sections: savedManual.impactDraftJson.sections.map(s => (
          s.sectionCode === 'event_overview' ? { ...s, body: '重新汇总：确认受灾 80 亩' } : s
        )),
      },
    }
    const manualCreated = makeDisasterEventDetail({
      eventId: 'EVT-MAN-1',
      title: '乡镇上报大风倒伏核查',
      hazard: 'high_wind',
      sourceType: 'manual',
    })

    let draftCallCount = 0
    const listDisasterEvents = vi.fn(async (): Promise<AgriDisasterEventListResult> => ({
      events: [baseEvent],
      total: 1,
      returned: 1,
    }))
    const getDisasterEvent = vi.fn(async () => baseEvent)
    const createDisasterEvent = vi.fn(async () => manualCreated)
    const upsertDisasterEventPlot = vi.fn(async () => verifiedEvent)
    const updateDisasterEvent = vi.fn(async (_id, patch) => {
      if (patch.manualSections) return savedManual
      return { ...verifiedEvent, status: patch.status ?? verifiedEvent.status }
    })
    const draftDisasterEventImpact = vi.fn(async () => {
      draftCallCount += 1
      return draftCallCount === 1 ? draftedInitial : redraftedPreserved
    })
    const submitDisasterEventProduct = vi.fn(async () => ({
      event: { ...redraftedPreserved, status: 'assessed' as const, productId: 'PROD-B-1' },
      product: {
        productId: 'PROD-B-1',
        title: redraftedPreserved.title,
        status: 'draft',
        templateId: 'TPL-DISASTER-IMPACT',
      },
    }))
    const openProducts = vi.fn()

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [scanDetail.scan], total: 1, returned: 1 })}
        getRiskScan={async () => scanDetail}
        listDisasterEvents={listDisasterEvents}
        getDisasterEvent={getDisasterEvent}
        createDisasterEvent={createDisasterEvent}
        upsertDisasterEventPlot={upsertDisasterEventPlot}
        updateDisasterEvent={updateDisasterEvent}
        draftDisasterEventImpact={draftDisasterEventImpact}
        submitDisasterEventProduct={submitDisasterEventProduct}
        openProducts={openProducts}
      />,
    )

    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.workspace.events'] }))
    await waitFor(() => {
      expect(listDisasterEvents).toHaveBeenCalledWith({ limit: 50 })
      expect(screen.getByText('大坝镇 23 号田高温热害灾情核实')).toBeTruthy()
    })

    // Filter ledger by status and hazard.
    fireEvent.change(screen.getByLabelText(zh['disaster.events.filterStatus']), { target: { value: 'verifying' } })
    fireEvent.change(screen.getByLabelText(zh['disaster.events.filterHazard']), { target: { value: 'heat_stress' } })
    await waitFor(() => {
      expect(listDisasterEvents).toHaveBeenCalledWith({ status: 'verifying', hazard: 'heat_stress', limit: 50 })
    })

    // Create a manual event from ledger form.
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.events.newManual'] }))
    fireEvent.change(screen.getByLabelText(zh['disaster.events.fieldTitle']), { target: { value: '乡镇上报大风倒伏核查' } })
    fireEvent.change(screen.getByLabelText(zh['disaster.events.fieldHazard']), { target: { value: 'high_wind' } })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.events.createSubmit'] }))
    await waitFor(() => {
      expect(createDisasterEvent).toHaveBeenCalledWith(expect.objectContaining({
        title: '乡镇上报大风倒伏核查',
        hazard: 'high_wind',
        sourceType: 'manual',
      }))
    })

    // Select the scan-origin event from the ledger.
    fireEvent.click(screen.getByRole('button', { name: /大坝镇 23 号田高温热害灾情核实/ }))
    await waitFor(() => {
      expect(getDisasterEvent).toHaveBeenCalledWith('EVT-001')
      expect(screen.getByText(/EVT-001/)).toBeTruthy()
    })

    // Plot verification: entering 200 > 150 mu is blocked client-side before RPC.
    fireEvent.change(screen.getByLabelText(`${zh['disaster.verify.fieldStatus']} P023`), {
      target: { value: 'confirmed_affected' },
    })
    fireEvent.change(screen.getByLabelText(`${zh['disaster.verify.fieldArea']} P023`), {
      target: { value: '200' },
    })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.verify.savePlot'] }))
    expect(screen.getByRole('alert').textContent).toContain('150')
    expect(upsertDisasterEventPlot).not.toHaveBeenCalled()

    // Valid affected area 80 <= 150 saves and displays verifier + revision trail.
    fireEvent.change(screen.getByLabelText(`${zh['disaster.verify.fieldArea']} P023`), {
      target: { value: '80' },
    })
    fireEvent.change(screen.getByLabelText(`${zh['disaster.verify.fieldSeverity']} P023`), {
      target: { value: 'moderate' },
    })
    fireEvent.change(screen.getByLabelText(`${zh['disaster.verify.fieldNotes']} P023`), {
      target: { value: '抽检花丝略干' },
    })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.verify.savePlot'] }))
    await waitFor(() => {
      expect(upsertDisasterEventPlot).toHaveBeenCalledWith('EVT-001', 'P023', expect.objectContaining({
        verificationStatus: 'confirmed_affected',
        affectedAreaMu: 80,
        severity: 'moderate',
        fieldNotes: '抽检花丝略干',
      }))
    })
    await waitFor(() => {
      expect(screen.getAllByText(/analyst-2/).length).toBeGreaterThanOrEqual(2)
      expect(screen.getByText(/修改轨迹（1 条）/)).toBeTruthy()
      expect(screen.getByText('2026-07-18 11:30 · analyst-2 · update · confirmed_affected · 80 mu · moderate · 抽检花丝略干')).toBeTruthy()
    })

    // Template B: auto-draft sections 1–3 & 6, verify D6 review badge on section 6.
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.generateBtn'] }))
    await waitFor(() => {
      expect(draftDisasterEventImpact).toHaveBeenCalledTimes(1)
      expect(screen.getByText('确认受灾 1 块，合计 80 亩')).toBeTruthy()
      expect(screen.getByText('未来 72 小时仍有 35℃ 高温风险')).toBeTruthy()
      expect(screen.getByText(zh['disaster.draft.needsReviewBadge'])).toBeTruthy()
    })

    // Attempting to submit with empty sections 4–5 is blocked client-side.
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.submitBtn'] }))
    expect(screen.getByRole('alert').textContent).toContain(zh['disaster.draft.manualRequiredError'])
    expect(submitDisasterEventProduct).not.toHaveBeenCalled()

    // Fill manual sections 4–5 and save; then regenerate auto-draft and verify manual text survives.
    fireEvent.change(screen.getByLabelText(zh['disaster.draft.section4Label']), {
      target: { value: '人工核定：预计减产约 8%' },
    })
    fireEvent.change(screen.getByLabelText(zh['disaster.draft.section5Label']), {
      target: { value: '人工核定：傍晚喷水降温并追施磷酸二氢钾' },
    })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.saveManualBtn'] }))
    await waitFor(() => {
      expect(updateDisasterEvent).toHaveBeenCalledWith('EVT-001', {
        manualSections: {
          yieldQualityImpact: '人工核定：预计减产约 8%',
          recoveryMeasures: '人工核定：傍晚喷水降温并追施磷酸二氢钾',
        },
      })
    })

    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.regenerateBtn'] }))
    await waitFor(() => {
      expect(draftDisasterEventImpact).toHaveBeenCalledTimes(2)
      expect(screen.getByText('重新汇总：确认受灾 80 亩')).toBeTruthy()
    })
    expect((screen.getByLabelText(zh['disaster.draft.section4Label']) as HTMLTextAreaElement).value).toBe('人工核定：预计减产约 8%')
    expect((screen.getByLabelText(zh['disaster.draft.section5Label']) as HTMLTextAreaElement).value).toBe('人工核定：傍晚喷水降温并追施磷酸二氢钾')

    // Submit for review -> displays PROD-B-1 draft confirmation (never auto-published) and wires openProducts.
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.submitBtn'] }))
    await waitFor(() => {
      expect(submitDisasterEventProduct).toHaveBeenCalledWith('EVT-001', { title: '大坝镇 23 号田高温热害灾情核实' })
    })
    await waitFor(() => {
      expect(screen.getByText(/已生成草稿（PROD-B-1），待产品模块审核签发/)).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.openProductBtn'] }))
    expect(openProducts).toHaveBeenCalledWith('PROD-B-1')
  })

  it('omits forecastScanId when drafting Template B while the active scan is observation-only', async () => {
    const obsOnlyScan = makeScanDetail({ scanId: 'SCAN-OBS-ONLY', tracks: ['observation'] })
    const event = makeDisasterEventDetail({ eventId: 'EVT-OBS-1' })
    const draftDisasterEventImpact = vi.fn(async () => ({ ...event, impactDraftJson: makeImpactDraft() }))

    render(
      <DisasterAssessPage
        t={t}
        listRiskScans={async () => ({ scans: [obsOnlyScan.scan], total: 1, returned: 1 })}
        getRiskScan={async () => obsOnlyScan}
        listDisasterEvents={async () => ({ events: [event], total: 1, returned: 1 })}
        getDisasterEvent={async () => event}
        draftDisasterEventImpact={draftDisasterEventImpact}
      />,
    )

    await waitFor(() => {
      expect((screen.getByLabelText(zh['disaster.filter.batch']) as HTMLSelectElement).value).toBe('SCAN-OBS-ONLY')
    })

    fireEvent.click(screen.getByRole('tab', { name: zh['disaster.workspace.events'] }))
    await waitFor(() => {
      expect(screen.getByText('大坝镇 23 号田高温热害灾情核实')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: /大坝镇 23 号田高温热害灾情核实/ }))
    await waitFor(() => {
      expect(screen.getByText(/EVT-OBS-1/)).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: zh['disaster.draft.generateBtn'] }))
    await waitFor(() => {
      expect(draftDisasterEventImpact).toHaveBeenCalledWith('EVT-OBS-1', {})
    })
  })
})
