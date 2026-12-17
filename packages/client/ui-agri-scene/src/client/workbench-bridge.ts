/**
 * Session-scoped client collaboration bridge for the six agricultural business
 * modules:
 * - Pure in-memory browsing focus (`ActivePageFocus`, zero Session log writes)
 * - Durable `agriWorkbench` projection mirror (pinned task context, audience,
 *   full-retention five-state proposal statuses)
 * - Structured `agri-entity` business reference registry + `ReferenceCodec`
 *   carrying immutable unsaved section drafts when editing dirty sections
 * - Local product edit draft persistence for refresh recovery between `staged`
 *   (adopted into editor) and `saved` (committed to server)
 * - Real-time-only resource invalidation signals (never fired on history replay)
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/workbench-bridge
 */

import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {
  AgriAudience,
  AgriModuleId,
  AgriPinnedTaskContext,
  AgriProductSection,
  AgriProposalStatus,
  AgriProposalStatusRecord,
  AgriWorkbenchProposalInput,
  AgriWorkbenchServerVersion,
  AgriWorkbenchSnapshot,
  AgriWorkbenchTargetKind,
} from '@deepseek-ai/dsh-agri-dashboard/client'
import type { ReferenceInsert } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InputTriggerSource } from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import type { UiActionsMeta } from './ui-protocol.ts'

/** Reference source name registered with `ctx.inputTriggers`. */
export const AGRI_ENTITY_SOURCE = 'agri-entity'

/** Lightweight pure-client focus target currently inspected in a module. */
export interface ActivePageFocusTarget {
  readonly kind: AgriWorkbenchTargetKind
  readonly id: string
  readonly subKey?: string
  readonly label: string
  readonly serverVersion?: AgriWorkbenchServerVersion
  readonly localDigest?: string
  readonly localDirty?: boolean
  readonly unsavedBody?: string
  readonly timeWindow?: { readonly startTime: string; readonly endTime: string }
  readonly dataBatch?: { readonly forecastRunId?: string; readonly datasetVersion?: string }
}

/** Pure in-memory browsing focus reported by the mounted center-pane module. */
export interface ActivePageFocus {
  readonly module: AgriModuleId
  readonly subTab?: string
  readonly dirty: boolean
  readonly target?: ActivePageFocusTarget
}

/** Structured AI patch proposal payload carried by tool presentation metadata. */
export interface ProductSectionPatchProposal {
  readonly proposalId: string
  readonly targetKind: 'product_section' | 'rule_dsl' | 'harvest_order' | 'stage_calibration'
  readonly targetId: string
  readonly subTargetKey: string
  readonly sectionTitle?: string
  readonly baseLockVersion: number
  readonly baseVersionNo?: number
  readonly baseContentSha256?: string
  readonly baseLocalDigest?: string
  readonly proposedBody: string
  readonly summary: string
  readonly evidenceRefs: readonly string[]
}

/** Real-time-only resource invalidation event for keepMounted business modules. */
export interface ResourceInvalidationSignal {
  readonly seq: number
  readonly resources: readonly string[]
  readonly targetId?: string
}

/** Persisted browser-local draft protecting unsaved edits and staged AI proposals across refreshes. */
export interface LocalProductDraft {
  readonly productId: string
  readonly baseLockVersion: number
  readonly baseVersionNo: number
  readonly sections: readonly AgriProductSection[]
  readonly stagedProposalIds: readonly string[]
  readonly updatedAt: number
}

/** Immutable snapshot stored for one `agri-entity` reference chip (refreshed and frozen on submit). */
export interface AgriEntitySnapshot {
  readonly ref: string
  readonly sessionId?: string
  readonly module: AgriModuleId
  readonly subTab?: string
  readonly kind: AgriWorkbenchTargetKind
  readonly id: string
  readonly subKey?: string
  readonly label: string
  readonly audience: AgriAudience
  readonly serverVersion?: AgriWorkbenchServerVersion
  readonly localDigest?: string
  readonly localDirty: boolean
  /** Exact immutable unsaved body captured when `localDirty` is true and frozen on submit. */
  readonly unsavedBody?: string
  readonly timeWindow?: { readonly startTime: string; readonly endTime: string }
  readonly dataBatch?: { readonly forecastRunId?: string; readonly datasetVersion?: string }
}

/**
 * Compute a deterministic synchronous 16-hex digest for section text comparison.
 * Line endings are normalized to `\n` so CRLF vs LF never triggers false conflicts.
 * @param text - Section body text.
 * @returns 16-character lowercase hexadecimal digest.
 */
export function computeTextDigest(text: string): string {
  const normalized = text.replace(/\r\n/gu, '\n')
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= (ch + (i & 0xff))
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

/**
 * Create a neutral initial client snapshot for `agriWorkbench`.
 * @returns Neutral state with no pinned context or proposals.
 */
export function emptyWorkbenchSnapshot(): AgriWorkbenchSnapshot {
  return {
    revision: 0,
    updatedAt: 0,
    audience: 'meteorology',
    pinnedContext: null,
    proposals: {},
  }
}

/**
 * Convert an active client focus into a durable `AgriPinnedTaskContext` pointer.
 * @param focus - Current browsing focus, including its selected entity when present.
 * @returns Selected entity pointer, or null when the focus has no entity.
 */
export function focusToPinnedContext(focus: ActivePageFocus): AgriPinnedTaskContext | null {
  const target = focus.target
  if (target === undefined) return null
  return {
    module: focus.module,
    ...(focus.subTab === undefined ? {} : { subTab: focus.subTab }),
    targetKind: target.kind,
    targetId: target.id,
    ...(target.subKey === undefined ? {} : { subTargetKey: target.subKey }),
    label: target.label,
    ...(target.serverVersion === undefined ? {} : { serverVersion: target.serverVersion }),
    ...(target.localDigest === undefined ? {} : { localDigest: target.localDigest }),
    ...(target.timeWindow === undefined ? {} : { timeWindow: target.timeWindow }),
    ...(target.dataBatch === undefined ? {} : { dataBatch: target.dataBatch }),
  }
}

/**
 * Stable identity key for a turn-0 candidate focus target.
 * @param focus - Current browsing focus, including its selected entity when present.
 * @returns Stable entity key, or null when no entity is selected.
 */
export function focusCandidateKey(focus: ActivePageFocus | null): string | null {
  const target = focus?.target
  if (focus === null || target === undefined) return null
  return `${focus.module}:${target.kind}:${target.id}:${target.subKey ?? ''}`
}

/**
 * Convert a frozen `AgriEntitySnapshot` into a durable `AgriPinnedTaskContext` pointer.
 * @param snapshot - Current agricultural entity or workbench snapshot.
 * @returns Durable pointer to the supplied entity snapshot.
 */
export function snapshotToPinnedContext(snapshot: AgriEntitySnapshot): AgriPinnedTaskContext {
  return {
    module: snapshot.module,
    ...(snapshot.subTab === undefined ? {} : { subTab: snapshot.subTab }),
    targetKind: snapshot.kind,
    targetId: snapshot.id,
    ...(snapshot.subKey === undefined ? {} : { subTargetKey: snapshot.subKey }),
    label: snapshot.label,
    ...(snapshot.serverVersion === undefined ? {} : { serverVersion: snapshot.serverVersion }),
    ...(snapshot.localDigest === undefined ? {} : { localDigest: snapshot.localDigest }),
    ...(snapshot.timeWindow === undefined ? {} : { timeWindow: snapshot.timeWindow }),
    ...(snapshot.dataBatch === undefined ? {} : { dataBatch: snapshot.dataBatch }),
  }
}

/**
 * Freeze the currently focused business object into an immutable submit-time snapshot.
 * @param focus - Live page focus at submission time.
 * @param audience - Active target audience.
 * @param sessionId - Owning Session id.
 * @returns Frozen snapshot ready for model serialization, or null when focus has no target.
 */
export function buildSubmitSnapshotFromFocus(
  focus: ActivePageFocus,
  audience: AgriAudience,
  sessionId?: string,
): AgriEntitySnapshot | null {
  const target = focus.target
  if (target === undefined) return null
  return {
    ref: `submit:${focus.module}:${target.kind}:${target.id}:${target.subKey ?? ''}`,
    ...(sessionId === undefined ? {} : { sessionId }),
    module: focus.module,
    ...(focus.subTab === undefined ? {} : { subTab: focus.subTab }),
    kind: target.kind,
    id: target.id,
    ...(target.subKey === undefined ? {} : { subKey: target.subKey }),
    label: target.label,
    audience,
    ...(target.serverVersion === undefined ? {} : { serverVersion: target.serverVersion }),
    ...(target.localDigest === undefined ? {} : { localDigest: target.localDigest }),
    localDirty: target.localDirty === true,
    ...(target.localDirty === true && target.unsavedBody !== undefined ? { unsavedBody: target.unsavedBody } : {}),
    ...(target.timeWindow === undefined ? {} : { timeWindow: target.timeWindow }),
    ...(target.dataBatch === undefined ? {} : { dataBatch: target.dataBatch }),
  }
}

/**
 * Check whether two focus targets point to the same semantic business object.
 * @param pinned - Locked task context; null removes the lock.
 * @param focus - Current browsing focus, including its selected entity when present.
 * @returns Whether both pointers identify the same entity.
 */
export function isSameFocusTarget(
  pinned: AgriPinnedTaskContext | null,
  focus: ActivePageFocus | null,
): boolean {
  if (pinned === null || focus?.target === undefined) return false
  return pinned.module === focus.module
    && pinned.targetKind === focus.target.kind
    && pinned.targetId === focus.target.id
    && (pinned.subTargetKey ?? '') === (focus.target.subKey ?? '')
}

function localDraftStorageKey(sessionId: string, productId: string): string {
  return `dsh:agri-product-draft:${sessionId}:${productId}`
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined' ? window.localStorage : null
  } catch (_storageUnavailable) {
    return null
  }
}

/**
 * Read a saved browser-local unsaved product draft for refresh recovery.
 * @param sessionId - Session that owns the local draft.
 * @param productId - Service product identifier.
 * @returns Stored draft, or null when absent, unreadable, or invalid.
 */
export function readLocalProductDraft(sessionId: string, productId: string): LocalProductDraft | null {
  const storage = safeLocalStorage()
  if (storage === null) return null
  try {
    const raw = storage.getItem(localDraftStorageKey(sessionId, productId))
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Partial<LocalProductDraft> | null
    if (
      parsed === null
      || typeof parsed !== 'object'
      || parsed.productId !== productId
      || typeof parsed.baseLockVersion !== 'number'
      || typeof parsed.baseVersionNo !== 'number'
      || !Array.isArray(parsed.sections)
      || !Array.isArray(parsed.stagedProposalIds)
    ) {
      return null
    }
    const sections: AgriProductSection[] = parsed.sections.flatMap((item) => {
      if (typeof item !== 'object' || item === null) return []
      const rec = item as Partial<AgriProductSection>
      if (typeof rec.section_code !== 'string' || typeof rec.title !== 'string' || typeof rec.body !== 'string') {
        return []
      }
      return [{ section_code: rec.section_code, title: rec.title, body: rec.body }]
    })
    const stagedProposalIds = parsed.stagedProposalIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
    return {
      productId,
      baseLockVersion: parsed.baseLockVersion,
      baseVersionNo: parsed.baseVersionNo,
      sections,
      stagedProposalIds,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    }
  } catch (_parseFailed) {
    return null
  }
}

/**
 * Persist an unsaved local product draft so staged AI proposals survive page refresh.
 * @param sessionId - Session that owns the local draft.
 * @param draft - Local unsaved product draft to store.
 */
export function writeLocalProductDraft(sessionId: string, draft: LocalProductDraft): void {
  const storage = safeLocalStorage()
  if (storage === null) return
  try {
    storage.setItem(localDraftStorageKey(sessionId, draft.productId), JSON.stringify(draft))
  } catch (_quotaExceeded) {
    // Ignore storage quota errors; in-memory state stays intact.
  }
}

/**
 * Clear the browser-local unsaved product draft after a successful save or explicit discard.
 * @param sessionId - Session that owns the local draft.
 * @param productId - Service product identifier.
 */
export function clearLocalProductDraft(sessionId: string, productId: string): void {
  const storage = safeLocalStorage()
  if (storage === null) return
  try {
    storage.removeItem(localDraftStorageKey(sessionId, productId))
  } catch (_removeFailed) {
    // Ignore storage removal errors when storage is locked.
  }
}

function encodeRefField(value: string | number | boolean | undefined): string {
  return value === undefined ? '' : encodeURIComponent(String(value))
}

/**
 * Format a compact clipboard display token for an agricultural entity chip.
 * @param snapshot - Current agricultural entity or workbench snapshot.
 * @returns Clipboard text containing the entity reference.
 */
export function formatAgriEntityClipboard(snapshot: Pick<AgriEntitySnapshot, 'kind' | 'id' | 'subKey'>): string {
  if (snapshot.kind === 'product_section' && snapshot.subKey !== undefined) {
    return `@专报:${snapshot.id}#${snapshot.subKey}`
  }
  if (snapshot.kind === 'product') return `@专报:${snapshot.id}`
  if (snapshot.kind === 'plot') return `@地块:${snapshot.id}`
  if (snapshot.kind === 'station') return `@站点:${snapshot.id}`
  if (snapshot.kind === 'rule') return `@规则:${snapshot.id}`
  return `@知识:${snapshot.id}`
}

/**
 * Serialize an immutable entity snapshot into the model-visible message form.
 * Clean objects serialize to a single ~40-token pointer; dirty sections also
 * carry the exact immutable unsaved section draft so the model reads the exact
 * text whose digest will be verified on patch return.
 * @param snapshot - Insert-time immutable entity snapshot.
 * @returns Model-visible serialization persisted in the Session log.
 */
export function serializeAgriEntitySnapshot(snapshot: AgriEntitySnapshot): string {
  const fields: string[] = [
    `kind=${snapshot.kind}`,
    `id=${snapshot.id}`,
    ...(snapshot.subKey === undefined ? [] : [`section=${snapshot.subKey}`]),
    ...(snapshot.serverVersion?.versionNo === undefined ? [] : [`version=v${snapshot.serverVersion.versionNo}`]),
    ...(snapshot.serverVersion?.lockVersion === undefined ? [] : [`lock=${snapshot.serverVersion.lockVersion}`]),
    ...(snapshot.localDigest === undefined ? [] : [`local_digest=${snapshot.localDigest}`]),
    `dirty=${snapshot.localDirty ? 'true' : 'false'}`,
    `audience=${snapshot.audience}`,
    ...(snapshot.dataBatch?.forecastRunId === undefined ? [] : [`forecast_run=${snapshot.dataBatch.forecastRunId}`]),
    ...(snapshot.timeWindow === undefined ? [] : [`window=${snapshot.timeWindow.startTime}..${snapshot.timeWindow.endTime}`]),
  ]
  const pointer = `[agri-context ${fields.join(' ')}]`
  if (!snapshot.localDirty) return pointer
  if (snapshot.unsavedBody === undefined) {
    throw new Error(`agri-entity: missing immutable unsaved body snapshot for ${snapshot.id}${snapshot.subKey ? `#${snapshot.subKey}` : ''}`)
  }
  const lockAttr = snapshot.serverVersion?.lockVersion === undefined ? '' : ` base_lock="${snapshot.serverVersion.lockVersion}"`
  const digestAttr = snapshot.localDigest === undefined ? '' : ` local_digest="${snapshot.localDigest}"`
  const sectionAttr = snapshot.subKey === undefined ? '' : ` section="${snapshot.subKey}"`
  return `${pointer}\n<unsaved-section-draft product="${snapshot.id}"${sectionAttr}${lockAttr}${digestAttr}>\n${snapshot.unsavedBody}\n</unsaved-section-draft>`
}

const ENTITY_REF_STORAGE_PREFIX = 'dsh:agri-entity-ref:'
const ENTITY_REF_INDEX_KEY = 'dsh:agri-entity-ref-index'
const MAX_PERSISTED_ENTITY_REFS = 100

function entityRefStorageKey(ref: string): string {
  return `${ENTITY_REF_STORAGE_PREFIX}${ref}`
}

function parsePersistedEntitySnapshot(raw: string, expectedRef: string): AgriEntitySnapshot | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AgriEntitySnapshot> | null
    if (
      parsed === null
      || typeof parsed !== 'object'
      || parsed.ref !== expectedRef
      || typeof parsed.module !== 'string'
      || typeof parsed.kind !== 'string'
      || typeof parsed.id !== 'string'
      || typeof parsed.label !== 'string'
      || typeof parsed.audience !== 'string'
      || typeof parsed.localDirty !== 'boolean'
    ) {
      return null
    }
    return {
      ref: parsed.ref,
      ...(typeof parsed.sessionId === 'string' && parsed.sessionId.length > 0 ? { sessionId: parsed.sessionId } : {}),
      module: parsed.module,
      ...(typeof parsed.subTab === 'string' ? { subTab: parsed.subTab } : {}),
      kind: parsed.kind,
      id: parsed.id,
      ...(typeof parsed.subKey === 'string' ? { subKey: parsed.subKey } : {}),
      label: parsed.label,
      audience: parsed.audience,
      ...(parsed.serverVersion !== undefined && typeof parsed.serverVersion === 'object' ? { serverVersion: parsed.serverVersion } : {}),
      ...(typeof parsed.localDigest === 'string' ? { localDigest: parsed.localDigest } : {}),
      localDirty: parsed.localDirty,
      ...(typeof parsed.unsavedBody === 'string' ? { unsavedBody: parsed.unsavedBody } : {}),
      ...(parsed.timeWindow !== undefined && typeof parsed.timeWindow === 'object' ? { timeWindow: parsed.timeWindow } : {}),
      ...(parsed.dataBatch !== undefined && typeof parsed.dataBatch === 'object' ? { dataBatch: parsed.dataBatch } : {}),
    }
  } catch (_parseFailed) {
    return null
  }
}

function readPersistedEntityIndex(storage: Storage): string[] {
  try {
    const raw = storage.getItem(ENTITY_REF_INDEX_KEY)
    if (raw === null) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string' && item.length > 0) : []
  } catch (_indexReadFailed) {
    return []
  }
}

function writeStorageItem(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value)
  } catch (_quotaExceeded) {
    // Ignore storage quota errors; in-memory snapshot remains intact.
  }
}

function removeStorageItem(storage: Storage, key: string): void {
  try {
    storage.removeItem(key)
  } catch (_removeFailed) {
    // Ignore storage removal errors when storage is locked.
  }
}

function persistEntitySnapshot(snapshot: AgriEntitySnapshot): void {
  const storage = safeLocalStorage()
  if (storage === null) return
  writeStorageItem(storage, entityRefStorageKey(snapshot.ref), JSON.stringify(snapshot))
  const index = readPersistedEntityIndex(storage).filter(item => item !== snapshot.ref)
  index.push(snapshot.ref)
  while (index.length > MAX_PERSISTED_ENTITY_REFS) {
    const evicted = index.shift()
    if (evicted !== undefined) removeStorageItem(storage, entityRefStorageKey(evicted))
  }
  writeStorageItem(storage, ENTITY_REF_INDEX_KEY, JSON.stringify(index))
}

function readPersistedEntitySnapshot(ref: string): AgriEntitySnapshot | null {
  const storage = safeLocalStorage()
  if (storage === null) return null
  try {
    const raw = storage.getItem(entityRefStorageKey(ref))
    return raw === null ? null : parsePersistedEntitySnapshot(raw, ref)
  } catch (_readFailed) {
    return null
  }
}

function findUnsavedBodyFromLocalDrafts(
  productId: string,
  sectionCode: string,
  expectedDigest: string,
  sessionId?: string,
): string | undefined {
  const storage = safeLocalStorage()
  if (storage === null) return undefined
  const matchFromDraft = (draft: LocalProductDraft | null): string | undefined => {
    const sec = draft?.sections.find(item => item.section_code === sectionCode)
    if (sec !== undefined && computeTextDigest(sec.body) === expectedDigest) return sec.body
    return undefined
  }
  if (sessionId !== undefined && sessionId.length > 0) {
    const direct = matchFromDraft(readLocalProductDraft(sessionId, productId))
    if (direct !== undefined) return direct
  }
  const suffix = `:${productId}`
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i)
    if (key === null || !key.startsWith('dsh:agri-product-draft:') || !key.endsWith(suffix)) continue
    const sid = key.slice('dsh:agri-product-draft:'.length, key.length - suffix.length)
    const matched = matchFromDraft(readLocalProductDraft(sid, productId))
    if (matched !== undefined) return matched
  }
  return undefined
}

/** Registry mapping opaque reference tokens to persisted entity snapshots. */
export class AgriEntityRefRegistry {
  private readonly snapshots = new Map<string, AgriEntitySnapshot>()
  private seq = 0

  /**
   * Register an entity snapshot (persisted across page refresh) and return a `ReferenceInsert` chip descriptor.
   * @param input - Snapshot payload without generated `ref`.
   * @returns Reference chip descriptor accepted by `SessionInput.addReferences()`.
   */
  createReference(input: Omit<AgriEntitySnapshot, 'ref'>): ReferenceInsert {
    const seq = ++this.seq
    const ref = [
      'agri',
      encodeRefField(input.kind),
      encodeRefField(input.id),
      encodeRefField(input.subKey),
      encodeRefField(input.serverVersion?.lockVersion),
      encodeRefField(input.serverVersion?.versionNo),
      encodeRefField(input.localDigest),
      encodeRefField(input.localDirty ? '1' : '0'),
      encodeRefField(input.audience),
      `${Date.now().toString(36)}_${seq}`,
    ].join('|')
    const snapshot: AgriEntitySnapshot = { ...input, ref }
    this.snapshots.set(ref, snapshot)
    persistEntitySnapshot(snapshot)
    return {
      source: AGRI_ENTITY_SOURCE,
      ref,
      label: input.label,
      appearance: 'file',
      clipboardText: formatAgriEntityClipboard(snapshot),
    }
  }

  /**
   * Replace and persist the snapshot bound to an existing reference token (used when freezing on submit).
   * @param snapshot - Current agricultural entity or workbench snapshot.
   */
  updateSnapshot(snapshot: AgriEntitySnapshot): void {
    this.snapshots.set(snapshot.ref, snapshot)
    persistEntitySnapshot(snapshot)
  }

  /**
   * Look up a snapshot from memory, browser storage (surviving refresh), or encoded ref token + local product draft.
   * @param ref - Opaque `agri-entity` reference token.
   * @returns Restored entity snapshot, or null when the token is unrecognized.
   */
  resolve(ref: string): AgriEntitySnapshot | null {
    const existing = this.snapshots.get(ref)
    if (existing !== undefined) return existing
    const persisted = readPersistedEntitySnapshot(ref)
    if (persisted !== null) {
      this.snapshots.set(ref, persisted)
      return persisted
    }
    const parts = ref.split('|')
    if (parts.length < 10 || parts[0] !== 'agri') return null
    const decode = (raw: string | undefined): string | undefined => {
      if (raw === undefined || raw === '') return undefined
      try { return decodeURIComponent(raw) }
      catch (_badUri) { return undefined }
    }
    const kind = decode(parts[1]) as AgriWorkbenchTargetKind | undefined
    const id = decode(parts[2])
    if (kind === undefined || id === undefined) return null
    const subKey = decode(parts[3])
    const lockRaw = decode(parts[4])
    const verRaw = decode(parts[5])
    const localDigest = decode(parts[6])
    const dirtyFlag = parts[7] === '1'
    const audience = (decode(parts[8]) as AgriAudience | undefined) ?? 'meteorology'
    const lockVersion = lockRaw !== undefined && Number.isFinite(Number(lockRaw)) ? Number(lockRaw) : undefined
    const versionNo = verRaw !== undefined && Number.isFinite(Number(verRaw)) ? Number(verRaw) : undefined
    const recoveredUnsavedBody = dirtyFlag && kind === 'product_section' && subKey !== undefined && localDigest !== undefined
      ? findUnsavedBodyFromLocalDrafts(id, subKey, localDigest)
      : undefined
    return {
      ref,
      module: kind === 'product' || kind === 'product_section' ? 'products' : kind === 'plot' || kind === 'station' ? 'weather' : 'config',
      kind,
      id,
      ...(subKey === undefined ? {} : { subKey }),
      label: subKey === undefined ? id : `${id} · ${subKey}`,
      audience,
      ...(lockVersion !== undefined || versionNo !== undefined ? {
        serverVersion: {
          ...(lockVersion === undefined ? {} : { lockVersion }),
          ...(versionNo === undefined ? {} : { versionNo }),
        },
      } : {}),
      ...(localDigest === undefined ? {} : { localDigest }),
      localDirty: dirtyFlag,
      ...(recoveredUnsavedBody === undefined ? {} : { unsavedBody: recoveredUnsavedBody }),
    }
  }
}

/** Optional submit-time hook for refreshing and pinning an `agri-entity` chip right when the user submits. */
export interface AgriEntityTriggerSourceOptions {
  readonly resolveSubmitSnapshot?: (stored: AgriEntitySnapshot) => Promise<AgriEntitySnapshot> | AgriEntitySnapshot
}

/**
 * Create the `InputTriggerSource` owning `agri-entity` business reference chips.
 * Supports non-destructive `addReferences()` serialization and click-to-open navigation.
 * @param registry - Registry storing entity snapshots (persisted across page refresh).
 * @param onOpenEntity - Navigation callback when a user clicks an entity chip.
 * @param options - Optional submit-time resolver that freezes live edits and pins context on send.
 * @returns InputTriggerSource to register with `ctx.inputTriggers`.
 */
export function createAgriEntityTriggerSource(
  registry: AgriEntityRefRegistry,
  onOpenEntity: (snapshot: AgriEntitySnapshot) => void,
  options?: AgriEntityTriggerSourceOptions,
): InputTriggerSource {
  return {
    trigger: '@',
    name: AGRI_ENTITY_SOURCE,
    order: 20,
    showGroupTitle: false,
    candidates: () => Promise.resolve([]),
    onPick: () => undefined,
    openReference: (_session, reference) => {
      const snapshot = registry.resolve(reference.ref)
      if (snapshot === null) return false
      onOpenEntity(snapshot)
      return true
    },
    codec: {
      clipboardText: (ref) => {
        const snapshot = registry.resolve(ref)
        return snapshot === null ? `@${ref}` : formatAgriEntityClipboard(snapshot)
      },
      serialize: async (ref) => {
        const stored = registry.resolve(ref)
        if (stored === null) {
          throw new Error(`agri-entity: unknown reference "${ref}"`)
        }
        const frozen = options?.resolveSubmitSnapshot === undefined
          ? stored
          : await options.resolveSubmitSnapshot(stored)
        return serializeAgriEntitySnapshot(frozen)
      },
    },
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null
}

/**
 * Extract a validated `ProductSectionPatchProposal` from tool presentation metadata.
 * Works both for live tool rows and restored `AnalysisResultsTail` cards.
 * @param meta - Tool presentation metadata.
 * @returns Parsed proposal, or null when absent/invalid.
 */
export function extractPatchProposal(meta: UiActionsMeta | null): ProductSectionPatchProposal | null {
  if (meta === null) return null
  const ds = asRecord(meta.datasets?.['product:patch_proposal'])
  const actionPayload = asRecord(meta.ui_actions.find(item => item.type === 'workbench.propose_patch')?.payload)
  const src = ds ?? actionPayload
  if (src === null) return null
  const proposalId = typeof src.proposal_id === 'string' ? src.proposal_id : typeof src.proposalId === 'string' ? src.proposalId : null
  const targetId = typeof src.product_id === 'string' ? src.product_id : typeof src.targetId === 'string' ? src.targetId : null
  const subTargetKey = typeof src.section_code === 'string' ? src.section_code : typeof src.subTargetKey === 'string' ? src.subTargetKey : null
  const proposedBody = typeof src.proposed_body === 'string' ? src.proposed_body : typeof src.proposedBody === 'string' ? src.proposedBody : null
  const summary = typeof src.summary === 'string' ? src.summary : ''
  const baseLockVersion = typeof src.base_lock_version === 'number'
    ? src.base_lock_version
    : typeof src.baseLockVersion === 'number'
      ? src.baseLockVersion
      : typeof asRecord(src.baseServerVersion)?.lockVersion === 'number'
        ? (asRecord(src.baseServerVersion)?.lockVersion as number)
        : null
  if (proposalId === null || targetId === null || subTargetKey === null || proposedBody === null || baseLockVersion === null) {
    return null
  }
  const baseVersionNo = typeof src.base_version_no === 'number'
    ? src.base_version_no
    : typeof src.baseVersionNo === 'number'
      ? src.baseVersionNo
      : typeof asRecord(src.baseServerVersion)?.versionNo === 'number'
        ? (asRecord(src.baseServerVersion)?.versionNo as number)
        : undefined
  const baseContentSha256 = typeof src.base_content_sha256 === 'string'
    ? src.base_content_sha256
    : typeof src.baseContentSha256 === 'string'
      ? src.baseContentSha256
      : undefined
  const baseLocalDigest = typeof src.base_local_digest === 'string'
    ? src.base_local_digest
    : typeof src.baseLocalDigest === 'string'
      ? src.baseLocalDigest
      : undefined
  const sectionTitle = typeof src.section_title === 'string'
    ? src.section_title
    : typeof src.sectionTitle === 'string'
      ? src.sectionTitle
      : undefined
  const rawRefs = Array.isArray(src.evidence_refs) ? src.evidence_refs : Array.isArray(src.evidenceRefs) ? src.evidenceRefs : []
  const evidenceRefs = rawRefs.filter((item): item is string => typeof item === 'string' && item.length > 0)
  return {
    proposalId,
    targetKind: 'product_section',
    targetId,
    subTargetKey,
    ...(sectionTitle === undefined ? {} : { sectionTitle }),
    baseLockVersion,
    ...(baseVersionNo === undefined ? {} : { baseVersionNo }),
    ...(baseContentSha256 === undefined ? {} : { baseContentSha256 }),
    ...(baseLocalDigest === undefined ? {} : { baseLocalDigest }),
    proposedBody,
    summary,
    evidenceRefs,
  }
}

/** Remote CAS mutation callbacks wired to the Host `agriWorkbench` projection. */
export interface WorkbenchBridgeMutations {
  readonly pinContext: (pinned: AgriPinnedTaskContext | null, revision: number) => Promise<boolean>
  readonly setAudience: (audience: AgriAudience, revision: number) => Promise<boolean>
  readonly recordProposal: (proposal: AgriWorkbenchProposalInput, revision: number) => Promise<boolean>
}

/** Per-session client coordinator bridging center-pane modules and the chat column. */
export class WorkbenchSessionBridge {
  /** Pure in-memory browsing focus (never persisted to the Session log). */
  readonly focus: SnapshotStore<ActivePageFocus | null> = createSnapshotStore<ActivePageFocus | null>(null)
  /** Durable `agriWorkbench` projection mirror. */
  readonly workbench: SnapshotStore<AgriWorkbenchSnapshot> = createSnapshotStore<AgriWorkbenchSnapshot>(emptyWorkbenchSnapshot())
  /** Proposal payloads indexed by `proposalId` from live and restored tool cards. */
  readonly proposalsById: SnapshotStore<Readonly<Record<string, ProductSectionPatchProposal>>> = createSnapshotStore({})
  /** Real-time-only resource invalidation counter (never bumped during history replay). */
  readonly invalidation: SnapshotStore<ResourceInvalidationSignal> = createSnapshotStore<ResourceInvalidationSignal>({
    seq: 0,
    resources: [],
  })
  /** Turn-0 candidate key explicitly dismissed by the user (blocks auto-pin-on-send for that target). */
  readonly dismissedCandidateKey: SnapshotStore<string | null> = createSnapshotStore<string | null>(null)
  private readonly handledRealtimeCalls = new Set<string>()

  constructor(
    readonly sessionId: string,
    private readonly mutations: WorkbenchBridgeMutations,
  ) {}

  /**
   * Mark or clear a dismissed turn-0 candidate key so submit-time auto-pin respects the user's dismissal.
   * @param key - Candidate focus key; null represents no selected candidate.
   */
  dismissCandidate(key: string | null): void {
    if (this.dismissedCandidateKey.getSnapshot() !== key) {
      this.dismissedCandidateKey.set(key)
    }
  }

  /**
   * Check whether a turn-0 candidate key has been explicitly dismissed in this session.
   * @param key - Candidate focus key; null represents no selected candidate.
   * @returns Whether this candidate has been dismissed.
   */
  isCandidateDismissed(key: string | null): boolean {
    return key !== null && this.dismissedCandidateKey.getSnapshot() === key
  }

  /**
   * Update the pure-client browsing focus without touching the Session log.
   * @param next - New browsing focus; null clears it.
   */
  reportFocus(next: ActivePageFocus | null): void {
    const prev = this.focus.getSnapshot()
    if (prev === next) return
    if (
      prev !== null && next !== null
      && prev.module === next.module
      && prev.subTab === next.subTab
      && prev.dirty === next.dirty
      && prev.target?.kind === next.target?.kind
      && prev.target?.id === next.target?.id
      && prev.target?.subKey === next.target?.subKey
      && prev.target?.localDigest === next.target?.localDigest
      && prev.target?.localDirty === next.target?.localDirty
      && prev.target?.unsavedBody === next.target?.unsavedBody
      && prev.target?.serverVersion?.lockVersion === next.target?.serverVersion?.lockVersion
    ) {
      return
    }
    this.focus.set(next)
  }

  /**
   * Sync durable state from the `agriWorkbench` Session projection.
   * @param snapshot - Current agricultural entity or workbench snapshot.
   */
  syncWorkbench(snapshot: AgriWorkbenchSnapshot): void {
    const current = this.workbench.getSnapshot()
    if (current.revision === snapshot.revision && current.updatedAt === snapshot.updatedAt) return
    this.workbench.set(snapshot)
  }

  /**
   * Index one proposal payload (idempotent; safe for both live and restored cards).
   * @param proposal - Product section patch proposal or status to record.
   */
  registerProposalPayload(proposal: ProductSectionPatchProposal): void {
    const current = this.proposalsById.getSnapshot()
    if (current[proposal.proposalId] !== undefined) return
    this.proposalsById.set({ ...current, [proposal.proposalId]: proposal })
  }

  /**
   * Read the effective status of one proposal (`pending` when not yet transitioned).
   * @param proposalId - Proposal identifier.
   * @returns Saved status record, or undefined when no transition has been recorded.
   */
  statusOf(proposalId: string): AgriProposalStatusRecord | undefined {
    return this.workbench.getSnapshot().proposals[proposalId]
  }

  /**
   * Pin or unbind the Session's locked task context pointer.
   * @param pinned - Locked task context; null removes the lock.
   * @returns Whether the context mutation was accepted.
   */
  async pinContext(pinned: AgriPinnedTaskContext | null): Promise<boolean> {
    const snap = this.workbench.getSnapshot()
    return this.mutations.pinContext(pinned, snap.revision)
  }

  /**
   * Update the Session's durable target service audience.
   * @param audience - Target service audience; omitted to include every audience.
   * @returns Whether the audience is already selected or the mutation was accepted.
   */
  async setAudience(audience: AgriAudience): Promise<boolean> {
    const snap = this.workbench.getSnapshot()
    if (snap.audience === audience && snap.revision > 0) return true
    return this.mutations.setAudience(audience, snap.revision)
  }

  /**
   * Persist a proposal status transition (`pending`, `staged`, `saved`, `rejected`, `stale`).
   * @param proposal - Product section patch proposal or status to record.
   * @returns Whether the status is already recorded or the mutation was accepted.
   */
  async recordProposalStatus(proposal: AgriWorkbenchProposalInput): Promise<boolean> {
    const snap = this.workbench.getSnapshot()
    const existing = snap.proposals[proposal.proposalId]
    if (
      existing !== undefined
      && existing.status === proposal.status
      && existing.savedVersionNo === proposal.savedVersionNo
      && existing.savedLockVersion === proposal.savedLockVersion
    ) {
      return true
    }
    return this.mutations.recordProposal(proposal, snap.revision)
  }

  /**
   * Mark a real-time tool call as consumed once; returns false on duplicate or replay.
   * @param callId - Real-time tool call identifier; omitted for calls without an identity.
   * @returns True for an untracked or first-seen call; false for an already handled call.
   */
  claimRealtimeCall(callId: string | undefined): boolean {
    if (callId === undefined || callId === '') return true
    if (this.handledRealtimeCalls.has(callId)) return false
    this.handledRealtimeCalls.add(callId)
    return true
  }

  /**
   * Emit a real-time-only resource invalidation signal for keepMounted business modules.
   * @param resources - Resource kinds whose cached views need refreshing.
   * @param targetId - Optional identifier narrowing the refresh target.
   */
  notifyInvalidation(resources: readonly string[], targetId?: string): void {
    if (resources.length === 0) return
    const prev = this.invalidation.getSnapshot()
    this.invalidation.set({
      seq: prev.seq + 1,
      resources,
      ...(targetId === undefined ? {} : { targetId }),
    })
  }
}

/**
 * Determine the effective display status of a proposal against the live product state.
 * Preserves terminal persisted states (`saved`, `rejected`, `stale`) and flags `pending`/`staged`
 * proposals whose server lockVersion or editability has moved on.
 * @param proposal - Product section patch proposal or status to record.
 * @param persisted - Saved proposal status, when available.
 * @param liveProduct - Current server product state, when available.
 * @returns Display status reflecting saved decisions and current server editability.
 */
export function resolveProposalEffectiveStatus(
  proposal: ProductSectionPatchProposal,
  persisted: AgriProposalStatusRecord | undefined,
  liveProduct?: { readonly status: string; readonly lockVersion: number } | null,
): AgriProposalStatus {
  const status = persisted?.status ?? 'pending'
  if (status === 'saved' || status === 'rejected' || status === 'stale') return status
  if (liveProduct !== undefined && liveProduct !== null) {
    const editable = liveProduct.status === 'draft' || liveProduct.status === 'returned'
    if (!editable || liveProduct.lockVersion !== proposal.baseLockVersion) {
      return 'stale'
    }
  }
  return status
}
