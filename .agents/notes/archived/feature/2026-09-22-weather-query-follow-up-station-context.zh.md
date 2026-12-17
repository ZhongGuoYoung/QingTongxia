# Agent Note: Weather query follow-up station context

Status: implemented
Archived: 2026-12-11

[English](2026-09-22-weather-query-follow-up-station-context.md) | 中文

## Problem

`weather_query` 工具过去要求每次 `timeseries` 调用都携带 `stationId`。用户先问 `P023` 气温，再追问 `加上降水和风速` 时，能否成功主要依赖模型记住并再次发送 `stationId`。如果模型省略站点，工具会返回缺少参数，尽管同一 session 刚完成过单站天气查询。

## Decision

`@deepseek-ai/dsh-experimental-tool-weather` 注册 host-only 的 `weatherQueryContext` session projection。该 projection 折叠已提交的 `tool/call` 与 `tool/result` 事件，把成功的 `weather_query` 结果与调用参数配对，并保存最近一次成功单站 `latest` 或 `timeseries` 调用中的站点。

`timeseries` 会优先使用显式 `stationId`。调用省略 `stationId` 时，它从同一 session 读取 `weatherQueryContext.lastSingleStationId`。其他参数不推断：指标仍来自当前调用，多站 `compare` 调用也不会设置单站上下文。

该 projection 避免新增同步 Session 历史读取，并且在 resume 后仍可由持久事件重建。它也避免了进程本地缓存，因为那类缓存无法在 session 恢复后保留上下文。

## Testing

`packages/experimental/tool-weather/tests/tool-weather.spec.ts` 覆盖了没有上下文时仍提示缺参，以及后续 `timeseries` 成功复用最近一次成功单站天气查询的站点。

## Alternatives considered

**在 `execute` 中扫描 `Session.snapshotEvents()`。** 拒绝，因为生产代码禁止新增同步 Session 历史读取调用。Projection state 是受支持的 host 读取路径。

**在插件内部维护 `WeakMap<Session, StationId>`。** 拒绝，因为该值不能在 session resume 后从 session log 重建。

**从上一轮查询合并缺省指标。** 轻量版本拒绝该方案，因为当前追问已经可以发送请求的指标。推断指标会增加歧义，也不是回答 `加上降水和风速` 的必要条件。

## Consequences

追问站点补全只会在一次成功的单站天气工具结果已提交后生效。绕过 agent-loop 日志的直接工具执行，需要测试或调用方提供等价的已提交事件。挂载 weather tool 的 preset 也必须挂载 `@deepseek-ai/dsh-session-projection`。
