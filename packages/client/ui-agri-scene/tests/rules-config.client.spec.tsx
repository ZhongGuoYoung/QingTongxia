/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  AgriCatalogData,
  AgriObservationQueryResult,
  AgriRiskRuleCreateRequest,
  AgriRiskRuleItem,
  AgriRiskRulePatch,
  AgriRuleReplayResult,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { zh, type SceneKey } from '../src/client/locales.ts'
import { RulesConfigTab } from '../src/client/workbench/knowledge/GovernanceTabs.tsx'

type ReplayRows = readonly Readonly<Record<string, JsonValue>>[]
const t = ((key: SceneKey, params?: Readonly<Record<string, string | number>>): string => {
  let out: string = zh[key]
  if (params !== undefined) {
    for (const [name, value] of Object.entries(params)) {
      out = out.replaceAll(`{${name}}`, String(value))
    }
  }
  return out
}) as ComponentProps<typeof RulesConfigTab>['t']

const RULE_DEMO: AgriRiskRuleItem = {
  ruleId: 'RULE-HEAT-HIGH',
  version: 'v2.0',
  ruleName: '抽雄吐丝期高温热害高风险',
  hazard: 'heat_stress',
  hazardLabel: '高温热害',
  riskLevel: 'high',
  enabled: true,
  parameterStatus: 'demonstration_unverified',
  applicableStages: ['tasseling_silking'],
  conditions: { type: 'window_mean', field: 'temperature_c', value: 35, operator: '>=' },
}

const RULE_VERIFIED: AgriRiskRuleItem = {
  ...RULE_DEMO,
  ruleId: 'RULE-COLD-MOD',
  ruleName: '低温冷害中风险',
  hazard: 'low_temperature',
  hazardLabel: '低温冷害',
  riskLevel: 'moderate',
  parameterStatus: 'verified',
}

const CATALOG: AgriCatalogData = {
  plots: [],
  sourceKind: 'real',
  datasetVersion: 'v1',
  traceId: 'trace-cat',
  stations: [{
    stationId: 'ST-01',
    stationName: '青铜峡站',
    longitude: 106,
    latitude: 38,
    snapshotTime: '2026-12-02T10:00:00+08:00',
    deviceStatus: null,
    status: 'normal',
    observedAt: null,
    latest: null,
  }],
}

const OBS: AgriObservationQueryResult = {
  stationId: 'ST-01',
  startTime: '2026-12-01T10:00:00+08:00',
  endTime: '2026-12-02T10:00:00+08:00',
  sourceKind: 'real',
  datasetVersion: 'v1',
  traceId: 'trace-obs',
  rows: [
    { time: '2026-12-02T09:00:00+08:00', quality: 'normal', temperature: 36, humidity: 40, windSpeed: 3, precipitation: 0, soilMoisture: 35 },
    { time: '2026-12-02T10:00:00+08:00', quality: 'normal', temperature: 37, humidity: 38, windSpeed: 4, precipitation: 0, soilMoisture: 34 },
  ],
  statistics: {
    stationId: 'ST-01',
    startTime: '2026-12-01T10:00:00+08:00',
    endTime: '2026-12-02T10:00:00+08:00',
    expectedCount: 2,
    observedCount: 2,
    validCount: 2,
    complete: true,
    metrics: {},
    precipitationSumMm: 0,
  },
}

const REPLAY: AgriRuleReplayResult = {
  ruleId: 'RULE-HEAT-HIGH',
  ruleName: '抽雄吐丝期高温热害高风险',
  hazard: 'heat_stress',
  riskLevel: 'high',
  status: 'triggered',
  detail: '连续 2 小时超过阈值',
}

afterEach(() => {
  cleanup()
})

describe('RulesConfigTab', () => {
  it('labels demonstration and verified thresholds with localized badges', async () => {
    render(<RulesConfigTab t={t} listRiskRules={vi.fn(async () => [RULE_DEMO, RULE_VERIFIED])} />)
    await waitFor(() => {
      expect(screen.getByText('模拟演示阈值 · 未经业务核验')).toBeTruthy()
    })
    expect(screen.getByText('阈值已核验')).toBeTruthy()
    expect(screen.getByText('抽雄吐丝期高温热害高风险')).toBeTruthy()
    expect(screen.queryByText('demonstration_unverified')).toBeNull()
  })

  it('replays a real station sequence mapped to the replay schema', async () => {
    const fetchStationObservations = vi.fn(async () => OBS)
    const replayRiskRule = vi.fn(async (_ruleId: string, _rows: ReplayRows): Promise<AgriRuleReplayResult> => REPLAY)
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        fetchCatalog={vi.fn(async () => CATALOG)}
        fetchStationObservations={fetchStationObservations}
        replayRiskRule={replayRiskRule}
      />,
    )

    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith('ST-01', 24)
    })
    await waitFor(() => {
      expect(screen.getByText(/青铜峡站.*共 2 条，有效 2 条，缺测 0 条/)).toBeTruthy()
    })
    expect(screen.getByText('2026-12-02T09:00:00+08:00')).toBeTruthy()
    expect(screen.getByRole('button', { name: '回放' }).hasAttribute('disabled')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: '回放' }))
    await waitFor(() => {
      expect(replayRiskRule).toHaveBeenCalled()
    })
    const rows = replayRiskRule.mock.calls[0]![1]
    expect(rows[0]!.valid_time).toBe('2026-12-02T09:00:00+08:00')
    expect(rows[0]!.temperature_c).toBe(36)
    expect(rows[0]!.relative_humidity_pct).toBe(40)
    await waitFor(() => {
      expect(screen.getByText('已触发')).toBeTruthy()
      expect(screen.getAllByText(/青铜峡站.*共 2 条，有效 2 条，缺测 0 条/).length).toBeGreaterThanOrEqual(2)
    })
  })

  it('toggles a rule enabled flag', async () => {
    const patchRiskRuleEnabled = vi.fn(async (_ruleId: string, enabled: boolean): Promise<AgriRiskRuleItem> => ({ ...RULE_DEMO, enabled }))
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        patchRiskRuleEnabled={patchRiskRuleEnabled}
      />,
    )
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '停用规则' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '停用规则' }))
    await waitFor(() => {
      expect(patchRiskRuleEnabled).toHaveBeenCalledWith('RULE-HEAT-HIGH', false)
    })
  })

  it('surfaces a load error with retry', async () => {
    render(<RulesConfigTab t={t} listRiskRules={vi.fn(async (): Promise<AgriRiskRuleItem[]> => { throw new Error('boom') })} />)
    await waitFor(() => {
      expect(screen.getByText('boom')).toBeTruthy()
    })
    expect(screen.getByRole('button', { name: zh['workbench.retry'] })).toBeTruthy()
  })

  it('rejects an invalid edited sequence before replay', async () => {
    const replayRiskRule = vi.fn(async (_ruleId: string, _rows: ReplayRows): Promise<AgriRuleReplayResult> => REPLAY)
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        fetchCatalog={vi.fn(async () => CATALOG)}
        fetchStationObservations={vi.fn(async () => OBS)}
        replayRiskRule={replayRiskRule}
      />,
    )
    await waitFor(() => {
      expect(screen.getByText(/青铜峡站.*共 2 条，有效 2 条，缺测 0 条/)).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText('编辑序列（JSON）'), { target: { value: '{not json' } })
    fireEvent.click(screen.getByRole('button', { name: '回放' }))
    await waitFor(() => {
      expect(screen.getByText('序列 JSON 解析失败')).toBeTruthy()
    })
    expect(replayRiskRule).not.toHaveBeenCalled()
  })

  it('saves edited thresholds and parameter status via updateRiskRule', async () => {
    const updateRiskRule = vi.fn(async (_ruleId: string, patch: AgriRiskRulePatch): Promise<AgriRiskRuleItem> => ({
      ...RULE_DEMO,
      conditions: patch.conditions ?? RULE_DEMO.conditions,
      parameterStatus: patch.parameterStatus ?? RULE_DEMO.parameterStatus,
    }))
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        updateRiskRule={updateRiskRule}
      />,
    )
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '编辑阈值' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '编辑阈值' }))
    fireEvent.change(screen.getByLabelText('阈值 DSL（JSON）'), {
      target: { value: '{"type":"window_mean","field":"temperature_c","value":38,"operator":">="}' },
    })
    fireEvent.change(screen.getByLabelText('参数状态'), { target: { value: 'verified' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => {
      expect(updateRiskRule).toHaveBeenCalled()
    })
    const patch = updateRiskRule.mock.calls[0]![1]
    expect(patch.conditions).toEqual({ type: 'window_mean', field: 'temperature_c', value: 38, operator: '>=' })
    expect(patch.parameterStatus).toBe('verified')
    await waitFor(() => {
      expect(screen.getByText('阈值已核验')).toBeTruthy()
    })
  })

  it('compares before/after replay using override conditions', async () => {
    const replayRiskRule = vi.fn(async (
      _ruleId: string,
      _rows: ReplayRows,
      override?: Readonly<Record<string, JsonValue>>,
    ): Promise<AgriRuleReplayResult> => override === undefined
      ? { ...REPLAY, status: 'not_triggered', detail: '未达阈值' }
      : { ...REPLAY, status: 'triggered', detail: '达到新阈值' })
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        fetchCatalog={vi.fn(async () => CATALOG)}
        fetchStationObservations={vi.fn(async () => OBS)}
        replayRiskRule={replayRiskRule}
        updateRiskRule={vi.fn(async (): Promise<AgriRiskRuleItem> => RULE_DEMO)}
      />,
    )
    await waitFor(() => {
      expect(screen.getByText(/青铜峡站.*共 2 条，有效 2 条，缺测 0 条/)).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '编辑阈值' }))
    fireEvent.click(screen.getByRole('button', { name: '试回放对比' }))
    await waitFor(() => {
      expect(screen.getByText('改前')).toBeTruthy()
    })
    expect(screen.getByText('改后')).toBeTruthy()
    expect(screen.getByText('未触发')).toBeTruthy()
    expect(screen.getByText('已触发')).toBeTruthy()
    expect(replayRiskRule).toHaveBeenCalledTimes(2)
    expect(replayRiskRule.mock.calls[1]![2]).toEqual(RULE_DEMO.conditions)
  })

  it('rejects invalid threshold DSL before saving', async () => {
    const updateRiskRule = vi.fn(async (): Promise<AgriRiskRuleItem> => RULE_DEMO)
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        updateRiskRule={updateRiskRule}
      />,
    )
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '编辑阈值' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '编辑阈值' }))
    fireEvent.change(screen.getByLabelText('阈值 DSL（JSON）'), { target: { value: '[1,2,3]' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => {
      expect(screen.getByText('阈值 DSL 需为 JSON 对象')).toBeTruthy()
    })
    expect(updateRiskRule).not.toHaveBeenCalled()
  })

  it('filters rules by hazard and status and renders extended metadata badges', async () => {
    const richRule: AgriRiskRuleItem = {
      ...RULE_DEMO,
      priority: 85,
      reviewStatus: 'approved',
      recommendationCodes: ['IRRIGATION_COOLING', 'MIST_SPRAY'],
      thresholdSource: { basis: 'QTX示范参数' },
    }
    const frostDisabled: AgriRiskRuleItem = {
      ...RULE_DEMO,
      ruleId: 'RULE-FROST-LOW',
      ruleName: '成熟期早霜低风险',
      hazard: 'early_frost',
      hazardLabel: '早霜',
      enabled: false,
      applicableStages: ['maturity'],
    }
    render(<RulesConfigTab t={t} listRiskRules={vi.fn(async () => [richRule, frostDisabled])} />)

    await waitFor(() => {
      expect(screen.getByText('抽雄吐丝期高温热害高风险')).toBeTruthy()
    })
    expect(screen.getByText('优先级 85')).toBeTruthy()
    expect(screen.getByText('审核：approved')).toBeTruthy()
    expect(screen.getByText('建议动作：IRRIGATION_COOLING, MIST_SPRAY')).toBeTruthy()
    expect(screen.getByText('依据：basis: QTX示范参数')).toBeTruthy()

    fireEvent.change(screen.getByLabelText(zh['gov.ruleFilterHazardAll']), { target: { value: 'early_frost' } })
    expect(screen.queryByText('抽雄吐丝期高温热害高风险')).toBeNull()
    expect(screen.getByText('成熟期早霜低风险')).toBeTruthy()

    fireEvent.change(screen.getByLabelText(zh['gov.ruleFilterStatusAll']), { target: { value: 'enabled' } })
    expect(screen.getByText(zh['gov.ruleEmpty'])).toBeTruthy()
  })

  it('syncs structured DSL controls with JSON and saves mutable rule fields', async () => {
    const hoursRule: AgriRiskRuleItem = {
      ...RULE_DEMO,
      priority: 70,
      recommendationCodes: ['PRE_IRRIGATION'],
      conditions: {
        type: 'consecutive_hours',
        field: 'temperature_c',
        operator: '>=',
        value: 35,
        min_hours: 3,
      },
    }
    const updateRiskRule = vi.fn(async (_ruleId: string, patch: AgriRiskRulePatch): Promise<AgriRiskRuleItem> => {
      const nextPriority = patch.priority ?? hoursRule.priority
      const nextCodes = patch.recommendationCodes ?? hoursRule.recommendationCodes
      return {
        ...hoursRule,
        ruleName: patch.ruleName ?? hoursRule.ruleName,
        applicableStages: patch.applicableStages ?? hoursRule.applicableStages,
        conditions: patch.conditions ?? hoursRule.conditions,
        parameterStatus: patch.parameterStatus ?? hoursRule.parameterStatus,
        riskLevel: patch.riskLevel ?? hoursRule.riskLevel,
        ...(nextPriority !== undefined ? { priority: nextPriority } : {}),
        ...(nextCodes !== undefined ? { recommendationCodes: nextCodes } : {}),
      }
    })
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [hoursRule])}
        updateRiskRule={updateRiskRule}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '编辑阈值' })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: '编辑阈值' }))

    fireEvent.change(screen.getByLabelText(zh['gov.dslValueLabel']), { target: { value: '37' } })
    const rawJson = (screen.getByLabelText(zh['gov.editConditions']) as HTMLTextAreaElement).value
    expect(JSON.parse(rawJson)).toMatchObject({ type: 'consecutive_hours', field: 'temperature_c', operator: '>=', value: 37, min_hours: 3 })

    fireEvent.change(screen.getByLabelText(zh['gov.ruleNameLabel']), { target: { value: '抽雄期高温热害修订版' } })
    fireEvent.change(screen.getByLabelText(zh['gov.rulePriorityLabel']), { target: { value: '95' } })
    fireEvent.change(screen.getByLabelText(zh['gov.ruleRecommendationsLabel']), { target: { value: 'IRR_COOL, SPRAY_FOLIAR' } })
    fireEvent.click(screen.getByRole('checkbox', { name: zh['gov.stageJointing'] }))
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => {
      expect(updateRiskRule).toHaveBeenCalled()
    })
    const patch = updateRiskRule.mock.calls[0]![1]
    expect(patch.ruleName).toBe('抽雄期高温热害修订版')
    expect(patch.priority).toBe(95)
    expect(patch.recommendationCodes).toEqual(['IRR_COOL', 'SPRAY_FOLIAR'])
    expect(patch.applicableStages).toContain('jointing')
    expect(patch.conditions).toMatchObject({ type: 'consecutive_hours', value: 37, min_hours: 3 })
  })

  it('renders structured Chinese form and summaries for all_of drought and multi-condition continuous_rain rules', async () => {
    const droughtRule: AgriRiskRuleItem = {
      ...RULE_DEMO,
      ruleId: 'RULE-DROUGHT-MOD',
      ruleName: '关键生育期农田干旱中风险',
      hazard: 'drought',
      hazardLabel: '干旱',
      conditions: {
        type: 'all_of',
        clauses: [
          { type: 'window_mean', field: 'soil_moisture_pct', operator: '<=', value: 45 },
          {
            type: 'consecutive_days',
            day_conditions: [{ agg: 'sum', field: 'precipitation_mm', operator: '<', value: 1 }],
            min_days: 3,
            min_hours_per_day: 1,
          },
        ],
      },
    }
    const continuousRainRule: AgriRiskRuleItem = {
      ...RULE_DEMO,
      ruleId: 'RULE-CONT-RAIN-MOD',
      ruleName: '授粉灌浆期连阴雨中风险',
      hazard: 'continuous_rain',
      hazardLabel: '连阴雨',
      conditions: {
        type: 'consecutive_days',
        day_conditions: [
          { agg: 'sum', field: 'precipitation_mm', operator: '>=', value: 0.1 },
          { agg: 'mean', field: 'relative_humidity_pct', operator: '>=', value: 75 },
        ],
        min_days: 3,
        min_hours_per_day: 1,
      },
    }
    const unsupportedRule: AgriRiskRuleItem = {
      ...RULE_DEMO,
      ruleId: 'RULE-UNKNOWN',
      ruleName: '未支持结构规则',
      conditions: { type: 'custom_unsupported', foo: 'bar' },
    }
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [droughtRule, continuousRainRule, unsupportedRule])}
        updateRiskRule={vi.fn(async (): Promise<AgriRiskRuleItem> => droughtRule)}
      />,
    )
    await waitFor(() => {
      expect(screen.getByText('关键生育期农田干旱中风险')).toBeTruthy()
    })
    expect(screen.getByText(/土壤墒情不高于 45 %/)).toBeTruthy()
    expect(screen.getByText(/降水量达到或超过 0\.1 mm.*相对湿度达到或超过 75 %/)).toBeTruthy()

    const editButtons = screen.getAllByRole('button', { name: '编辑阈值' })
    fireEvent.click(editButtons[0]!)
    expect(screen.getAllByRole('button', { name: zh['gov.dslAddCondition'] }).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByLabelText(zh['gov.editConditions'])).toBeTruthy()

    fireEvent.click(editButtons[1]!)
    expect(screen.getAllByLabelText(zh['gov.dslAggLabel']).length).toBe(2)

    fireEvent.click(editButtons[2]!)
    expect(screen.getAllByText(zh['gov.dslCompositeHint']).length).toBeGreaterThanOrEqual(1)
  })

  it('validates and creates a new risk rule via createRiskRule modal', async () => {
    const createRiskRule = vi.fn(async (payload: AgriRiskRuleCreateRequest): Promise<AgriRiskRuleItem> => ({
      ruleId: payload.ruleId ?? 'RULE-WIND-NEW',
      version: 'v1.0',
      ruleName: payload.ruleName,
      hazard: payload.hazard,
      hazardLabel: '大风',
      riskLevel: payload.riskLevel ?? 'moderate',
      enabled: true,
      parameterStatus: payload.parameterStatus ?? 'demonstration_unverified',
      applicableStages: payload.applicableStages ?? [],
      conditions: payload.conditions,
      ...(payload.priority !== undefined ? { priority: payload.priority } : {}),
      ...(payload.recommendationCodes !== undefined ? { recommendationCodes: payload.recommendationCodes } : {}),
    }))
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        createRiskRule={createRiskRule}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: zh['gov.ruleAdd'] })).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: zh['gov.ruleAdd'] }))
    fireEvent.click(screen.getByRole('button', { name: zh['gov.saveRule'] }))
    expect(screen.getByText(zh['gov.ruleNameRequired'])).toBeTruthy()
    expect(createRiskRule).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(zh['gov.ruleNameLabel']), { target: { value: '大风防倒伏规则' } })
    fireEvent.change(screen.getByLabelText(zh['gov.ruleHazardLabel']), { target: { value: 'high_wind' } })
    fireEvent.change(screen.getByLabelText(zh['gov.dslValueLabel']), { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: zh['gov.saveRule'] }))

    await waitFor(() => {
      expect(createRiskRule).toHaveBeenCalled()
    })
    expect(createRiskRule.mock.calls[0]![0]).toMatchObject({
      ruleName: '大风防倒伏规则',
      hazard: 'high_wind',
      conditions: expect.objectContaining({ type: 'consecutive_hours', value: 12 }),
    })
    await waitFor(() => {
      expect(screen.getByText('已新增规则 RULE-WIND-NEW')).toBeTruthy()
    })
    expect(screen.getByText('大风防倒伏规则')).toBeTruthy()
  })

  it('loads custom historical window observations and disables replay when sequence is cleared', async () => {
    const fetchStationObservations = vi.fn(async () => OBS)
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        fetchCatalog={vi.fn(async () => CATALOG)}
        fetchStationObservations={fetchStationObservations}
        replayRiskRule={vi.fn(async () => REPLAY)}
      />,
    )

    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith('ST-01', 24)
      expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(false)
    })
    fetchStationObservations.mockClear()

    fireEvent.click(screen.getByRole('button', { name: zh['workbench.windowCustom'] }))
    expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: zh['gov.loadSequence'] }))
    expect(screen.getByText(zh['gov.customRangeInvalid'])).toBeTruthy()
    expect(fetchStationObservations).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(zh['workbench.customStart']), { target: { value: '2026-11-01T08:00' } })
    fireEvent.change(screen.getByLabelText(zh['workbench.customEnd']), { target: { value: '2026-11-03T08:00' } })
    fireEvent.click(screen.getByRole('button', { name: zh['gov.loadSequence'] }))

    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith(
        'ST-01',
        undefined,
        '2026-11-01T08:00:00+08:00',
        '2026-11-03T08:00:00+08:00',
      )
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(false)
    })

    fireEvent.change(screen.getByLabelText(zh['gov.editSequence']), { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(true)
  })

  it('auto-reloads on window switch, disables replay while loading, and ignores stale responses', async () => {
    let resolve24: ((value: AgriObservationQueryResult) => void) | undefined
    let resolve168: ((value: AgriObservationQueryResult) => void) | undefined
    const obs168: AgriObservationQueryResult = {
      ...OBS,
      startTime: '2026-11-25T10:00:00+08:00',
      endTime: '2026-12-02T10:00:00+08:00',
      rows: [
        { time: '2026-11-25T10:00:00+08:00', quality: 'missing', temperature: null, humidity: 40, windSpeed: 3, precipitation: 0, soilMoisture: 35 },
      ],
    }
    const fetchStationObservations = vi.fn((_stationId: string, windowHours?: number) => new Promise<AgriObservationQueryResult>((resolve) => {
      if (windowHours === 24) resolve24 = resolve
      else resolve168 = resolve
    }))
    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [RULE_DEMO])}
        fetchCatalog={vi.fn(async () => CATALOG)}
        fetchStationObservations={fetchStationObservations}
        replayRiskRule={vi.fn(async () => REPLAY)}
      />,
    )

    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith('ST-01', 24)
    })
    expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(true)

    // Switch to 7d before 24h finishes
    fireEvent.click(screen.getByRole('button', { name: zh['workbench.window7d'] }))
    await waitFor(() => {
      expect(fetchStationObservations).toHaveBeenCalledWith('ST-01', 168)
    })
    expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(true)

    // Resolve 7d first, then resolve stale 24h
    resolve168!(obs168)
    await waitFor(() => {
      expect(screen.getByText(/2026-11-25T10:00:00\+08:00.*共 1 条，有效 0 条，缺测 1 条/)).toBeTruthy()
      expect(screen.getByRole('button', { name: zh['gov.ruleReplay'] }).hasAttribute('disabled')).toBe(false)
    })

    resolve24!(OBS)
    await waitFor(() => {
      expect(screen.getByText(/2026-11-25T10:00:00\+08:00.*共 1 条，有效 0 条，缺测 1 条/)).toBeTruthy()
    })
  })

  it('creates pending new rule version without disabling active version and activates atomically with required reason', async () => {
    const activeRule: AgriRiskRuleItem = {
      ...RULE_DEMO,
      reviewStatus: 'approved',
      sourceRef: { section: '开花授粉期', quote: '＞35℃花粉快速失水' },
      assumptionNotes: ['暂取1小时偏保守'],
      advisoryConditions: ['低湿时风险加剧'],
    }
    const pendingV21: AgriRiskRuleItem = {
      ...RULE_DEMO,
      version: 'v2.1',
      supersedesId: 'RULE-HEAT-HIGH@v2.0',
      enabled: false,
      reviewStatus: 'pending_review',
      riskLevel: 'critical',
      changeReason: '收紧至38℃',
      conditions: { type: 'window_max', field: 'temperature_c', operator: '>', value: 38 },
    }
    const createRiskRuleVersion = vi.fn(async () => pendingV21)
    const activateRiskRuleVersion = vi.fn(async () => ({
      activated: { ...pendingV21, enabled: true, reviewStatus: 'approved', activatedBy: 'admin', activatedAt: '2026-07-18T10:00:00+08:00' },
      deactivated: [{ ...activeRule, enabled: false }],
      auditId: 'AUD-TEST-99',
    }))

    render(
      <RulesConfigTab
        t={t}
        listRiskRules={vi.fn(async () => [activeRule])}
        createRiskRuleVersion={createRiskRuleVersion}
        activateRiskRuleVersion={activateRiskRuleVersion}
        patchRiskRuleEnabled={vi.fn(async () => activeRule)}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(/原文出处/)).toBeTruthy()
    })
    expect(screen.getByText(/待核定工程假设.*暂取1小时偏保守/)).toBeTruthy()
    expect(screen.getByText(/条件式提示.*低湿时风险加剧/)).toBeTruthy()
    // Hazard filter includes low_temperature and wind_rain_lodging.
    const hazardSelect = screen.getByLabelText(zh['gov.ruleFilterHazardAll'])
    expect(hazardSelect.textContent).toContain(zh['gov.hazardLowTemperature'])
    expect(hazardSelect.textContent).toContain(zh['gov.hazardWindRainLodging'])

    // Edit active rule -> saves as pending new version; old version remains in list & active.
    fireEvent.click(screen.getByRole('button', { name: zh['gov.editRule'] }))
    fireEvent.change(screen.getByLabelText(zh['gov.ruleChangeReasonLabel']), { target: { value: '收紧至38℃' } })
    fireEvent.change(screen.getByLabelText(zh['gov.riskLevel']), { target: { value: 'critical' } })
    fireEvent.click(screen.getByRole('button', { name: zh['gov.ruleSaveAsNewVersion'] }))
    await waitFor(() => {
      expect(createRiskRuleVersion).toHaveBeenCalledWith(
        'RULE-HEAT-HIGH',
        expect.objectContaining({ changeReason: '收紧至38℃', riskLevel: 'critical' }),
      )
    })
    await waitFor(() => {
      expect(screen.getByText(/RULE-HEAT-HIGH · v2\.0/)).toBeTruthy()
      expect(screen.getByText(/RULE-HEAT-HIGH · v2\.1/)).toBeTruthy()
    })

    // Pending version offers "审核生效" (and NOT direct "启用").
    expect(screen.queryByRole('button', { name: zh['gov.ruleEnable'] })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: zh['gov.ruleActivate'] }))

    // Submitting without reason shows validation error.
    fireEvent.click(screen.getByRole('button', { name: zh['gov.ruleActivateConfirm'] }))
    expect(screen.getByText(zh['gov.ruleActivateReasonRequired'])).toBeTruthy()
    expect(activateRiskRuleVersion).not.toHaveBeenCalled()

    // Enter reason and confirm atomic activation.
    fireEvent.change(screen.getByLabelText(zh['gov.ruleActivateReasonLabel']), { target: { value: '专家会商核定' } })
    fireEvent.click(screen.getByRole('button', { name: zh['gov.ruleActivateConfirm'] }))
    await waitFor(() => {
      expect(activateRiskRuleVersion).toHaveBeenCalledWith('RULE-HEAT-HIGH', 'v2.1', { reason: '专家会商核定' })
      expect(screen.getByText(/AUD-TEST-99/)).toBeTruthy()
    })
  })
})
