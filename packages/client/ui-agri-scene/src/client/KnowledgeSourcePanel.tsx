/**
 * Right-sidebar panel showing the authenticated knowledge-base source passage
 * for a clicked chat citation token such as `KDOC-1E2CE3ADFE76#c0`.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AgriKnowledgeAnchorResult } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { splitKnowledgeCitations, type KnowledgeCitationRef } from './knowledge-citation.ts'
import css from './KnowledgeSourcePanel.module.css'

/**
 * Decorate inline chat prose by replacing `KDOC-...#...` citations with clickable buttons.
 * @param text - Authored inline text or unmatched inline code.
 * @param formatTitle - Accessible title formatter receiving the matched citation token.
 * @param onOpen - Callback invoked when the user clicks a citation button.
 * @returns Decorated React nodes, or the original string when no citation matches.
 */
export function renderKnowledgeCitations(
  text: string,
  formatTitle: (token: string) => string,
  onOpen: (ref: KnowledgeCitationRef) => void,
): ReactNode {
  const parts = splitKnowledgeCitations(text)
  if (parts === null) return text
  return parts.map((part, index) => {
    if (part.kind === 'text') return part.text
    const label = formatTitle(part.ref.token)
    return (
      <button
        key={index}
        type="button"
        className={css.citationBtn}
        title={label}
        aria-label={label}
        onClick={() => { onOpen(part.ref) }}
      >
        {part.ref.token}
      </button>
    )
  })
}

/** Host RPC capability injected into {@link KnowledgeSourcePanel}. */
export interface KnowledgeSourcePanelInjected {
  /** Load one secondary-authenticated knowledge passage by document and chunk id. */
  readonly fetchKnowledgeAnchor: (documentId: string, chunkId: string) => Promise<AgriKnowledgeAnchorResult>
}

interface CitationTarget {
  readonly documentId: string
  readonly chunkId: string
}

type KnowledgeSourcePanelProps =
  & PropsRuntime<'sidebar.right.pane.tab'>
  & InjectFace<KnowledgeSourcePanelInjected>
  & PropsLocale<'scene'>

function readCitationParams(params: unknown): CitationTarget | null {
  if (typeof params !== 'object' || params === null || Array.isArray(params)) return null
  const record = params as { readonly documentId?: unknown; readonly chunkId?: unknown }
  if (typeof record.documentId !== 'string' || record.documentId === '') return null
  if (typeof record.chunkId !== 'string' || record.chunkId === '') return null
  return { documentId: record.documentId, chunkId: record.chunkId }
}

/**
 * Render the right-sidebar knowledge passage viewer for chat citations.
 * @param props - Right-sidebar tab runtime hooks, locale helper, and anchor RPC.
 * @returns The rendered knowledge passage panel.
 */
export function KnowledgeSourcePanel({
  useTabInfo,
  fetchKnowledgeAnchor,
  t,
}: KnowledgeSourcePanelProps): ReactNode {
  const { tab } = useTabInfo()
  const navTarget = readCitationParams(tab.navigation.params)
  const navRevision = tab.navigation.revision

  const [selected, setSelected] = useState<CitationTarget | null>(navTarget)
  const [recent, setRecent] = useState<readonly CitationTarget[]>(() => (navTarget === null ? [] : [navTarget]))
  const [anchor, setAnchor] = useState<AgriKnowledgeAnchorResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (navTarget === null) return
    setSelected(navTarget)
    setRecent(previous => [
      navTarget,
      ...previous.filter(item => !(item.documentId === navTarget.documentId && item.chunkId === navTarget.chunkId)),
    ].slice(0, 8))
  }, [navTarget?.documentId, navTarget?.chunkId, navRevision])

  useEffect(() => {
    if (selected === null) {
      setAnchor(null)
      setError(null)
      setLoading(false)
      return
    }
    const seq = ++requestSeqRef.current
    setLoading(true)
    setError(null)
    setAnchor(null)
    void fetchKnowledgeAnchor(selected.documentId, selected.chunkId).then(
      (result) => {
        if (requestSeqRef.current !== seq) return
        setAnchor(result)
        setLoading(false)
      },
      (err: unknown) => {
        if (requestSeqRef.current !== seq) return
        const message = err instanceof Error && err.message !== '' ? err.message : t('card.anchorFailed')
        setError(message)
        setLoading(false)
      },
    )
  }, [fetchKnowledgeAnchor, reloadNonce, selected, t])

  return (
    <div className={css.panel}>
      {recent.length > 1 ? (
        <div className={css.historyBar}>
          <span className={css.historyLabel}>{t('sourcePanel.recent')}:</span>
          {recent.map((item) => {
            const active = selected?.documentId === item.documentId && selected.chunkId === item.chunkId
            return (
              <button
                key={`${item.documentId}:${item.chunkId}`}
                type="button"
                className={active ? `${css.historyChip} ${css.historyChipActive}` : css.historyChip}
                onClick={() => { setSelected(item) }}
              >
                {item.chunkId}
              </button>
            )
          })}
        </div>
      ) : null}

      {selected === null ? (
        <div className={css.stateBox} role="status">{t('sourcePanel.empty')}</div>
      ) : loading ? (
        <div className={css.stateBox} role="status">{t('card.anchorLoading')}</div>
      ) : error !== null ? (
        <div className={css.stateBox} role="alert">
          <span className={css.errorText}>{error}</span>
          <button
            type="button"
            className={css.retryBtn}
            onClick={() => { setReloadNonce(value => value + 1) }}
          >
            {t('workbench.retry')}
          </button>
        </div>
      ) : anchor !== null ? (
        <>
          <header className={css.header}>
            <h2 className={css.docTitle}>{anchor.documentTitle}</h2>
            <div className={css.metaRow}>
              <span className={css.badge}>{anchor.documentVersion}</span>
              <span className={`${css.badge} ${anchor.isAuthoritative ? css.badgeAuth : css.badgeDemo}`}>
                {anchor.isAuthoritative ? t('sourcePanel.authoritative') : t('sourcePanel.unverified')}
              </span>
              <span className={`${css.badge} ${css.badgeAuth}`}>{t('card.anchorVerified')}</span>
            </div>
            <div className={css.metaRow}>
              <span>{t('sourcePanel.sourceOrg')}: {anchor.sourceOrg}</span>
              <span className={css.mono}>{t('sourcePanel.chunkId')}: {selected.chunkId}</span>
            </div>
          </header>
          {anchor.titlePath !== null && anchor.titlePath !== '' ? (
            <div className={css.pathBar}>{t('sourcePanel.sectionPath')}: {anchor.titlePath}</div>
          ) : null}
          <article className={css.contentCard}>
            <p className={css.contentText}>{anchor.content}</p>
          </article>
        </>
      ) : null}
    </div>
  )
}
