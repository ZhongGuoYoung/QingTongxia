---
kind: upgrade-guide
description: "Activated disaster rules require versioned review, and risk filters use effective manual-review levels."
---

# Disaster rule edits and reviewed levels

English | [中文](guide.zh.md)

## Change

QTX_server rejects content edits to activated disaster rule versions, including disabled versions, with `RULE_VERSION_IMMUTABLE`. PATCH can edit a draft or disable a published version; enabling requires the activation endpoint. Risk-level filters and regional maps use the effective manual-review decision. Rejected assessments and overrides to `none` no longer enter active trigger lists. Trigger rows preserve the rule's severity in `original_risk_level`; `risk_level` carries the effective level.

## Migration

1. Replace content PATCH requests for published rules with `POST /api/v1/rules/{rule_id}/versions`, then submit the new version through `POST /api/v1/rules/{rule_id}/versions/{version}/activate` with reviewer credentials. Confirm that editing the predecessor returns HTTP 409 and does not alter its conditions.
2. Use `risk_level` for active filtering and `original_risk_level` for rule evidence. Read immutable assessment detail to inspect rejected or cleared results.
3. Regenerate scans with failed plots when their historical failure records lack frozen area. The missing historical area cannot be reconstructed from those records.
