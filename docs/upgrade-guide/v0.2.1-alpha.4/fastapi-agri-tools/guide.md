---
description: "Migrate the standard agricultural demonstration from in-process mock tools to the FastAPI-backed traceable workflow."
kind: "upgrade-guide"
---

# FastAPI-backed agricultural demonstration tools

English | [中文](guide.zh.md)

## Change

The standard Web profile now mounts `@deepseek-ai/dsh-experimental-tool-agri-service` alongside `tool-rag-search` instead of `tool-scene` and `tool-weather`. Start the Qingtongxia FastAPI service at `http://127.0.0.1:9000` before running the P023 demonstration.

## Migration

1. Replace direct uses of `scene_control` and `weather_query` with `show_agricultural_overview` or the ordered calls `get_plot_details`, `get_growth_stage`, `get_weather_forecast`, `assess_heat_risk`. Use `assess_agrometeorological_risk` for heat, low-temperature, or wind-and-rain lodging scenarios, `rag_search` for knowledge, and `generate_weather_service_report` for explicit report requests.
2. Pass `trace_id`, `forecast_run_id`, `growth_record_id`, and the selected 1- to 72-hour window forward exactly as returned. Preserve the report's simulated-data and human-review markers.
3. Start the FastAPI service, ask for the P023 three-day report, and confirm the result names a 72-hour forecast, `RULE-HT-01`, simulated data, and required human review. Deployments that still need the former scene or weather tools can mount their packages explicitly outside the standard profile.
4. Custom compositions mounting `tool-agri-service` must also provide `sessionProjections` and `agriDashboard`; confirm the plugin loads and `get_dashboard_state` reports the same station after a map click. Named views reopen with the same Session and are not a user-wide library.
