---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-11-05-agri-dashboard-state

[English](2026-11-05-agri-dashboard-state.md) | 中文

## 概述

新增持久化 agri-dashboard/change 事件，记录修改后的完整看板快照和撤销栈。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-11-05-agri-dashboard-state
baseline: false
changes:
  - root: "event:agri-dashboard/change"
    previous: null
    after: "41047efad73dbf6dea559d1230089e3171dbb624a5982dec030bf600a990417f"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

已有 V4 会话不含该事件判别值，内容不变。当前读取器独立校验新的判别值。旧读取器遇到包含未知事件的会话时可安全拒绝，而不会将其解释成其他事件；已有事件载荷均未改变。

<a id="verification"></a>
## 验证

node --import tsx/esm scripts/build.ts --scope artifacts：7 个门禁通过，包括 Host、Client 编译和 Web 构建。交互式业务验收由用户执行。

<a id="dev-note"></a>
## 开发备注

无。
