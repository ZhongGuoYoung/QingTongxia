# Agent Note: Tool scene parcel fly-to

Status: implemented
Archived: 2026-12-11

English | [中文](2026-09-21-tool-scene-parcel-fly-to.zh.md)

## Problem

The `scene_control` tool could render GeoJSON parcel layers but could only fly the Cesium camera to weather stations. A model asked to locate `地块A` had no valid tool argument to express that intent, even though the tool owned the parcel FeatureCollection and the browser already accepted coordinate-based `scene.fly_to` actions.

## Decision

`scene_control` keeps one model action, `fly_to`, and adds the optional `targetType` argument with `station` and `parcel` values. `targetType: "parcel"` resolves `target` against the `parcels` GeoJSON layer, accepting either the full parcel name such as `地块A` or the suffix `A`. When `targetType` is omitted, `fly_to` first resolves a station id and then falls back to a parcel name, so direct user wording like `定位到地块A` can succeed without a second model retry.

The tool emits the existing browser actions: `scene.render_geojson` loads the parcel layer and `scene.fly_to` carries the parcel name, layer id, and bounding-box center coordinates. The browser dispatcher does not need a parcel-specific action because its camera code already flies to explicit longitude, latitude, and height.

## Testing

`packages/experimental/tool-scene/tests/tool-scene.spec.ts` covers explicit parcel targeting through `targetType: "parcel"` and omitted-type fallback from suffix `A` to `地块A`.

## Alternatives considered

**Add a new `fly_to_parcel` action.** Rejected because it duplicates the existing camera command while adding another model action to choose from. The target type is enough to disambiguate lookup; the emitted browser instruction stays the same.

**Teach the browser to look up parcels by name.** Rejected because the tool already owns the GeoJSON catalog and ships the FeatureCollection in `datasets`. Keeping lookup on the tool side avoids a second parcel resolver in the Client.

**Require models to render the parcel layer and then call a coordinate fly-to manually.** Rejected because it leaves the common user request split across two decisions and preserves the retry-prone failure mode.

## Consequences

Station navigation remains compatible. Parcel navigation has one approximate camera destination: the center of the polygon's outer-ring bounding box, not a geometry-aware centroid. The tool renders the parcel layer before flying so a newly opened scene can show the target geometry, but it does not highlight a single parcel until the Client has a parcel-selection action.
