# Agent Note: Weather query latest metric filter

Status: implemented
Archived: 2026-12-11

English | [中文](2026-09-22-weather-query-latest-metric-filter.zh.md)

## Problem

`weather_query` treated `latest` as a full station overview. A user asking for only `P023` temperature could still see humidity, wind speed, precipitation, and soil moisture because the tool always returned all metric-card fields.

## Decision

`latest` accepts the same `metrics` subset vocabulary as `timeseries`. When the call includes `metrics`, the tool limits both the Chinese result text and the `weather_metric_cards` action to those metrics. When `metrics` is omitted or invalid, `latest` keeps the five-metric overview.

The tool schema tells the model to pass a single metric when the user asks for a single latest-reading value. The dataset still carries the station record, but the chart payload owns the rendered metric subset.

## Testing

`packages/experimental/tool-weather/tests/tool-weather.spec.ts` covers the default five-metric `latest` card and a temperature-only latest query.

## Consequences

The browser dispatcher does not need a new action or layout change. Frontend correctness still depends on `weather_metric_cards` honoring the payload's `metrics` list.
