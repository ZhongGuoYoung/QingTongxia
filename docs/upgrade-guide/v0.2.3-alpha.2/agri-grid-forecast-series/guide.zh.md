---
kind: upgrade-guide
description: "农业预报工具和格点序列改用按日期选择的原生网格批次，不再使用逐时模拟预报和截断的格点序列。"
---

# 农业网格预报序列

[English](guide.md) | 中文

## 变更

`get_weather_forecast` 现在查询 1–240 小时的归档网格预报。OTS 要素使用前一业务日的批次，其他要素使用当日批次，并报告缺少的批次。图表使用各要素实际有效时间，降水默认采用 3 小时累计的 `pre_ots`。格点序列 HTTP 响应不再限制为前 240 个时间点，并增加原生 `series` 和 `product_runs` 字段。

## 迁移

1. 如果流程需要模拟场景预报，请明确调用业务服务的 `/api/v1/weather/forecast`；`get_weather_forecast` 现在向 `/api/v1/weather/forecasts` 传入 `source_preference=grid_forecast`。
2. 从格点序列响应的 `series[product_code]` 和 `product_runs[product_code]` 读取原始采样值及各自起报时间。不要假设每个要素在每个时刻都有值，或共用一个 `forecast_run_id`。
3. 明确查询超过 96 小时的降水时，向 `get_weather_forecast` 传入 `precipitation_product: "pre_ots_12"` 且 `hours > 96`。将结果标为 12 小时累计，并与默认的 3 小时累计 `pre_ots` 分开。
4. 查询地块预报，确认 `product_runs.tem_ots.issue_time` 与 `product_runs.rhu.issue_time` 分别符合各自起报日，且 `valid_time` 未被改写。
