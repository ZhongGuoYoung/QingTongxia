---
description: "将标准农业演示从进程内模拟工具迁移到 FastAPI 后端的可追溯流程。"
kind: "upgrade-guide"
---

# FastAPI 后端农业演示工具

[English](guide.md) | 中文

## 变更

标准 Web profile 现在挂载 `@deepseek-ai/dsh-experimental-tool-agri-service`，不再挂载 `tool-scene`、`tool-weather` 和 `tool-rag-search`。运行 P023 演示前，需要在 `http://127.0.0.1:8000` 启动青铜峡 FastAPI 服务。

## 迁移

1. 将直接调用 `scene_control`、`weather_query` 和 `rag_search` 的位置改为 `show_agricultural_overview`，或依次调用 `get_plot_details`、`get_growth_stage`、`get_weather_forecast`、`assess_heat_risk`、`search_agrometeorological_knowledge` 和 `generate_weather_service_report`。
2. 原样向后传递返回的 `trace_id`、`forecast_run_id`、`growth_record_id` 以及选定的 48 或 72 小时时窗，并保留专报的模拟数据和人工审核标识。
3. 启动 FastAPI 服务并请求 P023 三天专报，确认结果包含 72 小时预报、`RULE-HT-01`、模拟数据和需人工审核标识。仍需旧工具的部署可以在标准 profile 之外显式挂载对应包。
