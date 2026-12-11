import { describe, expect, it } from 'vitest'
import { narrowReportDraft } from '../src/client/weather/ReportDraftPanel.tsx'

const DRAFT = {
  draft_id: 'DRAFT-P023-FC-S003-2026071808-72H',
  title: '叶盛镇示范田23号未来三天农业气象风险专报初稿',
  template_name: '农业气象灾害风险专报',
  plot_id: 'P023',
  station_id: 'S003',
  issue_time: '2026-07-18T08:00:00+08:00',
  forecast_hours: 72,
  sections: [{ section_code: 'summary', title: '一、天气概况', body: '最高气温37.2℃。' }],
  sources: [{ source_type: 'rule', source_id: 'RULE-HT-01', description: '抽雄吐丝期持续高温高风险' }],
  is_mock: true,
  review_required: true,
  review_status: 'needs_human_review',
  disclaimer: '本专报使用统一模拟数据与演示规则生成，仅用于系统功能演示，发布前需人工审核。',
}

describe('narrowReportDraft', () => {
  it('retains complete traceable report content', () => {
    expect(narrowReportDraft(DRAFT)).toMatchObject({
      draftId: DRAFT.draft_id,
      forecastHours: 72,
      sections: [{ sectionCode: 'summary', body: '最高气温37.2℃。' }],
      sources: [{ sourceId: 'RULE-HT-01' }],
    })
  })

  it('rejects a draft without the mock or review marker', () => {
    expect(narrowReportDraft({ ...DRAFT, review_required: false })).toBeNull()
    expect(narrowReportDraft({ ...DRAFT, is_mock: false })).toBeNull()
  })
})
