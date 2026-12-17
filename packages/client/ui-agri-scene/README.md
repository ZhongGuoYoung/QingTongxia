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

In Growth monitoring, select a production day or play through the year. Select a plot for parent observations, pollen and silk windows, and decisions. The example season opens July 1, 2026. The town table counts plot area once and shows the latest reported progress separately. Download the workbook before importing observations or reports. Administrators edit calendar days and the optional overlap threshold under Business configuration → Rules. Filter incomplete plots separately. Exports use the selected parent and filters. Official reports cover whole towns. Administrators can override the calendar for a variety.

The spatial view shows parent stages and flowering time matching beside the map, with annual service guidance collapsed until opened. Stage composition combines evidence sources for the same stage. Town, enterprise, variety and search scope carry across views; switching views with a quick filter preserves its exact plot ids in a removable scope chip. The growth timeline offers recent, production-season and all-date ranges. Separately sourced station daily archives, hourly observations and station or plot forecasts share the bar date axis, with an optional ≥10°C active accumulated-temperature curve. Forecast tracks retain their independent analysis baseline. Flowering compares pollen and silk dates, overlap, source evidence and manual timing decisions; it does not determine pollination success or evaluate weather hazards. The disaster handoff carries plot, stage and dates into the pending assessment page without claiming an assessment exists.

Plot and town totals count each plot once for the selected parent. Stage statistics use daily archive records through the selected production day and export observed subtotals, covered days, stage evidence, weather source and revision. Missing days are not zero-filled; unavailable sources remain visible while stage progress stays usable. Annual-plan reference windows do not establish actual stage dates or produce actual stage totals. No climate-normal comparison is inferred from the plan. Transition tasks appear five days before onset and remain through onset day. Reviews identify plot, parent, stage and onset date; schedule evidence changes reopen review. The AI action fills a draft for manual submission. Business configuration owns calendar parameters and annual guidance.

The shipped Web bundle mounts the plugin with the Session controller, Remote assembly, locale registry, tool rows, and right Sidebar. Agricultural tools supply whitelisted `ui_actions`; the `agriDashboard` projection supplies authoritative query state. Case tool results render recorded case cards, missing fields, source fragments and details in the conversation; reopening a Session reads its saved result.

The weather workbench uses the same map renderer as the conversation sidebar. Stations and their selected weather readings appear directly on the map; search and status filters control visible stations. Observation and forecast modes keep their existing sources. History and normals uses one station or the selected plot’s primary station. The map retains observations. The drawer queries QTX_server for the current year, one of the preceding nine years and a reference series. Simulated daily values run from 2017 through December 14, 2026, with a 2017–2025 mean. Official normals cover 1991–2020. Imported data includes the reference station and version. Missing dates suppress exports. Calendar alignment excludes February 29. Active temperature, precipitation and hot and cold days are calculated before averaging across years. Sample cold days have minima below 0°C. Zero reference precipitation uses a difference in millimeters. CSV, PNG and AI summaries identify the source. The map provides weather grids, wind, risk coloring, and a timeline; detailed charts below it are collapsible. Plots without assessments use a neutral color and a pending label. Missing forecast slots leave forecast layers unavailable. Standalone map state belongs to the workbench instance and does not require an open conversation.

Preset climate intervals end at the selected station’s latest archived complete day, excluding today. Archive range, delayed dates, source, baseline station and version, indicator definitions and each selected series’ completeness remain visible. Explicit custom dates are not shortened. Missing daily records suppress totals and downloads. CSV exports retain the query, coverage, definitions, units and export timestamp; PNG exports identify the station, range, source, reference and export time. Other modules may open `scene` in `comparison` mode with `stationId`, `startDate` and `endDate`; these dates remain explicit calendar intervals, not inferred crop stages.

Observation and forecast reading cards preserve missing values and never substitute live observations for a queried time. Queries remain available for stations that are currently offline. Charts retain missing native forecast samples while preserving different product cadences. Results and CSV availability follow the selected station or plot, time window and source; late responses cannot replace another selection. Refresh reloads the catalog, official warnings and current query independently. A failed refresh retains results only for the same query and labels them as previous data. The warnings panel distinguishes loading, empty and failed requests, retains the last successful warnings after failure, and shows their receipt time. Updates occur on page load or manual refresh; this workbench does not schedule polling.

Disaster assessment keeps observation and forecast hazards when combining plot summaries. Town, hazard, level and land filters apply to the map, recalculated town totals and thematic export. Hazard-specific exports use that hazard's reviewed level. Failed plots retain their frozen area and remain unassessed; plots with partial failures retain known risk and incomplete coverage. Trigger rows and brief drafts distinguish the effective review level from the original rule level. Overrides to no risk and rejected assessments leave the active trigger list; immutable evidence remains available in the inspector.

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

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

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
