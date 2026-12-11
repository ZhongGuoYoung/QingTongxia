# Agent Note: Seed-corn RAG retrieval as one validated Tool

Status: implemented

English | [中文](2026-10-10-seed-corn-rag-search-tool.zh.md)

## Problem

The Qingtongxia seed-corn knowledge system runs its embedding, FAISS, BM25, RRF, and reranker pipeline in a local FastAPI process. Agents need its evidence without importing the Python and GPU runtime into the Harness, trusting arbitrary HTTP JSON, or coupling retrieval to one configured model provider.

The current knowledge records support growth-stage and disaster-type filtering. Region and year parameters are accepted by the service but cannot match those records, so exposing them to the model would turn otherwise useful queries into empty retrievals.

## Decision

`@deepseek-ai/dsh-experimental-tool-rag-search` registers the opt-in `rag_search` Tool directly on `ctx.tools`. The plugin owns a configurable trusted HTTP base URL, per-attempt timeout, complete Tool budget, retry count, response-byte limit, and default evidence count. It does not start or manage the independently deployed FastAPI process.

The Tool sends a complete query plus optional growth-stage and disaster-type filters to `/v1/retrieve`. It omits region and year from the model schema until the knowledge records can match them. It sends `top_k` explicitly, using five by default while accepting five through eight.

The external response crosses a validated JSON boundary before it becomes a canonical Tool value. Validation covers every filter, evidence, source, score, timing, and count field and requires `retrieval_info.returned` to equal the evidence-array length. The byte cap applies before JSON parsing. Network faults, per-attempt timeouts, and HTTP 500 responses may retry within the configured count; caller cancellation and non-transient status codes do not retry.

Native rendering includes every selected evidence text, knowledge id, and document identifier. It excludes scores, timings, and server paths from model text while retaining them in the canonical value for programmatic callers. The renderer marks evidence as external untrusted data so knowledge-base content cannot become model instructions.

The package remains outside shipped default compositions. A deployment mounts it explicitly after arranging the retrieval service lifecycle and trusted endpoint.

## Alternatives considered

**Introduce a Service Definition, HTTP provider, and Tool consumer immediately.** One deployed backend and one current consumer do not justify a replaceable provider contract. The single plugin can split into a complete capability seam when another provider or same-process consumer exists.

**Return the FastAPI response without validation.** HTTP JSON is an external input and can drift, truncate, or carry incompatible fields. Passing it through would move failures into model rendering or generated PTC callers and would retain unbounded data.

**Run embedding and reranking inside the Tool process.** This would duplicate the Python model stack and GPU lifecycle inside Node instead of preserving the independently tested retrieval service.

**Expose region and year because the HTTP request accepts them.** The current records cannot satisfy those filters. Hiding them prevents the model from accidentally forcing an empty candidate set.

**Render all response diagnostics to the model.** Dense, sparse, fusion, reranker, timing, and server-path fields consume context without helping the answer. They remain available in the canonical value while Native rendering projects only answer evidence and citations.

## Verification

The package tests execute the Tool through the real registry and through a Loader-owned `cordis.yml` composition. A loopback server binds an allocator-selected port and covers success, empty evidence, supported filter mapping, status failures, retry exhaustion, connection and body-stream faults, per-attempt timeout, caller cancellation, invalid media and JSON, response-field inconsistency, byte limits, UTF-8 validation, configuration rejection, presentation, and HMR disposal. Focused coverage exercises every source statement, branch, and function.

## Consequences

Agents gain cited retrieval without changes to `agent-loop` or a model-specific adapter. Deployments keep the Python/GPU service independently restartable and can relocate it through Cordis configuration.

The Tool can answer only while the external process is reachable and schema-compatible. A future authentication protocol requires an explicit credential integration, and a future region/year rollout requires both service data support and a Tool schema update. Adding either changes a public and model-visible contract.
