---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-11-agri-workbench

[English](2026-12-11-agri-workbench.md) | 中文

## 概述

补记已有农业工作台的任务上下文锁定、服务对象和建议状态事件。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-12-11-agri-workbench
baseline: false
changes:
  - root: "event:agri-workbench/audience-set"
    previous: null
    after: "8b1a56d477436abd58793a51c8eb13816322d39e38bbda23d6da1ad8134aa4c1"
    decision: same-version
  - root: "event:agri-workbench/context-pinned"
    previous: null
    after: "2577e0766e4c380fd65346e0e52a0000c844bf6fab62efa5d2eda4ce6e3d281d"
    decision: same-version
  - root: "event:agri-workbench/proposal-status"
    previous: null
    after: "aff2ba5246c8308eebe4d12bcfdd52889730effed86cbf25552a7b7b91f3b5a4"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

这三个独立判别字段增加工作台状态，不改变已有事件载荷或 V4 写入版本。没有工作台事件的会话初始化为中性状态。不认识这些必读事件的旧读取方应拒绝读取，而不是把它们解释为其他事件。当前读取方校验事件载荷与修订序号，对无效历史保留可见的投影失败。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/session/agri-dashboard/tests/workbench-projection.spec.ts packages/client/ui-agri-scene/tests/workbench-collab-pilot.client.spec.tsx：14 个测试通过，包括旧会话空状态和无效历史拒绝。

<a id="dev-note"></a>
## 开发备注

无。
