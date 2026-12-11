---
kind: upgrade-guide
description: "农业数据工具渲染限幅的模型可见摘要，read_grid_point_forecast 接受有效时间窗，present_agri_analysis 成为脚本绑定。"
---

# 农业工具输出限幅

[English](guide.md) | 中文

## 变更

四个农业工具的模型可见文本改为摘要，脚本绑定仍返回无损数据：

- `get_agri_data_availability` 每产品渲一行（最新起报时间、有效范围、时刻数、步长），附缺测产品与批次规则，不再输出完整批次 JSON。
- `read_grid_point_forecast` 渲染坐标、批次、行数与各要素极值摘要，不再输出完整对齐序列。新增可选 `start_time` / `end_time`（带时区 ISO，含边界），返回前据此过滤 `data.rows` 与 `data.series`；边界不传入业务查询。
- `list_plots` 渲染地块清单（编号、名称、镇），不再是空确认语，直接调用不再迫使脚本重取。
- `read_forecast` 渲染地块、站点、批次、有效范围与行数，不再是空确认语。

`present_agri_analysis` 加入 `run_agri_analysis` 脚本命名空间，程序交付图表无需把行数据抄进模型手写的工具参数；它仍是目录工具。

## 迁移

1. 曾从这些工具文本输出解析完整 JSON 的工作流，改为在 `run_agri_analysis` 内读取脚本绑定返回值（`tools.get_agri_data_availability`、`tools.read_grid_point_forecast`、`tools.list_plots`、`tools.read_forecast`）；文本现为摘要。
2. 只需子窗口时给 `read_grid_point_forecast` 传 `start_time` / `end_time`；时区偏移非法会在发起 HTTP 请求前失败。
3. 在计算行数据的同一段程序内调用 `tools.present_agri_analysis` 交付分析图表。
4. 验证：直接调用 `list_plots`，结果文本列出全部有权地块编号；带时间窗的 `read_grid_point_forecast` 摘要只报告窗口内的行。
