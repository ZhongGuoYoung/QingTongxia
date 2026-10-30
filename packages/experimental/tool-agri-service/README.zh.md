---
description: "用于可追溯 P023 三天农业气象演示的七个 FastAPI 后端工具。"
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-agri-service

[English](README.md) | 中文

## 概述

本实验包用于通过独立启动的 FastAPI 业务服务运行固定 P023 三天高温风险流程。地块、生育期、预报、确定性规则、专报模板、初稿生成和模拟知识由 FastAPI 管理；模型工具、持久化呈现元数据以及 Cesium/ECharts/专报指令由 DSH 管理。

## 目录

- [使用本包](#use-this-package)
- [工具](#tools)
- [失败行为](#failure-behavior)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发说明](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

先启动 FastAPI 服务，再在提供 `ctx.tools` 的 composition 中挂载插件：

```yaml
- id: tool-agri-service
  name: '@deepseek-ai/dsh-experimental-tool-agri-service'
  config:
    baseUrl: http://127.0.0.1:8000
```

`baseUrl` 缺省为 `http://127.0.0.1:8000`，`requestTimeoutMs` 缺省为 `30000`。

-----

<a id="tools"></a>
## 工具

- `show_agricultural_overview` 返回同一模拟快照时刻的全部地块和站点。
- `get_plot_details` 返回地块属性和 GeoJSON 边界。
- `get_growth_stage` 返回场景日期或显式日期对应的唯一生育期。
- `get_weather_forecast` 返回预报批次标识，并通过 `dataset_ref` 将完整逐小时时间序列交给图表。
- `assess_heat_risk` 必须接收前序返回的预报批次和生育期记录标识，并接受与预报一致的 48 或 72 小时时窗。风险等级由 FastAPI 计算，模型只负责解释。
- `generate_weather_service_report` 要求 FastAPI 重新校验这些标识并生成模板章节、结构化事实、来源、模拟数据标识和人工审核要求。其呈现元数据会在当前图表下方打开专报。
- `search_agrometeorological_knowledge` 返回按地块、生育期和灾种过滤且带来源的模拟知识。

每个成功结果都在模型可见摘要中包含服务端 `trace_id`。证据、图表数据集和专报初稿保存在工具呈现元数据中。P023 三天流程在预报、风险和专报调用中原样传递 `72`，且不更换预报批次标识。

-----

<a id="failure-behavior"></a>
## 失败行为

网络故障、非成功 HTTP 响应、无效 JSON 和缺少必需字段的响应都会使工具调用失败。依赖步骤必须停止，不能构造替代风险结果。

-----

<a id="model-experience"></a>
## 模型体验

### 农业服务工具

#### 模型看到的内容

模型会收到 7 个职责明确的 schema。P023 流程在调用之间显式传递 `plot_id`、`forecast_run_id`、`growth_record_id`、`hours` 和 `trace_id`。风险等级、专报正文、事实和来源标识均来自 FastAPI；模型不得重新计算或替换。

#### Token 影响

工具结果把完整逐小时序列和专报数据保存在持久化呈现数据集中。模型只接收生成回答所需的摘要、标识、风险证据和专报章节正文，不在对话记录中嵌入完整 UI 载荷。

#### KV Cache 影响

包配置和工具描述不变时，schema 前缀保持稳定。结果数据追加在可复用前缀之后。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与后续工作

- **演示范围** — 服务依赖统一的青铜峡模拟数据，并把生成的专报标记为模拟数据且需要人工审核。
- **外部服务** — 配置的 FastAPI 服务不可用或返回无效响应时，工具调用失败。
- **模型路由** — 自然语言工具选择仍需配置模型提供方；确定性的工具和 UI 测试不能替代真实提供方验证。

<a id="dev-note"></a>
### 开发说明

<details>
<summary>维护者工作上下文——点击展开</summary>

无。

</details>
