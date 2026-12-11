---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-11-05-agri-dashboard-state

English | [中文](2026-11-05-agri-dashboard-state.zh.md)

## Summary

Adds the durable agri-dashboard/change event with a complete post-mutation dashboard snapshot and undo stack.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Existing V4 Sessions contain no event with this discriminator and remain unchanged. Current readers validate the new discriminator independently. Older readers can safely refuse a Session containing the unknown event instead of interpreting it as another event, and no existing event payload changes.

<a id="verification"></a>
## Verification

node --import tsx/esm scripts/build.ts --scope artifacts: 7 gates passed, including Host and Client compilation and Web build. The user will perform interactive business acceptance testing.

<a id="dev-note"></a>
## Dev Note

None.
