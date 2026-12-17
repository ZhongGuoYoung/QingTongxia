# Agent Note: Weather query latest metric filter

Status: implemented
Archived: 2026-12-11

[English](2026-09-22-weather-query-latest-metric-filter.md) | 中文

## Problem

`weather_query` 过去把 `latest` 当作完整站点概览处理。用户只问 `P023` 气温时，仍可能看到湿度、风速、降水和土壤湿度，因为工具总是返回全部指标卡字段。

## Decision

`latest` 接受与 `timeseries` 相同的 `metrics` 子集词表。调用包含 `metrics` 时，工具会把中文结果文本和 `weather_metric_cards` 动作都限制到这些指标。省略 `metrics` 或指标无效时，`latest` 保留五项指标概览。

工具 schema 会提示模型：用户只问单项最新读数时，只传该指标。Dataset 仍携带站点记录，但图表 payload 拥有要渲染的指标子集。

## Testing

`packages/experimental/tool-weather/tests/tool-weather.spec.ts` 覆盖了缺省五项 `latest` 指标卡，以及只查气温的 latest 查询。

## Consequences

浏览器 dispatcher 不需要新增 action 或布局变更。前端正确性仍依赖 `weather_metric_cards` 遵守 payload 中的 `metrics` 列表。
