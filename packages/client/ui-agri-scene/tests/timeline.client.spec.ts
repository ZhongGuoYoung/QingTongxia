/** Native timestamps determine defaults independently of the forecast issue date. */
import { describe, expect, it } from 'vitest'
import { nextForecastTimeIndex, observationTimelineSlots } from '../src/client/timeline.ts'

const now = Date.parse('2026-12-01T14:23:00+08:00')

describe('weather timeline defaults', () => {
  it('keeps the current observation hour selectable while observations lag', () => {
    expect(observationTimelineSlots(['2026-12-01T13:00:00+08:00'], now)).toEqual([
      '2026-12-01T13:00:00+08:00', '2026-12-01T06:00:00.000Z',
    ])
  })

  it('keeps one timestamp per instant and excludes future observations', () => {
    const hour = '2026-12-01T14:00:00+08:00'
    expect(observationTimelineSlots([hour, hour, '2026-12-01T15:00:00+08:00'], now)).toEqual([hour])
  })

  it('retains a manually selected historical hour missing from another element', () => {
    expect(observationTimelineSlots([], now, '2026-12-01T12:00:00+08:00')).toEqual([
      '2026-12-01T12:00:00+08:00', '2026-12-01T06:00:00.000Z',
    ])
  })

  it('selects the first future native forecast slot, skipping the current hour and gaps', () => {
    const times = ['2026-11-30T08:00:00+08:00', '2026-12-01T14:00:00+08:00', '2026-12-01T17:00:00+08:00']
    expect(nextForecastTimeIndex(times, now)).toBe(2)
    expect(nextForecastTimeIndex(times, Date.parse(times[1]!))).toBe(2)
  })

  it('does not default to an expired forecast when none remains', () => {
    expect(nextForecastTimeIndex(['2026-12-01T14:00:00+08:00'], now)).toBe(-1)
    expect(nextForecastTimeIndex([], now)).toBe(-1)
  })
})
