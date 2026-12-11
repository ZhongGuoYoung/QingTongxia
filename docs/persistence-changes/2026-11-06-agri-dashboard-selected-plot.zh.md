---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-11-06-agri-dashboard-selected-plot

[English](2026-11-06-agri-dashboard-selected-plot.md) | 中文

## 概述

为持久农业气象看板视图增加可选的当前地块编号。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-11-06-agri-dashboard-selected-plot
baseline: false
changes:
  - root: "event:agri-dashboard/change"
    previous: "2026-11-05-agri-dashboard-state"
    after: "0b0d7fb04812b5db09b00f5a69db5eb7505116072c48d2311383aa532f9c098b"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

已有事件不含 selectedPlotId，仍可读取。新读取方将缺失字段解释为未选择地块；新写入方仅在选择地块后添加该字段，原有必需字段和事件判别字段保持不变。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/client/ui-agri-scene/tests/scene-store.client.spec.ts packages/client/ui-agri-scene/tests/layer-util.client.spec.ts packages/client/ui-agri-scene/tests/layer-render.client.spec.ts packages/client/ui-agri-scene/tests/apply.client.spec.ts packages/experimental/tool-agri-service/tests/tool-agri-service.spec.ts：53 个测试通过。

<a id="dev-note"></a>
## 开发备注

无。
