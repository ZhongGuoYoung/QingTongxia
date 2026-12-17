# Agent Note: Agri-scene weather tool split

Status: implemented
Archived: 2026-12-11

English | [中文](2026-09-22-agri-scene-weather-tool-split.zh.md)

## Problem

The Qingtongxia agri-scene prototype originally mounted `scene_control` and `weather_query` from one `@deepseek-ai/dsh-experimental-tool-scene` package. That made the preset expose two model tools through one package row and kept map station payloads, weather chart payloads, and session-fixed mock data in one plugin. The package name no longer matched the model tool set, and future preset authors could not choose scene control and weather querying independently.

## Decision

The agri-scene tool set is split into three experimental packages:

- `@deepseek-ai/dsh-experimental-weather-data` owns the mock Qingtongxia station catalog, 24-hour series, abnormal flags, summary helpers, and session-keyed snapshot cache.
- `@deepseek-ai/dsh-experimental-tool-scene` registers only `scene_control` and uses the shared data package only to render station catalog datasets for the scene.
- `@deepseek-ai/dsh-experimental-tool-weather` registers only `weather_query` and uses the same shared data package for weather summaries, charts, station focus actions, and abnormal-station tables.

The standard preset mounts both tool packages. The browser agri-scene UI remains one workspace because it consumes the same `ui_actions` and datasets from both tools.

## Alternatives considered

**Have `weather_query` fetch data and pass it to `scene_control`.** Rejected because model-facing tools are sibling registrations, not an internal call graph. A user can ask to open the scene or show stations without asking for weather analysis, so `scene_control` must be able to render station geometry by itself.

**Duplicate the mock data in both tool packages.** Rejected because two independent snapshot generators can make the map catalog and chart series disagree within one session.

**Split the Web UI at the same time.** Rejected because the current UI is a single agricultural workspace. It owns the Cesium scene, chart dock, and tool rows together; splitting the runtime tools does not require two browser panels.

## Consequences

Preset authors can mount scene control and weather querying independently while the standard preset keeps both. The shared data package is not a real weather service; it is a library for the demo dataset and in-memory session snapshots. A future provider-backed weather capability can replace it only when it also preserves the station catalog and session consistency that both tools rely on.
