---
kind: upgrade-guide
description: "Growth monitoring requires attributed daily statistics and transition identities; weather disaster assessments leave module 2."
---

# Growth monitoring analysis queries

English | [中文](guide.zh.md)

## Change

`agriDashboard.fetchGrowthMonitor` requests objective daily archive statistics with `with_weather=false&with_statistics=true`. Each plot supplies `statistics_source` with the source kind, station, production day and unavailable-source reason. Stage intervals require `source_kind`, `start_observed`, `end_observed` and `is_reference`. Module 2 shows flowering time matching; it no longer requests daily disaster checks or displays disaster levels. The disaster page receives growth context but remains a placeholder.

Transition tasks remain available from five days before onset through onset day. Reviews identify the plot, parent, stage and onset; schedule evidence changes reopen review. Legacy date-only reviews remain in history but do not automatically handle these tasks.

## Migration

1. Deploy QTX_server with `with_statistics` support before updating the Web client. Confirm monitor responses include `statistics_source` even when daily records are unavailable.
2. Read weather tracks with `fetchGrowthWeatherSeries`, passing the monitor revision, date range and explicit analysis baseline. Reload the monitor after a 409 conflict. Reserve `fetchGrowthFloweringAnalysis` for disaster-assessment consumers.
3. Update custom interval producers to supply the four evidence fields. Mark annual-plan periods as reference; they do not establish observed endpoints or actual stage totals.
4. Include `stage_code` and `onset` in transition review requests. Recheck legacy tasks once; refresh after `STALE_GROWTH_REMINDER` rather than handling an outdated onset.
5. Check that production-day playback updates dated daily subtotals, missing days remain gaps, and simulated data is labeled. Climate normals and pollination success must not be inferred from timing matches.
