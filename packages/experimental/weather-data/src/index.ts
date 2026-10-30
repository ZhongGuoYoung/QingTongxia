/**
 * Single source of truth for the Qingtongxia demo weather network. Scene and
 * weather tools read from here; the browser panel never hardcodes station
 * geometry or series.
 *
 * Swap point for a real automatic-station API: replace
 * {@link createWeatherSnapshot} with an async HTTP-backed snapshot fetch.
 * The response fields ({@link StationSummary}, {@link HourlyRow}) are the
 * client-rendered contract, so consumers can keep the same dataset keys.
 *
 * @module @deepseek-ai/dsh-experimental-weather-data
 */

/** Station health buckets. Colors are owned by the Cesium panel. */
export type StationStatus = 'normal' | 'warning' | 'danger' | 'offline'

/** Statuses that guarantee a station has a current observation. */
export type ReportingStationStatus = Exclude<StationStatus, 'offline'>

/** One numeric metric both the model-facing summary and the charts understand. */
export type MetricKey = 'temperature' | 'humidity' | 'windSpeed' | 'precipitation' | 'soilMoisture'

/** Latest scalar readings of one station. */
export interface StationLatest {
  readonly temperature: number
  readonly humidity: number
  readonly windSpeed: number
  readonly precipitation: number
  readonly soilMoisture: number
}

/** Shared station identity and geometry. */
interface StationIdentity {
  readonly stationId: string
  readonly stationName: string
  readonly longitude: number
  readonly latitude: number
}

/** Reporting station with a current observation. */
export interface ReportingStationSummary extends StationIdentity {
  readonly status: ReportingStationStatus
  /** ISO-8601 timestamp of the latest reading. */
  readonly observedAt: string
  readonly latest: StationLatest
}

/** Offline station without a usable current observation. */
export interface OfflineStationSummary extends StationIdentity {
  readonly status: 'offline'
  readonly observedAt: null
  readonly latest: null
}

/** Station catalog entry. Status discriminates current-reading availability. */
export type StationSummary = ReportingStationSummary | OfflineStationSummary

/** Metadata that marks every value as one simulated observation scenario. */
export interface WeatherSnapshotMetadata {
  readonly scenarioId: typeof DEMO_SCENARIO_ID
  readonly dataType: 'simulated_observation'
  readonly dataSource: typeof DEMO_DATA_SOURCE
  readonly ruleVersion: typeof DEMO_RULE_VERSION
  readonly timeZone: typeof DEMO_TIME_ZONE
  /** Inclusive start of the hourly observation window. */
  readonly observedFrom: string
  /** Inclusive end of the hourly observation window. */
  readonly observedTo: string
}

/** Immutable mock weather snapshot shared by tool text and UI datasets. */
export interface WeatherSnapshot {
  /** ISO-8601 timestamp of the snapshot's hourly anchor. */
  readonly observedAt: string
  readonly metadata: WeatherSnapshotMetadata
  readonly stations: readonly StationSummary[]
  readonly series: Readonly<Record<string, readonly HourlyRow[]>>
  /** Threshold breaches at the latest observation plus offline stations. */
  readonly abnormal: readonly AbnormalFlag[]
  /** Threshold breaches derived from extrema across the complete 24-hour window. */
  readonly periodRisks: readonly PeriodRiskFlag[]
}

/** One hourly sample. */
export interface HourlyRow {
  readonly time: string
  readonly temperature: number
  readonly humidity: number
  readonly windSpeed: number
  readonly precipitation: number
  readonly soilMoisture: number
}

/** One threshold breach, surfaced in the abnormal-station table. */
export interface AbnormalFlag {
  readonly kind: 'threshold_breach' | 'offline'
  readonly scope: 'current'
  readonly stationId: string
  readonly stationName: string
  readonly metric: MetricKey | null
  readonly label: string
  readonly level: 'warning' | 'danger' | 'offline'
  /** Breach value, or null when the station is offline and has no reading. */
  readonly current: number | null
  /** Threshold breached, or null for offline. */
  readonly threshold: number | null
  readonly unit: string | null
  readonly operator: '>=' | '<' | null
  readonly time: string
  readonly ruleVersion: typeof DEMO_RULE_VERSION
}

/** One threshold breach derived from a 24-hour extreme. */
export interface PeriodRiskFlag {
  readonly kind: 'threshold_breach'
  readonly scope: 'past_24h'
  readonly stationId: string
  readonly stationName: string
  readonly metric: MetricKey
  readonly statistic: 'maximum' | 'minimum'
  readonly label: string
  readonly level: 'warning' | 'danger'
  readonly value: number
  readonly threshold: number
  readonly unit: string
  readonly operator: '>=' | '<'
  /** ISO-8601 timestamp of the row that supplied the extreme. */
  readonly time: string
  readonly ruleVersion: typeof DEMO_RULE_VERSION
}

/** Stable scenario identifier copied into every demo snapshot. */
export const DEMO_SCENARIO_ID = 'demo_p023_weather_report' as const

/** Package identifier reported as the source of simulated observations. */
export const DEMO_DATA_SOURCE = '@deepseek-ai/dsh-experimental-weather-data' as const

/** Stable rule-set identifier copied into every evaluated risk. */
export const DEMO_RULE_VERSION = 'demo-rules-1' as const

/** Civil time zone used to generate and label the demo observations. */
export const DEMO_TIME_ZONE = 'Asia/Shanghai' as const

/** Alert thresholds, in natural units. */
export const THRESHOLDS = {
  temperatureWarn: 30,
  temperatureDanger: 35,
  windSpeedWarn: 6,
  windSpeedDanger: 10,
  soilMoistureWarn: 25,
} as const

/** Seeded PRNG so one station always yields the same demo series. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Map a station id to a stable 32-bit seed. */
function seedOf(stationId: string): number {
  let seed = 2166136261
  for (const ch of stationId) {
    seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
  }
  return seed >>> 0
}

/** Clamp `value` to `[min, max]` and round to `digits` decimals. */
function clampRound(value: number, min: number, max: number, digits = 1): number {
  const clamped = Math.min(max, Math.max(min, value))
  const factor = 10 ** digits
  return Math.round(clamped * factor) / factor
}

/** Fixed seed row for one demo station. */
export interface StationSeed {
  readonly id: string
  readonly name: string
  readonly lon: number
  readonly lat: number
  readonly offline: boolean
  /** Daily temperature swing center, in degrees Celsius. */
  readonly baseTemp: number
  /** Diurnal amplitude, in degrees Celsius. */
  readonly amplitude: number
  /** Wind level offset, m/s. */
  readonly windBias: number
  /** Whether the night carries a rain front. */
  readonly wet: boolean
}

/** The five demo stations around Qingtongxia, Ningxia. */
const STATION_SEEDS: readonly StationSeed[] = [
  { id: 'P023', name: 'P023农田气象站', lon: 105.95, lat: 37.88, offline: false, baseTemp: 29.5, amplitude: 4.5, windBias: 1.5, wet: true },
  { id: 'P031', name: 'P031峡口气象站', lon: 106.02, lat: 37.95, offline: false, baseTemp: 24.0, amplitude: 4.0, windBias: 0.0, wet: false },
  { id: 'P045', name: 'P045大坝气象站', lon: 105.90, lat: 38.00, offline: false, baseTemp: 22.0, amplitude: 3.0, windBias: 4.5, wet: false },
  { id: 'P052', name: 'P052叶盛气象站', lon: 105.88, lat: 37.85, offline: false, baseTemp: 25.0, amplitude: 3.8, windBias: 0.5, wet: false },
  { id: 'P067', name: 'P067瞿靖气象站', lon: 106.00, lat: 37.82, offline: true, baseTemp: 23.0, amplitude: 3.5, windBias: 0.0, wet: false },
] as const

/** Truncate a Date to the top of its UTC hour. */
function topOfHour(date: Date): Date {
  const rounded = new Date(date)
  rounded.setUTCMinutes(0, 0, 0)
  return rounded
}

/** Civil hour in the fixed UTC+8 demo timezone. */
function demoHour(date: Date): number {
  return (date.getUTCHours() + 8) % 24
}

/**
 * Build the trailing 24 hourly rows for one station.
 * @param seed - Station seed row.
 * @param now - Clock anchor, injectable for tests.
 * @returns 24 hourly rows, oldest first.
 */
export function hourlySeries(seed: StationSeed, now: Date = new Date()): HourlyRow[] {
  const rand = mulberry32(seedOf(seed.id))
  const end = topOfHour(now)
  const rows: HourlyRow[] = []
  for (let offset = 23; offset >= 0; offset -= 1) {
    const time = new Date(end.getTime() - offset * 3_600_000)
    const hour = demoHour(time)
    const diurnal = -Math.cos(((hour - 9) / 24) * 2 * Math.PI) * seed.amplitude
    const temperature = clampRound(seed.baseTemp + diurnal + (rand() - 0.5) * 1.2, -10, 45)
    const humidity = clampRound(70 - (temperature - seed.baseTemp) * 3 + (rand() - 0.5) * 8, 10, 100, 0)
    const windSpeed = clampRound(seed.windBias + 2.5 + rand() * 2.5, 0, 25)
    const rainChance = seed.wet && hour >= 2 && hour <= 6 ? 0.55 : 0.06
    const precipitation = rand() < rainChance ? clampRound(rand() * 4.5, 0, 20) : 0
    const soilMoisture = clampRound(38 - Math.max(0, temperature - 26) * 1.4 - (seed.wet ? 3 : 0) + rand() * 4, 5, 60, 1)
    rows.push({
      time: time.toISOString(),
      temperature,
      humidity,
      windSpeed,
      precipitation,
      soilMoisture,
    })
  }
  return rows
}

/** Build station rows before current risk levels are applied. */
function baseStations(now: Date): StationSummary[] {
  return STATION_SEEDS.map((seed) => {
    const identity = {
      stationId: seed.id,
      stationName: seed.name,
      longitude: seed.lon,
      latitude: seed.lat,
    }
    if (seed.offline) {
      return { ...identity, status: 'offline', observedAt: null, latest: null }
    }
    const rows = hourlySeries(seed, now)
    const latest = rows[rows.length - 1]
    /* v8 ignore next -- the loop always yields a row. */
    if (latest === undefined) throw new Error('weather-data: series generation failed')
    return {
      ...identity,
      status: 'normal',
      observedAt: latest.time,
      latest: {
        temperature: latest.temperature,
        humidity: latest.humidity,
        windSpeed: latest.windSpeed,
        precipitation: latest.precipitation,
        soilMoisture: latest.soilMoisture,
      },
    }
  })
}

function currentThresholdFlags(stations: readonly StationSummary[], evaluatedAt: string): AbnormalFlag[] {
  const flags: AbnormalFlag[] = []
  const threshold = (
    station: ReportingStationSummary,
    metric: MetricKey,
    current: number,
    limit: number,
    unit: string,
    operator: '>=' | '<',
    level: 'warning' | 'danger',
    label: string,
  ): void => {
    flags.push({
      kind: 'threshold_breach',
      scope: 'current',
      stationId: station.stationId,
      stationName: station.stationName,
      metric,
      label,
      level,
      current,
      threshold: limit,
      unit,
      operator,
      time: station.observedAt,
      ruleVersion: DEMO_RULE_VERSION,
    })
  }
  for (const station of stations) {
    if (station.status === 'offline') {
      flags.push({
        kind: 'offline',
        scope: 'current',
        stationId: station.stationId,
        stationName: station.stationName,
        metric: null,
        label: '设备离线',
        level: 'offline',
        current: null,
        threshold: null,
        unit: null,
        operator: null,
        time: evaluatedAt,
        ruleVersion: DEMO_RULE_VERSION,
      })
      continue
    }
    const { latest } = station
    if (latest.temperature >= THRESHOLDS.temperatureDanger) {
      threshold(station, 'temperature', latest.temperature, THRESHOLDS.temperatureDanger, '℃', '>=', 'danger', '高温红色预警')
    } else if (latest.temperature >= THRESHOLDS.temperatureWarn) {
      threshold(station, 'temperature', latest.temperature, THRESHOLDS.temperatureWarn, '℃', '>=', 'warning', '高温黄色预警')
    }
    if (latest.windSpeed >= THRESHOLDS.windSpeedDanger) {
      threshold(station, 'windSpeed', latest.windSpeed, THRESHOLDS.windSpeedDanger, 'm/s', '>=', 'danger', '大风红色预警')
    } else if (latest.windSpeed >= THRESHOLDS.windSpeedWarn) {
      threshold(station, 'windSpeed', latest.windSpeed, THRESHOLDS.windSpeedWarn, 'm/s', '>=', 'warning', '大风黄色预警')
    }
    if (latest.soilMoisture < THRESHOLDS.soilMoistureWarn) {
      threshold(station, 'soilMoisture', latest.soilMoisture, THRESHOLDS.soilMoistureWarn, '%', '<', 'warning', '土壤偏旱')
    }
  }
  return flags
}

function applyCurrentStatus(stations: readonly StationSummary[], flags: readonly AbnormalFlag[]): StationSummary[] {
  return stations.map((station) => {
    if (station.status === 'offline') return station
    const stationFlags = flags.filter(flag => flag.stationId === station.stationId)
    const status: ReportingStationStatus = stationFlags.some(flag => flag.level === 'danger')
      ? 'danger'
      : stationFlags.some(flag => flag.level === 'warning') ? 'warning' : 'normal'
    return { ...station, status }
  })
}

/**
 * List all five stations with status derived from the latest observation.
 * @param now - Clock anchor for the latest observation.
 * @returns Station catalog for the anchored hour.
 */
export function listStations(now: Date = new Date()): StationSummary[] {
  const anchor = topOfHour(now)
  const stations = baseStations(anchor)
  return applyCurrentStatus(stations, currentThresholdFlags(stations, anchor.toISOString()))
}

/**
 * Find one station by id.
 * @param stationId - Case-insensitive station identifier.
 * @param now - Clock anchor for the latest observation.
 * @returns Matching station, or null when the identifier is unknown.
 */
export function findStation(stationId: string, now: Date = new Date()): StationSummary | null {
  const normalized = stationId.trim().toUpperCase()
  return listStations(now).find(station => station.stationId === normalized) ?? null
}

/**
 * 24h series for one station, oldest first.
 *
 * Returns null when the id is unknown and for an offline station. Callers that
 * must distinguish those cases should resolve the station first.
 * @param stationId - Case-insensitive station identifier.
 * @param now - Clock anchor for the 24-hour window.
 * @returns Oldest-first hourly rows, or null when unavailable.
 */
export function seriesFor(stationId: string, now: Date = new Date()): HourlyRow[] | null {
  const seed = STATION_SEEDS.find(candidate => candidate.id === stationId.trim().toUpperCase())
  if (seed === undefined || seed.offline) return null
  return hourlySeries(seed, now)
}

/** A computed summary a small model answer can carry. */
export interface SeriesSummary {
  readonly maxTemperature: number
  readonly minTemperature: number
  readonly totalPrecipitation: number
  readonly maxWindSpeed: number
  readonly minSoilMoisture: number
  readonly meanHumidity: number
}

/**
 * Reduce a 24-hour series to reportable statistics.
 * @param rows - Hourly observations to summarize.
 * @returns Extrema, totals, and mean humidity for the supplied rows.
 */
export function summarize(rows: readonly HourlyRow[]): SeriesSummary {
  let maxTemperature = -Infinity
  let minTemperature = Infinity
  let totalPrecipitation = 0
  let maxWindSpeed = 0
  let minSoilMoisture = Infinity
  let humiditySum = 0
  for (const row of rows) {
    if (row.temperature > maxTemperature) maxTemperature = row.temperature
    if (row.temperature < minTemperature) minTemperature = row.temperature
    totalPrecipitation += row.precipitation
    if (row.windSpeed > maxWindSpeed) maxWindSpeed = row.windSpeed
    if (row.soilMoisture < minSoilMoisture) minSoilMoisture = row.soilMoisture
    humiditySum += row.humidity
  }
  return {
    maxTemperature: Math.round(maxTemperature * 10) / 10,
    minTemperature: Math.round(minTemperature * 10) / 10,
    totalPrecipitation: Math.round(totalPrecipitation * 10) / 10,
    maxWindSpeed: Math.round(maxWindSpeed * 10) / 10,
    minSoilMoisture: Math.round(minSoilMoisture * 10) / 10,
    meanHumidity: rows.length === 0 ? 0 : Math.round((humiditySum / rows.length) * 10) / 10,
  }
}

/**
 * Evaluate every latest observation against the demo thresholds.
 * @param now - Clock anchor for the latest observation.
 * @returns Current threshold breaches and offline-station records.
 */
export function listAbnormal(now: Date = new Date()): AbnormalFlag[] {
  const anchor = topOfHour(now)
  return currentThresholdFlags(baseStations(anchor), anchor.toISOString())
}

function extreme(rows: readonly HourlyRow[], metric: MetricKey, statistic: 'maximum' | 'minimum'): HourlyRow {
  const first = rows[0]
  /* v8 ignore next -- reporting stations always have 24 rows. */
  if (first === undefined) throw new Error('weather-data: cannot evaluate an empty series')
  return rows.slice(1).reduce((selected, row) => {
    return statistic === 'maximum'
      ? row[metric] > selected[metric] ? row : selected
      : row[metric] < selected[metric] ? row : selected
  }, first)
}

function periodThresholdRisks(
  stations: readonly StationSummary[],
  series: Readonly<Record<string, readonly HourlyRow[]>>,
): PeriodRiskFlag[] {
  const flags: PeriodRiskFlag[] = []
  const add = (
    station: ReportingStationSummary,
    row: HourlyRow,
    metric: MetricKey,
    statistic: 'maximum' | 'minimum',
    threshold: number,
    unit: string,
    operator: '>=' | '<',
    level: 'warning' | 'danger',
    label: string,
  ): void => {
    flags.push({
      kind: 'threshold_breach',
      scope: 'past_24h',
      stationId: station.stationId,
      stationName: station.stationName,
      metric,
      statistic,
      label,
      level,
      value: row[metric],
      threshold,
      unit,
      operator,
      time: row.time,
      ruleVersion: DEMO_RULE_VERSION,
    })
  }
  for (const station of stations) {
    if (station.status === 'offline') continue
    const rows = series[station.stationId]
    if (rows === undefined) continue
    const hottest = extreme(rows, 'temperature', 'maximum')
    if (hottest.temperature >= THRESHOLDS.temperatureDanger) {
      add(station, hottest, 'temperature', 'maximum', THRESHOLDS.temperatureDanger, '℃', '>=', 'danger', '过去24小时高温红色风险')
    } else if (hottest.temperature >= THRESHOLDS.temperatureWarn) {
      add(station, hottest, 'temperature', 'maximum', THRESHOLDS.temperatureWarn, '℃', '>=', 'warning', '过去24小时高温黄色风险')
    }
    const windiest = extreme(rows, 'windSpeed', 'maximum')
    if (windiest.windSpeed >= THRESHOLDS.windSpeedDanger) {
      add(station, windiest, 'windSpeed', 'maximum', THRESHOLDS.windSpeedDanger, 'm/s', '>=', 'danger', '过去24小时大风红色风险')
    } else if (windiest.windSpeed >= THRESHOLDS.windSpeedWarn) {
      add(station, windiest, 'windSpeed', 'maximum', THRESHOLDS.windSpeedWarn, 'm/s', '>=', 'warning', '过去24小时大风黄色风险')
    }
    const driest = extreme(rows, 'soilMoisture', 'minimum')
    if (driest.soilMoisture < THRESHOLDS.soilMoistureWarn) {
      add(station, driest, 'soilMoisture', 'minimum', THRESHOLDS.soilMoistureWarn, '%', '<', 'warning', '过去24小时土壤偏旱')
    }
  }
  return flags
}

/**
 * Build one complete mock-weather view anchored to a single hour.
 * @param now - Clock anchor for the snapshot.
 * @returns Station catalog, reporting-station series, and abnormal flags.
 */
export function createWeatherSnapshot(now: Date = new Date()): WeatherSnapshot {
  const anchor = topOfHour(now)
  const base = baseStations(anchor)
  const abnormal = currentThresholdFlags(base, anchor.toISOString())
  const stations = applyCurrentStatus(base, abnormal)
  const series: Record<string, readonly HourlyRow[]> = {}
  for (const station of stations) {
    const rows = seriesFor(station.stationId, anchor)
    if (rows !== null) series[station.stationId] = rows
  }
  const firstRow = Object.values(series)[0]?.[0]
  /* v8 ignore next -- the demo always has reporting stations. */
  if (firstRow === undefined) throw new Error('weather-data: snapshot has no reporting series')
  const observedAt = anchor.toISOString()
  return {
    observedAt,
    metadata: {
      scenarioId: DEMO_SCENARIO_ID,
      dataType: 'simulated_observation',
      dataSource: DEMO_DATA_SOURCE,
      ruleVersion: DEMO_RULE_VERSION,
      timeZone: DEMO_TIME_ZONE,
      observedFrom: firstRow.time,
      observedTo: observedAt,
    },
    stations,
    series,
    abnormal,
    periodRisks: periodThresholdRisks(stations, series),
  }
}

const weatherSnapshots = new WeakMap<object, WeatherSnapshot>()

/** Minimal tool execution context needed to key a snapshot by session. */
export interface WeatherSnapshotRunContext {
  readonly agent?: unknown
}

/**
 * Resolve the running session object when a tool call came from an agent.
 * @param exec - Tool execution context that may carry an agent.
 * @returns Session identity used to share one snapshot, when available.
 */
export function sessionFrom(exec: WeatherSnapshotRunContext): object | undefined {
  const agent = exec.agent
  if (typeof agent !== 'object' || agent === null) return undefined
  const session = (agent as { readonly session?: unknown }).session
  return typeof session === 'object' && session !== null ? session : undefined
}

/**
 * Return a session's fixed mock-weather snapshot, creating it on first use.
 * @param exec - Tool execution context used to identify the session.
 * @returns Fixed snapshot for that session or a standalone snapshot.
 */
export function weatherSnapshotFor(exec: WeatherSnapshotRunContext): WeatherSnapshot {
  const session = sessionFrom(exec)
  if (session === undefined) return createWeatherSnapshot()
  const existing = weatherSnapshots.get(session)
  if (existing !== undefined) return existing
  const snapshot = createWeatherSnapshot()
  weatherSnapshots.set(session, snapshot)
  return snapshot
}

/**
 * Find one station inside a fixed snapshot.
 * @param snapshot - Snapshot whose catalog is searched.
 * @param stationId - Case-insensitive station identifier.
 * @returns Matching station, or null when the identifier is unknown.
 */
export function findSnapshotStation(snapshot: WeatherSnapshot, stationId: string): StationSummary | null {
  const normalized = stationId.trim().toUpperCase()
  return snapshot.stations.find(station => station.stationId === normalized) ?? null
}

/**
 * Resolve one reporting station's 24-hour series inside a fixed snapshot.
 * @param snapshot - Snapshot whose series map is read.
 * @param stationId - Case-insensitive station identifier.
 * @returns Oldest-first hourly rows, or null when unavailable.
 */
export function snapshotSeriesFor(snapshot: WeatherSnapshot, stationId: string): readonly HourlyRow[] | null {
  return snapshot.series[stationId.trim().toUpperCase()] ?? null
}
