---
kind: upgrade-guide
description: "农业服务移除两个旧实况图兼容工具，并把原始数据读取器（案例、网格切片、实况、知识、风险规则）保留为脚本绑定而非普通目录工具。"
---

# 农业工具目录精简

[English](guide.md) | 中文

## 变更

`tool-agri-service` 不再注册 `get_current_observation_chart` 和 `restore_previous_observation_chart`，它们读取的 `agriDashboardChart` 会话投影一并移除。当前看板状态和撤销改用 `get_dashboard_state` 与 `undo_dashboard_change`。

`search_case_archive`、`read_case_archive` 和 `read_case_archive_source` 不再是普通工具，但仍是 `run_agri_analysis` 的脚本绑定。对话改用 `search_agri_cases`、`get_agri_case` 和 `get_agri_case_source`，它们标注模拟来源并携带呈现元数据。

原始数据读取器 `read_weather_grid_slice`、`read_observations`、`list_knowledge_documents`、`read_knowledge_document`、`read_knowledge_chunks`、`read_agri_risk_rules`、`search_knowledge_archive` 同样改为脚本绑定，以缩小模型可见目录。脚本仍通过 `tools.*` 调用；对话使用同一接口上的限幅摘要与呈现工具。

直接挂载本包的仓库外 preset、调用被移除名称的历史记录，以及录制的工具 schema 夹具会受影响。会话在日志中保留工具声明，仍可回放。

## 迁移

1. 用 `get_dashboard_state` 替换 `get_current_observation_chart` 调用；用 `undo_dashboard_change` 替换 `restore_previous_observation_chart`。
2. 在提示、preset 和评测集中，用 `search_agri_cases` 替换 `search_case_archive`，用 `get_agri_case` 替换 `read_case_archive`，用 `get_agri_case_source` 替换 `read_case_archive_source`。
3. 脚本用法不变：`await tools.search_case_archive({ query, top_k })`、`await tools.read_case_archive({ case_id })` 和 `await tools.read_case_archive_source({ case_id, document_id })` 在 `run_agri_analysis` 内仍可用。
4. 从任何读取旧图表历史的代码中移除 `agriDashboardChart`。
5. 把对原始读取器的直接调用移入 `run_agri_analysis` 脚本（`await tools.read_weather_grid_slice(...)`、`await tools.read_observations(...)` 等）；它们不在目录中，但仍是脚本绑定。
6. 列出已挂载工具确认迁移：兼容工具名、案例原始读取名与原始数据读取名均不存在，而 `run_agri_analysis` 仍把它们暴露为绑定。