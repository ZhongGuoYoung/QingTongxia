---
description: "实验性 scene_control 工具，用于青铜峡站点、地块与 GeoJSON 场景动作。"
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-scene

[English](README.md) | 中文

## 概述

本包让模型打开并驱动青铜峡 demo 场景。它通过浏览器执行的 UI actions 渲染气象站、定位站点或地块、高亮站点、清空场景，并加载或切换 GeoJSON 叠加图层。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

在已经提供 `ctx.tools` 的 preset 中挂载插件：

```yaml
- id: tool-scene
  name: '@deepseek-ai/dsh-experimental-tool-scene'
```

插件注册一个模型侧工具：`scene_control`。当同一个 agent 还需要查询天气图表与异常站表格时，将 `@deepseek-ai/dsh-experimental-tool-weather` 与它一起挂载。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

`scene_control` 发出 `ui_actions` envelope，绝不直接操作 Cesium。站点渲染从 `@deepseek-ai/dsh-experimental-weather-data` 读取共享 snapshot，而 GeoJSON 图层由本包本地拥有。浏览器农业场景包在执行前校验 action tag。

地块 fly-to 会根据本地 `parcels` 图层解析名称，并先发出 `scene.render_geojson`，再发出 `scene.fly_to`，因此新打开的场景也能在目标处显示几何。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [weather-data](../weather-data/README.zh.md)——共享站点目录与序列。
- [tool-weather](../tool-weather/README.zh.md)——配套的 weather_query 工具。
- [生成的工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-experimental-tool-scene)——scene_control schema。

-----

<a id="model-experience"></a>
## 模型体验

### scene_control

#### 模型看到什么

模型会看到 `scene_control` schema，其中动作覆盖打开、关闭、渲染站点、定位站点或地块、高亮站点、清空场景、渲染 GeoJSON 与切换图层显隐。加载站点与高亮异常站的确认文本会把读数标记为模拟数据，并给出演示规则版本。

#### Token 影响

固定工具 schema 会增加请求前缀成本。工具调用向模型返回紧凑文本；站点目录与 GeoJSON FeatureCollection 通过 `datasets` 交给 UI。

#### KV Cache 影响

包版本与 schema 不变时，请求前缀保持稳定。工具结果追加在可复用请求前缀之后。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **仅 demo 场景**——站点与 GeoJSON 数据固定为青铜峡 demo。
- **UI 专用动作**——发出的 `ui_actions` 需要农业场景浏览器 dispatcher。
- **地块相机目标为近似值**——地块 fly-to 使用外环 bounding-box 中心。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

无。

</details>
