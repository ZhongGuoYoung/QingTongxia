/** Completed analysis deliveries stay visible when execution steps are folded. */
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { AnalysisResultCard, type AnalysisToolCardInjected } from './AnalysisToolCard.tsx'
import { RiskMapResultCard, type RiskMapToolCardInjected } from './RiskMapToolCard.tsx'
import { ServiceProductResultCard, type ServiceProductToolCardInjected } from './ServiceProductToolCard.tsx'
import {
  ProductPatchProposalResultCard,
  type ProductPatchProposalCardInjected,
} from './ProductPatchProposalCard.tsx'
import { isUiActionsMeta } from './ui-protocol.ts'
import type { AgriTurnResult } from './turn-results.ts'
import css from './AnalysisToolCard.module.css'

/** Authenticated downloads and user-initiated map navigation for saved results. */
export interface AgriResultsTailInjected
  extends AnalysisToolCardInjected,
    RiskMapToolCardInjected,
    ServiceProductToolCardInjected,
    ProductPatchProposalCardInjected {
  readonly keyedHooks: {
    /** Resolve only this Turn's recorded agricultural results in invocation order. */
    readonly agriResults: (turn: string) => ObservableSnapshot<readonly AgriTurnResult[]>
  }
}

/**
 * Restore each chart, table, product, and proposal card directly from its
 * turn's recorded results without re-firing real-time navigation or refresh.
 * @param props - Turn location, localized copy, and injected tail actions/hooks.
 * @returns Rendered delivery cards for this turn, or null when none exist.
 */
export function AnalysisResultsTail(props: PropsRuntime<'conversation.chat.turnTail'> & PropsLocale<'scene'> & InjectFace<AgriResultsTailInjected>) {
  const results = props.useAgriResults(String(props.turn.turn)) ?? []
  return results.length === 0 ? null : <div className={css.results}>
    {results.map(result => {
      const meta = isUiActionsMeta(result.block.meta) ? result.block.meta : null
      if (meta?.datasets?.['analysis:result'] !== undefined) return <AnalysisResultCard key={result.callId}
        block={result.block} callId={result.callId} t={props.t}
        dispatchUiMeta={props.dispatchUiMeta} dispatchInitial={false}
      />
      if (meta?.datasets?.['map:artifact'] !== undefined || meta?.datasets?.['risk:evaluation'] !== undefined) return <RiskMapResultCard key={result.callId}
        {...props} block={result.block} callId={result.callId} dispatchInitial={false}
      />
      if (meta?.datasets?.['product:patch_proposal'] !== undefined) return <ProductPatchProposalResultCard key={result.callId}
        block={result.block} callId={result.callId} t={props.t}
        useWorkbench={props.useWorkbench}
        registerProposal={props.registerProposal}
        openProposalInReview={props.openProposalInReview}
        recordProposalStatus={props.recordProposalStatus}
        dispatchInitial={false}
      />
      return <ServiceProductResultCard key={result.callId} block={result.block} callId={result.callId} t={props.t}
        exportServiceProduct={props.exportServiceProduct} openServiceProduct={props.openServiceProduct}
        dispatchInitial={false}
      />
    })}
  </div>
}
