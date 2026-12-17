---
kind: upgrade-guide
description: "生育期监测要求明确的日值统计来源和转期任务身份，气象灾害研判移出模块二。"
---

# 长势监测分析查询

[English](guide.md) | 中文

## 变更

`agriDashboard.fetchGrowthMonitor` 使用 `with_weather=false&with_statistics=true` 查询客观日值统计。每个地块提供 `statistics_source`，包含来源种类、站点、生产日和不可用原因。生育区间要求提供 `source_kind`、`start_observed`、`end_observed` 和 `is_reference`。模块二显示花期时间匹配，不再请求逐日灾害检查或显示灾害等级。灾害页面接收生育期上下文，但仍为占位页。

转换待办在预计起期前5天至转换日保留。处理对应地块、亲本、阶段和预计起期；日历依据更正后重新核对。旧的仅按日期记录的处理保留在历史中，不自动处理这些任务。

## 迁移

1. 更新 Web 客户端前，先部署支持 `with_statistics` 的 QTX_server。确认日值不可用时，监测响应仍提供 `statistics_source`。
2. 通过 `fetchGrowthWeatherSeries` 读取气象轨道，传入监测版本、日期范围和明确的分析基准日。遇到 409 冲突时刷新监测数据。`fetchGrowthFloweringAnalysis` 保留给灾害评估调用方。
3. 自定义区间生产方补充四个依据字段。周年方案区间标记为参考，不据此认定已观测起止端点或生成实际阶段统计。
4. 转期处理请求包含 `stage_code` 和 `onset`。旧任务重新核对一次；遇到 `STALE_GROWTH_REMINDER` 时刷新，不处理过期起期。
5. 确认生产日期播放更新对应日值小计，缺测保持缺口，模拟数据有明确标识。不根据时间匹配推断常年值或授粉成功。
