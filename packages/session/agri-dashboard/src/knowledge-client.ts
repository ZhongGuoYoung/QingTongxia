/**
 * Host-side HTTP client for knowledge base management and live pgvector retrieval
 * verification against the FastAPI agricultural service.
 *
 * @module @deepseek-ai/dsh-agri-dashboard/knowledge-client
 */
import { randomUUID } from 'node:crypto'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { z } from 'zod'
import type {
  AgriKnowledgeChunk,
  AgriKnowledgeChunksResult,
  AgriKnowledgeDocument,
  AgriKnowledgeDocumentDetail,
  AgriKnowledgeIndexCanaryResult,
  AgriKnowledgeIndexRelease,
  AgriKnowledgeIndexReleaseListResult,
  AgriKnowledgeIngestionJob,
  AgriKnowledgeListQuery,
  AgriKnowledgeListResult,
  AgriKnowledgePurgeExpiredResult,
  AgriKnowledgeRelatedContext,
  AgriKnowledgeRetrieveHit,
  AgriKnowledgeReviewLog,
  AgriKnowledgeStageLog,
  AgriKnowledgeStats,
  AgriKnowledgeTestRetrieveResult,
  AgriKnowledgeUpdateRequest,
  AgriKnowledgeUploadRequest,
} from './types.ts'

const MAX_UPLOAD_RAW_BYTES = 30 * 1024 * 1024

const envelopeSchema = <T extends z.ZodType>(data: T) => z.object({
  success: z.literal(true),
  data,
  trace_id: z.string().min(1),
  error: z.null(),
}).passthrough()

const documentSchema = z.object({
  document_id: z.string().min(1),
  document_version: z.string(),
  category: z.string(),
  title: z.string(),
  original_filename: z.string().nullable().optional(),
  mime_type: z.string().nullable().optional(),
  file_size_bytes: z.number().nullable().optional(),
  source_org: z.string().optional(),
  authority_note: z.string().nullable().optional(),
  file_hash: z.string().nullable().optional(),
  area_scope: z.array(z.string()).optional(),
  growth_scope: z.array(z.string()).optional(),
  hazard_type: z.array(z.string()).optional(),
  valid_from: z.string().nullable().optional(),
  valid_to: z.string().nullable().optional(),
  is_authoritative: z.boolean().optional(),
  is_mock: z.boolean().optional(),
  lifecycle_status: z.string(),
  review_status: z.string(),
  pipeline_status: z.string(),
  pipeline_error: z.string().nullable().optional(),
  chunk_count: z.number(),
  active_vector_count: z.number(),
  embedding_model: z.string().nullable().optional(),
  index_version: z.string().optional(),
  created_by: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
  disabled_at: z.string().nullable().optional(),
  disabled_by: z.string().nullable().optional(),
  disabled_reason: z.string().nullable().optional(),
  duplicate_of: z.string().nullable().optional(),
  source_kind: z.string().nullable().optional(),
  extract_verification_status: z.string().nullable().optional(),
  is_expired: z.boolean(),
  is_searchable: z.boolean(),
}).passthrough()

const statsSchema = z.object({
  total_documents: z.number(),
  searchable_documents: z.number(),
  pending_review_documents: z.number(),
  processing_documents: z.number(),
  disabled_documents: z.number(),
  expired_documents: z.number(),
  total_active_vectors: z.number(),
}).passthrough()

const listResultSchema = z.object({
  items: z.array(documentSchema),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  stats: statsSchema,
}).passthrough()

const stageLogSchema = z.object({
  stage: z.string(),
  status: z.string(),
  timestamp: z.string().optional(),
  duration_ms: z.number().optional(),
  warnings: z.array(z.string()).optional(),
  error: z.string().optional(),
  stats: z.record(z.string(), z.json()).optional(),
  parent_count: z.number().optional(),
  child_count: z.number().optional(),
  vector_count: z.number().optional(),
  embedding_model: z.string().optional(),
  dimension: z.number().optional(),
}).passthrough()

const jobSchema = z.object({
  job_id: z.string(),
  document_id: z.string(),
  job_type: z.string(),
  status: z.string(),
  current_stage: z.string(),
  progress_pct: z.number(),
  chunk_size: z.number(),
  chunk_overlap: z.number(),
  stage_logs: z.array(stageLogSchema),
  error_stage: z.string().nullable().optional(),
  error_message: z.string().nullable().optional(),
  triggered_by: z.string().nullable().optional(),
  started_at: z.string().nullable().optional(),
  finished_at: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
}).passthrough()

const reviewLogSchema = z.object({
  review_id: z.string(),
  document_id: z.string(),
  document_version: z.string(),
  action: z.string(),
  actor_id: z.string(),
  actor_role: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
}).passthrough()

const detailSchema = z.object({
  document: documentSchema,
  latest_job: jobSchema.nullable(),
  jobs: z.array(jobSchema),
  review_logs: z.array(reviewLogSchema),
  purge_summary: z.object({
    purged_vector_count: z.number(),
    preserved_chunk_count: z.number(),
  }).optional(),
}).passthrough()

const chunkSchema = z.object({
  id: z.string(),
  knowledge_id: z.string(),
  version: z.string(),
  document_id: z.string(),
  parent_id: z.string().nullable().optional(),
  parent_title_path: z.string().nullable().optional(),
  parent_char_count: z.number().nullable().optional(),
  chunk_index: z.number(),
  chunk_type: z.string(),
  title_path: z.string().nullable().optional(),
  content: z.string(),
  char_count: z.number(),
  token_count: z.number(),
  anchor: z.record(z.string(), z.json()),
  review_status: z.string(),
  has_vector: z.boolean(),
  valid_from: z.string().nullable().optional(),
  valid_to: z.string().nullable().optional(),
}).passthrough()

const chunksResultSchema = z.object({
  document_id: z.string(),
  level: z.enum(['child', 'parent']),
  parent_count: z.number(),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  items: z.array(chunkSchema),
}).passthrough()

const purgeExpiredSchema = z.object({
  purged_document_ids: z.array(z.string()),
  purged_vector_count: z.number(),
}).passthrough()

const retrieveEvidenceSchema = z.object({
  rank: z.number(),
  id: z.string(),
  content: z.string(),
  fields: z.record(z.string(), z.json()).optional(),
  source: z.object({
    document_id: z.string().nullable().optional(),
    document_topic: z.string().nullable().optional(),
    source_file: z.string().nullable().optional(),
    verification_status: z.enum(['verified', 'unverified']).optional(),
  }).passthrough(),
  scores: z.object({
    dense_score: z.number().nullable().optional(),
    sparse_score: z.number().nullable().optional(),
    rrf_score: z.number(),
    reranker_score: z.number(),
  }).passthrough(),
}).passthrough()

const testRetrieveSchema = z.object({
  query: z.string(),
  evidence: z.array(retrieveEvidenceSchema),
  retrieval_info: z.object({
    total_records: z.number(),
    filtered_records: z.number(),
    returned: z.number(),
    timings: z.object({
      total_ms: z.number(),
    }).passthrough(),
  }).passthrough(),
  source_verification_status: z.enum(['verified', 'unverified']),
}).passthrough()

function normalizeBaseUrl(raw: string): string {
  const parsed = new URL(raw)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`unsupported agricultural service URL protocol: ${parsed.protocol}`)
  }
  return parsed.toString().replace(/\/+$/, '')
}

function buildHeaders(contentTypeJson: boolean, authToken?: string): Record<string, string> {
  return {
    Accept: 'application/json',
    'X-Request-ID': `req-${randomUUID().replace(/-/g, '').slice(0, 16)}`,
    'X-QTX-Portal': 'agent_workbench',
    ...(contentTypeJson ? { 'Content-Type': 'application/json' } : {}),
    ...(authToken && authToken.trim().length > 0 ? { Authorization: `Bearer ${authToken.trim()}` } : {}),
  }
}

function encodeId(id: string): string {
  const trimmed = id.trim()
  if (trimmed.length === 0) throw new Error('knowledge document id must not be empty')
  return encodeURIComponent(trimmed)
}

async function requestEnvelope<T>(
  baseUrl: string,
  path: string,
  method: 'GET' | 'POST' | 'PATCH',
  timeoutMs: number,
  dataSchema: z.ZodType<T>,
  options?: {
    readonly jsonBody?: Record<string, unknown> | undefined
    readonly formData?: FormData | undefined
    readonly authToken?: string | undefined
  },
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  let response: Response
  try {
    const isJson = options?.jsonBody !== undefined
    response = await fetch(`${normalizeBaseUrl(baseUrl)}${path}`, {
      method,
      headers: buildHeaders(isJson, options?.authToken),
      ...(options?.formData !== undefined
        ? { body: options.formData }
        : options?.jsonBody !== undefined
          ? { body: JSON.stringify(options.jsonBody) }
          : {}),
      signal: controller.signal,
    })
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`Knowledge service request failed (${path}): ${detail}`)
  } finally {
    clearTimeout(timer)
  }

  let parsedBody: unknown
  try {
    parsedBody = await response.json()
  } catch {
    throw new Error(`Knowledge service returned invalid JSON (HTTP ${response.status})`)
  }

  if (!response.ok) {
    const errorRecord = typeof parsedBody === 'object' && parsedBody !== null && 'error' in parsedBody
      ? (parsedBody as { error?: { message?: unknown } }).error
      : undefined
    const detail = typeof errorRecord?.message === 'string' ? errorRecord.message : `HTTP ${response.status}`
    throw new Error(detail)
  }

  const parsed = envelopeSchema(dataSchema).safeParse(parsedBody)
  if (!parsed.success) {
    throw new Error(`Knowledge service payload validation failed (${path})`)
  }
  return parsed.data.data
}

function mapDocument(raw: z.infer<typeof documentSchema>): AgriKnowledgeDocument {
  return {
    documentId: raw.document_id,
    documentVersion: raw.document_version,
    category: raw.category,
    title: raw.title,
    originalFilename: raw.original_filename ?? null,
    mimeType: raw.mime_type ?? null,
    fileSizeBytes: raw.file_size_bytes ?? null,
    sourceOrg: raw.source_org ?? '',
    authorityNote: raw.authority_note ?? null,
    fileHash: raw.file_hash ?? null,
    areaScope: raw.area_scope ?? [],
    growthScope: raw.growth_scope ?? [],
    hazardType: raw.hazard_type ?? [],
    validFrom: raw.valid_from ?? null,
    validTo: raw.valid_to ?? null,
    isAuthoritative: raw.is_authoritative ?? false,
    isMock: raw.is_mock ?? false,
    lifecycleStatus: raw.lifecycle_status,
    reviewStatus: raw.review_status,
    pipelineStatus: raw.pipeline_status,
    pipelineError: raw.pipeline_error ?? null,
    chunkCount: raw.chunk_count,
    activeVectorCount: raw.active_vector_count,
    embeddingModel: raw.embedding_model ?? null,
    indexVersion: raw.index_version ?? 'v1',
    createdBy: raw.created_by ?? null,
    createdAt: raw.created_at ?? null,
    updatedAt: raw.updated_at ?? null,
    disabledAt: raw.disabled_at ?? null,
    disabledBy: raw.disabled_by ?? null,
    disabledReason: raw.disabled_reason ?? null,
    duplicateOf: raw.duplicate_of ?? null,
    sourceKind: raw.source_kind ?? null,
    extractVerificationStatus: raw.extract_verification_status ?? null,
    isExpired: raw.is_expired,
    isSearchable: raw.is_searchable,
  }
}

function mapStats(raw: z.infer<typeof statsSchema>): AgriKnowledgeStats {
  return {
    totalDocuments: raw.total_documents,
    searchableDocuments: raw.searchable_documents,
    pendingReviewDocuments: raw.pending_review_documents,
    processingDocuments: raw.processing_documents,
    disabledDocuments: raw.disabled_documents,
    expiredDocuments: raw.expired_documents,
    totalActiveVectors: raw.total_active_vectors,
  }
}

function mapStageLog(raw: z.infer<typeof stageLogSchema>): AgriKnowledgeStageLog {
  return {
    stage: raw.stage,
    status: raw.status,
    ...(raw.timestamp === undefined ? {} : { timestamp: raw.timestamp }),
    ...(raw.duration_ms === undefined ? {} : { durationMs: raw.duration_ms }),
    ...(raw.warnings === undefined ? {} : { warnings: raw.warnings }),
    ...(raw.error === undefined ? {} : { error: raw.error }),
    ...(raw.stats === undefined ? {} : { stats: raw.stats }),
    ...(raw.parent_count === undefined ? {} : { parentCount: raw.parent_count }),
    ...(raw.child_count === undefined ? {} : { childCount: raw.child_count }),
    ...(raw.vector_count === undefined ? {} : { vectorCount: raw.vector_count }),
    ...(raw.embedding_model === undefined ? {} : { embeddingModel: raw.embedding_model }),
    ...(raw.dimension === undefined ? {} : { dimension: raw.dimension }),
  }
}

function mapJob(raw: z.infer<typeof jobSchema>): AgriKnowledgeIngestionJob {
  return {
    jobId: raw.job_id,
    documentId: raw.document_id,
    jobType: raw.job_type,
    status: raw.status,
    currentStage: raw.current_stage,
    progressPct: raw.progress_pct,
    chunkSize: raw.chunk_size,
    chunkOverlap: raw.chunk_overlap,
    stageLogs: raw.stage_logs.map(mapStageLog),
    errorStage: raw.error_stage ?? null,
    errorMessage: raw.error_message ?? null,
    triggeredBy: raw.triggered_by ?? null,
    startedAt: raw.started_at ?? null,
    finishedAt: raw.finished_at ?? null,
    createdAt: raw.created_at ?? null,
  }
}

function mapReviewLog(raw: z.infer<typeof reviewLogSchema>): AgriKnowledgeReviewLog {
  return {
    reviewId: raw.review_id,
    documentId: raw.document_id,
    documentVersion: raw.document_version,
    action: raw.action,
    actorId: raw.actor_id,
    actorRole: raw.actor_role ?? null,
    comment: raw.comment ?? null,
    createdAt: raw.created_at ?? null,
  }
}

function mapDetail(raw: z.infer<typeof detailSchema>): AgriKnowledgeDocumentDetail {
  return {
    document: mapDocument(raw.document),
    latestJob: raw.latest_job === null ? null : mapJob(raw.latest_job),
    jobs: raw.jobs.map(mapJob),
    reviewLogs: raw.review_logs.map(mapReviewLog),
    ...(raw.purge_summary === undefined
      ? {}
      : {
          purgeSummary: {
            purgedVectorCount: raw.purge_summary.purged_vector_count,
            preservedChunkCount: raw.purge_summary.preserved_chunk_count,
          },
        }),
  }
}

function mapChunk(raw: z.infer<typeof chunkSchema>): AgriKnowledgeChunk {
  return {
    id: raw.id,
    knowledgeId: raw.knowledge_id,
    version: raw.version,
    documentId: raw.document_id,
    parentId: raw.parent_id ?? null,
    parentTitlePath: raw.parent_title_path ?? null,
    parentCharCount: raw.parent_char_count ?? null,
    chunkIndex: raw.chunk_index,
    chunkType: raw.chunk_type,
    titlePath: raw.title_path ?? null,
    content: raw.content,
    charCount: raw.char_count,
    tokenCount: raw.token_count,
    anchor: raw.anchor,
    reviewStatus: raw.review_status,
    hasVector: raw.has_vector,
    validFrom: raw.valid_from ?? null,
    validTo: raw.valid_to ?? null,
  }
}

function readStringField(fields: Readonly<Record<string, JsonValue>> | undefined, key: string): string | null {
  const value = fields?.[key]
  return typeof value === 'string' && value.length > 0 ? value : null
}

function readAnchorField(fields: Readonly<Record<string, JsonValue>> | undefined): Readonly<Record<string, JsonValue>> {
  const value = fields?.anchor
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value
  }
  return {}
}

function readRelatedContextField(fields: Readonly<Record<string, JsonValue>> | undefined): AgriKnowledgeRelatedContext[] {
  const raw = fields?.related_context
  if (!Array.isArray(raw)) return []
  const items: AgriKnowledgeRelatedContext[] = []
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue
    const relation = typeof entry.relation === 'string' ? entry.relation : ''
    const parentId = typeof entry.parent_id === 'string' ? entry.parent_id : ''
    const content = typeof entry.content === 'string' ? entry.content : ''
    if (parentId.length === 0 || content.length === 0) continue
    const anchor = typeof entry.anchor === 'object' && entry.anchor !== null && !Array.isArray(entry.anchor)
      ? entry.anchor
      : {}
    items.push({ relation, parentId, content, anchor })
  }
  return items
}

/**
 * List knowledge documents with filters, pagination, and aggregate summary counts.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Optional filters and pagination parameters.
 * @param authToken - Optional Bearer access token.
 * @returns Paginated documents and dashboard summary metrics.
 */
export async function listAgriKnowledgeDocuments(
  baseUrl: string,
  timeoutMs: number,
  query?: AgriKnowledgeListQuery,
  authToken?: string,
): Promise<AgriKnowledgeListResult> {
  const params = new URLSearchParams()
  if (query?.category) params.set('category', query.category)
  if (query?.lifecycleStatus) params.set('lifecycle_status', query.lifecycleStatus)
  if (query?.reviewStatus) params.set('review_status', query.reviewStatus)
  if (query?.pipelineStatus) params.set('pipeline_status', query.pipelineStatus)
  if (query?.expiredOnly) params.set('expired_only', 'true')
  if (query?.includeMock) params.set('include_mock', 'true')
  if (query?.search && query.search.trim().length > 0) params.set('search', query.search.trim())
  if (query?.page !== undefined) params.set('page', String(query.page))
  if (query?.pageSize !== undefined) params.set('page_size', String(query.pageSize))
  const suffix = params.toString()
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents${suffix.length > 0 ? `?${suffix}` : ''}`,
    'GET',
    timeoutMs,
    listResultSchema,
    { authToken },
  )
  return {
    items: raw.items.map(mapDocument),
    total: raw.total,
    page: raw.page,
    pageSize: raw.page_size,
    stats: mapStats(raw.stats),
  }
}

/**
 * Upload a knowledge document (Word, PDF, Markdown, or TXT) and start the observable ingestion pipeline.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param request - File content (base64) and metadata fields.
 * @param authToken - Optional Bearer access token.
 * @returns Created document detail with initial pipeline job metadata.
 */
export async function uploadAgriKnowledgeDocument(
  baseUrl: string,
  timeoutMs: number,
  request: AgriKnowledgeUploadRequest,
  authToken?: string,
): Promise<AgriKnowledgeDocumentDetail> {
  const bytes = Buffer.from(request.contentBase64, 'base64')
  if (bytes.byteLength === 0) {
    throw new Error('Uploaded file is empty')
  }
  if (bytes.byteLength > MAX_UPLOAD_RAW_BYTES) {
    throw new Error('Uploaded file exceeds 30 MB limit')
  }
  const form = new FormData()
  const blob = new Blob([bytes], { type: request.mimeType || 'application/octet-stream' })
  form.append('file', blob, request.filename)
  if (request.title) form.append('title', request.title)
  if (request.category) form.append('category', request.category)
  if (request.sourceOrg) form.append('source_org', request.sourceOrg)
  if (request.authorityNote) form.append('authority_note', request.authorityNote)
  if (request.validFrom) form.append('valid_from', request.validFrom)
  if (request.validTo) form.append('valid_to', request.validTo)
  if (request.areaScope && request.areaScope.length > 0) form.append('area_scope', JSON.stringify(request.areaScope))
  if (request.growthScope && request.growthScope.length > 0) form.append('growth_scope', JSON.stringify(request.growthScope))
  if (request.hazardType && request.hazardType.length > 0) form.append('hazard_type', JSON.stringify(request.hazardType))
  if (request.isAuthoritative !== undefined) form.append('is_authoritative', String(request.isAuthoritative))
  if (request.chunkSize !== undefined) form.append('chunk_size', String(request.chunkSize))
  if (request.chunkOverlap !== undefined) form.append('chunk_overlap', String(request.chunkOverlap))

  const raw = await requestEnvelope(
    baseUrl,
    '/api/v1/knowledge/documents',
    'POST',
    Math.max(timeoutMs, 60_000),
    detailSchema,
    { formData: form, authToken },
  )
  return mapDetail(raw)
}

/**
 * Fetch detailed metadata, observable pipeline jobs, and review history for one document.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Detailed document payload.
 */
export async function getAgriKnowledgeDocumentDetail(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  authToken?: string,
): Promise<AgriKnowledgeDocumentDetail> {
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents/${encodeId(documentId)}`,
    'GET',
    timeoutMs,
    detailSchema,
    { authToken },
  )
  return mapDetail(raw)
}

/**
 * List parent or child chunks generated for one knowledge document.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param level - Chunk level (`child` or `parent`).
 * @param page - 1-based page number.
 * @param pageSize - Page size ceiling.
 * @param authToken - Optional Bearer access token.
 * @returns Paginated chunk list with anchors and vector flags.
 */
export async function listAgriKnowledgeChunks(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  level: 'child' | 'parent' = 'child',
  page = 1,
  pageSize = 50,
  authToken?: string,
): Promise<AgriKnowledgeChunksResult> {
  const params = new URLSearchParams({
    level,
    page: String(page),
    page_size: String(pageSize),
  })
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents/${encodeId(documentId)}/chunks?${params.toString()}`,
    'GET',
    timeoutMs,
    chunksResultSchema,
    { authToken },
  )
  return {
    documentId: raw.document_id,
    level: raw.level,
    parentCount: raw.parent_count,
    total: raw.total,
    page: raw.page,
    pageSize: raw.page_size,
    items: raw.items.map(mapChunk),
  }
}

/**
 * Update metadata or validity window for a knowledge document.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param patch - Fields to modify.
 * @param authToken - Optional Bearer access token.
 * @returns Updated document detail.
 */
export async function updateAgriKnowledgeDocument(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  patch: AgriKnowledgeUpdateRequest,
  authToken?: string,
): Promise<AgriKnowledgeDocumentDetail> {
  const body: Record<string, unknown> = {}
  if (patch.title !== undefined) body.title = patch.title
  if (patch.category !== undefined) body.category = patch.category
  if (patch.sourceOrg !== undefined) body.source_org = patch.sourceOrg
  if (patch.authorityNote !== undefined) body.authority_note = patch.authorityNote
  if (patch.validFrom !== undefined) body.valid_from = patch.validFrom
  if (patch.validTo !== undefined) body.valid_to = patch.validTo
  if (patch.clearValidFrom !== undefined) body.clear_valid_from = patch.clearValidFrom
  if (patch.clearValidTo !== undefined) body.clear_valid_to = patch.clearValidTo
  if (patch.areaScope !== undefined) body.area_scope = [...patch.areaScope]
  if (patch.growthScope !== undefined) body.growth_scope = [...patch.growthScope]
  if (patch.hazardType !== undefined) body.hazard_type = [...patch.hazardType]
  if (patch.isAuthoritative !== undefined) body.is_authoritative = patch.isAuthoritative

  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents/${encodeId(documentId)}`,
    'PATCH',
    timeoutMs,
    detailSchema,
    { jsonBody: body, authToken },
  )
  return mapDetail(raw)
}

/**
 * Approve or reject a knowledge document so it enters or stays out of live retrieval.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param action - Review decision (`approve` or `reject`).
 * @param comment - Optional reviewer remark.
 * @param authToken - Optional Bearer access token.
 * @returns Updated document detail with new review log entry.
 */
export async function reviewAgriKnowledgeDocument(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  action: 'approve' | 'reject',
  comment?: string,
  authToken?: string,
): Promise<AgriKnowledgeDocumentDetail> {
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents/${encodeId(documentId)}/review`,
    'POST',
    timeoutMs,
    detailSchema,
    {
      jsonBody: {
        action,
        ...(comment && comment.trim().length > 0 ? { comment: comment.trim() } : {}),
      },
      authToken,
    },
  )
  return mapDetail(raw)
}

/**
 * Soft-disable or soft-delete a document and atomically purge its pgvector embeddings.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param mode - Target lifecycle mode (`disabled` or `deleted`).
 * @param reason - Optional reason recorded in the review audit log.
 * @param authToken - Optional Bearer access token.
 * @returns Updated document detail including purged vector counts.
 */
export async function disableAgriKnowledgeDocument(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  mode: 'disabled' | 'deleted' = 'disabled',
  reason?: string,
  authToken?: string,
): Promise<AgriKnowledgeDocumentDetail> {
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents/${encodeId(documentId)}/disable`,
    'POST',
    timeoutMs,
    detailSchema,
    {
      jsonBody: {
        mode,
        ...(reason && reason.trim().length > 0 ? { reason: reason.trim() } : {}),
      },
      authToken,
    },
  )
  return mapDetail(raw)
}

/**
 * Trigger pipeline reprocessing (retry, rechunk, or restore a disabled document to pending review).
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param documentId - Knowledge document identifier.
 * @param chunkSize - Target child chunk length in characters.
 * @param chunkOverlap - Overlap length between adjacent child chunks.
 * @param authToken - Optional Bearer access token.
 * @returns Updated document detail with the new queued job.
 */
export async function reprocessAgriKnowledgeDocument(
  baseUrl: string,
  timeoutMs: number,
  documentId: string,
  chunkSize = 500,
  chunkOverlap = 80,
  authToken?: string,
): Promise<AgriKnowledgeDocumentDetail> {
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/documents/${encodeId(documentId)}/reprocess`,
    'POST',
    timeoutMs,
    detailSchema,
    {
      jsonBody: { chunk_size: chunkSize, chunk_overlap: chunkOverlap, run_sync: false },
      authToken,
    },
  )
  return mapDetail(raw)
}

/**
 * Purge active pgvector rows for all expired knowledge documents.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns Purged document identifiers and deleted vector count.
 */
export async function purgeExpiredAgriKnowledgeVectors(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriKnowledgePurgeExpiredResult> {
  const raw = await requestEnvelope(
    baseUrl,
    '/api/v1/knowledge/maintenance/purge-expired',
    'POST',
    timeoutMs,
    purgeExpiredSchema,
    { authToken },
  )
  return {
    purgedDocumentIds: raw.purged_document_ids,
    purgedVectorCount: raw.purged_vector_count,
  }
}

/**
 * Execute a live pgvector + BM25 + reranker retrieval query for administrator verification.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param query - Natural-language search query.
 * @param topK - Number of hits to return (1–10).
 * @param filters - Optional metadata scope filters.
 * @param indexVersion - Optional target index version identifier for canary evaluation.
 * @param authToken - Optional Bearer access token.
 * @returns Ranked child hits enriched with parent section context and score breakdown.
 */
export async function testAgriKnowledgeRetrieve(
  baseUrl: string,
  timeoutMs: number,
  query: string,
  topK = 5,
  filters?: {
    readonly stages?: readonly string[]
    readonly disasterTypes?: readonly string[]
    readonly regions?: readonly string[]
  },
  indexVersion?: string,
  authToken?: string,
): Promise<AgriKnowledgeTestRetrieveResult> {
  const raw = await requestEnvelope(
    baseUrl,
    '/api/v1/knowledge/test-retrieve',
    'POST',
    timeoutMs,
    testRetrieveSchema,
    {
      jsonBody: {
        query,
        top_k: topK,
        filters: {
          ...(filters?.regions && filters.regions.length > 0 ? { regions: [...filters.regions] } : {}),
          ...(filters?.stages && filters.stages.length > 0 ? { stages: [...filters.stages] } : {}),
          ...(filters?.disasterTypes && filters.disasterTypes.length > 0 ? { disaster_types: [...filters.disasterTypes] } : {}),
        },
        ...(indexVersion && indexVersion.trim().length > 0 ? { index_version: indexVersion.trim() } : {}),
      },
      authToken,
    },
  )
  const evidence: AgriKnowledgeRetrieveHit[] = raw.evidence.map(item => ({
    rank: item.rank,
    id: item.id,
    content: item.content,
    documentId: item.source.document_id ?? null,
    documentTitle: readStringField(item.fields, 'document_title'),
    sourceFile: item.source.source_file ?? null,
    category: readStringField(item.fields, 'category') ?? item.source.document_topic ?? null,
    sourceOrg: readStringField(item.fields, 'source_org'),
    titlePath: readStringField(item.fields, 'title_path'),
    chunkType: readStringField(item.fields, 'chunk_type'),
    anchor: readAnchorField(item.fields),
    parentId: readStringField(item.fields, 'parent_id'),
    parentContent: readStringField(item.fields, 'parent_content'),
    relatedContext: readRelatedContextField(item.fields),
    sourceKind: readStringField(item.fields, 'source_kind'),
    extractVerificationStatus: readStringField(item.fields, 'extract_verification_status'),
    verificationStatus: item.source.verification_status ?? 'verified',
    denseScore: item.scores.dense_score ?? null,
    sparseScore: item.scores.sparse_score ?? null,
    rrfScore: item.scores.rrf_score,
    rerankerScore: item.scores.reranker_score,
  }))
  return {
    query: raw.query,
    evidence,
    totalRecords: raw.retrieval_info.total_records,
    filteredRecords: raw.retrieval_info.filtered_records,
    returned: raw.retrieval_info.returned,
    totalMs: raw.retrieval_info.timings.total_ms,
    sourceVerificationStatus: raw.source_verification_status,
  }
}

const indexReleaseSchema = z.object({
  index_version: z.string(),
  embedding_model: z.string(),
  embedding_profile: z.string(),
  dimension: z.number(),
  status: z.string(),
  is_active: z.boolean(),
  parent_index_version: z.string().nullable().optional(),
  vector_count: z.number(),
  document_count: z.number(),
  eval_metrics: z.record(z.string(), z.json()).optional(),
  notes: z.string().nullable().optional(),
  created_by: z.string().nullable().optional(),
  activated_by: z.string().nullable().optional(),
  activated_at: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
}).passthrough()

const indexReleaseListSchema = z.object({
  active_index_version: z.string(),
  releases: z.array(indexReleaseSchema),
  worker_quota: z.record(z.string(), z.json()).nullable().optional(),
}).passthrough()

const indexRebuildSchema = z.object({
  release: indexReleaseSchema,
}).passthrough()

const indexCanarySchema = z.object({
  release: z.record(z.string(), z.json()).optional(),
  metrics: z.record(z.string(), z.json()),
  comparisons: z.array(z.record(z.string(), z.json())).optional(),
}).passthrough()

const indexSwitchSchema = z.object({
  active_release: indexReleaseSchema,
}).passthrough()

function mapIndexRelease(raw: z.infer<typeof indexReleaseSchema>): AgriKnowledgeIndexRelease {
  return {
    indexVersion: raw.index_version,
    embeddingModel: raw.embedding_model,
    embeddingProfile: raw.embedding_profile,
    dimension: raw.dimension,
    status: raw.status,
    isActive: raw.is_active,
    parentIndexVersion: raw.parent_index_version ?? null,
    vectorCount: raw.vector_count,
    documentCount: raw.document_count,
    evalMetrics: raw.eval_metrics ?? {},
    notes: raw.notes ?? null,
    createdBy: raw.created_by ?? null,
    activatedBy: raw.activated_by ?? null,
    activatedAt: raw.activated_at ?? null,
    createdAt: raw.created_at ?? null,
  }
}

/**
 * List pgvector index releases, the active version, and embedding worker quota metrics.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param authToken - Optional Bearer access token.
 * @returns Active version, release history, and quota stats.
 */
export async function listAgriKnowledgeIndexReleases(
  baseUrl: string,
  timeoutMs: number,
  authToken?: string,
): Promise<AgriKnowledgeIndexReleaseListResult> {
  const raw = await requestEnvelope(
    baseUrl,
    '/api/v1/knowledge/index-releases',
    'GET',
    timeoutMs,
    indexReleaseListSchema,
    { authToken },
  )
  return {
    activeIndexVersion: raw.active_index_version,
    releases: raw.releases.map(mapIndexRelease),
    workerQuota: raw.worker_quota ?? null,
  }
}

/**
 * Rebuild a new independent pgvector index version without switching the active version.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param targetVersion - Target version identifier (e.g. `v2`).
 * @param notes - Optional release notes.
 * @param authToken - Optional Bearer access token.
 * @returns Newly created index release record.
 */
export async function rebuildAgriKnowledgeIndexRelease(
  baseUrl: string,
  timeoutMs: number,
  targetVersion: string,
  notes?: string,
  authToken?: string,
): Promise<AgriKnowledgeIndexRelease> {
  const raw = await requestEnvelope(
    baseUrl,
    '/api/v1/knowledge/index-releases/rebuild',
    'POST',
    Math.max(timeoutMs, 60_000),
    indexRebuildSchema,
    {
      jsonBody: {
        target_version: targetVersion.trim(),
        ...(notes && notes.trim().length > 0 ? { notes: notes.trim() } : {}),
      },
      authToken,
    },
  )
  return mapIndexRelease(raw.release)
}

/**
 * Run canary evaluation comparing a candidate index version against the active baseline.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param indexVersion - Candidate index version identifier.
 * @param queries - Evaluation queries (1–50).
 * @param topK - Number of hits per query (1–10).
 * @param authToken - Optional Bearer access token.
 * @returns Evaluation metrics and raw comparison breakdown.
 */
export async function canaryEvalAgriKnowledgeIndexRelease(
  baseUrl: string,
  timeoutMs: number,
  indexVersion: string,
  queries: readonly string[],
  topK = 5,
  authToken?: string,
): Promise<AgriKnowledgeIndexCanaryResult> {
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/index-releases/${encodeId(indexVersion)}/canary-eval`,
    'POST',
    Math.max(timeoutMs, 60_000),
    indexCanarySchema,
    {
      jsonBody: { queries: [...queries], top_k: topK },
      authToken,
    },
  )
  const baselineVersion = typeof raw.metrics.baseline_version === 'string'
    ? raw.metrics.baseline_version
    : ''
  const releaseVersion = typeof raw.release?.index_version === 'string'
    ? raw.release.index_version
    : indexVersion
  return {
    indexVersion: releaseVersion,
    baselineVersion,
    metrics: raw.metrics,
    raw: {
      metrics: raw.metrics,
      ...(raw.release === undefined ? {} : { release: raw.release }),
      ...(raw.comparisons === undefined ? {} : { comparisons: raw.comparisons }),
    },
  }
}

/**
 * Activate a candidate index release as the live retrieval version.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param indexVersion - Target index version identifier.
 * @param authToken - Optional Bearer access token.
 * @returns Newly activated index release record.
 */
export async function activateAgriKnowledgeIndexRelease(
  baseUrl: string,
  timeoutMs: number,
  indexVersion: string,
  authToken?: string,
): Promise<AgriKnowledgeIndexRelease> {
  const raw = await requestEnvelope(
    baseUrl,
    `/api/v1/knowledge/index-releases/${encodeId(indexVersion)}/activate`,
    'POST',
    timeoutMs,
    indexSwitchSchema,
    { authToken },
  )
  return mapIndexRelease(raw.active_release)
}

/**
 * Roll back the active knowledge index version to its parent or a specified release.
 * @param baseUrl - FastAPI service base URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param targetVersion - Optional explicit rollback target version.
 * @param authToken - Optional Bearer access token.
 * @returns Reactivated historical index release record.
 */
export async function rollbackAgriKnowledgeIndexRelease(
  baseUrl: string,
  timeoutMs: number,
  targetVersion?: string,
  authToken?: string,
): Promise<AgriKnowledgeIndexRelease> {
  const raw = await requestEnvelope(
    baseUrl,
    '/api/v1/knowledge/index-releases/rollback',
    'POST',
    timeoutMs,
    indexSwitchSchema,
    {
      jsonBody: targetVersion && targetVersion.trim().length > 0
        ? { target_version: targetVersion.trim() }
        : {},
      authToken,
    },
  )
  return mapIndexRelease(raw.active_release)
}
