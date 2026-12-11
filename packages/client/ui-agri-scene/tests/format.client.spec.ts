import { describe, expect, it } from 'vitest'
import { formatLocalHour } from '../src/client/contract/format.ts'

describe('formatLocalHour', () => {
  // Every case builds a local Date and feeds its ISO form back in, so the
  // expectations hold in any timezone the suite happens to run in.
  it('renders the local wall-clock time the wire instant falls on', () => {
    expect(formatLocalHour(new Date(2026, 8, 21, 13, 5).toISOString())).toBe('2026-09-21 13:05')
  })

  it('keeps minutes instead of rounding a reading to the hour', () => {
    expect(formatLocalHour(new Date(2026, 0, 3, 7, 42).toISOString())).toBe('2026-01-03 07:42')
  })

  it('pads every field so stamps line up and sort as text', () => {
    expect(formatLocalHour(new Date(2026, 11, 9, 4, 7).toISOString())).toBe('2026-12-09 04:07')
  })

  it('returns an unparseable stamp unchanged rather than an empty cell', () => {
    expect(formatLocalHour('not-a-time')).toBe('not-a-time')
    expect(formatLocalHour('')).toBe('')
  })
})
