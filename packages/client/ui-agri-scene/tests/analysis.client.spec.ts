import { describe, expect, it } from 'vitest'
import { analysisPrompt } from '../src/client/contract/analysis.ts'

describe('analysisPrompt', () => {
  it('fills the slots of a locale template from the station, window, and drawn metrics', () => {
    const prompt = analysisPrompt(
      '分析 {station} {window}的{metrics}情况，并给出农事建议。',
      { station: 'P023农田气象站', window: '未来 72 小时', metrics: '气温、降水' },
    )
    expect(prompt).toBe('分析 P023农田气象站 未来 72 小时的气温、降水情况，并给出农事建议。')
  })

  it('repeats a slot used more than once', () => {
    const prompt = analysisPrompt('{metrics} @ {station} ({metrics})', { station: 'P031', metrics: 'a, b' })
    expect(prompt).toBe('a, b @ P031 (a, b)')
  })

  it('leaves a template without slots untouched, and unknown slots as written', () => {
    const values = { station: 'P023', metrics: '气温' }
    expect(analysisPrompt('分析当前站点。', values)).toBe('分析当前站点。')
    expect(analysisPrompt('{station} 的 {depth} 数据', values)).toBe('P023 的 {depth} 数据')
  })

  it('substitutes an empty value rather than keeping the slot', () => {
    expect(analysisPrompt('分析 {station}。', { station: '' })).toBe('分析 。')
  })
})
