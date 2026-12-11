---
kind: upgrade-guide
description: "The experimental tool-scene, tool-weather, and weather-data packages are withdrawn; mount tool-agri-service and import action and meta from it instead."
---

# Legacy agri-scene demo packages removed

English | [中文](guide.zh.md)

## Change

Starting with the release after 0.2.3-alpha.2, `@deepseek-ai/dsh-experimental-tool-scene`, `@deepseek-ai/dsh-experimental-tool-weather`, and `@deepseek-ai/dsh-experimental-weather-data` are no longer published or shipped. The `scene_control` and `weather_query` tools and the in-memory mock weather data they exposed are gone. The standard Web profile has mounted `@deepseek-ai/dsh-experimental-tool-agri-service` instead since [0.2.1-alpha.4](../../v0.2.1-alpha.4/fastapi-agri-tools/guide.md), so assembled profiles are unaffected. Out-of-tree compositions that mounted the withdrawn packages, imported `action` or `meta` from `tool-scene`, or imported `weather-data` types are affected. Sessions recorded with these tools keep their declarations in the log and still replay.

The `action`, `meta`, `UiAction`, `UiActionType`, and `UiActionsMeta` exports moved unchanged into `@deepseek-ai/dsh-experimental-tool-agri-service`.

## Migration

1. In `cordis.yml`, profile patches, or presets, replace rows that mount `tool-scene` or `tool-weather` with a `tool-agri-service` row configured with the `baseUrl` of your business service. Delete any `weather-data` row; it registered no plugin.
2. Replace `scene_control` calls with `control_agri_map` for map layers and the timeline, or with `show_agricultural_overview`, `show_latest_station_weather`, and `get_plot_details` from `tool-agri-service`. Replace `weather_query` calls with `get_station_observations`, `compare_station_observations`, or `get_weather_forecast`.
3. Import `action` and `meta` from `@deepseek-ai/dsh-experimental-tool-agri-service` instead of `@deepseek-ai/dsh-experimental-tool-scene`. Other symbols keep their names.
4. Replace `weather-data` types such as `StationSummary` and its snapshot helpers with values read from your business service; the mock dataset has no replacement. If you must keep the old demo, pin the last release containing these packages.
5. Confirm the migration with `pnpm dsh --profile web --dump-config`: no row names `tool-scene`, `tool-weather`, or `weather-data`. Then open the scene and request a station chart to verify `tool-agri-service` answers.