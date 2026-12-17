# Agent Note: Tool scene parcel fly-to

Status: implemented
Archived: 2026-12-11

[English](2026-09-21-tool-scene-parcel-fly-to.md) | 中文

## Problem

`scene_control` 工具可以渲染 GeoJSON 地块图层，但只能把 Cesium 相机定位到气象站。模型收到 `定位到地块A` 时没有合法参数表达这个意图，尽管工具已经持有地块 FeatureCollection，浏览器也已经接受带坐标的 `scene.fly_to` 动作。

## Decision

`scene_control` 保留一个模型动作 `fly_to`，并增加可选的 `targetType` 参数，取值为 `station` 或 `parcel`。`targetType: "parcel"` 会在 `parcels` GeoJSON 图层中解析 `target`，既接受 `地块A` 这样的完整地块名，也接受后缀 `A`。省略 `targetType` 时，`fly_to` 先解析站点编号，再回退到地块名，因此用户直接说 `定位到地块A` 时无需第二次模型重试也能成功。

工具仍输出已有浏览器动作：`scene.render_geojson` 加载地块图层，`scene.fly_to` 携带地块名、图层 id 和包围盒中心坐标。浏览器调度器不需要地块专用动作，因为相机代码已经会飞到明确的经度、纬度和高度。

## Testing

`packages/experimental/tool-scene/tests/tool-scene.spec.ts` 覆盖了显式 `targetType: "parcel"` 地块定位，以及省略类型时从后缀 `A` 回退解析到 `地块A`。

## Alternatives considered

**新增 `fly_to_parcel` 动作。** 拒绝，因为它会复制已有相机命令，同时给模型增加另一个要选择的动作。目标类型足以消除查找歧义；发给浏览器的指令保持不变。

**让浏览器按名称查找地块。** 拒绝，因为工具已经拥有 GeoJSON 目录，并通过 `datasets` 发送 FeatureCollection。把查找保留在工具侧，可以避免在 Client 再写一套地块解析器。

**要求模型先渲染地块图层，再手动调用坐标定位。** 拒绝，因为这会把常见用户请求拆成两个决策，并保留容易触发重试的失败模式。

## Consequences

站点定位保持兼容。地块定位只有一个近似相机目标：多边形外环包围盒中心，而不是几何质心。工具会先渲染地块图层再定位，所以新打开的场景能看到目标几何，但在 Client 拥有地块选择动作之前，它不会高亮单个地块。
