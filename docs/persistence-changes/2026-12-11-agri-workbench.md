---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-11-agri-workbench

English | [中文](2026-12-11-agri-workbench.zh.md)

## Summary

Acknowledges the existing agricultural workbench events for pinned task context, service audience, and proposal status.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

These three discriminators add independent workbench state without changing existing event payloads or the V4 writer. Sessions without workbench events initialize to neutral state. Readers that do not recognize these required events must refuse them rather than interpret them as another event. Current readers validate event payloads and revisions and retain a visible projection failure for invalid history.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/session/agri-dashboard/tests/workbench-projection.spec.ts packages/client/ui-agri-scene/tests/workbench-collab-pilot.client.spec.tsx: 14 tests passed, including legacy empty state and rejected invalid histories.

<a id="dev-note"></a>
## Dev Note

None.
