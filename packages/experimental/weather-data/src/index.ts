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

/** Station catalog entry: geometry, status, and latest observation. */
export interface StationSummary {
  readonly stationId: string
  readonly stationName: string
  readonly longitude: number
  readonly latitude: number
  readonly status: StationStatus
  /** ISO-8601 timestamp of the latest reading. */
  readonly observedAt: string
  readonly latest: StationLatest
}

/** Immutable mock weather snapshot shared by tool text and UI datasets. */
export interface WeatherSnapshot {
  /** ISO-8601 timestamp of the snapshot's hourly anchor. */
  readonly observedAt: string
  readonly stations: readonly StationSummary[]
  readonly series: Readonly<Record<string, readonly HourlyRow[]>>
  readonly abnormal: readonly AbnormalFlag[]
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
  readonly stationId: string
  readonly stationName: string
  readonly metric: MetricKey
  readonly label: string
  /** Breach value, or null when the station is offline and has no reading. */
  readonly current: number | null
  /** Threshold breached, or null for offline. */
  readonly threshold: number | null
  readonly time: string
}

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
  readonly status: StationStatus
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
  { id: 'P023', name: 'P023农田气象站', lon: 105.95, lat: 37.88, status: 'warning', baseTemp: 30.0, amplitude: 4.5, windBias: 1.5, wet: true },
  { id: 'P031', name: 'P031峡口气象站', lon: 106.02, lat: 37.95, status: 'normal', baseTemp: 24.0, amplitude: 4.0, windBias: 0.0, wet: false },
  { id: 'P045', name: 'P045大坝气象站', lon: 105.90, lat: 38.00, status: 'danger', baseTemp: 22.0, amplitude: 3.0, windBias: 4.5, wet: false },
  { id: 'P052', name: 'P052叶盛气象站', lon: 105.88, lat: 37.85, status: 'normal', baseTemp: 25.0, amplitude: 3.8, windBias: 0.5, wet: false },
  { id: 'P067', name: 'P067瞿靖气象站', lon: 106.00, lat: 37.82, status: 'offline', baseTemp: 23.0, amplitude: 3.5, windBias: 0.0, wet: false },
] as const

/** Truncate a Date to the top of its hour, local time. */
function topOfHour(date: Date): Date {
  const rounded = new Date(date)
  rounded.setMinutes(0, 0, 0)
  return rounded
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
    const hour = time.getHours()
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

/**
 * All five stations with their latest observation.
 *
 * An offline station still carries its last sent reading because
 * {@link StationSummary} requires numeric fields. Consumers must check
 * `status` before showing those values as current.
 */
export function listStations(now: Date = new Date()): StationSummary[] {
  return STATION_SEEDS.map((seed) => {
    const rows = hourlySeries(seed, now)
    const latest = rows[rows.length - 1]
    /* v8 ignore next -- the loop always yields a row. */
    if (latest === undefined) throw new Error('weather-data: series generation failed')
    return {
      stationId: seed.id,
      stationName: seed.name,
      longitude: seed.lon,
      latitude: seed.lat,
      status: seed.status,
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

/** Find one station by id, or null when unknown. */
export function findStation(stationId: string, now: Date = new Date()): StationSummary | null {
  const normalized = stationId.trim().toUpperCase()
  return listStations(now).find(station => station.stationId === normalized) ?? null
}

/**
 * 24h series for one station, oldest first.
 *
 * Returns null when the id is unknown and for an offline station. Callers that
 * must distinguish those cases should resolve the station first.
 */
export function seriesFor(stationId: string, now: Date = new Date()): HourlyRow[] | null {
  const seed = STATION_SEEDS.find(candidate => candidate.id === stationId.trim().toUpperCase())
  if (seed === undefined || seed.status === 'offline') return null
  return hourlySeries(seed, now)
}

/** A computed summary a small model answer can carry. */
export interface SeriesSummary {
  readonly maxTemperature: number
  readonly minTemperature: number
  readonly totalPrecipitation: number
  readonly maxWindSpeed: number
  readonly meanHumidity: number
}

/** Reduce a 24h series to the statistics the model speaks about. */
export function summarize(rows: readonly HourlyRow[]): SeriesSummary {
  let maxTemperature = -Infinity
  let minTemperature = Infinity
  let totalPrecipitation = 0
  let maxWindSpeed = 0
  let humiditySum = 0
  for (const row of rows) {
    if (row.temperature > maxTemperature) maxTemperature = row.temperature
    if (row.temperature < minTemperature) minTemperature = row.temperature
    totalPrecipitation += row.precipitation
    if (row.windSpeed > maxWindSpeed) maxWindSpeed = row.windSpeed
    humiditySum += row.humidity
  }
  return {
    maxTemperature: Math.round(maxTemperature * 10) / 10,
    minTemperature: Math.round(minTemperature * 10) / 10,
    totalPrecipitation: Math.round(totalPrecipitation * 10) / 10,
    maxWindSpeed: Math.round(maxWindSpeed * 10) / 10,
    meanHumidity: rows.length === 0 ? 0 : Math.round((humiditySum / rows.length) * 10) / 10,
  }
}

/** Evaluate every station against thresholds; one flag per breach. */
export function listAbnormal(now: Date = new Date()): AbnormalFlag[] {
  const flags: AbnormalFlag[] = []
  for (const station of listStations(now)) {
    if (station.status === 'offline') {
      flags.push({
        stationId: station.stationId,
        stationName: station.stationName,
        metric: 'windSpeed',
        label: '设备离线',
        current: null,
        threshold: null,
        time: station.observedAt,
      })
      continue
    }
    const { latest } = station
    if (latest.temperature >= THRESHOLDS.temperatureDanger) {
      flags.push({ stationId: station.stationId, stationName: station.stationName, metric: 'temperature', label: '高温红色预警', current: latest.temperature, threshold: THRESHOLDS.temperatureDanger, time: station.observedAt })
    } else if (latest.temperature >= THRESHOLDS.temperatureWarn) {
      flags.push({ stationId: station.stationId, stationName: station.stationName, metric: 'temperature', label: '高温黄色预警', current: latest.temperature, threshold: THRESHOLDS.temperatureWarn, time: station.observedAt })
    }
    if (latest.windSpeed >= THRESHOLDS.windSpeedDanger) {
      flags.push({ stationId: station.stationId, stationName: station.stationName, metric: 'windSpeed', label: '大风红色预警', current: latest.windSpeed, threshold: THRESHOLDS.windSpeedDanger, time: station.observedAt })
    } else if (latest.windSpeed >= THRESHOLDS.windSpeedWarn) {
      flags.push({ stationId: station.stationId, stationName: station.stationName, metric: 'windSpeed', label: '大风黄色预警', current: latest.windSpeed, threshold: THRESHOLDS.windSpeedWarn, time: station.observedAt })
    }
    if (latest.soilMoisture < THRESHOLDS.soilMoistureWarn) {
      flags.push({ stationId: station.stationId, stationName: station.stationName, metric: 'soilMoisture', label: '土壤偏旱', current: latest.soilMoisture, threshold: THRESHOLDS.soilMoistureWarn, time: station.observedAt })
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
  const stations = listStations(anchor)
  const series: Record<string, readonly HourlyRow[]> = {}
  for (const station of stations) {
    const rows = seriesFor(station.stationId, anchor)
    if (rows !== null) series[station.stationId] = rows
  }
  return {
    observedAt: anchor.toISOString(),
    stations,
    series,
    abnormal: listAbnormal(anchor),
  }
}

const weatherSnapshots = new WeakMap<object, WeatherSnapshot>()

/** Minimal tool execution context needed to key a snapshot by session. */
export interface WeatherSnapshotRunContext {
  readonly agent?: unknown
}

/** Resolve the running session object when a tool call came from an agent. */
export function sessionFrom(exec: WeatherSnapshotRunContext): object | undefined {
  const agent = exec.agent
  if (typeof agent !== 'object' || agent === null) return undefined
  const session = (agent as { readonly session?: unknown }).session
  return typeof session === 'object' && session !== null ? session : undefined
}

/** Return a session's fixed mock-weather snapshot, creating it on first use. */
export function weatherSnapshotFor(exec: WeatherSnapshotRunContext): WeatherSnapshot {
  const session = sessionFrom(exec)
  if (session === undefined) return createWeatherSnapshot()
  const existing = weatherSnapshots.get(session)
  if (existing !== undefined) return existing
  const snapshot = createWeatherSnapshot()
  weatherSnapshots.set(session, snapshot)
  return snapshot
}

/** Find one station inside a fixed snapshot. */
export function findSnapshotStation(snapshot: WeatherSnapshot, stationId: string): StationSummary | null {
  const normalized = stationId.trim().toUpperCase()
  return snapshot.stations.find(station => station.stationId === normalized) ?? null
}

/** Resolve one reporting station's 24h series inside a fixed snapshot. */
export function snapshotSeriesFor(snapshot: WeatherSnapshot, stationId: string): readonly HourlyRow[] | null {
  return snapshot.series[stationId.trim().toUpperCase()] ?? null
}
