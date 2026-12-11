---
name: agri-weather-report
description: 用户明确要求生成农业气象专报、报告或初稿时使用；仅查询地块、预报或风险时不使用。
---

# 农业气象专报与服务产品

1. **确认范围与时段**：明确目标地块（单地块或全部/指定区域地块）、服务对象与预报时长（默认未来 72 小时、`obs_lookback_hours=0`；仅用户明确要求结合过去实况时才传回溯小时数；演示场景须显式传 `scenario_id`）。
2. **获取确定性风险评估**：严禁模型自行计算或推算风险等级。
   - 单地块：查询地块详情、生育期与预报，再调用 `evaluate_agri_risk` 取得 `assessment_id`。
   - 区域多地块：在 `run_agri_analysis` 中调用 `list_plots` 与 `assess_plot` 汇总 `assessment_ids` 与 `unassessed_plot_ids`；已有上一轮评估编号（如点击「用此图起草报告」进入）时用 `read_assessment` 复核，不重复伪造。
3. **检索防御依据与知识引用**：按命中的灾种与生育期，优先调用 `search_agrometeorological_knowledge`（携带前序工具返回的 `trace_id`）或在 `run_agri_analysis` 中调用 `search_knowledge_archive`，提取防御措施并保留每条依据的 `document_id`、`chunk_id` 和 `title`（按需辅以 `search_agri_cases`）。
4. **按需生成专题图与过程图**：需要附图时调用 `render_agri_thematic_map`：生成空间风险图（单地块传 `assessment_id`，多地块传 `assessment_ids` 与 `unassessed_plot_ids`），正式专报还可追加调用 `map_type="element_timeseries"` 生成关键要素时序过程图（叠加当前规则阈值虚线），合并传入 `map_artifact_ids`。
5. **核对模板并生成草稿**：调用 `list_service_templates` 选择模板并确认必填变量后，调用 `generate_service_product_draft` 生成草稿，同时挂载 `assessment_id` 或 `assessment_ids` / `unassessed_plot_ids`、`map_artifact_ids` 与 `knowledge_citations`。
6. **红线与人工审核**：保留服务返回的数值、来源、模拟数据/演示阈值声明及人工审核要求；不得声称草稿已签发或发布，引导用户在「产品定稿与审核发布台」完成三栏事实/锚点核查、签发与 Word/PDF 导出。前置工具失败时停止，不编造替代结果。
