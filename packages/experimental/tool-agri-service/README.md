---
description: "Seven FastAPI-backed tools for the traceable P023 three-day agricultural-weather demonstration."
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-agri-service

English | [中文](README.zh.md)

## Summary

Use this experimental package to run the fixed P023 three-day heat-risk workflow against the independently launched FastAPI business service. FastAPI owns plot data, growth stages, forecasts, deterministic rules, report templates, draft generation, and mock knowledge. DSH owns model-facing tools, persisted presentation metadata, and Cesium/ECharts/report actions.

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

Start the FastAPI service first, then mount the plugin in a composition that provides `ctx.tools`:

```yaml
- id: tool-agri-service
  name: '@deepseek-ai/dsh-experimental-tool-agri-service'
  config:
    baseUrl: http://127.0.0.1:8000
```

`baseUrl` defaults to `http://127.0.0.1:8000`. `requestTimeoutMs` defaults to `30000`.

-----

<a id="tools"></a>
## Tools

- `show_agricultural_overview` returns all plots and stations at one Mock snapshot time.
- `get_plot_details` returns plot attributes and the GeoJSON boundary.
- `get_growth_stage` returns the unique stage for the scenario date or an explicit date.
- `get_weather_forecast` returns the forecast-run identifier and sends the full hourly series to the chart through `dataset_ref`.
- `assess_heat_risk` requires the returned forecast-run and growth-record identifiers and accepts the same 48- or 72-hour window as the forecast. FastAPI assigns the risk level; the model only explains it.
- `generate_weather_service_report` asks FastAPI to revalidate those identifiers and generate the template sections, structured facts, sources, simulated-data marker, and human-review requirement. Its presentation metadata opens the report below the active chart.
- `search_agrometeorological_knowledge` returns cited mock knowledge filtered by plot, stage, and disaster type.

Every successful result includes the service `trace_id` in its model-visible summary. Evidence, chart datasets, and report drafts remain in the persisted tool presentation metadata. The P023 three-day flow passes `72` through forecast, risk, and report calls without changing the forecast-run identifier.

-----

<a id="failure-behavior"></a>
## Failure behavior

Network failures, non-success HTTP responses, invalid JSON, and responses missing required fields fail the Tool call. Dependent work must stop instead of constructing a replacement risk result.

-----

<a id="model-experience"></a>
## Model Experience

### Agricultural service tools

#### What the model sees

The model receives seven narrow schemas. The P023 workflow explicitly carries `plot_id`, `forecast_run_id`, `growth_record_id`, `hours`, and `trace_id` between calls. Risk levels, report prose, facts, and source identifiers come from FastAPI; the model must not recalculate or replace them.

#### Token effect

Tool results keep full hourly rows and report data in persisted presentation datasets. The model receives summaries, identifiers, risk evidence, and report section text needed to answer without embedding the full UI payload in the transcript.

#### KV Cache effect

The schema prefix remains stable while package configuration and tool descriptions are unchanged. Result data appends after that reusable prefix.

<a id="known-limitations-and-deferred-work"></a>
## Known Limitations and Deferred Work

- **Demo scope** — the service expects the unified Qingtongxia mock dataset and marks generated reports as simulated data requiring human review.
- **External service** — tools fail when the configured FastAPI service is unavailable or returns an invalid response.
- **Model routing** — natural-language tool selection still requires a configured model provider; deterministic tool and UI tests do not replace that live-provider check.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
