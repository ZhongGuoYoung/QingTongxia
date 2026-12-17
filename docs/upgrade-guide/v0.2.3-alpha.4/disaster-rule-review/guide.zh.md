---
kind: upgrade-guide
description: "已生效灾害规则必须通过新版本审核修改，风险筛选采用人工复核后的有效等级。"
---

# 灾害规则修改与复核等级

[English](guide.md) | 中文

## 变更

QTX_server 对已生效灾害规则版本的内容修改返回 `RULE_VERSION_IMMUTABLE`，已停用的版本也受此限制。PATCH 可编辑草稿或停用生效版本，启用操作必须通过审核生效接口。等级筛选和区域专题图采用人工复核后的有效结论；已驳回及调整为 `none` 的评估不再进入有效触发清单。触发行的 `original_risk_level` 保留规则等级，`risk_level` 表示有效等级。

## 迁移

1. 将对生效规则内容的 PATCH 请求改为 `POST /api/v1/rules/{rule_id}/versions`，再由具有审核权限的用户调用 `POST /api/v1/rules/{rule_id}/versions/{version}/activate`。确认修改前任版本返回 HTTP 409，且其条件不变。
2. 使用 `risk_level` 筛选有效风险，使用 `original_risk_level` 展示规则依据。通过不可变评估详情查看已驳回或已解除的原始结果。
3. 对历史失败记录缺少冻结面积的批次重新扫描，原记录无法还原当时面积。
