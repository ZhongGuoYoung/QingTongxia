---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-11-06-agri-dashboard-selected-plot

English | [中文](2026-11-06-agri-dashboard-selected-plot.zh.md)

## Summary

Adds an optional selected plot identifier to persisted agricultural dashboard views.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Existing events omit selectedPlotId and remain valid. New readers interpret omission as no selected plot; new writers add the field only after a plot is selected, so older required fields and event discriminators are unchanged.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/client/ui-agri-scene/tests/scene-store.client.spec.ts packages/client/ui-agri-scene/tests/layer-util.client.spec.ts packages/client/ui-agri-scene/tests/layer-render.client.spec.ts packages/client/ui-agri-scene/tests/apply.client.spec.ts packages/experimental/tool-agri-service/tests/tool-agri-service.spec.ts: 53 tests passed.

<a id="dev-note"></a>
## Dev Note

None.
