# Agent Note: 将制种玉米 RAG 检索实现为一个经过校验的工具

Status: implemented

[English](2026-10-10-seed-corn-rag-search-tool.md) | 中文

## 问题

青铜峡制种玉米知识系统在本地 FastAPI 进程中运行 embedding、FAISS、BM25、RRF 与 reranker 管线。Agent 需要使用其中的证据，同时不能把 Python 与 GPU runtime 导入 Harness、信任任意 HTTP JSON，或让检索耦合到某一个已配置的模型提供方。

当前知识记录支持生育期和灾害类型过滤。服务接受地区和年份参数，但这些记录无法匹配，因此向模型公开这些参数会使原本有效的查询得到空检索结果。

## 决策

`@deepseek-ai/dsh-experimental-tool-rag-search` 直接在 `ctx.tools` 上注册可选启用的 `rag_search` 工具。插件拥有可配置的受信任 HTTP 基础 URL、单次尝试超时、完整工具预算、重试次数、响应字节上限与缺省证据数。它不会启动或管理独立部署的 FastAPI 进程。

工具向 `/v1/retrieve` 发送完整问题，以及可选的生育期和灾害类型过滤条件。在知识记录能够匹配地区和年份之前，它不会在模型 schema 中提供这两个参数。它会显式发送 `top_k`，缺省为五，并接受五到八。

外部响应必须通过经过校验的 JSON 边界，才能成为规范工具值。校验覆盖每个过滤条件、证据、来源、分数、耗时和计数字段，并要求 `retrieval_info.returned` 等于证据数组长度。字节上限在 JSON 解析前生效。网络故障、单次尝试超时与 HTTP 500 响应可以在配置次数内重试；调用方取消与非瞬态状态码不会重试。

Native 渲染包含每条选中证据的文本、知识 id 与文档标识。它不会把分数、耗时和服务器路径写入模型文本，但会在规范值中为程序调用方保留这些字段。渲染器会把证据标记为外部不可信数据，防止知识库内容成为模型指令。

本包不会加入 shipped 缺省 composition。部署方在安排好检索服务生命周期与可信端点后显式挂载它。

## 考虑过的替代方案

**立即引入 Service Definition、HTTP provider 与工具 consumer。** 一个已部署后端与一个当前 consumer 不足以证明可替换 provider contract 的必要性。出现另一个 provider 或同进程 consumer 时，可以把单插件拆成完整能力接缝。

**不校验就返回 FastAPI 响应。** HTTP JSON 是外部输入，可能发生字段漂移、截断或不兼容。直接传递会把失败推迟到模型渲染或生成的 PTC 调用方，并会保留无上限的数据。

**在工具进程内运行 embedding 与 reranking。** 这会在 Node 中复制 Python 模型栈与 GPU 生命周期，而不是保留经过独立测试的检索服务。

**因为 HTTP 请求接受地区和年份就公开它们。** 当前记录无法满足这些过滤条件。隐藏它们可以防止模型意外强制产生空候选集合。

**向模型渲染全部响应诊断。** Dense、sparse、fusion、reranker、耗时与服务器路径字段会消耗上下文，但不能帮助回答。它们仍可通过规范值获取，而 Native 渲染只投影回答证据与引用。

## 验证

包测试会通过真实工具注册表和 Loader 所有的 `cordis.yml` composition 执行工具。Loopback 服务器使用分配器选择的端口，覆盖成功、空证据、受支持过滤条件映射、状态失败、重试耗尽、连接与正文流故障、单次尝试超时、调用方取消、无效媒体类型与 JSON、响应字段不一致、字节上限、UTF-8 校验、配置拒绝、展示与 HMR 卸载。聚焦覆盖会执行每条源码语句、分支与函数。

## 后果

Agent 无需修改 `agent-loop` 或模型专用 adapter 即可获得带来源的检索。部署可以保持 Python/GPU 服务独立重启，并通过 Cordis 配置改变其位置。

只有外部进程可达且 schema 兼容时，工具才能回答。未来的鉴权协议需要显式 credential 集成；未来的地区和年份上线需要同时具备服务数据支持和工具 schema 更新。加入其中任何一项都会改变公开且模型可见的 contract。
