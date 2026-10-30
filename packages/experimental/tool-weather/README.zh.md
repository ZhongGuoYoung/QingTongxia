---
description: "实验性 weather_query 工具，用于青铜峡站点摘要、图表与异常站表格。"
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-weather

[English](README.md) | 中文

## 概述

本包让模型按最新读数、24 小时序列、多站对比或异常状态查询青铜峡 demo 气象站。结果包含简短模型文本，以及供农业场景浏览器工作区使用的 UI actions 与 datasets。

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

在已经提供 `ctx.tools` 与 `ctx.sessionProjections` 的 preset 中挂载插件：

```yaml
- id: tool-weather
  name: '@deepseek-ai/dsh-experimental-tool-weather'
```

插件注册一个模型侧工具：`weather_query`。standard preset 会把它与 `@deepseek-ai/dsh-experimental-tool-scene` 一起挂载，因此天气结果也可以在场景工作区中定位与高亮站点。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

工具从 `@deepseek-ai/dsh-experimental-weather-data` 读取 snapshot。`latest` 与 `timeseries` 会先渲染站点目录，再定位请求的站点，因此地图拥有执行 `scene.fly_to` 与 `scene.highlight` 动作所需的几何信息。`latest` 缺省返回全部当前指标；模型请求指标子集时，文本与指标卡都会限制到 `metrics`。`timeseries` 报告观测窗口、统计量、过程风险依据、模拟来源与规则版本。`abnormal` 报告可选 `stationId` 或全网的当前异常依据。离线站点仍会在地图上定位，但不会发出图表渲染或当前读数 dataset。

工具还会注册 host-only 的 `weatherQueryContext` session projection。它跟踪最近一次成功的单站 `weather_query` 调用，因此后续 `timeseries` 调用可以省略 `stationId` 并继续使用同一站点。该 projection 来源于已提交的 `tool/call` 与 `tool/result` 事件，不会从多站对比中推断站点。

工具结果在 `presentationMeta` 中使用 `ui_actions` envelope。Web 农业场景包拥有 action 执行、图表渲染与表格渲染。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [weather-data](../weather-data/README.zh.md)——共享 mock weather snapshot。
- [tool-scene](../tool-scene/README.zh.md)——配套的 scene_control 工具。
- [生成的工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-experimental-tool-weather)——weather_query schema。

-----

<a id="model-experience"></a>
## 模型体验

### weather_query

#### 模型看到什么

模型会看到 `weather_query` schema，其中 `query` 可取 `latest`、`timeseries`、`compare` 与 `abnormal`，并可带站点 id、指标与 annotation 文本。`abnormal` 接受 `stationId`，让专报只引用目标站依据。渲染后的最新值与序列结果会标识观测时间或窗口、模拟来源与规则版本；风险结果包含观测值、单位、比较关系、阈值与发生时间。单指标最新读数请求应只在 `metrics` 中传入该指标。

#### Token 影响

固定工具 schema 会增加请求前缀成本。工具调用向模型返回紧凑文本；完整序列、目录与表格行通过 `datasets` 交给 UI。

#### KV Cache 影响

包版本与 schema 不变时，请求前缀保持稳定。工具结果追加在可复用请求前缀之后。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **仅 demo 数据**——所有读数都来自共享 mock 数据集。
- **UI 专用动作**——发出的 `ui_actions` 只有在实现农业场景 dispatcher 的客户端中才有用。
- **中文模型文本**——工具描述与渲染摘要目前服务于青铜峡 demo，使用中文。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

无。

</details>
