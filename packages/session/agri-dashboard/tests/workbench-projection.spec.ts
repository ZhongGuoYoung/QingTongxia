import { describe, expect, it } from 'vitest'
import { SessionSeq, type SessionEvent } from '@deepseek-ai/dsh-session'
import {
  agriWorkbenchProjectionDefinition,
  applyAgriWorkbenchProjection,
  initialAgriWorkbench,
} from '../src/workbench.ts'
import type { AgriProposalStatusRecord, AgriWorkbenchProjectionState } from '../src/types.ts'

function makeEvent<T extends SessionEvent['type']>(
  seq: number,
  type: T,
  data: Extract<SessionEvent, { readonly type: T }>['data'],
  time = 1_700_000_000_000 + seq * 1000,
): SessionEvent {
  return { seq: SessionSeq(seq), time, type, data } as SessionEvent
}

describe('agriWorkbench independent session projection', () => {
  it('initializes neutrally for legacy sessions with zero workbench events', () => {
    const init = agriWorkbenchProjectionDefinition.init()
    expect(init.failure).toBeNull()
    expect(init.current).toEqual(initialAgriWorkbench())
    expect(agriWorkbenchProjectionDefinition.wire.view(init)).toBe(init.current)
  })

  it('returns the exact same state reference for unrelated events (dashboard changes do not pollute workbench)', () => {
    const state = agriWorkbenchProjectionDefinition.init()
    const unrelated = makeEvent(1, 'agri-dashboard/change', {
      kind: 'agri-dashboard/change',
      version: 1,
      operation: 'update',
      source: 'mouse',
      snapshot: {
        revision: 1,
        updatedAt: 100,
        stationIds: [],
        metrics: ['temperature'],
        dataKind: 'observation',
        timeRange: { startTime: '2026-07-18T00:00:00+08:00', endTime: '2026-07-19T00:00:00+08:00', preset: '24h' },
        soilDepthCm: null,
        layout: 'overlay',
        refreshMode: 'manual',
        panelOpen: false,
        presentation: null,
        savedViews: {},
      },
      undo: [],
    })
    expect(applyAgriWorkbenchProjection(state, unrelated)).toBe(state)
  })

  it('folds context pinning, audience switches, and five-state proposal transitions deterministically', () => {
    const events: SessionEvent[] = [
      makeEvent(1, 'agri-workbench/audience-set', {
        kind: 'agri-workbench/audience-set',
        version: 1,
        revision: 1,
        audience: 'grower',
        updatedAt: 1000,
      }),
      makeEvent(2, 'agri-workbench/context-pinned', {
        kind: 'agri-workbench/context-pinned',
        version: 1,
        revision: 2,
        pinned: {
          module: 'products',
          subTab: 'review',
          targetKind: 'product_section',
          targetId: 'PRD-001',
          subTargetKey: 'sec_03',
          label: '高温专报 · 第3节',
          serverVersion: { lockVersion: 2, versionNo: 2 },
          localDigest: 'abcd1234',
        },
        updatedAt: 2000,
      }),
      makeEvent(3, 'agri-workbench/proposal-status', {
        kind: 'agri-workbench/proposal-status',
        version: 1,
        revision: 3,
        proposal: {
          proposalId: 'PROP-1',
          targetKind: 'product_section',
          targetId: 'PRD-001',
          subTargetKey: 'sec_03',
          baseLockVersion: 2,
          baseLocalDigest: 'abcd1234',
          status: 'staged',
          updatedAt: 3000,
        },
        updatedAt: 3000,
      }),
      makeEvent(4, 'agri-workbench/proposal-status', {
        kind: 'agri-workbench/proposal-status',
        version: 1,
        revision: 4,
        proposal: {
          proposalId: 'PROP-1',
          targetKind: 'product_section',
          targetId: 'PRD-001',
          subTargetKey: 'sec_03',
          baseLockVersion: 2,
          baseLocalDigest: 'abcd1234',
          status: 'saved',
          savedVersionNo: 3,
          savedLockVersion: 3,
          updatedAt: 4000,
        },
        updatedAt: 4000,
      }),
    ]

    let full = agriWorkbenchProjectionDefinition.init()
    for (const event of events) full = applyAgriWorkbenchProjection(full, event)

    expect(full.failure).toBeNull()
    expect(full.current.revision).toBe(4)
    expect(full.current.audience).toBe('grower')
    expect(full.current.pinnedContext?.targetId).toBe('PRD-001')
    expect(full.current.proposals['PROP-1']).toMatchObject({
      status: 'saved',
      savedVersionNo: 3,
      savedLockVersion: 3,
    })

    // Checkpoint at event 2 + suffix replay must match full replay exactly.
    let atCheckpoint = agriWorkbenchProjectionDefinition.init()
    for (const event of events.slice(0, 2)) atCheckpoint = applyAgriWorkbenchProjection(atCheckpoint, event)
    const restored: AgriWorkbenchProjectionState = agriWorkbenchProjectionDefinition.stateSchema.parse(
      JSON.parse(JSON.stringify(atCheckpoint)),
    ) as AgriWorkbenchProjectionState
    let resumed = restored
    for (const event of events.slice(2)) resumed = applyAgriWorkbenchProjection(resumed, event)
    expect(resumed).toEqual(full)
  })

  it('rejects saved proposal records without savedVersionNo or savedLockVersion', () => {
    const state = agriWorkbenchProjectionDefinition.init()
    const invalid = makeEvent(1, 'agri-workbench/proposal-status', {
      kind: 'agri-workbench/proposal-status',
      version: 1,
      revision: 1,
      proposal: {
        proposalId: 'PROP-BAD',
        targetKind: 'product_section',
        targetId: 'PRD-001',
        status: 'saved',
        updatedAt: 1000,
      } as AgriProposalStatusRecord,
      updatedAt: 1000,
    })
    const next = applyAgriWorkbenchProjection(state, invalid)
    expect(next.failure).toContain('savedVersionNo or savedLockVersion')
  })

  it('retains all lightweight proposal statuses past 64 records without evicting terminal history', () => {
    const total = 75
    const events: SessionEvent[] = []
    for (let i = 1; i <= total; i += 1) {
      const status = i % 4 === 0
        ? 'rejected'
        : i % 4 === 1
          ? 'saved'
          : i % 4 === 2
            ? 'stale'
            : 'staged'
      const proposal: AgriProposalStatusRecord = {
        proposalId: `PROP-${String(i).padStart(3, '0')}`,
        targetKind: 'product_section',
        targetId: 'PRD-001',
        subTargetKey: 'sec_01',
        baseLockVersion: i,
        baseLocalDigest: `digest-${i}`,
        status,
        ...(status === 'saved' ? { savedVersionNo: i + 1, savedLockVersion: i + 1 } : {}),
        updatedAt: 10_000 + i * 10,
      }
      events.push(makeEvent(i, 'agri-workbench/proposal-status', {
        kind: 'agri-workbench/proposal-status',
        version: 1,
        revision: i,
        proposal,
        updatedAt: proposal.updatedAt,
      }))
    }

    let full = agriWorkbenchProjectionDefinition.init()
    for (const event of events) full = applyAgriWorkbenchProjection(full, event)

    expect(full.failure).toBeNull()
    expect(Object.keys(full.current.proposals)).toHaveLength(total)
    // Earliest terminal proposals (1..10) must NOT be evicted or reverted to pending.
    expect(full.current.proposals['PROP-001']?.status).toBe('saved')
    expect(full.current.proposals['PROP-001']?.savedVersionNo).toBe(2)
    expect(full.current.proposals['PROP-002']?.status).toBe('stale')
    expect(full.current.proposals['PROP-003']?.status).toBe('staged')
    expect(full.current.proposals['PROP-004']?.status).toBe('rejected')
    expect(full.current.proposals['PROP-075']?.status).toBe('staged')

    // Checkpoint at 50 + suffix replay 51..75 must equal full replay with all 75 intact.
    let cp = agriWorkbenchProjectionDefinition.init()
    for (const event of events.slice(0, 50)) cp = applyAgriWorkbenchProjection(cp, event)
    let resumed = agriWorkbenchProjectionDefinition.stateSchema.parse(
      JSON.parse(JSON.stringify(cp)),
    ) as AgriWorkbenchProjectionState
    for (const event of events.slice(50)) resumed = applyAgriWorkbenchProjection(resumed, event)
    expect(resumed).toEqual(full)
  })
})
