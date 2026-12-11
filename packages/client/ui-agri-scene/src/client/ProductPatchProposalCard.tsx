/**
 * Chat toolview and turn-tail delivery card for `propose_product_section_patch`.
 *
 * Registers the proposal payload into the per-session `WorkbenchSessionBridge`
 * (idempotent for live and restored cards), displays its durable five-state
 * status from the `agriWorkbench` Session projection (`pending`, `staged`,
 * `saved`, `rejected`, `stale`), and never triggers navigation or invalidation
 * when restored in `AnalysisResultsTail` (`dispatchInitial={false}`).
 */

import { useEffect, useRef, type ReactNode } from 'react'
import type { HostObservable, InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type { AgriWorkbenchProposalInput, AgriWorkbenchSnapshot } from '@deepseek-ai/dsh-agri-dashboard/client'
import { isUiActionsMeta, type UiActionsMeta } from './ui-protocol.ts'
import {
  extractPatchProposal,
  type ProductSectionPatchProposal,
} from './workbench-bridge.ts'
import css from './AnalysisToolCard.module.css'

/** Session-bound callbacks injected into {@link ProductPatchProposalCard}. */
export interface ProductPatchProposalCardInjected {
  readonly hooks: {
    readonly workbench: HostObservable<AgriWorkbenchSnapshot>
  }
  readonly registerProposal: (proposal: ProductSectionPatchProposal) => void
  readonly openProposalInReview: (productId: string, sectionCode: string, proposalId: string) => void
  readonly recordProposalStatus: (proposal: AgriWorkbenchProposalInput) => Promise<void>
  readonly dispatchWorkbenchMeta?: (meta: UiActionsMeta, callId?: string) => void
}

type Props = ToolCallViewProps & PropsLocale<'scene'> & InjectFace<ProductPatchProposalCardInjected>

/** Keyed toolview renderer for live `propose_product_section_patch` tool calls. */
export function ProductPatchProposalCard(props: Props): ReactNode {
  return <ProductPatchProposalResultCard {...props} dispatchInitial={true} />
}

/** Shared card rendered in live tool rows and restored `AnalysisResultsTail` deliveries. */
export function ProductPatchProposalResultCard({
  block,
  callId,
  t,
  useWorkbench,
  registerProposal,
  openProposalInReview,
  recordProposalStatus,
  dispatchWorkbenchMeta,
  dispatchInitial = true,
}: Pick<Props, 'block' | 'callId' | 't' | 'useWorkbench'>
  & Omit<ProductPatchProposalCardInjected, 'hooks'>
  & { readonly dispatchInitial?: boolean }): ReactNode {
  const settled = 'kind' in block
  const rawMeta = settled ? block.meta : undefined
  const actionsMeta = isUiActionsMeta(rawMeta) ? rawMeta : null
  const proposal = extractPatchProposal(actionsMeta)
  const dispatchedRef = useRef<string | null>(null)
  const workbench = useWorkbench(value => value)

  useEffect(() => {
    if (proposal !== null) registerProposal(proposal)
  }, [proposal, registerProposal])

  useEffect(() => {
    if (!dispatchInitial || actionsMeta === null || dispatchWorkbenchMeta === undefined) return
    if (dispatchedRef.current === callId) return
    dispatchedRef.current = callId
    dispatchWorkbenchMeta(actionsMeta, callId)
  }, [actionsMeta, callId, dispatchInitial, dispatchWorkbenchMeta])

  if (!settled) return <div role="status">{t('analysis.loading')}</div>
  if (block.isError) {
    return (
      <div role="alert" className={css.error}>
        {block.content.map(item => (item.type === 'text' ? item.text : '')).join(' ') || t('delivery.unavailable')}
      </div>
    )
  }
  if (proposal === null) return <div role="status">{t('delivery.unavailable')}</div>

  const persisted = workbench.proposals[proposal.proposalId]
  const status = persisted?.status ?? 'pending'
  const statusText = status === 'saved'
    ? t('proposal.statusSaved', { version: persisted?.savedVersionNo ?? proposal.baseVersionNo ?? 1 })
    : status === 'staged'
      ? t('proposal.statusStaged')
      : status === 'rejected'
        ? t('proposal.statusRejected')
        : status === 'stale'
          ? t('proposal.statusStale')
          : t('proposal.statusPending')

  const isTerminal = status === 'saved' || status === 'rejected' || status === 'stale'

  return (
    <section className={css.card} aria-label={t('proposal.cardTitle')} data-proposal-id={proposal.proposalId} data-proposal-status={status}>
      <header className={css.header}>
        <strong>{t('proposal.cardTitle')} · {proposal.sectionTitle ?? proposal.subTargetKey}</strong>
        <span>{t('proposal.metaSummary', { id: proposal.targetId, lock: proposal.baseLockVersion, status: statusText })}</span>
      </header>
      <p className={css.summary}>{proposal.summary}</p>
      <details>
        <summary>{t('proposal.aiSuggestedLabel')}</summary>
        <p>{proposal.proposedBody}</p>
      </details>
      <div className={css.header}>
        <button
          type="button"
          onClick={() => { openProposalInReview(proposal.targetId, proposal.subTargetKey, proposal.proposalId) }}
        >
          {t('proposal.openInReview')}
        </button>
        {!isTerminal ? (
          <button
            type="button"
            onClick={() => {
              void recordProposalStatus({
                proposalId: proposal.proposalId,
                targetKind: proposal.targetKind,
                targetId: proposal.targetId,
                subTargetKey: proposal.subTargetKey,
                baseLockVersion: proposal.baseLockVersion,
                ...(proposal.baseLocalDigest === undefined ? {} : { baseLocalDigest: proposal.baseLocalDigest }),
                status: 'rejected',
              })
            }}
          >
            {t('proposal.reject')}
          </button>
        ) : null}
      </div>
    </section>
  )
}
