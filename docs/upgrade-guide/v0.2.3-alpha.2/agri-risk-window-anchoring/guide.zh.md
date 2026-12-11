---
kind: upgrade-guide
description: "农业风险与地块预报工具接受显式 start_time/end_time 有效时间窗，使相对时间请求锚定到提问时刻，而非陈旧预报批次的起点。"
---

# 农业风险时间窗锚定

[English](guide.md) | 中文

## 变更

预报网格批次滞后于提问日期（昨天起报的批次仍覆盖未来有效时间）。此前风险工具只接受 `hours`，后端把窗口锚定到批次第一个有效时间，导致"未来24小时"渲染的是批次前24小时（已过去）。

`assess_plot`、`evaluate_agri_risk`、`read_forecast`、`get_weather_forecast` 现接受可选 `start_time` / `end_time`（带时区 ISO，含边界）。后端 `/api/v1/risks/evaluate` 与 `/api/v1/weather/forecasts` 将其透传给网格预报查询，从批次完整序列中切出请求窗口并校验是否落在批次覆盖内。评估的 `window_start` / `window_end` 与预报的 `valid_from` / `valid_to` 随之反映请求窗口。仅传 `hours` 的调用维持旧的批次起点锚定。

## 迁移

1. 相对时间请求（"未来N小时"）用 time-context 解析当前时间，传显式 `start_time` / `end_time`；用户指定的绝对时段原样传入。
2. 起止须落在批次有效覆盖内。越界返回 `GRID_WINDOW_OUT_OF_COVERAGE`（404）并给出可用范围；缺一个边界返回 `GRID_WINDOW_INCOMPLETE`（400）。不要静默截断。
3. 结果标注批次起报时间与覆盖范围，避免把陈旧批次误读为实时。
4. 验证：在批次起报日之后请求一个未来窗口，有效时段应从请求时刻开始，而非批次起点。
