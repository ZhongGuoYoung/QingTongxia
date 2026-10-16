# RAG 检索服务交接说明

## 1. 服务定位

本服务是面向 DSH Tool 调用的独立 RAG 检索服务，负责把用户问题转换为经过混合召回和精排的证据片段。

本服务不负责：

- 用户对话界面；
- 对话历史管理；
- DSH 的工具选择；
- Qwen3.8-27B 调用；
- 最终自然语言回答生成。

完整调用关系：

```text
用户问题
  ↓
DSH 查询增强与过滤条件提取
  ↓
DSH 调用 rag_search Tool
  ↓
FastAPI POST /v1/retrieve
  ↓
元数据过滤
  ↓
Dense Top 30 + Sparse Top 30
  ↓
RRF 融合 Top 20
  ↓
BAAI/bge-reranker-v2-m3 精排
  ↓
返回 Top 5～8 条证据
  ↓
DSH 将全部证据交给 Qwen3.8-27B
  ↓
Qwen3.8-27B 生成最终回答
```

## 2. 已完成功能

### 2.1 数据和索引

- 已加载 `data/knowledge.faiss` Dense 向量索引；
- 已加载 `data/knowledge_metadata.json` 知识元数据；
- 索引包含 2,371 条 512 维向量；
- 向量数量与元数据数量已经验证一致；
- Dense 索引模型为 `BAAI/bge-small-zh-v1.5`；
- 查询向量在服务内部生成，DSH 不需要生成向量；
- 已建立 BM25 中文分词缓存。

### 2.2 检索流程

服务已经实现：

1. 地区、年份、生育期、灾害类型元数据过滤；
2. BGE + FAISS Dense Top 30；
3. jieba + BM25 Sparse Top 30；
4. Reciprocal Rank Fusion（RRF）融合 Top 20；
5. `BAAI/bge-reranker-v2-m3` GPU 精排；
6. 返回 Top 5～8 条最终证据；
7. 返回 Dense、Sparse、RRF、Reranker 各阶段分数和排名；
8. 返回过滤、召回、融合、精排和总耗时；
9. 模型和索引在服务启动时加载一次，请求期间不会重复加载。

### 2.3 过滤规则

支持以下多选条件：

- `regions`：地区；
- `years`：年份；
- `stages`：生育期；
- `disaster_types`：灾害类型，对应元数据的 `topic` 字段。

规则如下：

- 同一字段中的多个值采用 OR，例如“苗期或拔节期”；
- 不同字段之间采用 AND，例如“苗期并且低温胁迫”；
- 未传过滤字段时不执行该项过滤；
- 请求指定某字段，但知识记录缺少该字段时，该记录不匹配；
- 当前知识库没有明确的 `region` 和 `year` 字段，因此现阶段传入地区或年份会得到空证据列表；
- 当前可正常使用 `stages` 和 `disaster_types`。

### 2.4 已完成验证

- FastAPI 路由测试通过；
- 元数据过滤测试通过；
- RRF 融合测试通过；
- 请求参数校验测试通过；
- 本地 Embedding 模型加载通过；
- 本地 Reranker 模型加载通过；
- NVIDIA GPU 推理通过；
- 完整检索管线通过；
- `/v1/health` 和 `/v1/retrieve` 真实请求测试通过。

## 3. 服务启动

在项目目录启动：

```powershell
cd 'D:\L5_retrieval# Chunk'

& 'D:\Anaconda\envs\urbanwater\python.exe' -m uvicorn app.main:app `
  --host 0.0.0.0 `
  --port 8000 `
  --workers 1
```

GPU 模型服务应保持一个 worker，避免每个 worker 重复加载模型并占用显存。

服务启动后可访问：

```text
Swagger：http://127.0.0.1:8000/docs
OpenAPI：http://127.0.0.1:8000/openapi.json
```

如果 DSH 与检索服务不在同一台机器上，DSH 必须使用检索服务器的局域网 IP 或域名，不能使用 DSH 自己的 `127.0.0.1`。

## 4. API 接口

### 4.1 健康检查

```http
GET /v1/health
```

示例：

```http
GET http://127.0.0.1:8000/v1/health
```

响应示例：

```json
{
  "status": "ok",
  "ready": true,
  "record_count": 2371,
  "embedding_model": "D:\\L5_retrieval# Chunk\\models\\bge-small-zh-v1.5",
  "reranker_model": "D:\\L5_retrieval# Chunk\\models\\bge-reranker-v2-m3",
  "device": "cuda"
}
```

DSH 应只在 `ready` 为 `true` 时调用检索接口。

### 4.2 混合检索

```http
POST /v1/retrieve
Content-Type: application/json
```

只有 `query` 是必填参数。

最简请求：

```json
{
  "query": "制种玉米苗期遭遇低温冷害应该如何管理？"
}
```

不传 `top_k` 时默认返回最多 8 条证据。

带过滤条件的请求：

```json
{
  "query": "制种玉米苗期遭遇低温冷害应该如何管理？",
  "filters": {
    "stages": ["苗期"],
    "disaster_types": ["低温胁迫"]
  },
  "top_k": 5
}
```

完整请求字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `query` | string | 是 | 原始问题或 DSH 增强后的检索问题 |
| `filters.regions` | string[] | 否 | 地区多选，当前元数据暂不支持有效匹配 |
| `filters.years` | integer[] | 否 | 年份多选，当前元数据暂不支持有效匹配 |
| `filters.stages` | string[] | 否 | 生育期多选 |
| `filters.disaster_types` | string[] | 否 | 灾害类型多选 |
| `top_k` | integer | 否 | 最终证据数，只允许 5～8，默认 8 |

响应结构：

```json
{
  "query": "制种玉米苗期遭遇低温冷害应该如何管理？",
  "filters": {
    "regions": null,
    "years": null,
    "stages": ["苗期"],
    "disaster_types": ["低温胁迫"]
  },
  "evidence": [
    {
      "rank": 1,
      "id": "SM-SEEDLING-COLD_STRESS-001600",
      "crop": "制种玉米",
      "stage": "苗期",
      "stage_code": "SEEDLING",
      "disaster_type": "低温胁迫",
      "disaster_type_code": "COLD_STRESS",
      "region": null,
      "year": null,
      "content": "证据全文",
      "fields": {
        "知识表述": "……",
        "作用机制": "……",
        "影响结果": "……",
        "管理建议": "……"
      },
      "source": {
        "document_id": "DOC-xxxx",
        "document_ids": ["DOC-xxxx"],
        "document_topic": "气象灾害",
        "source_file": "DOC-xxxx_气象灾害.md",
        "source_files": ["DOC-xxxx_气象灾害.md"],
        "source_path": "documents/full-run/DOC-xxxx_气象灾害.md"
      },
      "scores": {
        "dense_score": 0.82,
        "dense_rank": 3,
        "sparse_score": 20.16,
        "sparse_rank": 1,
        "rrf_score": 0.032,
        "rrf_rank": 1,
        "reranker_score": 0.999,
        "reranker_raw_score": 7.38
      }
    }
  ],
  "retrieval_info": {
    "total_records": 2371,
    "filtered_records": 48,
    "dense_candidates": 30,
    "sparse_candidates": 30,
    "fusion_candidates": 20,
    "returned": 5,
    "timings": {
      "filtering_ms": 1.6,
      "dense_ms": 500,
      "sparse_ms": 580,
      "fusion_ms": 0.1,
      "reranker_ms": 580,
      "total_ms": 1660
    }
  }
}
```

无匹配结果时不是接口错误，返回：

```json
{
  "evidence": [],
  "retrieval_info": {
    "returned": 0
  }
}
```

常见状态码：

| 状态码 | 含义 |
|---:|---|
| 200 | 检索成功，包括无匹配结果 |
| 422 | 请求 JSON 或字段校验失败，例如 `top_k` 不在 5～8 |
| 503 | 服务或模型尚未就绪 |
| 500 | 检索执行失败 |

## 5. DSH 下一步需要实现的 Tool

### 5.1 Tool 名称和职责

建议名称：

```text
rag_search
```

建议描述：

```text
检索制种玉米知识库，返回回答用户问题所需的事实证据和来源。
当问题涉及制种玉米的生育阶段、温度、水分、干旱、降水、低温、
高温、大风、霜冻、冰雹等生产或气象知识时调用。
```

该 Tool 负责：

- 接收 DSH 整理后的检索问题；
- 将可用过滤条件映射到 FastAPI 请求；
- 调用 `/v1/retrieve`；
- 检查 HTTP 状态；
- 将全部 `evidence` 返回给 DSH/Qwen；
- 保留证据来源，供最终回答引用。

该 Tool 不负责：

- 生成 Embedding；
- 执行 FAISS 或 BM25；
- 执行 RRF 或 Reranker；
- 只选取 Top 1；
- 自己编造最终答案。

### 5.2 建议的 Tool 参数

对 DSH 暴露扁平参数，Tool 内部再组装 FastAPI 所需的 `filters` 对象：

```json
{
  "name": "rag_search",
  "description": "检索制种玉米知识库并返回可用于回答问题的证据",
  "parameters": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "结合对话上下文改写后的完整检索问题"
      },
      "regions": {
        "type": "array",
        "items": {"type": "string"},
        "description": "可选，地区列表；当前知识库暂不支持有效匹配"
      },
      "years": {
        "type": "array",
        "items": {"type": "integer"},
        "description": "可选，年份列表；当前知识库暂不支持有效匹配"
      },
      "stages": {
        "type": "array",
        "items": {"type": "string"},
        "description": "可选，生育期列表，例如苗期、拔节期"
      },
      "disaster_types": {
        "type": "array",
        "items": {"type": "string"},
        "description": "可选，灾害类型列表，例如低温胁迫、干旱"
      },
      "top_k": {
        "type": "integer",
        "minimum": 5,
        "maximum": 8,
        "default": 5,
        "description": "返回给大模型的证据数量"
      }
    },
    "required": ["query"]
  }
}
```

### 5.3 Tool 的 HTTP 映射

伪代码：

```python
def rag_search(
    query,
    regions=None,
    years=None,
    stages=None,
    disaster_types=None,
    top_k=5,
):
    payload = {
        "query": query,
        "top_k": top_k,
    }

    filters = {}
    if regions:
        filters["regions"] = regions
    if years:
        filters["years"] = years
    if stages:
        filters["stages"] = stages
    if disaster_types:
        filters["disaster_types"] = disaster_types
    if filters:
        payload["filters"] = filters

    response = http.post(
        "http://检索服务器:8000/v1/retrieve",
        json=payload,
        timeout=30,
    )
    response.raise_for_status()
    return response.json()
```

### 5.4 DSH 查询侧增强

DSH 在调用 Tool 前建议完成：

- 利用对话历史进行指代消解；
- 补全省略的作物、生育阶段或灾害类型；
- 修正明显错别字；
- 将口语问题改写为完整检索问题；
- 提取 `stages` 和 `disaster_types`；
- 保留用户原始问题用于最终回答。

示例：

```text
上一轮：玉米苗期低温有什么影响？
本轮：那应该怎么处理？
```

DSH 应改写为：

```text
制种玉米苗期发生低温胁迫后应该如何管理？
```

调用参数：

```json
{
  "query": "制种玉米苗期发生低温胁迫后应该如何管理？",
  "stages": ["苗期"],
  "disaster_types": ["低温胁迫"],
  "top_k": 5
}
```

DSH 不需要从所有问题中强行提取过滤条件。如果不能确定，应只传 `query`，避免错误过滤导致召回为空。

### 5.5 将证据交给 Qwen3.8-27B

DSH 应使用 `evidence` 数组中的全部证据，而不是只使用 Top 1。

建议整理格式：

```text
请严格依据以下证据回答问题。不得编造证据中不存在的事实。
如果证据不足，请明确说明证据不足。

[证据 1]
知识 ID：...
来源：...
内容：...

[证据 2]
知识 ID：...
来源：...
内容：...

用户原始问题：...
```

最终回答建议保留来源文档 ID 或知识 ID，便于追溯。

### 5.6 DSH 异常处理

建议处理逻辑：

- `evidence` 为空：告诉模型“知识库没有检索到足够证据”，不要编造；
- HTTP 422：记录 Tool 参数错误，修正参数后再调用；
- HTTP 503：提示检索服务未就绪，可稍后重试；
- HTTP 500 或超时：最多重试一次，随后降级为明确的服务异常提示；
- 建议 HTTP 超时设置为至少 30 秒；
- 服务启动后可先发送一次测试请求完成 GPU 模型预热。

## 6. 推荐验收流程

1. 启动 FastAPI 服务；
2. 调用 `/v1/health`，确认 `ready=true`；
3. 在 Postman 中调用 `/v1/retrieve`；
4. 在 DSH 中创建 `rag_search` Tool；
5. 验证 DSH 能把用户问题传给 Tool；
6. 验证 Tool 返回 5～8 条 `evidence`；
7. 验证 DSH 将全部证据交给 Qwen3.8-27B；
8. 验证最终回答只引用检索证据；
9. 验证无证据、超时和服务未就绪等异常路径。

