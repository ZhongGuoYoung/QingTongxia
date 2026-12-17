/** Dual-track risk scan RPC payloads are validated and mapped from snake_case wire JSON. */
import { afterEach, expect, it, vi } from 'vitest'
import {
  activateAgriRiskRuleVersion,
  createAgriDisasterEvent,
  createAgriRiskRuleVersion,
  deleteAgriDisasterEventPlot,
  draftAgriDisasterEventImpact,
  fetchAgriWeatherWarnings,
  getAgriDisasterEvent,
  getAgriRiskAssessment,
  getAgriRiskScan,
  listAgriDisasterEvents,
  listAgriRiskAssessments,
  listAgriRiskScenarios,
  listAgriRiskScans,
  retryAgriRiskScanFailed,
  reviewAgriRiskAssessment,
  runAgriRiskScan,
  submitAgriDisasterEventProduct,
  updateAgriDisasterEvent,
  upsertAgriDisasterEventPlot,
} from '../src/service-client.ts'

const rawScan = {
  scan_id: 'SCAN-100',
  idempotency_key: 'idem-100',
  trigger_mode: 'manual',
  scope_type: 'global',
  tracks: ['observation', 'forecast'],
  anchor_time: '2026-07-18T08:00:00+08:00',
  obs_window_hours: 72,
  forecast_window_hours: 168,
  obs_context_hours: 72,
  scenario_id: null,
  source_kind: 'mock',
  dataset_version: 'v1',
  status: 'completed',
  started_at: '2026-07-18T08:00:01+08:00',
  heartbeat_at: '2026-07-18T08:00:02+08:00',
  finished_at: '2026-07-18T08:00:03+08:00',
  coverage_note: null,
  error_message: null,
  input_archive_uri: 'local://archive/risk_scans/SCAN-100.json.gz',
  input_sha256: 'deadbeef',
  archive_retention_policy: 'immutable_retain',
  counters: {
    observation: {
      total_assessments: 1,
      triggered_count: 1,
      approaching_count: 0,
      insufficient_data_count: 0,
      not_applicable_count: 0,
      pre_sowing_count: 0,
      failed_count: 0,
    },
  },
  created_by: 'admin',
  created_at: '2026-07-18T08:00:00+08:00',
}

const rawTrigger = {
  assessment_id: 'ASM-1',
  scan_id: 'SCAN-100',
  track: 'observation',
  parent_role: 'female',
  plot_id: 'P023',
  plot_name: '大坝镇 23 号田',
  town: '大坝镇',
  growth_stage: 'tasseling_silking',
  stage_window_start: '2026-07-15T00:00:00+08:00',
  stage_window_end: '2026-07-18T08:00:00+08:00',
  land_status: 'sown',
  rule_id: 'RULE-HEAT-HIGH',
  rule_version: 'v2.0',
  rule_name: '高温热害高风险',
  hazard: 'heat_stress',
  hazard_label: '高温热害',
  risk_level: 'high',
  match_tier: 'exceeded',
  approaching_status: 'unconfigured',
  proof_state: 'proven_triggered',
  peak_value: 36.2,
  peak_time: '2026-07-17T15:00:00+08:00',
  matched_start: '2026-07-17T13:00:00+08:00',
  matched_end: '2026-07-17T16:00:00+08:00',
  detail: '连续 3 小时 ≥ 35℃',
  review_status: 'unreviewed',
  parameter_status: 'demo_unverified',
}

const rawDetail = {
  scan: rawScan,
  observation_triggers: [rawTrigger],
  forecast_triggers: [],
  plot_summaries: [],
  town_summaries: [],
  assessments: [],
  plot_failures: [],
}

function respond(data: object) {
  const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({
    success: true,
    data,
    evidence: [],
    trace_id: 'trace-scan-1',
    error: null,
  }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

it('posts snake_case scan parameters and maps dual-track scan details without fabricating approaching thresholds', async () => {
  const fetchMock = respond(rawDetail)
  const result = await runAgriRiskScan('http://test', 2000, {
    idempotencyKey: 'idem-100',
    tracks: ['observation', 'forecast'],
    obsWindowHours: 72,
    forecastWindowHours: 168,
    hazards: ['low_temperature', 'wind_rain_lodging'],
  }, 'tok')

  const [url, init] = fetchMock.mock.calls[0] ?? []
  expect(String(url)).toContain('/api/v1/risks/scans')
  expect(init?.headers).toMatchObject({ Authorization: 'Bearer tok' })
  expect(JSON.parse(String(init?.body))).toMatchObject({
    idempotency_key: 'idem-100',
    obs_window_hours: 72,
    forecast_window_hours: 168,
    hazards: ['low_temperature', 'wind_rain_lodging'],
  })
  expect(result.scan.scanId).toBe('SCAN-100')
  expect(result.scan.inputArchiveUri).toBe('local://archive/risk_scans/SCAN-100.json.gz')
  expect(result.observationTriggers[0]?.approachingStatus).toBe('unconfigured')
  expect(result.observationTriggers[0]?.proofState).toBe('proven_triggered')
  expect(result.forecastTriggers).toEqual([])
})

it('forwards query filters to listAgriRiskScans and encodes scanId in getAgriRiskScan', async () => {
  const listFetch = respond({ scans: [rawScan], total: 1, returned: 1 })
  const listed = await listAgriRiskScans('http://test', 2000, { track: 'forecast', status: 'completed', limit: 10 }, 'tok')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('track=forecast')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('status=completed')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('limit=10')
  expect(listed).toEqual({ scans: [expect.objectContaining({ scanId: 'SCAN-100' })], total: 1, returned: 1 })

  const getFetch = respond(rawDetail)
  const detail = await getAgriRiskScan('http://test', 2000, 'SCAN/100', 'tok')
  expect(String(getFetch.mock.calls[0]?.[0])).toContain('/api/v1/risks/scans/SCAN%2F100')
  expect(detail.scan.scanId).toBe('SCAN-100')
})

it('rejects malformed scan status or unknown approaching_status values', async () => {
  respond({ ...rawDetail, scan: { ...rawScan, status: 'bogus_status' } })
  await expect(getAgriRiskScan('http://test', 2000, 'SCAN-100')).rejects.toThrow('payload validation failed')

  respond({
    ...rawDetail,
    observation_triggers: [{ ...rawTrigger, approaching_status: 'invented_default' }],
  })
  await expect(getAgriRiskScan('http://test', 2000, 'SCAN-100')).rejects.toThrow('payload validation failed')
})

it('posts retry-failed, lists historical assessments, reads full detail (including legacy defaults), and submits manual review', async () => {
  const retryFetch = respond(rawDetail)
  const retried = await retryAgriRiskScanFailed('http://test', 2000, 'SCAN-100', { plotIds: ['P023'] }, 'tok')
  expect(String(retryFetch.mock.calls[0]?.[0])).toContain('/api/v1/risks/scans/SCAN-100/retry-failed')
  expect(JSON.parse(String(retryFetch.mock.calls[0]?.[1]?.body))).toEqual({ plot_ids: ['P023'] })
  expect(retried.scan.scanId).toBe('SCAN-100')

  const listItem = {
    assessment_id: 'ASM-1',
    scan_id: 'SCAN-100',
    track: 'observation',
    parent_role: 'female',
    plot_id: 'P023',
    plot_snapshot: {},
    station_id: '53617',
    growth_stage: 'tasseling_silking',
    stage_window_start: null,
    stage_window_end: null,
    land_status: 'sown',
    stage_source: 'field_observed',
    window_start: null,
    window_end: null,
    window_hours: 72,
    overall_status: 'triggered',
    overall_risk_level: 'high',
    triggered_count: 1,
    approaching_count: 0,
    missing_elements: [],
    parameter_status: 'demonstration_unverified',
    source_kind: 'mock',
    scenario_id: null,
    review_status: 'unreviewed',
    override_level: null,
    created_at: '2026-07-18T08:00:02+08:00',
  }
  const listFetch = respond({ assessments: [listItem], total: 1, returned: 1 })
  const listed = await listAgriRiskAssessments('http://test', 2000, { plotId: 'P023', hazard: 'heat_stress', limit: 15 }, 'tok')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('plot_id=P023')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('hazard=heat_stress')
  expect(listed.assessments[0]?.plotSnapshot.plotId).toBe('P023')

  const rawAssessment = {
    assessment_id: 'ASM-1',
    plot_id: 'P023',
    window_hours: 72,
    overall_status: 'triggered',
    overall_risk_level: 'high',
    triggered_rules: [],
    all_rule_results: [{
      rule_id: 'RULE-HEAT-HIGH',
      rule_version: 'v2.0',
      rule_name: '高温热害高风险',
      hazard: 'heat_stress',
      hazard_label: '高温热害',
      risk_level: 'high',
      priority: 100,
      parameter_status: 'demonstration_unverified',
      status: 'triggered',
      detail: 'legacy snapshot without 0013 fields',
    }],
    parameter_status: 'demonstration_unverified',
    source_kind: 'mock',
    review: { review_status: 'unreviewed', history: [] },
  }
  respond(rawAssessment)
  const detail = await getAgriRiskAssessment('http://test', 2000, 'ASM-1', 'tok')
  expect(detail.allRuleResults[0]?.approachingStatus).toBe('unconfigured')
  expect(detail.allRuleResults[0]?.proofState).toBe('proven_triggered')
  expect(detail.plotSnapshot.plotId).toBe('P023')

  const reviewFetch = respond({
    ...rawAssessment,
    review: {
      review_status: 'overridden',
      reviewed_by: 'u-1',
      reviewed_at: '2026-07-18T09:00:00+08:00',
      override_level: 'critical',
      comment: '现场偏重',
      history: [{
        reviewed_by: 'u-1',
        reviewed_at: '2026-07-18T09:00:00+08:00',
        review_status: 'overridden',
        override_level: 'critical',
        comment: '现场偏重',
      }],
    },
  })
  const reviewed = await reviewAgriRiskAssessment('http://test', 2000, 'ASM-1', {
    reviewStatus: 'overridden',
    overrideLevel: 'critical',
    comment: '现场偏重',
  }, 'tok')
  expect(String(reviewFetch.mock.calls[0]?.[0])).toContain('/api/v1/risks/ASM-1/review')
  expect(JSON.parse(String(reviewFetch.mock.calls[0]?.[1]?.body))).toEqual({
    review_status: 'overridden',
    override_level: 'critical',
    comment: '现场偏重',
  })
  expect(reviewed.reviewStatus).toBe('overridden')
  expect(reviewed.overrideLevel).toBe('critical')
  expect(reviewed.review.history).toHaveLength(1)

  respond({ ...rawAssessment, review: { review_status: 'bogus', history: [] } })
  await expect(getAgriRiskAssessment('http://test', 2000, 'ASM-1')).rejects.toThrow('payload validation failed')
})

it('creates pending rule versions, activates them atomically, and fetches scenario warnings/options', async () => {
  const rawRule = {
    id: 'RULE-HEAT-HIGH@v2.1',
    rule_id: 'RULE-HEAT-HIGH',
    version: 'v2.1',
    supersedes_id: 'RULE-HEAT-HIGH@v2.0',
    rule_name: '高温热害高风险',
    hazard: 'heat_stress',
    hazard_label: '高温热害',
    risk_level: 'critical',
    enabled: false,
    parameter_status: 'demonstration_unverified',
    applicable_stages: ['tasseling_silking'],
    conditions: { type: 'window_max', field: 'temperature_c', operator: '>', value: 38 },
    approaching_spec: null,
    source_ref: { section: '开花授粉期', quote: '＞38℃' },
    assumption_notes: ['暂取1h'],
    advisory_conditions: [],
    review_status: 'pending_review',
    change_reason: '收紧至38℃',
  }
  const createFetch = respond(rawRule)
  const created = await createAgriRiskRuleVersion('http://test', 2000, 'RULE-HEAT-HIGH', {
    version: 'v2.1',
    riskLevel: 'critical',
    changeReason: '收紧至38℃',
  }, 'tok')
  expect(String(createFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/rules/RULE-HEAT-HIGH/versions')
  expect(created.enabled).toBe(false)
  expect(created.supersedesId).toBe('RULE-HEAT-HIGH@v2.0')
  expect(created.assumptionNotes).toEqual(['暂取1h'])

  const actFetch = respond({
    activated: { ...rawRule, enabled: true, review_status: 'approved', activated_by: 'admin' },
    deactivated: [{ ...rawRule, id: 'RULE-HEAT-HIGH@v2.0', version: 'v2.0', enabled: false }],
    audit_id: 'AUD-123',
  })
  const act = await activateAgriRiskRuleVersion('http://test', 2000, 'RULE-HEAT-HIGH', 'v2.1', { reason: '会商核定' }, 'tok')
  expect(String(actFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/rules/RULE-HEAT-HIGH/versions/v2.1/activate')
  expect(act.activated.enabled).toBe(true)
  expect(act.deactivated).toHaveLength(1)
  expect(act.auditId).toBe('AUD-123')

  const scFetch = respond({
    scenarios: [{
      scenario_id: 'SCENE-FLOWER-ALL-20260718',
      scenario_name: '开花授粉期全景演练',
      mock_current_time: '2026-07-18T08:00:00+08:00',
      kind: 'panoramic',
      forecast_hours: 168,
    }],
  })
  const scenarios = await listAgriRiskScenarios('http://test', 2000, 'tok')
  expect(String(scFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/risks/scenarios')
  expect(scenarios[0]?.kind).toBe('panoramic')

  const warnFetch = respond({ warnings: [] })
  await fetchAgriWeatherWarnings('http://test', 2000, '640381', 'SCENE-FLOWER-ALL-20260718')
  const warnUrl = String(warnFetch.mock.calls[0]?.[0])
  expect(warnUrl).toContain('area_code=640381')
  expect(warnUrl).toContain('scenario_id=SCENE-FLOWER-ALL-20260718')
})

it('preserves original rule severity when the effective trigger level was manually changed', async () => {
  respond({ ...rawDetail, observation_triggers: [{ ...rawTrigger,
    risk_level: 'moderate', original_risk_level: 'high', review_status: 'overridden',
  }] })
  const result = await getAgriRiskScan('http://test', 2000, 'SCAN-100')
  expect(result.observationTriggers[0]).toMatchObject({
    riskLevel: 'moderate', originalRiskLevel: 'high', reviewStatus: 'overridden',
  })
})

it('maps disaster event CRUD, plot verification, Template B draft, and product submission payloads', async () => {
  const rawPlot = {
    id: 'EVP-1',
    event_id: 'EVT-1',
    plot_id: 'P023',
    parent_role: 'female',
    plot_snapshot: {
      plot_id: 'P023',
      plot_name: '大坝镇 23 号田',
      town: '大坝镇',
      area_mu: 150,
      station_id: '53617',
    },
    verification_status: 'confirmed_affected',
    affected_area_mu: 80,
    severity: 'moderate',
    stage_code: 'tasseling_silking',
    stage_name: '抽雄吐丝期',
    field_notes: '花丝轻微萎蔫',
    verified_by: 'operator-1',
    verified_at: '2026-07-18T11:00:00+08:00',
    revision_history: [{
      revised_by: 'operator-1',
      revised_at: '2026-07-18T11:00:00+08:00',
      action: 'update',
      before: { verification_status: 'pending', affected_area_mu: null, severity: null, field_notes: null },
      after: { verification_status: 'confirmed_affected', affected_area_mu: 80, severity: 'moderate', field_notes: '花丝轻微萎蔫' },
    }],
  }
  const rawDraft = {
    template_id: 'TPL-DISASTER-IMPACT',
    generated_at: '2026-07-18T12:00:00+08:00',
    forecast_scan_id: 'SCAN-100',
    sections: [
      { section_no: 1, section_code: 'event_overview', title: '灾情概况', origin: 'auto', needs_review: false, body: '确认受灾 80 亩' },
      { section_no: 2, section_code: 'indicator_comparison', title: '气象实况与指标对照', origin: 'auto', needs_review: false, body: '最高温 36.8℃' },
      { section_no: 3, section_code: 'stage_impact_analysis', title: '生育期敏感性分析', origin: 'auto', needs_review: false, body: '抽雄吐丝期敏感' },
      { section_no: 4, section_code: 'yield_quality_impact', title: '产量与品质影响', origin: 'manual', needs_review: false, body: '预计结实率略降' },
      { section_no: 5, section_code: 'recovery_measures', title: '田间恢复与补救措施', origin: 'manual', needs_review: false, body: '及时小水勤灌降温' },
      { section_no: 6, section_code: 'secondary_risk_outlook', title: '后续天气趋势与二次风险提示', origin: 'auto_forecast', needs_review: true, body: '未来72小时仍有35℃高温' },
    ],
  }
  const rawEventSummary = {
    event_id: 'EVT-1',
    title: '大坝镇高温热害灾情核实',
    hazard: 'heat_stress',
    status: 'verifying',
    source_type: 'scan',
    scan_id: 'SCAN-100',
    warning_id: null,
    started_at: '2026-07-17T13:00:00+08:00',
    ended_at: '2026-07-17T16:00:00+08:00',
    summary_note: '现场核实中',
    product_id: null,
    created_by: 'operator-1',
    created_at: '2026-07-18T10:00:00+08:00',
    updated_at: '2026-07-18T11:00:00+08:00',
    total_plot_count: 1,
    confirmed_plot_count: 1,
    not_affected_plot_count: 0,
    pending_plot_count: 0,
    confirmed_affected_area_mu: 80,
    total_plot_area_mu: 150,
    towns: ['大坝镇'],
  }
  const rawEventDetail = {
    ...rawEventSummary,
    evidence_snapshot: { peak_value: 36.8 },
    impact_draft_json: rawDraft,
    plots: [rawPlot],
  }

  const createFetch = respond(rawEventDetail)
  const created = await createAgriDisasterEvent('http://test', 2000, {
    title: '大坝镇高温热害灾情核实',
    hazard: 'heat_stress',
    sourceType: 'scan',
    scanId: 'SCAN-100',
    plotIds: ['P023'],
    assessmentIds: ['ASM-1'],
    evidenceSnapshot: { peak_value: 36.8 },
  }, 'tok')
  expect(createFetch.mock.calls[0]?.[1]?.method).toBe('POST')
  expect(String(createFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/disaster-events')
  expect(JSON.parse(String(createFetch.mock.calls[0]?.[1]?.body))).toMatchObject({
    source_type: 'scan',
    scan_id: 'SCAN-100',
    plot_ids: ['P023'],
    assessment_ids: ['ASM-1'],
  })
  expect(created.eventId).toBe('EVT-1')
  expect(created.plots[0]?.plotSnapshot.primaryStationId).toBe('53617')
  expect(created.impactDraftJson?.sections[5]).toMatchObject({
    sectionCode: 'secondary_risk_outlook',
    origin: 'auto_forecast',
    needsReview: true,
  })

  const listFetch = respond({ events: [rawEventSummary], total: 1, returned: 1 })
  const listed = await listAgriDisasterEvents('http://test', 2000, {
    status: 'verifying',
    hazard: 'heat_stress',
    scanId: 'SCAN-100',
    limit: 20,
  }, 'tok')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('status=verifying')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('hazard=heat_stress')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('scan_id=SCAN-100')
  expect(String(listFetch.mock.calls[0]?.[0])).toContain('limit=20')
  expect(listed.events[0]?.confirmedAffectedAreaMu).toBe(80)

  const getFetch = respond(rawEventDetail)
  const fetched = await getAgriDisasterEvent('http://test', 2000, 'EVT/1', 'tok')
  expect(String(getFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/disaster-events/EVT%2F1')
  expect(fetched.plots).toHaveLength(1)

  const patchFetch = respond({ ...rawEventDetail, status: 'verified' })
  const patched = await updateAgriDisasterEvent('http://test', 2000, 'EVT-1', {
    status: 'verified',
    manualSections: {
      yieldQualityImpact: '预计结实率略降',
      recoveryMeasures: '及时小水勤灌降温',
    },
  }, 'tok')
  expect(patchFetch.mock.calls[0]?.[1]?.method).toBe('PATCH')
  expect(JSON.parse(String(patchFetch.mock.calls[0]?.[1]?.body))).toEqual({
    status: 'verified',
    manual_sections: {
      yield_quality_impact: '预计结实率略降',
      recovery_measures: '及时小水勤灌降温',
    },
  })
  expect(patched.status).toBe('verified')

  const putFetch = respond(rawEventDetail)
  await upsertAgriDisasterEventPlot('http://test', 2000, 'EVT-1', 'P023', {
    verificationStatus: 'confirmed_affected',
    affectedAreaMu: 80,
    severity: 'moderate',
    fieldNotes: '花丝轻微萎蔫',
  }, 'tok')
  expect(putFetch.mock.calls[0]?.[1]?.method).toBe('PUT')
  expect(String(putFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/disaster-events/EVT-1/plots/P023')
  expect(JSON.parse(String(putFetch.mock.calls[0]?.[1]?.body))).toEqual({
    verification_status: 'confirmed_affected',
    affected_area_mu: 80,
    severity: 'moderate',
    field_notes: '花丝轻微萎蔫',
  })

  const delFetch = respond({ ...rawEventDetail, plots: [], total_plot_count: 0 })
  const deleted = await deleteAgriDisasterEventPlot('http://test', 2000, 'EVT-1', 'P023', 'tok')
  expect(delFetch.mock.calls[0]?.[1]?.method).toBe('DELETE')
  expect(deleted.plots).toEqual([])

  const draftFetch = respond(rawEventDetail)
  await draftAgriDisasterEventImpact('http://test', 2000, 'EVT-1', {
    forecastScanId: 'SCAN-100',
  }, 'tok')
  expect(String(draftFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/disaster-events/EVT-1/draft-impact')
  expect(JSON.parse(String(draftFetch.mock.calls[0]?.[1]?.body))).toEqual({ forecast_scan_id: 'SCAN-100' })

  const submitFetch = respond({
    event: { ...rawEventDetail, status: 'assessed', product_id: 'PROD-B-1' },
    product: {
      product_id: 'PROD-B-1',
      title: '大坝镇高温热害灾情核实',
      status: 'draft',
      template_id: 'TPL-DISASTER-IMPACT',
    },
  })
  const submitted = await submitAgriDisasterEventProduct('http://test', 2000, 'EVT-1', {
    title: '大坝镇高温热害灾情核实',
    audience: 'meteorology',
    idempotencyKey: 'idem-sub-1',
  }, 'tok')
  expect(String(submitFetch.mock.calls[0]?.[0])).toBe('http://test/api/v1/disaster-events/EVT-1/submit-product')
  expect(JSON.parse(String(submitFetch.mock.calls[0]?.[1]?.body))).toEqual({
    title: '大坝镇高温热害灾情核实',
    audience: 'meteorology',
    idempotency_key: 'idem-sub-1',
  })
  expect(submitted.event.productId).toBe('PROD-B-1')
  expect(submitted.product).toMatchObject({
    productId: 'PROD-B-1',
    status: 'draft',
    templateId: 'TPL-DISASTER-IMPACT',
  })

  respond({ ...rawEventDetail, status: 'invalid_event_status' })
  await expect(getAgriDisasterEvent('http://test', 2000, 'EVT-1')).rejects.toThrow('payload validation failed')
})
