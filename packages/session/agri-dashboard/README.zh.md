---
description: "在地图手势、工具栏、模型工具、撤销和会话命名视图之间共享的持久农业气象看板状态。"
kind: "package-reference"
---

# @deepseek-ai/dsh-agri-dashboard

[English](README.md) | 中文

## 概述

当地图点击和对话命令必须修改同一套农业气象查询时，使用 `dsh-agri-dashboard`。每次接受的修改都会把可选当前地块、明确站点、要素、数据类型、具体时间、传感器深度、布局、刷新方式和受控呈现数据写入会话日志。比较并交换修订号可防止较晚返回的浏览器请求覆盖较新的模型修改。用户可以撤销混合交互修改，并在重新打开同一会话后打开命名视图。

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

随附的 base bundle 会在 agent preset 和 Web 客户端使用该服务前挂载它。自定义 composition 还必须提供 `agents` 和 `sessionProjections`。

### 何时选择

当浏览器手势和模型工具需要一份可重放且支持通用撤销的看板状态时选择本包。仅对无需在重载后保留、无需告知模型且无需参与撤销的临时显示细节使用组件本地 store。

### 最小配置

```yaml
- id: agri-dashboard
  name: '@deepseek-ai/dsh-agri-dashboard'
  config:
    maxUndoDepth: 20
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `maxUndoDepth` | `20` | 每次后续修改写入事件的最大历史看板视图数量。 |

所有可接受字段以生成的[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-agri-dashboard)为准。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

每次修改都会追加一个 `agri-dashboard/change` 事件，其中包含修改后的完整快照和有上限的撤销栈。`agriDashboard` 投影校验修订顺序和时间戳，将当前 JSON 值发布给客户端，并保留第一次重放失败而不会从不可信状态继续。浏览器远程方法使用调用方的实时 Agent 和预期修订号；模型工具在进程内调用同一个服务。保存视图属于其会话，并包含查询条件、呈现动作、引用数据和刷新方式。

| 文件 | 职责 |
|---|---|
| [`src/index.ts`](src/index.ts) | 投影、比较并交换服务、修改校验和生成的远程方法 |
| [`src/types.ts`](src/types.ts) | 客户端安全的查询、呈现、投影和请求类型 |
| [`src/domain.ts`](src/domain.ts) | 持久会话事件声明 |

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [会话包映射](../README.zh.md)——相邻的会话投影和持久化包。
- [会话投影注册表](../session-projection/README.zh.md)——重放和客户端快照机制。
- [会话子系统](../../../docs/subsystems/session.zh.md)——拥有看板修改的追加式日志。
- [农业气象服务工具](../../experimental/tool-agri-service/README.zh.md)——填充共享状态的模型查询。

-----

<a id="model-experience"></a>
## 模型体验

间接影响，通过读取和修改本服务持久状态的农业气象工具包产生。

#### KV Cache 影响

无直接影响；本包不组装提供方请求。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与延期工作

以下限制界定当前的持久化和集成范围。

- **保存视图属于会话**——重新打开同一会话会恢复这些视图；在新会话之间共享的用户级视图库需要单独的授权存储能力。
- **状态随呈现保存受控数据集**——大型预报网格应保留在业务数据服务中，并使用持久引用，而不是把完整网格嵌入事件。
- **撤销深度作用于后续修改**——修改 `maxUndoDepth` 不会重写已有会话事件。
- **数据适配器保持独立**——本服务记录选中的数据类型和具体时间，但不解释天擎 UTC 时间戳或预报产品语义。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

无。

</details>
