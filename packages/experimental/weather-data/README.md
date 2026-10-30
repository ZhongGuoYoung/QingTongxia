---
description: "Shared mock Qingtongxia weather-station data for experimental scene and weather tools."
kind: "package-library"
---

# @deepseek-ai/dsh-experimental-weather-data

English | [中文](README.zh.md)

## Summary

This package gives the experimental agri-scene tools one shared mock weather-station dataset. It builds station catalogs, hourly series, abnormal flags, summary statistics, and per-session snapshots so map and chart tools report the same readings during one session.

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

Import the data helpers from the package root. There is no Cordis plugin row to mount.

```ts
import { createWeatherSnapshot, weatherSnapshotFor } from '@deepseek-ai/dsh-experimental-weather-data'
```

`createWeatherSnapshot(now)` returns a deterministic station catalog, reporting-station series, current abnormal flags, 24-hour process risks, and metadata anchored to the top of the given hour. Metadata identifies the simulated-observation source, scenario, Asia/Shanghai timezone, observation window, and `demo-rules-1` rule version. `weatherSnapshotFor(exec)` keys the first snapshot it creates by `exec.agent.session` when a tool call supplies one; calls without a session receive a fresh snapshot.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The package owns only mock data logic. Station seeds define five Qingtongxia stations, a seeded PRNG builds smooth 24-hour rows in the fixed Asia/Shanghai timezone, and `demo-rules-1` thresholds derive current abnormal flags and separate 24-hour process risks. Online station status is derived from current flags; offline stations retain geometry but expose `null` for both `observedAt` and `latest` and have no series entry.

Session snapshots use a `WeakMap<object, WeatherSnapshot>` keyed by the Agent session object. This keeps `scene_control` station payloads and `weather_query` chart payloads aligned without coupling the two tool packages to each other.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [tool-scene](../tool-scene/README.md) — renders the station catalog and GeoJSON scene layers.
- [tool-weather](../tool-weather/README.md) — turns the shared snapshot into weather_query results.

-----

<a id="model-experience"></a>
## Model Experience

### Shared weather data

#### What the model sees

Nothing directly. Model-visible schemas and result text are owned by the tool packages that consume this library.

#### Token effect

None by itself. Consumers may put summarized readings in text and full series in tool `datasets`.

#### KV Cache effect

None by itself. Consumer tool schemas determine request-prefix cost.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Mock dataset only** — no external station API, persistence, or credentials are involved.
- **One region** — station ids and coordinates are fixed to the Qingtongxia demo.
- **In-memory session cache** — snapshots reset with the process and are not durable session data.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
