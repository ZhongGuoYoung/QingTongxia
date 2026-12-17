/**
 * Independent durable Session projection for agricultural workbench context
 * pinning, service audience selection, and full-retention AI proposal status
 * tracking. Kept strictly separate from `agriDashboard` so module navigation,
 * audience switching, and proposal reviews never pollute the map undo stack.
 *
 * @module @deepseek-ai/dsh-agri-dashboard/workbench
 */

import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import { z } from 'zod'
import type {
  AgriAudience,
  AgriPinnedTaskContext,
  AgriProposalStatusRecord,
  AgriWorkbenchProjectionState,
  AgriWorkbenchSnapshot,
} from './types.ts'

const moduleIdSchema = z.enum(['weather', 'growth', 'disaster', 'farming', 'products', 'config'])
const audienceSchema = z.enum(['meteorology', 'agriculture', 'grower'])
const targetKindSchema = z.enum(['plot', 'station', 'product', 'product_section', 'rule', 'knowledge_doc'])
const proposalTargetKindSchema = z.enum(['product_section', 'rule_dsl', 'harvest_order', 'stage_calibration'])
const proposalStatusSchema = z.enum(['pending', 'staged', 'saved', 'rejected', 'stale'])

const serverVersionSchema = z.object({
  lockVersion: z.number().int().positive().optional(),
  versionNo: z.number().int().positive().optional(),
  contentSha256: z.string().min(1).optional(),
}).strict()

const pinnedTaskContextSchema = z.object({
  module: moduleIdSchema,
  subTab: z.string().min(1).optional(),
  targetKind: targetKindSchema,
  targetId: z.string().min(1),
  subTargetKey: z.string().min(1).optional(),
  label: z.string().min(1),
  serverVersion: serverVersionSchema.optional(),
  localDigest: z.string().min(1).optional(),
  timeWindow: z.object({
    startTime: z.string().min(1),
    endTime: z.string().min(1),
  }).strict().optional(),
  dataBatch: z.object({
    forecastRunId: z.string().min(1).optional(),
    datasetVersion: z.string().min(1).optional(),
  }).strict().optional(),
}).strict()

const proposalStatusRecordSchema = z.object({
  proposalId: z.string().min(1),
  targetKind: proposalTargetKindSchema,
  targetId: z.string().min(1),
  subTargetKey: z.string().min(1).optional(),
  baseLockVersion: z.number().int().positive().optional(),
  baseLocalDigest: z.string().min(1).optional(),
  status: proposalStatusSchema,
  savedVersionNo: z.number().int().positive().optional(),
  savedLockVersion: z.number().int().positive().optional(),
  updatedAt: z.number().nonnegative(),
}).strict().superRefine((record, context) => {
  if (record.status === 'saved' && record.savedLockVersion === undefined && record.savedVersionNo === undefined) {
    context.addIssue({
      code: 'custom',
      message: 'saved proposal status must record savedVersionNo or savedLockVersion',
    })
  }
})

/** Validated wire snapshot schema for `agriWorkbench`. */
export const agriWorkbenchSnapshotSchema = z.object({
  revision: z.number().int().nonnegative(),
  updatedAt: z.number().nonnegative(),
  audience: audienceSchema,
  pinnedContext: pinnedTaskContextSchema.nullable(),
  proposals: z.record(z.string().min(1), proposalStatusRecordSchema),
}).strict()

const agriWorkbenchProjectionStateSchema = z.object({
  current: agriWorkbenchSnapshotSchema,
  failure: z.string().min(1).nullable(),
}).strict()

/**
 * Create the initial neutral workbench snapshot for new or legacy Sessions.
 * @param now - Initial timestamp in epoch milliseconds.
 * @returns An empty workbench snapshot at revision zero.
 */
export function initialAgriWorkbench(now = 0): AgriWorkbenchSnapshot {
  return {
    revision: 0,
    updatedAt: now,
    audience: 'meteorology',
    pinnedContext: null,
    proposals: {},
  }
}

/**
 * Validate a pinned task context payload before writing a Session event.
 * @param value - Value to validate before persistence.
 * @returns Validated context, or null when no context is pinned.
 */
export function parsePinnedTaskContext(value: AgriPinnedTaskContext | null): AgriPinnedTaskContext | null {
  return value === null ? null : pinnedTaskContextSchema.parse(value)
}

/**
 * Validate a service audience identifier before writing a Session event.
 * @param value - Value to validate before persistence.
 * @returns Validated service audience.
 */
export function parseAgriAudience(value: AgriAudience): AgriAudience {
  return audienceSchema.parse(value)
}

/**
 * Validate a proposal status record before writing a Session event.
 * @param value - Value to validate before persistence.
 * @returns Validated proposal status record.
 */
export function parseProposalStatusRecord(value: AgriProposalStatusRecord): AgriProposalStatusRecord {
  return proposalStatusRecordSchema.parse(value)
}

function validateMonotonicStep(
  state: AgriWorkbenchProjectionState,
  revision: number,
  updatedAt: number,
): void {
  if (revision !== state.current.revision + 1) {
    throw new Error(`revision ${revision} does not follow ${state.current.revision}`)
  }
  if (updatedAt < state.current.updatedAt) {
    throw new Error('updatedAt moved backwards')
  }
}

/**
 * Synchronously and deterministically fold one `agri-workbench/*` event.
 * Returns the exact input state reference for unrelated events.
 * @param state - Current workbench projection state.
 * @param event - Session event to inspect.
 * @returns Updated state, or the identical input reference when unrelated.
 */
export function applyAgriWorkbenchProjection(
  state: AgriWorkbenchProjectionState,
  event: SessionEvent,
): AgriWorkbenchProjectionState {
  if (state.failure !== null) return state
  if (
    event.type !== 'agri-workbench/context-pinned'
    && event.type !== 'agri-workbench/audience-set'
    && event.type !== 'agri-workbench/proposal-status'
  ) {
    return state
  }

  try {
    if (event.type === 'agri-workbench/context-pinned') {
      const data = event.data
      validateMonotonicStep(state, data.revision, data.updatedAt)
      const pinned = parsePinnedTaskContext(data.pinned)
      const next: AgriWorkbenchSnapshot = {
        ...state.current,
        revision: data.revision,
        updatedAt: data.updatedAt,
        pinnedContext: pinned,
      }
      return { current: agriWorkbenchSnapshotSchema.parse(next), failure: null }
    }

    if (event.type === 'agri-workbench/audience-set') {
      const data = event.data
      validateMonotonicStep(state, data.revision, data.updatedAt)
      const audience = parseAgriAudience(data.audience)
      const next: AgriWorkbenchSnapshot = {
        ...state.current,
        revision: data.revision,
        updatedAt: data.updatedAt,
        audience,
      }
      return { current: agriWorkbenchSnapshotSchema.parse(next), failure: null }
    }

    const data = event.data
    validateMonotonicStep(state, data.revision, data.updatedAt)
    const proposal = parseProposalStatusRecord(data.proposal)
    // Retain every lightweight proposal record without evicting terminal statuses so
    // history replay never degrades past proposals back to actionable "pending".
    const next: AgriWorkbenchSnapshot = {
      ...state.current,
      revision: data.revision,
      updatedAt: data.updatedAt,
      proposals: {
        ...state.current.proposals,
        [proposal.proposalId]: proposal,
      },
    }
    return { current: agriWorkbenchSnapshotSchema.parse(next), failure: null }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return { ...state, failure: `workbench replay failed at session event ${event.seq}: ${message}` }
  }
}

/** Independent Session projection for workbench task pinning, audience, and proposal statuses. */
export const agriWorkbenchProjectionDefinition = {
  key: 'agriWorkbench',
  stateVersion: 1,
  stateSchema: agriWorkbenchProjectionStateSchema,
  init: (): AgriWorkbenchProjectionState => ({ current: initialAgriWorkbench(), failure: null }),
  apply: applyAgriWorkbenchProjection,
  wire: { viewSchema: agriWorkbenchSnapshotSchema, view: state => state.current },
} satisfies ProjectionDefinition<'agriWorkbench', AgriWorkbenchProjectionState>
