/** Host-side durable agricultural dashboard and workbench event vocabulary. */

import type {
  AgriAudience,
  AgriDashboardSnapshot,
  AgriDashboardViewSpec,
  AgriPinnedTaskContext,
  AgriProposalStatusRecord,
} from './types.ts'

/** Source that requested a dashboard mutation. */
export type AgriDashboardChangeSource = 'model' | 'mouse' | 'toolbar'

/** Dashboard mutation recorded in the Session log. */
export type AgriDashboardOperation = 'update' | 'undo' | 'save-view' | 'open-view'

/** Full post-mutation state and undo stack. */
export interface AgriDashboardChange {
  readonly kind: 'agri-dashboard/change'
  readonly version: 1
  readonly operation: AgriDashboardOperation
  readonly source: AgriDashboardChangeSource
  readonly snapshot: AgriDashboardSnapshot
  readonly undo: AgriDashboardViewSpec[]
}

/** Durable event recording a pinned or cleared workbench task context pointer. */
export interface AgriWorkbenchContextPinnedEvent {
  readonly kind: 'agri-workbench/context-pinned'
  readonly version: 1
  readonly revision: number
  readonly pinned: AgriPinnedTaskContext | null
  readonly updatedAt: number
}

/** Durable event recording an audience switch for tasks and derived products. */
export interface AgriWorkbenchAudienceSetEvent {
  readonly kind: 'agri-workbench/audience-set'
  readonly version: 1
  readonly revision: number
  readonly audience: AgriAudience
  readonly updatedAt: number
}

/** Durable event recording a proposal lifecycle state transition. */
export interface AgriWorkbenchProposalStatusEvent {
  readonly kind: 'agri-workbench/proposal-status'
  readonly version: 1
  readonly revision: number
  readonly proposal: AgriProposalStatusRecord
  readonly updatedAt: number
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Complete dashboard state after one accepted user or model mutation. */
    'agri-dashboard/change': AgriDashboardChange
    /** Task context pointer pinned or cleared in the independent workbench projection. */
    'agri-workbench/context-pinned': AgriWorkbenchContextPinnedEvent
    /** Active service audience updated in the independent workbench projection. */
    'agri-workbench/audience-set': AgriWorkbenchAudienceSetEvent
    /** AI patch proposal lifecycle state recorded in the independent workbench projection. */
    'agri-workbench/proposal-status': AgriWorkbenchProposalStatusEvent
  }
}
