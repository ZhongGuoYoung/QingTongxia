---
description: "实验性 rag_search 工具，用于查询本地制种玉米 RAG 服务、校验其 HTTP 响应并向模型返回带来源的证据。"
kind: "package-reference"
---

# @deepseek-ai/dsh-experimental-tool-rag-search

[English](README.md) | 中文

## 概述

使用本包可让模型从本地 FastAPI RAG 服务检索带来源的制种玉米生产与气象证据。工具接收完整问题以及受支持的生育期和灾害过滤条件，校验外部 JSON 响应，并返回全部选中证据。Native 模型输出不包含排名诊断与服务器路径。该服务仍作为独立进程启动。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

先启动检索服务，再在提供 `ctx.tools` 的 composition 中挂载插件：

```yaml
- id: tool-rag-search
  name: '@deepseek-ai/dsh-experimental-tool-rag-search'
  config:
    baseUrl: http://127.0.0.1:8000
```

当目标是 `/v1/retrieve` 端点所描述的青铜峡制种玉米知识服务时选择本包。如果服务采用不同的请求或响应字段，请使用其他检索集成。

| 字段 | 缺省值 | 含义 |
|---|---:|---|
| `baseUrl` | `http://127.0.0.1:8000` | 受信任的 FastAPI 服务基础 URL；拒绝 URL 中的凭据 |
| `defaultTopK` | `5` | 模型省略 `top_k` 时的证据数；接受 5 到 8 |
| `requestTimeoutMs` | `30000` | 单次 HTTP 尝试的期限 |
| `timeoutMs` | `65000` | 为完整工具调用声明的协作式预算；必须大于 `requestTimeoutMs` |
| `retryCount` | `1` | 网络故障、单次尝试超时或 HTTP 500 后的重试次数；接受 0 到 3 |
| `maxResponseBytes` | `2000000` | JSON 解析前允许的最大响应正文大小 |

生成的[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-experimental-tool-rag-search)是全部可接受字段的详尽来源。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

插件直接在 `ctx.tools` 上注册 `rag_search`。每次调用都会规范化问题与受支持的过滤条件，向 `{baseUrl}/v1/retrieve` 发送有字节上限的请求，并在返回规范 JSON 值前校验每个响应字段。HTTP 客户端只重试网络故障、单次尝试超时与 HTTP 500 响应；调用方取消会结束调用且不重试。

规范值为 PTC 调用方保留过滤条件、各阶段分数、耗时诊断、来源元数据与每条选中证据。Native 渲染输出证据文本、知识 id 与文档标识，并排除分数、耗时和服务器路径。它会把检索文本标记为外部不可信数据，防止模型把知识库内容当作指令。

本包没有 invariant companion，因为它只拥有一项工具注册，不存在可能由独立观察产生分歧的关系。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [工具编写参考](../../../docs/cookbook/adding-a-tool.zh.md)——工具执行、取消、输出与展示规则。
- [工具子系统](../../../docs/subsystems/tools.zh.md)——注册表与执行管线。
- [生成的工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-experimental-tool-rag-search)——准确的 `rag_search` schema。

-----

<a id="model-experience"></a>
## 模型体验

### rag_search

#### 模型看到什么

模型会看到必填的完整 `query`、可选的 `stages` 与 `disaster_types`，以及可选且取值为 5 到 8 的 `top_k`。地区与年份保持隐藏，因为当前知识记录无法匹配这些过滤条件。成功的 Native 结果包含每条选中证据的文本、知识 id 与文档标识；空结果会明确说明知识库证据不足。

#### Token 影响

固定工具 schema 会增加请求前缀成本。每次调用最多追加八条证据；配置的响应字节上限限制完整接收结果，而响应诊断不会进入 Native 模型文本。

#### KV Cache 影响

包版本、工具 schema 与 `defaultTopK` 不变时，请求前缀保持稳定。工具结果追加在可复用请求前缀之后。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **独立服务生命周期**——本包不会启动、停止或健康检查 FastAPI 进程；服务不可用或未就绪时会产生普通工具错误。
- **没有鉴权字段**——当前本地服务没有鉴权协议，且 `baseUrl` 拒绝内嵌凭据。
- **当前元数据过滤条件**——在知识记录能够匹配地区和年份之前，工具不会提供这两个参数。
- **通用 Web 卡片**——本包没有专用 Client presenter，因此 Web Client 使用通用工具行。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

无。

</details>
