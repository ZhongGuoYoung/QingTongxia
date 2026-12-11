---
description: "The experimental rag_search tool for querying the local seed-corn RAG service, validating its HTTP response, and returning cited evidence to the model."
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-rag-search

English | [中文](README.zh.md)

## Summary

Use this package to let a model retrieve cited seed-corn production and weather evidence from the local FastAPI RAG service. The tool accepts a complete question plus supported growth-stage and disaster filters, validates the external JSON response, and returns all selected evidence. Native model output excludes ranking diagnostics and server paths. The service remains a separately launched process.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Start the retrieval service first, then mount the plugin in a composition that provides `ctx.tools`:

```yaml
- id: tool-rag-search
  name: '@deepseek-ai/dsh-experimental-tool-rag-search'
  config:
    baseUrl: http://127.0.0.1:8000
```

Choose this package for the Qingtongxia seed-corn knowledge service described by its `/v1/retrieve` endpoint. Use another retrieval integration when the service has different request or response fields.

| Field | Default | Meaning |
|---|---:|---|
| `baseUrl` | `http://127.0.0.1:8000` | Trusted FastAPI service base URL; credentials in the URL are rejected |
| `defaultTopK` | `5` | Evidence count when the model omits `top_k`; accepts 5 through 8 |
| `requestTimeoutMs` | `30000` | Deadline for one HTTP attempt |
| `timeoutMs` | `65000` | Cooperative budget declared for the complete Tool call; must exceed `requestTimeoutMs` |
| `retryCount` | `1` | Retries after a network fault, per-attempt timeout, or HTTP 500; accepts 0 through 3 |
| `maxResponseBytes` | `2000000` | Maximum response body size before JSON parsing |

The [configuration schema](src/index.ts) defines every accepted field.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The plugin registers `rag_search` directly on `ctx.tools`. Each call normalizes the query and supported filters, sends a byte-bounded request to `{baseUrl}/v1/retrieve`, and validates every response field before returning the canonical JSON value. The HTTP client retries only network faults, per-attempt timeouts, and HTTP 500 responses; caller cancellation ends the call without retry.

The canonical value retains filters, stage scores, timing diagnostics, source metadata, and every selected evidence item for PTC callers. Native rendering emits evidence text, available parent context, knowledge ids, and document identifiers while excluding scores, timings, and server paths. It marks the retrieved text as external untrusted data so the model does not treat knowledge-base content as instructions.

The package has no invariant companion because it owns one Tool registration and no independently observed relationship can diverge.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Tool authoring reference](../../../docs/cookbook/adding-a-tool.md) — Tool execution, cancellation, output, and presentation rules.
- [Tools subsystem](../../../docs/subsystems/tools.md) — registry and execution pipeline.
- [Tool definition](src/index.ts) — exact `rag_search` schema.

-----

<a id="model-experience"></a>
## Model Experience

### rag_search

#### What the model sees

The model sees a required complete `query`, optional `stages` and `disaster_types`, and an optional `top_k` of 5 through 8. Regions and years stay hidden because the current knowledge records cannot match those filters. A successful Native result contains every selected evidence text, knowledge id, and document identifier. A nonblank string in `fields.parent_content` follows its evidence text under `父块上下文：`; missing, null, blank, or non-string values add no parent context. An empty result explicitly says that the knowledge base has insufficient evidence.

#### Token effect

The fixed tool schema adds request-prefix cost. Each call appends up to eight evidence entries including available parent context; the configured response-byte cap bounds the complete accepted result, while response diagnostics remain outside Native model text.

#### KV Cache effect

The request prefix remains stable while the package version, Tool schema, and `defaultTopK` stay unchanged. Tool results append after the reusable request prefix.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Independent service lifecycle** — the package does not start, stop, or health-check the FastAPI process; unavailable and unready services produce ordinary Tool errors.
- **No authentication fields** — the current local service exposes no authentication protocol, and `baseUrl` rejects embedded credentials.
- **Current metadata filters** — the Tool omits region and year parameters until the knowledge records can match them.
- **Generic Web card** — the Web Client uses its generic Tool row because this package has no specialized Client presenter.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
