---
description: "提供可追溯数据、受控图表和共享持久看板状态的 FastAPI 后端农业气象工具。"
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-agri-service

[English](README.md) | 中文

## 概述

本实验包用于通过独立启动的 FastAPI 业务服务执行农业气象查询。地块、生育期、预报、确定性规则、专报模板、初稿生成和模拟知识由 FastAPI 管理；模型工具、持久化当前地块和呈现元数据以及 Leaflet/ECharts/专报指令由 DSH 管理。

## 目录

- [使用本包](#use-this-package)
- [工具](#tools)
- [失败行为](#failure-behavior)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发说明](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

使用 `get_growth_stage_topic` 按地块和日期查询父母本、下一阶段、花期区间和核定状态。阈值建议仅供参考，花窗分别标记起止日期是否实测。

先启动 FastAPI 服务，再在提供 `ctx.tools`、`ctx.sessionProjections` 和 `ctx.agriDashboard` 的 composition 中挂载插件：

```yaml
- id: tool-agri-service
  name: '@deepseek-ai/dsh-experimental-tool-agri-service'
  config:
    baseUrl: http://127.0.0.1:8000
```

`baseUrl` 缺省为 `http://127.0.0.1:8000`，`requestTimeoutMs` 缺省为 `30000`。

`present_agri_analysis` 交付脚本计算的标量行、列标签、来源说明及可选柱状图或折线图。`maxAnalysisRows` 限制每次结果持久化的行数，默认1000。折线图要求原始时间带时区且严格递增，空值保留为缺测。工具使用操作员授权重新读取关联评估，再提供真实地块边界和风险着色；同一地块的重复评估、超出可见目录的地块会被拒绝。该工具也是 `run_agri_analysis` 的脚本绑定，程序在计算行数据的同一段程序内交付图表。产品工具保留完整草稿元数据供对话预览，并使用操作员授权。

-----

<a id="tools"></a>
## 工具

挂载 TypeScript 程序运行环境后，可以使用 `run_agri_analysis` 通过农业服务读取地块边界、预报时序、站点实况和已保存的评估。脚本只能调用工具描述中列出的绑定；`get_weather_forecast`、`evaluate_agri_risk` 等其他目录工具仍是脚本命名空间之外的独立调用工具。单地块分析前用 `tools.get_plot_details` 确认地块，区域遍历用 `tools.list_plots` 读取目录。工具描述附有常用绑定的返回结构速查和一段逐块聚合范例，脚本直接按速查字段取数，不再花一步探结构。制作区域风险图时，程序评估操作员有权访问的地块，再将评估编号和未完成评估的地块传给 `render_agri_thematic_map`。追问更改筛选条件时可复用评估结果。地图卡片提供 PNG 预览和下载，程序写入工作区的表格可用 `present` 交付。

这些数据绑定注册为普通工具，但原始数据读取器仅限脚本以缩小模型可见目录：历史案例读取器、`read_weather_grid_slice`、`read_observations`、`list_knowledge_documents`、`read_knowledge_document`、`read_knowledge_chunks`、`read_agri_risk_rules`、`search_knowledge_archive`。覆盖网格可用性、官方预警、站点目录、原生网格切片、坐标预报、入库知识检索、文档元数据与分页原文切块、历史案例和风险规则。所有绑定使用当前操作员在所配置业务服务上的授权。`get_agri_data_availability`、`read_grid_point_forecast`、`list_plots`、`read_forecast` 的直接调用为模型渲染限幅摘要，脚本绑定返回无损数据。`read_grid_point_forecast` 接受含边界的 `start_time`/`end_time` 有效时间窗，返回前过滤 `rows` 与 `series`；缺少时区偏移的边界在发起请求前失败。`assess_plot`、`evaluate_agri_risk`、`read_forecast`、`get_weather_forecast` 接受同样的含边界时间窗，把结果锚定到请求时段而非陈旧批次起点；后端按批次覆盖校验，越界拒绝，仅传 `hours` 的调用锚定到当前时间（不早于批次起报），须在批次覆盖内。脚本实况读取使用统一历史实况接口，站点目录和历史案例保留服务返回的模拟来源标记。可用性查询每个实况要素最多返回最新200个逐小时批次，并明确该限制。区域分析可读取原生二维切片，也可组合坐标和地块序列。缺测保留空值，各预报要素保留独立起报与有效时间。入库知识检索依赖后端检索流水线。

- `show_agricultural_overview` 返回同一模拟快照时刻的全部地块和站点。
- `get_plot_details` 返回地块属性和 GeoJSON 边界，并在地图定位该地块。它同时是用于单地块确认的脚本绑定；区域遍历改用 `list_plots`，不逐块调用。
- `get_growth_stage` 返回场景日期或显式日期对应的唯一生育期。
- `get_weather_forecast` 查询 1–240 小时真实归档网格预报，报告各要素起报时间和缺少的批次，并通过 `dataset_ref` 将原始有效时间点交给图表。降水默认使用 3 小时累计的 `pre_ots`；明确查询超过 96 小时的预报时，可单独请求 12 小时累计的 `pre_ots_12`。
- `get_station_observations` 查询站点逐时模拟实况，返回观测值、质量标记和实际查询时段，并绘制选定要素。时间范围开始不含、结束包含；不指定时段时，服务以该站最新模拟观测为终点查询前 24 小时。缺测和非正常质量记录在图上断开。
- `compare_station_observations` 按明确指定的同一时段和要素查询多个站点，在共享时间轴和单位的图表中比较；任一请求失败或返回不匹配的时段时整个查询失败。
- `get_dashboard_state` 读取与鼠标手势共享的权威站点、要素、数据类型、具体时间、深度、布局、刷新、保存视图和呈现状态。
- `update_dashboard_state` 只修改明确指定的查询和布局字段；模型后续对话使用它，而不是从聊天记录推断当前状态。
- `undo_dashboard_change` 恢复上一次鼠标、工具栏或模型混合修改及其受控呈现数据。
- `save_dashboard_view` 和 `open_dashboard_view` 管理重新打开同一会话后仍存在的命名视图。
- `get_station_statistics` 返回服务计算的正常质量记录的极值、时间、降水合计及完整情况；不完整时段的降水合计只覆盖有效记录。
- `show_latest_station_weather` 在地图标签和排序图中显示各制种玉米气象站的最新整点要素；离线或无数据站不伪造数值。
- `show_seed_base_stations` 依据地块目录的关联站点筛选制种基地站点并缩放地图。
- `find_nearby_stations` 用坐标计算相邻有效站，返回的完整站点列表交给多站对比工具。
- `show_station_data_status` 列出离线、无数据和超过指定延迟阈值的站点、最后观测时间及延迟小时数。
- `compare_station_precipitation_totals` 比较服务端计算的指定具体时段各站累计降水，并明确标出不完整站点。
- 历史实况和多站对比支持20厘米土壤水分；历史曲线标注有效记录的最高、最低值及发生时间。
- 站点实况和预报时间序列进入看板前必须通过整点、严格递增校验，否则工具失败。
- `assess_agrometeorological_risk` 评估指定或由适用规则唯一确定的高温、低温或风雨倒伏风险，结果仅覆盖本次灾种。
- `assess_heat_risk` 必须接收前序返回的预报批次和生育期记录标识，并接受与预报一致的 1 至 72 小时时窗。风险等级由 FastAPI 计算；模型负责解释，仅在用户要求时给出建议。
- `generate_weather_service_report` 仅用于用户明确要求专报、报告或初稿；仅查询风险或预报时不调用。该工具要求 FastAPI 重新校验这些标识并生成模板章节、结构化事实、来源、模拟数据标识和人工审核要求。其呈现元数据会在当前图表下方打开专报。
- `search_agrometeorological_knowledge` 返回按地块、生育期和灾种过滤且带来源的模拟知识。
- `search_agri_cases` 检索模拟案例和引用片段；`get_agri_case` 与 `get_agri_case_source` 分别读取详情和原文。缺失的效果和父母本进程保持未知，结果携带案例版本和模拟标记。模拟案例编号可以使用 `HT-004`、`LT-001` 或 `WR-001` 简写。案例结果将服务响应保存在呈现元数据中，供会话回放。

每个成功的 FastAPI 查询都在模型可见摘要中包含服务端 `trace_id`。证据、图表数据集和专报初稿保存在工具呈现元数据中。预报、风险和专报调用原样传递选定的时长，且不更换预报批次标识。

站点实况、对比和预报结果还会把准确查询条件和受控呈现提交到 `ctx.agriDashboard`。相对时段以具体 ISO 起止时间存储，同时保留预设供显示和刷新决策使用。

普通对话与分析脚本共享同一份 `get_station_statistics` 定义。脚本通过 `tools.get_station_statistics` 调用，统计读取与 `read_observations` 相同的统一实况接口。`data.metrics.temperature_c.minimum` 和 `minimum_time` 分别为最低温及出现时间，质量过滤、缺测数量与完整性由服务端计算。

-----

<a id="failure-behavior"></a>
## 失败行为

气象 HTTP 读取器在校验工具输出前，将 GRIB 派生 JSON 中的带符号零规范为普通零。其余数值、缺测空值和原始时间保持不变。

网络故障、非成功 HTTP 响应、无效 JSON 和缺少必需字段的响应都会使工具调用失败。依赖步骤必须停止，不能构造替代风险结果。

-----

<a id="model-experience"></a>
## 模型体验

### 农业服务工具

#### 模型看到的内容

模型会收到职责明确的工具 schema。P023 流程在调用之间显式传递 `plot_id`、`forecast_run_id`、`growth_record_id`、`hours` 和 `trace_id`。风险等级、专报正文、事实和来源标识均来自 FastAPI；模型不得重新计算或替换。

#### Token 影响

预报工具把完整逐小时序列和专报数据保存在持久化呈现数据集中。站点实况工具将查询记录和质量标记提供给模型。

#### KV Cache 影响

包配置和工具描述不变时，schema 前缀保持稳定。结果数据追加在可复用前缀之后。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- **演示范围** — 服务依赖统一的青铜峡模拟数据，并把生成的专报标记为模拟数据且需要人工审核。
- **外部服务** — 配置的 FastAPI 服务不可用或返回无效响应时，工具调用失败。
- **模型路由** — 自然语言工具选择仍需配置模型提供方；确定性的工具和 UI 测试不能替代真实提供方验证。
- **保存视图范围** — 命名视图属于当前会话，不是可在新会话之间共享的用户级视图库。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

无。

</details>
