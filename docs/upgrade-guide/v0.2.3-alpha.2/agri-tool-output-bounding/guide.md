---
kind: upgrade-guide
description: "Agricultural data tools render bounded model-visible summaries, read_grid_point_forecast accepts a valid-time window, and present_agri_analysis becomes a script binding."
---

# Agricultural tool output bounding

English | [中文](guide.zh.md)

## Change

Four agricultural tools change their model-visible text while script bindings keep returning lossless data:

- `get_agri_data_availability` renders one line per product (latest issue time, valid range, timestamp count, step) plus missing products and batch rules, instead of the full batch JSON.
- `read_grid_point_forecast` renders coordinate, batch, row-count and per-element min/max summaries instead of the full aligned series. It accepts optional `start_time` / `end_time` (timezone-aware ISO, inclusive) and filters `data.rows` and `data.series` to that window before returning; the bounds are not forwarded to the business query.
- `list_plots` renders the plot catalog (id, name, town) instead of a bare confirmation, so a direct call no longer forces a script re-fetch.
- `read_forecast` renders plot, station, batch, valid range and row count instead of a bare confirmation.

`present_agri_analysis` joins the `run_agri_analysis` script namespace, so programs deliver charts without copying rows into model-written tool arguments. It remains a direct catalog tool.

## Migration

1. Workflows that parsed full JSON from these tools' text output must read the script binding return value (`tools.get_agri_data_availability`, `tools.read_grid_point_forecast`, `tools.list_plots`, `tools.read_forecast`) inside `run_agri_analysis`; the text is now a summary.
2. Pass `start_time` / `end_time` to `read_grid_point_forecast` when only a sub-window is needed; invalid offsets fail before any HTTP request.
3. Deliver analysis charts by calling `tools.present_agri_analysis` inside the same program that computes the rows.
4. Confirm by calling `list_plots` directly: the result text lists every permitted plot id, and a windowed `read_grid_point_forecast` summary reports only rows inside the bounds.
