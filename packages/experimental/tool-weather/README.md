---
description: "The experimental weather_query tool for Qingtongxia station summaries, charts, and abnormal-station tables."
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-weather

English | [中文](README.zh.md)

## Summary

This package lets the model query the Qingtongxia demo weather stations by latest reading, 24-hour series, multi-station comparison, or abnormal status. Results include concise model text plus UI actions and datasets for the agri-scene browser workspace.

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

Mount the plugin in a preset that already provides `ctx.tools` and `ctx.sessionProjections`:

```yaml
- id: tool-weather
  name: '@deepseek-ai/dsh-experimental-tool-weather'
```

The plugin registers one model-facing tool, `weather_query`. The standard preset mounts it beside `@deepseek-ai/dsh-experimental-tool-scene` so weather results can also focus and highlight stations in the scene workspace.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The tool reads snapshots from `@deepseek-ai/dsh-experimental-weather-data`. `latest` and `timeseries` render the station catalog before focusing the requested station, so the map has the geometry needed for the emitted `scene.fly_to` and `scene.highlight` actions. `latest` returns all current metrics by default and limits its text and metric cards to `metrics` when the model requests a subset. `timeseries` reports the observation window, statistics, process-risk evidence, simulated source, and rule version. `abnormal` reports current evidence for the optional `stationId` or the complete network. Offline stations still focus on the map but do not emit chart renders or current-reading datasets.

The tool also registers a host-only `weatherQueryContext` session projection. It tracks the latest successful single-station `weather_query` call so a follow-up `timeseries` call can omit `stationId` while still resolving to the same station. The projection is derived from committed `tool/call` and `tool/result` events; it does not infer a station from multi-station comparisons.

Tool results use a `ui_actions` envelope in `presentationMeta`. The Web agri-scene package owns action execution, chart rendering, and table rendering.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [weather-data](../weather-data/README.md) — shared mock weather snapshots.
- [tool-scene](../tool-scene/README.md) — the companion scene_control tool.
- [Generated tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-experimental-tool-weather) — the weather_query schema.

-----

<a id="model-experience"></a>
## Model Experience

### weather_query

#### What the model sees

The model sees the `weather_query` schema with `query` values `latest`, `timeseries`, `compare`, and `abnormal`, plus optional station ids, metrics, and annotation text. `abnormal` accepts `stationId` to keep evidence scoped to one report target. Rendered latest and series results identify their observation time or window, simulated source, and rule version; risk results include the observed value, unit, comparison, threshold, and event time. A single-metric latest-reading request should pass only that metric in `metrics`.

#### Token effect

The fixed tool schema adds request-prefix cost. Tool calls return compact text to the model; full series, catalogs, and table rows travel in `datasets` for the UI.

#### KV Cache effect

Prefix-stable while the package version and schema remain unchanged. Tool results append after the reusable request prefix.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Demo data only** — all readings come from the shared mock dataset.
- **UI-specific actions** — the emitted `ui_actions` are useful only with a client that implements the agri-scene dispatcher.
- **Chinese model text** — tool descriptions and rendered summaries are currently Chinese for the Qingtongxia demo.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
