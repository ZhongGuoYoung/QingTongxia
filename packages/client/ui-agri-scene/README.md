---
description: "Web map and chart controls for agricultural stations, observations, forecasts, quality status, and shared durable dashboard state."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-agri-scene

English | [中文](README.zh.md)

## Summary

Use this Web plugin to inspect catalog plots and agricultural stations on a Leaflet map and render controlled ECharts results beside the conversation. Map clicks, metric controls, and model tools share Session dashboard state, so later requests resolve the selected plot or station. The panel shows query times, data-source markers, missing observations, comparison layouts, reports, and mutation failures without executable chart code.

Search plots by id, name, area, or enterprise. Selecting one persists it, shows its details, and offers station, forecast, and applicable-risk requests. These requests require the configured model and agricultural service.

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

The shipped Web bundle mounts the plugin with the Session controller, Remote assembly, locale registry, tool rows, and right Sidebar. Agricultural tools supply whitelisted `ui_actions`; the `agriDashboard` projection supplies authoritative query state. Case tool results render recorded case cards, missing fields, source fragments and details in the conversation; reopening a Session reads its saved result.

The weather workbench uses the same map renderer as the conversation sidebar. Stations and their selected weather readings appear directly on the map; search and status filters control visible stations. Selecting stations updates observations or comparison selection, and selecting a plot opens its forecast or risk details. The map provides weather grids, wind, risk coloring, and a timeline; detailed charts below it are collapsible. Plots without assessments use a neutral color and a pending label. Missing forecast slots leave forecast layers unavailable. Standalone map state belongs to the workbench instance and does not require an open conversation.

The left navigation opens the seed-corn archive, weather workbench, product workbench, and knowledge workbench separately. Archive rows show the current growth stage and items needing confirmation, allow station selection by name, and open risk assessment for the selected plot. The weather workbench evaluates six hazard types and presents triggered conditions, matched times, observed metrics, suggested actions, and a report-draft handoff; evidence identifiers remain in an expandable section. Rule cards summarize conditions in the selected language, while their forms edit nested conditions and keep raw JSON in an advanced section. Historical replay loads observations for the selected station and time window, shows them in a table, and labels replay results with the actual source and missing-data counts.

The map time control displays native timestamps on a proportional ruler with adaptive hour and date labels, a current-time indicator, and a pointer preview. Dragging snaps to supplied timestamps; arrow keys and previous/next controls advance one timestamp, and Home/End select the segment endpoints. Observation and forecast have separate ruler segments. Playback loops through the selected segment. The legend and zoom controls share a row above the ruler in both map hosts.

The observation timeline defaults to the current hour, including a missing-data slot when that hour has no reading; older readings require manual scrubbing. Switching to forecast selects the first native valid time strictly after the current time. Forecast element changes use that element's next available time, including its own 1-, 3-, 6-, or 12-hour spacing. A clicked grid cell charts each element at its sampled times; the default precipitation chart uses only `pre_ots`. Missing daily runs appear as unavailable instead of showing an older run.

Recorded chart actions marked as forecasts reopen with the forecast time-axis renderer and forecast label, including actions saved as `weather_timeseries`. Each element retains its native sampling times; explicit missing or suspect samples break the line.

Analysis results from `present_agri_analysis` render inline tables and fixed bar or time-series charts. The card exports all rows as UTF-8 CSV and charts as PNG, preserves null values, and shows source notes. Authorized plot rows locate the matching map geometry; native timestamp rows navigate the map timeline. Follow-up regional results replace the prior risk colors. Product draft and status cards preview saved sections and download the current server version as Word or PDF through the authenticated Host proxy. Exports display pending and retryable failure states. The product workbench owns review and publication.

Risk assessment and thematic map cards can request a draft using their saved references. The product card opens that exact product in the workbench, which presents saved assessment facts, source citations and product text beside each other.

Completed analysis, risk assessment, thematic-map and product results also appear beneath the reply, outside folded execution steps. The client reconstructs these deliveries from recorded tool metadata when the session reloads; restoring cards does not rerun analysis or change map selection.

### When to choose it

In observation mode, enable **Hourly observation grid** in Layers to view archived temperature, 1-hour precipitation, humidity, or wind fields. The timeline uses that element's actual observation times; wind animation requires U/V at the exact selected time. Missing files stay unavailable. Station readings retain their separate source and timestamps.

Choose this plugin for the shipped agricultural Web workspace. A separate portal can consume the SDK and the same business services instead, but it must implement equivalent validation for controlled actions and durable state revisions.

### Minimal configuration

```yaml
- id: ui-agri-scene
  name: '@deepseek-ai/dsh-client-ui-agri-scene'
```

This plugin has no configuration fields. The Web host serves Leaflet 1.9.4 JavaScript, CSS, images, and its license from `apps/web/public/leaflet/`; no CDN script is required. Satellite, street, dark, and terrain base maps still require network access. Persisted `scene.fly_to` heights determine the approximate ground span in the two-dimensional view.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

One `SceneStore` belongs to each mounted Session view. Tool rows fold persisted presentation metadata into that store, while the Session projection replaces query fields with newer durable revisions. Mouse and toolbar mutations wait for Host acceptance; failed or stale requests leave authoritative state unchanged and show an in-place failure. Leaflet executes only whitelisted scene actions, and chart components derive fixed ECharts options from validated datasets. A conversation scene-close action closes the current Session's map tab; station cards follow the current highlighted station.

| File | Role |
|---|---|
| [`src/client/index.ts`](src/client/index.ts) | Session-scoped store, projection subscription, Remote mutation bridge, and slot registration |
| [`src/client/scene-store.ts`](src/client/scene-store.ts) | Controlled action fold and authoritative dashboard synchronization |
| [`src/client/ScenePanel.tsx`](src/client/ScenePanel.tsx) | Leaflet lifecycle, map clicks, station details, and mutation status |
| [`src/client/weather/`](src/client/weather/) | Fixed chart, table, metric-card, risk, and report components |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Agricultural dashboard state](../../session/agri-dashboard/README.md) — durable query, undo, saved views, and Remote mutations.
- [Agricultural service tools](../../experimental/tool-agri-service/README.md) — data queries and controlled presentation producers.
- [Web styling](../../../docs/web-styling.md) — shared visual and interaction rules.

-----

<a id="model-experience"></a>
## Model Experience

None, as browser controls append dashboard events but do not add model input.

#### KV Cache effect

None; the separate agricultural tool schemas and results own model request changes.

<a id="known-limitations-and-deferred-work"></a>
## Known Limitations and Deferred Work

These limits define the current browser integration.

- **Leaflet is host-provided** — without the locally loaded `L` global, the panel shows an unavailable state while chart and Session state remain usable.
- **Station clicks request seven days of observation history** — the chart shows the returned series or an empty state, and a failed request shows an error instead of treating the latest reading as a series.
- **Named views are Session-local** — the UI does not expose a user-wide cross-Session view library.
- **Formal adapters remain outside this package** — Tianqing timestamp conversion and forecast-grid semantics belong to the business service.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
