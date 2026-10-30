---
description: "The experimental scene_control tool for Qingtongxia station, parcel, and GeoJSON scene actions."
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-scene

English | [中文](README.zh.md)

## Summary

This package lets the model open and drive the Qingtongxia demo scene. It renders weather stations, flies to stations or parcels, highlights stations, clears the scene, and loads or toggles GeoJSON overlay layers through browser-executed UI actions.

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

Mount the plugin in a preset that already provides `ctx.tools`:

```yaml
- id: tool-scene
  name: '@deepseek-ai/dsh-experimental-tool-scene'
```

The plugin registers one model-facing tool, `scene_control`. Mount `@deepseek-ai/dsh-experimental-tool-weather` beside it when the same agent should query weather charts and abnormal-station tables.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

`scene_control` emits a `ui_actions` envelope and never touches Cesium directly. Station rendering reads the shared snapshot from `@deepseek-ai/dsh-experimental-weather-data`, while GeoJSON layers are owned locally by this package. The browser agri-scene package validates action tags before executing them.

Parcel fly-to resolves names against the local `parcels` layer and emits `scene.render_geojson` before `scene.fly_to`, so a newly opened scene has geometry to show at the target.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [weather-data](../weather-data/README.md) — shared station catalog and series.
- [tool-weather](../tool-weather/README.md) — companion weather_query tool.
- [Generated tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-experimental-tool-scene) — the scene_control schema.

-----

<a id="model-experience"></a>
## Model Experience

### scene_control

#### What the model sees

The model sees the `scene_control` schema with actions for opening, closing, rendering stations, flying to a station or parcel, highlighting stations, clearing the scene, rendering GeoJSON, and toggling layer visibility. Station-loading and abnormal-highlighting confirmations identify the readings as simulated data and name the demo rule version.

#### Token effect

The fixed tool schema adds request-prefix cost. Tool calls return compact text to the model; station catalogs and GeoJSON FeatureCollections travel in `datasets` for the UI.

#### KV Cache effect

Prefix-stable while the package version and schema remain unchanged. Tool results append after the reusable request prefix.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Demo scene only** — station and GeoJSON data are fixed to the Qingtongxia demo.
- **UI-specific actions** — emitted `ui_actions` require the agri-scene browser dispatcher.
- **Parcel camera target is approximate** — parcel fly-to uses the outer-ring bounding-box center.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
