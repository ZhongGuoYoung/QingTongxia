---
description: "Durable agricultural-weather dashboard state shared by map gestures, toolbar controls, model tools, undo, and named Session views."
kind: "package-reference"
---

# @deepseek-ai/dsh-agri-dashboard

English | [中文](README.zh.md)

## Summary

Use `dsh-agri-dashboard` when map clicks and conversational commands must change the same agricultural-weather query. Each accepted mutation records the optional selected plot, explicit stations, metrics, data kind, concrete times, sensor depth, layout, refresh mode, and controlled presentation data in the Session log. Compare-and-set revisions prevent late browser requests from overwriting newer model changes. Users can undo mixed interaction changes and reopen named views after reopening the same Session.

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

The shipped base bundle mounts this service before agent presets and Web clients use it. A custom composition must also provide `agents` and `sessionProjections`.

### When to choose it

Choose this package when browser gestures and model tools need one replayable dashboard state with general undo. Use a component-local store only for transient display details that do not need to survive reload, inform the model, or participate in undo.

### Minimal configuration

```yaml
- id: agri-dashboard
  name: '@deepseek-ai/dsh-agri-dashboard'
  config:
    maxUndoDepth: 20
```

| Field | Default | Meaning |
|---|---|---|
| `maxUndoDepth` | `20` | Maximum number of prior dashboard views written into each future change. |

The generated [configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-agri-dashboard) is the exhaustive source for accepted fields.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

Every mutation appends an `agri-dashboard/change` event containing the complete post-change snapshot and its bounded undo stack. The `agriDashboard` projection validates revision order and timestamps, publishes the current JSON value to clients, and retains the first replay failure instead of continuing from untrusted state. Remote browser methods use the calling live Agent and an expected revision; model tools call the same service in process. A saved view belongs to its Session and includes query conditions, presentation actions, referenced data, and refresh mode.

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Projection, compare-and-set service, mutation validation, and generated Remote methods |
| [`src/types.ts`](src/types.ts) | Client-safe query, presentation, projection, and request types |
| [`src/domain.ts`](src/domain.ts) | Durable Session event declaration |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Session package map](../README.md) — adjacent Session projection and persistence packages.
- [Session projection registry](../session-projection/README.md) — replay and client snapshot mechanics.
- [Session subsystem](../../../docs/subsystems/session.md) — the append-only log that owns dashboard changes.
- [Agricultural service tools](../../experimental/tool-agri-service/README.md) — model queries that populate the shared state.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through the agricultural tool package that reads and changes this service's durable state.

#### KV Cache effect

None directly; this package does not assemble provider requests.

<a id="known-limitations-and-deferred-work"></a>
## Known Limitations and Deferred Work

These limits define the current persistence and integration scope.

- **Saved views are Session-local** — reopening the same Session restores them; a user-wide library shared by new Sessions needs a separately authorized storage capability.
- **The state stores controlled datasets with the presentation** — large forecast grids should remain in a business data service and use durable references instead of embedding full grids.
- **Undo depth applies to future changes** — changing `maxUndoDepth` does not rewrite older Session events.
- **Data adapters remain separate** — the service records selected data kind and concrete times but does not interpret Tianqing UTC timestamps or forecast-product semantics.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
