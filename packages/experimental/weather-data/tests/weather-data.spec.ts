import { describe, expect, it } from 'vitest'
import {
  createWeatherSnapshot,
  DEMO_DATA_SOURCE,
  DEMO_RULE_VERSION,
  DEMO_SCENARIO_ID,
  DEMO_TIME_ZONE,
  listAbnormal,
  listStations,
  seriesFor,
  type HourlyRow,
} from '../src/index.ts'

/** Stations that report readings; P067 is the offline one. */
const REPORTING_IDS = ['P023', 'P031', 'P045', 'P052'] as const

describe('weather-data demo series', () => {
  /** Largest step between neighbouring rows of one numeric metric. */
  function maxStep(rows: readonly HourlyRow[], metric: keyof HourlyRow): number {
    let worst = 0
    for (let index = 1; index < rows.length; index += 1) {
      const before = rows[index - 1]?.[metric]
      const after = rows[index]?.[metric]
      if (typeof before !== 'number' || typeof after !== 'number') continue
      worst = Math.max(worst, Math.abs(after - before))
    }
    return worst
  }

  it('reports each reporting station latest as the live last row of its own series', () => {
    const anchor = new Date(2026, 8, 21, 14, 0, 0)
    for (const station of listStations(anchor)) {
      if (station.status === 'offline') continue
      const rows = seriesFor(station.stationId, anchor)
      expect(rows).not.toBeNull()
      const last = rows?.at(-1)
      expect(last).toBeDefined()
      if (last === undefined) continue
      expect(station.latest).toEqual({
        temperature: last.temperature,
        humidity: last.humidity,
        windSpeed: last.windSpeed,
        precipitation: last.precipitation,
        soilMoisture: last.soilMoisture,
      })
    }
  })

  it('builds one snapshot whose catalog and chart series share the same readings', () => {
    const snapshot = createWeatherSnapshot(new Date(2026, 8, 21, 14, 47, 11))
    expect(snapshot.observedAt).toBe(new Date(2026, 8, 21, 14, 0, 0).toISOString())
    for (const station of snapshot.stations) {
      if (station.status === 'offline') continue
      const rows = snapshot.series[station.stationId]
      expect(rows).toBeDefined()
      const latest = rows?.at(-1)
      expect(latest).toBeDefined()
      if (latest === undefined) continue
      expect(station.observedAt).toBe(latest.time)
      expect(station.latest).toEqual({
        temperature: latest.temperature,
        humidity: latest.humidity,
        windSpeed: latest.windSpeed,
        precipitation: latest.precipitation,
        soilMoisture: latest.soilMoisture,
      })
    }
    expect(snapshot.series['P067']).toBeUndefined()
    expect(snapshot.stations.find(station => station.stationId === 'P067')).toMatchObject({
      status: 'offline',
      observedAt: null,
      latest: null,
    })
    expect(snapshot.abnormal.every(flag => flag.time === snapshot.observedAt)).toBe(true)
    expect(snapshot.metadata).toEqual({
      scenarioId: DEMO_SCENARIO_ID,
      dataType: 'simulated_observation',
      dataSource: DEMO_DATA_SOURCE,
      ruleVersion: DEMO_RULE_VERSION,
      timeZone: DEMO_TIME_ZONE,
      observedFrom: snapshot.series['P023']?.[0]?.time,
      observedTo: snapshot.observedAt,
    })
  })

  it('derives map status from the same current flags shown in the abnormal table', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const snapshot = createWeatherSnapshot(new Date(Date.UTC(2026, 8, 21, hour)))
      for (const station of snapshot.stations) {
        const levels = snapshot.abnormal
          .filter(flag => flag.stationId === station.stationId)
          .map(flag => flag.level)
        const expected = station.status === 'offline'
          ? 'offline'
          : levels.includes('danger') ? 'danger' : levels.includes('warning') ? 'warning' : 'normal'
        expect(station.status).toBe(expected)
      }
    }
  })

  it('reports stable 24-hour process risks with traceable values and rules', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const snapshot = createWeatherSnapshot(new Date(Date.UTC(2026, 8, 21, hour)))
      const p023Heat = snapshot.periodRisks.find(flag =>
        flag.stationId === 'P023' && flag.metric === 'temperature')
      expect(p023Heat).toMatchObject({
        kind: 'threshold_breach',
        scope: 'past_24h',
        statistic: 'maximum',
        level: 'warning',
        threshold: 30,
        unit: '℃',
        operator: '>=',
        ruleVersion: DEMO_RULE_VERSION,
      })
      expect(p023Heat?.value).toBeGreaterThanOrEqual(30)
      expect(Date.parse(p023Heat?.time ?? '')).not.toBeNaN()
    }
  })

  it('keeps every row continuous with its neighbours across the diurnal cycle', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const anchor = new Date(2026, 8, 21, hour, 0, 0)
      for (const stationId of REPORTING_IDS) {
        const rows = seriesFor(stationId, anchor)
        expect(rows).not.toBeNull()
        if (rows === null) continue
        expect(maxStep(rows, 'temperature')).toBeLessThanOrEqual(3)
        expect(maxStep(rows, 'soilMoisture')).toBeLessThanOrEqual(8)
      }
    }
  })

  it('hands out no series for a station that is offline, but still lists it', () => {
    expect(seriesFor('P067')).toBeNull()
    expect(seriesFor('P999')).toBeNull()
    expect(listStations().map(station => station.stationId)).toContain('P067')
  })

  it('raises the temperature flag only in the hours that cross the threshold', () => {
    const idsAt = (hour: number): string[] =>
      listAbnormal(new Date(2026, 8, 21, hour, 0, 0)).map(flag => flag.stationId)
    expect(idsAt(20)).toContain('P023')
    expect(idsAt(5)).not.toContain('P023')
    for (const hour of [5, 20]) {
      expect(idsAt(hour)).toContain('P045')
      expect(idsAt(hour)).toContain('P067')
    }
  })
})
