# Agent Note: Agri-scene weather tool split

Status: implemented
Archived: 2026-12-11

[English](2026-09-22-agri-scene-weather-tool-split.md) | 中文

## Problem

青铜峡农业场景原型最初由一个 `@deepseek-ai/dsh-experimental-tool-scene` 包同时挂载 `scene_control` 与 `weather_query`。这让 preset 通过一个包行暴露两个模型工具，也把地图站点 payload、天气图表 payload 与按 session 固定的 mock 数据留在同一个插件里。包名不再匹配模型工具集合，未来 preset 作者也无法独立选择场景控制与天气查询。

## Decision

农业场景工具集拆成三个实验包：

- `@deepseek-ai/dsh-experimental-weather-data` 拥有 mock 青铜峡站点目录、24 小时序列、异常标记、摘要 helper 与按 session 缓存的 snapshot。
- `@deepseek-ai/dsh-experimental-tool-scene` 只注册 `scene_control`，并且只在为场景渲染站点目录 dataset 时使用共享数据包。
- `@deepseek-ai/dsh-experimental-tool-weather` 只注册 `weather_query`，并使用同一个共享数据包生成天气摘要、图表、站点定位动作与异常站表格。

standard preset 同时挂载两个工具包。浏览器农业场景 UI 仍是一个工作区，因为它消费来自两个工具的同一类 `ui_actions` 与 datasets。

## Alternatives considered

**让 `weather_query` 获取数据再传给 `scene_control`。** 拒绝，因为模型侧工具是并列注册，不是内部调用图。用户可以不要求天气分析而直接要求打开场景或显示站点，因此 `scene_control` 必须能自行渲染站点几何。

**在两个工具包中复制 mock 数据。** 拒绝，因为两个独立 snapshot 生成器可能让同一 session 中的地图目录与图表序列不一致。

**同时拆分 Web UI。** 拒绝，因为当前 UI 是一个农业工作区。它一起拥有 Cesium 场景、图表 dock 与工具行；拆分运行时工具不要求拆成两个浏览器面板。

## Consequences

Preset 作者可以独立挂载场景控制与天气查询，而 standard preset 继续保留两者。共享数据包不是真实天气服务；它是 demo 数据集与内存 session snapshot 的库。未来 provider-backed 天气能力只有在同时保留两个工具依赖的站点目录与 session 一致性时，才能替换它。
