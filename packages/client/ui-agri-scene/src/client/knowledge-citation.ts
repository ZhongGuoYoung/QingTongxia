/**
 * Knowledge-base citation token parser for inline chat references such as
 * `KDOC-1E2CE3ADFE76#c0` or `KDOC-001#c0@v1`.
 */

/** Parsed document and chunk reference extracted from one knowledge citation token. */
export interface KnowledgeCitationRef {
  /** Exact authored citation token matched in the prose. */
  readonly token: string
  /** Knowledge document identifier (prefix before `#`). */
  readonly documentId: string
  /** Chunk or knowledge item identifier accepted by `/api/v1/qa/anchors/{doc}/{chunk}`. */
  readonly chunkId: string
}

/** Segment of inline text split into literal text and clickable knowledge citations. */
export type KnowledgeCitationPart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'citation'; readonly ref: KnowledgeCitationRef }

const CITATION_RE = /KDOC-[A-Za-z0-9_-]+#[A-Za-z0-9_-]+(?:@v[A-Za-z0-9._-]+)?/g

/**
 * Split one inline text segment around knowledge citation tokens (`KDOC-...#...`).
 * @param text - Plain text or inline-code content.
 * @returns Ordered literal and citation segments, or `null` when no citation token matches.
 */
export function splitKnowledgeCitations(text: string): readonly KnowledgeCitationPart[] | null {
  if (!text.includes('KDOC-')) return null
  CITATION_RE.lastIndex = 0
  const parts: KnowledgeCitationPart[] = []
  let cursor = 0
  let match: RegExpExecArray | null = CITATION_RE.exec(text)
  while (match !== null) {
    const token = match[0]
    const start = match.index
    if (start > cursor) parts.push({ kind: 'text', text: text.slice(cursor, start) })
    const hashIndex = token.indexOf('#')
    parts.push({
      kind: 'citation',
      ref: {
        token,
        documentId: token.slice(0, hashIndex),
        chunkId: token,
      },
    })
    cursor = start + token.length
    match = CITATION_RE.exec(text)
  }
  if (parts.length === 0) return null
  if (cursor < text.length) parts.push({ kind: 'text', text: text.slice(cursor) })
  return parts
}
