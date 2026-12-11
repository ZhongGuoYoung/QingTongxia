---
kind: upgrade-guide
description: "实验包 tool-scene、tool-weather 和 weather-data 已撤包；请改挂 tool-agri-service，并从该包导入 action 和 meta。"
---

# 旧农业场景演示包已移除

[English](guide.md) | 中文

## 变更

从 0.2.3-alpha.2 之后的版本开始，`@deepseek-ai/dsh-experimental-tool-scene`、`@deepseek-ai/dsh-experimental-tool-weather` 和 `@deepseek-ai/dsh-experimental-weather-data` 不再发布或随仓库提供。它们暴露的 `scene_control`、`weather_query` 工具及内存模拟气象数据一并移除。标准 Web profile 自 [0.2.1-alpha.4](../../v0.2.1-alpha.4/fastapi-agri-tools/guide.zh.md) 起已改挂 `@deepseek-ai/dsh-experimental-tool-agri-service`，因此照常组装的 profile 不受影响。直接挂载上述包、从 `tool-scene` 导入 `action` 或 `meta`、或导入 `weather-data` 类型的仓库外组合会受影响。用这些工具录制的会话在日志中保留工具声明，仍可回放。

`action`、`meta`、`UiAction`、`UiActionType` 和 `UiActionsMeta` 原样迁入 `@deepseek-ai/dsh-experimental-tool-agri-service`。

## 迁移

1. 在 `cordis.yml`、profile 补丁或 preset 中，把挂载 `tool-scene` 或 `tool-weather` 的行替换为配置了业务服务 `baseUrl` 的 `tool-agri-service` 行；删除 `weather-data` 行（它不注册插件）。
2. 用 `tool-agri-service` 的 `control_agri_map`（地图图层与时间轴）替换 `scene_control` 调用，或改用 `show_agricultural_overview`、`show_latest_station_weather` 和 `get_plot_details`。用 `get_station_observations`、`compare_station_observations` 或 `get_weather_forecast` 替换 `weather_query` 调用。
3. 从 `@deepseek-ai/dsh-experimental-tool-agri-service` 而非 `@deepseek-ai/dsh-experimental-tool-scene` 导入 `action` 和 `meta`，其余符号名称不变。
4. 用业务服务返回的值替换 `weather-data` 的类型（如 `StationSummary`）及其快照 helper；模拟数据集没有替代品。若必须保留旧演示，请锁定包含这些包的最后一个版本。
5. 用 `pnpm dsh --profile web --dump-config` 确认没有名为 `tool-scene`、`tool-weather` 或 `weather-data` 的行，然后打开场景并请求站点图表，验证由 `tool-agri-service` 应答。