---
kind: upgrade-guide
description: "The agricultural service drops its two observation-chart compatibility tools and keeps raw data readers (cases, grid slices, observations, knowledge, risk rules) as script-only bindings rather than ordinary catalog tools."
---

# Agricultural tool catalog trimmed

English | [中文](guide.zh.md)

## Change

`tool-agri-service` no longer registers `get_current_observation_chart` or `restore_previous_observation_chart`, and the `agriDashboardChart` session projection they read is removed. Current dashboard state and undo come from `get_dashboard_state` and `undo_dashboard_change`.

`search_case_archive`, `read_case_archive`, and `read_case_archive_source` are no longer ordinary tools. They remain `run_agri_analysis` script bindings. Conversations use `search_agri_cases`, `get_agri_case`, and `get_agri_case_source`, which cite mock sources and carry presentation metadata.

The raw data readers `read_weather_grid_slice`, `read_observations`, `list_knowledge_documents`, `read_knowledge_document`, `read_knowledge_chunks`, `read_agri_risk_rules`, and `search_knowledge_archive` likewise become script-only bindings, shrinking the model-visible catalog. Scripts keep calling them through `tools.*`; conversations use the bounded-summary and presentation tools over the same endpoints.

Out-of-tree presets that mount the package, transcripts that call the removed names, and recorded tool-schema fixtures are affected. Sessions keep their tool declarations and still replay.

## Migration

1. Replace `get_current_observation_chart` calls with `get_dashboard_state`; replace `restore_previous_observation_chart` with `undo_dashboard_change`.
2. Replace `search_case_archive` with `search_agri_cases`, `read_case_archive` with `get_agri_case`, and `read_case_archive_source` with `get_agri_case_source` in prompts, presets, and evaluation suites.
3. Keep script use unchanged: `await tools.search_case_archive({ query, top_k })`, `await tools.read_case_archive({ case_id })`, and `await tools.read_case_archive_source({ case_id, document_id })` still work inside `run_agri_analysis`.
4. Remove `agriDashboardChart` from any reader that projected the old chart history.
5. Move direct calls to the raw readers into `run_agri_analysis` scripts (`await tools.read_weather_grid_slice(...)`, `await tools.read_observations(...)`, etc.); they are absent from the catalog but remain script bindings.
6. Confirm the migration by listing the mounted tools: the compatibility names, the raw case readers, and the raw data readers are absent, while `run_agri_analysis` still exposes them as bindings.