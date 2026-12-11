---
description: "将标准农业演示从进程内模拟工具迁移到 FastAPI 后端的可追溯流程。"
kind: "upgrade-guide"
---

# FastAPI 后端农业演示工具

[English](guide.md) | 中文

## 变更

标准 Web profile 现在挂载 `@deepseek-ai/dsh-experimental-tool-agri-service`，同时挂载 `tool-rag-search`，不再挂载 `tool-scene` 和 `tool-weather`。运行 P023 演示前，需要在 `http://127.0.0.1:9000` 启动青铜峡 FastAPI 服务。

## 迁移

1. 将直接调用 `scene_control` 和 `weather_query` 的位置改为 `show_agricultural_overview`，或依次调用 `get_plot_details`、`get_growth_stage`、`get_weather_forecast`、`assess_heat_risk`。高温、低温或风雨倒伏场景使用 `assess_agrometeorological_risk`，检索知识时使用 `rag_search`，明确要求专报时使用 `generate_weather_service_report`。
2. 原样向后传递返回的 `trace_id`、`forecast_run_id`、`growth_record_id` 以及选定的 1 至 72 小时时窗，并保留专报的模拟数据和人工审核标识。
3. 启动 FastAPI 服务并请求 P023 三天专报，确认结果包含 72 小时预报、`RULE-HT-01`、模拟数据和需人工审核标识。仍需旧场景或天气工具的部署可以在标准 profile 之外显式挂载对应包。
4. 自定义 composition 挂载 `tool-agri-service` 时还须提供 `sessionProjections` 和 `agriDashboard`；确认插件加载成功，并在点击地图站点后由 `get_dashboard_state` 返回同一站点。命名视图随同一会话重新打开，不是用户级全局视图库。
