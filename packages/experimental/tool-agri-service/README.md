---
description: "FastAPI-backed agricultural-weather tools with traceable data, controlled charts, and shared durable dashboard state."
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-agri-service

English | [中文](README.zh.md)

## Summary

Use this experimental package to run agricultural-weather queries against the independently launched FastAPI business service. FastAPI owns plot data, growth stages, forecasts, deterministic rules, report templates, draft generation, and mock knowledge. DSH owns model-facing tools, the persisted current plot and presentation metadata, and Leaflet/ECharts/report actions.

## Table of Contents

- [Use this package](#use-this-package)
- [Tools](#tools)
- [Failure behavior](#failure-behavior)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Use `get_growth_stage_topic` with a plot and date for both parents, upcoming stages, flowering intervals and the review status. Treat a threshold suggestion as advisory. Each window marks observed endpoints separately.

Start the FastAPI service first, then mount the plugin in a composition that provides `ctx.tools`, `ctx.sessionProjections`, and `ctx.agriDashboard`:

```yaml
- id: tool-agri-service
  name: '@deepseek-ai/dsh-experimental-tool-agri-service'
  config:
    baseUrl: http://127.0.0.1:8000
```

`baseUrl` defaults to `http://127.0.0.1:8000`. `requestTimeoutMs` defaults to `30000`.

`present_agri_analysis` delivers script-computed scalar rows with column labels, source notes and an optional bar or line chart. `maxAnalysisRows` limits the persisted rows per result and defaults to 1000. Line charts require strictly increasing original timestamps with timezone offsets; null values remain missing. Associated assessment IDs are reloaded with operator authorization before the service supplies plot geometry and risk colors. The tool rejects duplicate plot assessments and plots outside the visible catalog. It is also a `run_agri_analysis` script binding, so programs deliver charts in the same program that computes the rows. Product tools preserve their full draft metadata for conversation previews and use operator authorization.

-----

<a id="tools"></a>
## Tools

`run_agri_analysis` is available when the TypeScript program runtime is mounted. It reads plot geometry, forecast series, observations, and saved assessments through agricultural service bindings. Programs call only the bindings named in the tool description; other catalog tools such as `get_weather_forecast` and `evaluate_agri_risk` remain direct-call tools outside the script namespace. `tools.get_plot_details` confirms one plot before single-plot analysis, while regional loops read the catalog through `tools.list_plots`. The tool description carries a return-shape reference for the common bindings and a worked per-plot aggregation example, so programs read the documented fields directly instead of spending a step introspecting structure. For a regional risk map, the program evaluates plots the operator can access, then passes saved assessment IDs and unresolved plots to `render_agri_thematic_map`. Follow-up filters can reuse those assessments. The map card previews and downloads the PNG, and `present` delivers any table the program saves in the workspace.

The data bindings are also registered as ordinary tools, except the raw data readers, which stay script-only to shrink the model-visible catalog: historical-case readers, `read_weather_grid_slice`, `read_observations`, `list_knowledge_documents`, `read_knowledge_document`, `read_knowledge_chunks`, `read_agri_risk_rules`, and `search_knowledge_archive`. They cover grid availability, official warnings, station directories, native grid slices, coordinate forecasts, archived knowledge search, document metadata and paginated source chunks, historical cases, and risk-rule definitions. Every binding uses the operator authorization for the configured business service. Direct calls to `get_agri_data_availability`, `read_grid_point_forecast`, `list_plots`, and `read_forecast` render bounded summaries for the model; the script bindings return the lossless payloads. `read_grid_point_forecast` accepts an inclusive `start_time`/`end_time` valid-time window and filters `rows` and `series` before returning; bounds without a timezone offset fail before any request. `assess_plot`, `evaluate_agri_risk`, `read_forecast`, and `get_weather_forecast` accept the same inclusive window to anchor the result to the requested period rather than the stale batch start; the backend validates it against batch coverage and rejects out-of-range bounds, while `hours`-only calls anchor at the current time (no earlier than the batch issue) within coverage. The script observation reader uses the unified historical observation endpoint. Station-directory and historical-case responses retain their supplied mock-source flags. Availability returns at most 200 newest hourly observation batches per product and reports that bound. Regional analysis can read native two-dimensional grid slices or combine coordinate and plot series. Missing values remain null, and forecast products retain their separate issue and valid times. Knowledge archive retrieval requires the backend retrieval pipeline.

- `show_agricultural_overview` returns all plots and stations at one Mock snapshot time.
- `get_plot_details` returns plot attributes and the GeoJSON boundary and locates the plot on the map. It is also a script binding for single-plot confirmation; regional loops use `list_plots` instead of calling it per plot.
- `get_growth_stage` returns the unique stage for the scenario date or an explicit date.
- `get_weather_forecast` queries real archived grid runs for 1–240 hours, reports each element's issue time and missing runs, and sends the original valid-time samples to the chart through `dataset_ref`. It uses 3-hour `pre_ots` precipitation by default; an explicit forecast beyond 96 hours can request the separate 12-hour `pre_ots_12` accumulation series.
- `get_station_observations` returns hourly mock observations, quality flags, and the actual query interval and charts the selected metric. The interval excludes its start and includes its end; without dates, the service uses the 24 hours ending at the station's latest mock observation. Missing and non-normal observations break the plotted line.
- `compare_station_observations` queries multiple stations for one explicit interval and metric and charts them on shared time and unit axes. The comparison fails if any request fails or returns a different interval.
- `get_dashboard_state` reads the authoritative station, metric, data-kind, concrete-time, depth, layout, refresh, saved-view, and presentation state shared with mouse gestures.
- `update_dashboard_state` changes only named query and layout fields; model follow-ups use it instead of inferring current state from chat history.
- `undo_dashboard_change` restores the prior mixed mouse, toolbar, or model state together with its controlled presentation data.
- `save_dashboard_view` and `open_dashboard_view` manage named views that survive reopening the same Session.
- `get_station_statistics` returns service-calculated extremes, times, precipitation sums, and completeness for normal-quality observations; an incomplete sum covers only valid records.
- `show_latest_station_weather` puts one latest hourly metric for every seed-corn weather station on map labels and a sorted chart without inventing values for unavailable stations.
- `show_seed_base_stations` filters stations through the plot catalog's station associations and fits the map to the seed-production area.
- `find_nearby_stations` computes nearby reporting stations from coordinates and supplies the complete identifier list for the comparison tool.
- `show_station_data_status` lists offline, empty, and delayed stations with their final observation time and lag in hours.
- `compare_station_precipitation_totals` compares service-computed station totals for one explicit interval and identifies incomplete stations.
- Historical single- and multi-station charts support 20 cm soil moisture and mark valid-series minima and maxima with their occurrence times.
- Observation and forecast series must contain strictly increasing exact-hour timestamps before they can update the dashboard.
- `assess_agrometeorological_risk` assesses the requested or uniquely applicable heat, low-temperature, or wind-and-rain lodging risk. Its result covers only that risk type.
- `assess_heat_risk` requires the returned forecast-run and growth-record identifiers and accepts the same 1- to 72-hour window as the forecast. FastAPI assigns the risk level; the model explains it and omits recommendations unless requested.
- `generate_weather_service_report` serves explicit report or draft requests, not risk or forecast queries. It asks FastAPI to revalidate those identifiers and generate the template sections, structured facts, sources, simulated-data marker, and human-review requirement. Its presentation metadata opens the report below the active chart.
- `search_agrometeorological_knowledge` returns cited mock knowledge filtered by plot, stage, and disaster type.
- `search_agri_cases` retrieves mock cases and cited fragments; `get_agri_case` and `get_agri_case_source` retrieve details and original text. Missing effects and parent stages remain unknown; case versions and mock markers accompany the results. Mock case IDs may use the `HT-004`, `LT-001`, or `WR-001` short form. Case results retain the service response in presentation metadata for Session replay.

Each successful FastAPI query includes the service `trace_id` in its model-visible summary. Evidence, chart datasets, and report drafts remain in the persisted tool presentation metadata. The P023 three-day flow passes `72` through forecast, risk, and report calls without changing the forecast-run identifier.

Station-observation, comparison, and forecast results also commit their exact query and controlled presentation to `ctx.agriDashboard`. Relative periods are stored as concrete ISO start and end times; the preset remains available for display and refresh decisions.

The same `get_station_statistics` definition is available in ordinary conversation and as `tools.get_station_statistics` in analysis scripts. It reads statistics from the unified observation endpoint used by `read_observations`; `data.metrics.temperature_c.minimum` and `minimum_time` hold the minimum temperature and its timestamp. Quality filtering, missing counts and completeness remain service-calculated.

-----

<a id="failure-behavior"></a>
## Failure behavior

The weather HTTP reader canonicalizes signed zero from GRIB-derived JSON to ordinary zero before validating tool output. Other numeric values, null readings and native timestamps are preserved.

Network failures, non-success HTTP responses, invalid JSON, and responses missing required fields fail the Tool call. Dependent work must stop instead of constructing a replacement risk result.

-----

<a id="model-experience"></a>
## Model Experience

### Agricultural service tools

#### What the model sees

The model receives focused tool schemas. The P023 workflow explicitly carries `plot_id`, `forecast_run_id`, `growth_record_id`, `hours`, and `trace_id` between calls. Risk levels, report prose, facts, and source identifiers come from FastAPI; the model must not recalculate or replace them.

#### Token effect

Forecast and report tools keep full hourly rows and report data in persisted presentation datasets. The station observation tool provides the records and quality flags to the model.

#### KV Cache effect

The schema prefix remains stable while package configuration and tool descriptions are unchanged. Result data appends after that reusable prefix.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Demo scope** — the service expects the unified Qingtongxia mock dataset and marks generated reports as simulated data requiring human review.
- **External service** — tools fail when the configured FastAPI service is unavailable or returns an invalid response.
- **Model routing** — natural-language tool selection still requires a configured model provider; deterministic tool and UI tests do not replace that live-provider check.
- **Saved-view scope** — named views belong to the current Session, not to a user-wide library shared by new Sessions.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
