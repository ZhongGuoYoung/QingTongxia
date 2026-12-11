// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CaseToolRow } from '../src/client/CaseToolRow.tsx'
import { zh } from '../src/client/locales.ts'

const t = (key: keyof typeof zh) => zh[key]
const evidence = { chunk_id: 'C001', document_id: 'DOC-1', section: '天气', text: '模拟天气过程', version: 'v1', locator: { anchor: 'weather' } }
const row = { case_id: 'MOCK-CASE-HT-004', title: '高温案例', region: '叶盛', year: 2025, version: 'v1', is_mock: true, is_authoritative: false, matched_filters: ['生育期'], missing_fields: ['父本阶段'], evidence: [evidence] }
function props(toolName: string, value: object, legacy = false) {
  const key = toolName === 'search_agri_cases' ? 'case:search' : 'case:detail'
  const meta = { type: 'ui_actions', ui_actions: [], message: `result\n${JSON.stringify(value)}`, ...(legacy ? {} : { datasets: { [key]: value } }) }
  return { phase: 'result', toolName, block: { kind: 'tool-result', isError: false, meta, content: [] }, t } as Parameters<typeof CaseToolRow>[0]
}
afterEach(cleanup)

describe('case tool row', () => {
  it('renders stored results and evidence after remount without another request', () => {
    const input = props('search_agri_cases', { results: [row] })
    const first = render(<CaseToolRow {...input} />)
    expect(screen.getByText('高温案例')).toBeTruthy()
    expect(screen.getByText(/父本阶段/)).toBeTruthy()
    expect(screen.getByText(/模拟天气过程/)).toBeTruthy()
    first.unmount()
    render(<CaseToolRow {...input} />)
    expect(screen.getByText(/DOC-1.*v1.*weather/)).toBeTruthy()
  })
  it('recovers older recorded results and preserves unknown effects', () => {
    render(<CaseToolRow {...props('get_agri_case', { title: '旧案例', case_id: 'CASE', version: 'v1', is_mock: true, is_authoritative: false, context: { parent_stages: { male_parent: null, female_parent: null } }, actions: { recommended: [], executed: [] }, outcome: { text: '暂无效果记录' }, limitations: [] }, true)} />)
    expect(screen.getByText(/暂无效果记录/)).toBeTruthy()
    expect(screen.getByText(/父本 \/ 母本进程：未知 \/ 未知/)).toBeTruthy()
  })
  it('shows an empty result instead of inventing a case', () => {
    render(<CaseToolRow {...props('search_agri_cases', { results: [] })} />)
    expect(screen.getByText('没有找到匹配案例')).toBeTruthy()
  })
})
