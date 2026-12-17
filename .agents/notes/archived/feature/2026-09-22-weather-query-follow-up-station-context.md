# Agent Note: Weather query follow-up station context

Status: implemented
Archived: 2026-12-11

English | [中文](2026-09-22-weather-query-follow-up-station-context.zh.md)

## Problem

The `weather_query` tool required `stationId` on every `timeseries` call. A natural follow-up such as asking for `P023` temperature and then saying `加上降水和风速` depended on the model remembering and resending `stationId`. When the model omitted the station, the tool returned a missing-parameter message even though the same session had just completed a single-station weather query.

## Decision

`@deepseek-ai/dsh-experimental-tool-weather` registers the host-only `weatherQueryContext` session projection. The projection folds committed `tool/call` and `tool/result` events, pairs successful `weather_query` results with their call arguments, and stores the latest station from successful single-station `latest` or `timeseries` calls.

`timeseries` first uses an explicit `stationId`. If the call omits `stationId`, it reads `weatherQueryContext.lastSingleStationId` from the same session. No other argument is inferred: metrics still come from the current call, and multi-station `compare` calls do not set the single-station context.

The projection avoids new synchronous Session history reads and remains reconstructable from durable events after resume. It also avoids a process-local cache that would lose the context when the session is restored.

## Testing

`packages/experimental/tool-weather/tests/tool-weather.spec.ts` covers the missing-context failure and the follow-up `timeseries` success that reuses the latest successful single-station weather query.

## Alternatives considered

**Scan `Session.snapshotEvents()` inside `execute`.** Rejected because new production callers of synchronous Session history readers are prohibited. Projection state is the supported host read path.

**Keep a `WeakMap<Session, StationId>` inside the plugin.** Rejected because the value would not be reconstructed from the session log after resume.

**Merge omitted metrics from the previous query.** Rejected for the lightweight version because the current follow-up can already send the requested metrics. Inferring metrics would add ambiguity and is not needed to answer `加上降水和风速`.

## Consequences

Follow-up station completion works only after a successful single-station weather tool result has been committed. Direct tool executions that bypass agent-loop logging need tests or callers to provide equivalent committed events. Presets mounting the weather tool must also mount `@deepseek-ai/dsh-session-projection`.
