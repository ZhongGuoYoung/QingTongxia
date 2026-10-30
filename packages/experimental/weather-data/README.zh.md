---
description: "供实验性场景与天气工具共享的青铜峡 mock 气象站数据。"
kind: "package-library"
---

# @deepseek-ai/dsh-experimental-weather-data

[English](README.md) | 中文

## 概述

本包为实验性农业场景工具提供一份共享 mock 气象站数据。它生成站点目录、逐时序列、异常标记、统计摘要与按 session 固定的 snapshot，让地图工具与图表工具在同一 session 中报告同一批读数。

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

从包根导入数据 helper。本包没有需要挂载的 Cordis 插件行。

```ts
import { createWeatherSnapshot, weatherSnapshotFor } from '@deepseek-ai/dsh-experimental-weather-data'
```

`createWeatherSnapshot(now)` 返回锚定到给定整点小时的确定性站点目录、上报站点序列、当前异常标记、24 小时过程风险与元数据。元数据标识模拟观测来源、场景、Asia/Shanghai 时区、观测窗口与 `demo-rules-1` 规则版本。`weatherSnapshotFor(exec)` 在工具调用提供 `exec.agent.session` 时按该 session 缓存首次创建的 snapshot；没有 session 的调用会获得一份新的 snapshot。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

本包只拥有 mock 数据逻辑。站点 seed 定义五个青铜峡站点，带 seed 的 PRNG 在固定 Asia/Shanghai 时区生成平滑的 24 小时行，`demo-rules-1` 阈值分别生成当前异常标记与 24 小时过程风险。在线站点状态由当前异常派生；离线站保留几何信息，但 `observedAt` 与 `latest` 均为 `null`，也没有序列条目。

Session snapshot 使用 `WeakMap<object, WeatherSnapshot>`，以 Agent session 对象为键。这样 `scene_control` 的站点 payload 与 `weather_query` 的图表 payload 可以保持一致，而两个工具包不需要彼此依赖。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [tool-scene](../tool-scene/README.zh.md)——渲染站点目录与 GeoJSON 场景图层。
- [tool-weather](../tool-weather/README.zh.md)——把共享 snapshot 转成 weather_query 结果。

-----

<a id="model-experience"></a>
## 模型体验

### 共享天气数据

#### 模型看到什么

本包本身不直接让模型看到内容。模型可见 schema 与结果文本由消费本库的工具包拥有。

#### Token 影响

本包自身没有影响。消费者可以把摘要读数放入文本，并把完整序列放入工具 `datasets`。

#### KV Cache 影响

本包自身没有影响。请求前缀成本由消费方工具 schema 决定。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **仅 mock 数据集**——不涉及外部站点 API、持久化或凭据。
- **单一区域**——站点 id 与坐标固定为青铜峡 demo。
- **内存 session 缓存**——snapshot 会随进程重置，不是持久会话数据。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

无。

</details>
