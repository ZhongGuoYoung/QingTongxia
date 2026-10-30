---
kind: upgrade-guide
description: "Offline StationSummary records from the published experimental weather-data package now expose null observation fields."
---

# Narrow offline weather stations before reading observations

English | [中文](guide.zh.md)

## Change

`StationSummary` from `@deepseek-ai/dsh-experimental-weather-data` is now a discriminated union. Reporting stations retain a string `observedAt` and numeric `latest` readings. Offline stations now return `observedAt: null` and `latest: null` instead of generated values. TypeScript consumers that read these fields without first checking `status` are affected.

## Migration

1. Check `station.status !== 'offline'` before reading `station.observedAt` or `station.latest`.
2. Render an unavailable or offline state for the null branch; do not substitute a generated or stale observation.
3. Run the consumer's TypeScript build and its offline-station test to confirm both branches are handled.
