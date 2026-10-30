---
kind: upgrade-guide
description: "已发布的实验性 weather-data 包现在会为离线 StationSummary 记录返回空观测字段。"
---

# 读取观测值前先区分离线气象站

[English](guide.md) | 中文

## 变更

`@deepseek-ai/dsh-experimental-weather-data` 导出的 `StationSummary` 现在是可辨识联合类型。正常上报的站点仍包含字符串 `observedAt` 和数值型 `latest` 观测；离线站点现在返回 `observedAt: null` 和 `latest: null`，不再返回生成的数值。未先检查 `status` 就读取这些字段的 TypeScript 使用方会受到影响。

## 迁移

1. 读取 `station.observedAt` 或 `station.latest` 前，先检查 `station.status !== 'offline'`。
2. 对空值分支显示数据不可用或离线状态，不要补入生成值或过期观测。
3. 运行使用方的 TypeScript 构建和离线站点测试，确认两个分支均已处理。
