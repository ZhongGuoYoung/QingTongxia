---
kind: upgrade-guide
description: "Agricultural risk and plot-forecast tools accept an explicit start_time/end_time valid-time window so relative-time asks anchor to the question time instead of the stale forecast batch start."
---

# Agricultural risk window anchoring

English | [中文](guide.zh.md)

## Change

Forecast grid batches lag the question date (a batch issued yesterday still covers future valid times). Previously the risk tools only accepted `hours`, and the backend anchored the window to the batch's first valid time, so "next 24 hours" rendered the batch's first 24 hours (already past).

`assess_plot`, `evaluate_agri_risk`, `read_forecast`, and `get_weather_forecast` now accept optional `start_time` / `end_time` (timezone-aware ISO, inclusive). The backend `/api/v1/risks/evaluate` and `/api/v1/weather/forecasts` forward them to the grid forecast query, which slices the requested window from the batch's full series and validates it against the batch coverage. The assessment `window_start` / `window_end` and the forecast `valid_from` / `valid_to` then reflect the requested window. `hours`-only calls keep the legacy batch-start anchoring.

## Migration

1. For relative-time asks ("未来N小时"), resolve the current time from time-context and pass explicit `start_time` / `end_time`; pass user-specified absolute windows through unchanged.
2. Keep both bounds within the batch's valid coverage. Out-of-coverage windows fail with `GRID_WINDOW_OUT_OF_COVERAGE` (404) naming the available range; a missing bound fails with `GRID_WINDOW_INCOMPLETE` (400). Do not silently clamp.
3. Label results with the batch issue time and coverage so a stale batch is not read as real-time.
4. Confirm by requesting a future window on a day after the batch issue: the effective period starts at the requested time, not the batch start.
