/** Localized source and daily-evidence text shared by plots, matrix cells, and the inspector. */
import type { FloweringDailyCheck, WeatherSeriesSource } from '@deepseek-ai/dsh-agri-dashboard/client'
import type { SceneKey } from '../../locales.ts'
import type { SceneT } from '../knowledge/governance-types.ts'

/**
 * Name an independently indexed weather source.
 * @param source - Source tag from the provider.
 * @param t - Locale helper.
 * @returns Localized source name.
 */
export function weatherSourceName(source: WeatherSeriesSource, t: SceneT): string {
  switch (source) {
    case 'station_daily_archive': return t('growth.sourceDailyArchive')
    case 'station_hourly_obs': return t('growth.sourceHourlyObs')
    case 'station_forecast': return t('growth.sourceStationForecast')
    case 'plot_grid_forecast': return t('growth.sourcePlotForecast')
  }
}

/**
 * Format all measured checks and missing fields without turning unknown days into clear days.
 * @param day - One daily assessment.
 * @param t - Locale helper.
 * @returns Multiline tooltip and accessible text.
 */
export function floweringDayText(day: FloweringDailyCheck, t: SceneT): string {
  return [
    `${day.day} · ${t(`growth.wx${day.state}`)}`,
    ...day.checks.map(check => [
      `${weatherElementName(check.key, t)} ${check.value}${check.unit} (${check.operator}${check.limit}${check.unit})`,
      check.source === null ? t('growth.weatherMissing') : weatherSourceName(check.source, t),
      check.source_id, check.issued_at,
    ].filter(Boolean).join(' · ')),
    day.missing_fields.length > 0 ? `${t('growth.missingElements')}：${day.missing_fields.map(field => weatherElementName(field, t)).join('、')}` : '',
  ].filter(Boolean).join('\n')
}

/**
 * Localize provider element identifiers without displaying storage field names or duplicate threshold units.
 * @param element - Weather element or threshold identifier.
 * @param t - Locale helper.
 * @returns Concise localized measurement label, retaining unknown service extensions verbatim.
 */
export function weatherElementName(element: string, t: SceneT): string {
  const keys: Readonly<Record<string, SceneKey>> = {
    tmean: 'growth.elem_tmean', tmax: 'growth.elem_tmax', tmin: 'growth.elem_tmin',
    precipitation: 'growth.elem_rain', wind_max: 'growth.elem_wind', humidity_min: 'growth.elem_humidity',
    soil_moisture_min: 'growth.elem_soil_moisture', soil_moisture_max: 'growth.elem_soil_moisture',
    thresholds: 'growth.thresholds',
    heat: 'growth.elem_tmax', minimum: 'growth.elem_tmin', mean: 'growth.elem_tmean', cold: 'growth.elem_cold',
    rain: 'growth.elem_rain', five_day_rain: 'growth.elem_five_day_rain', wind: 'growth.elem_wind',
    humidity: 'growth.elem_humidity', wet: 'growth.elem_soil_moisture', dry: 'growth.elem_soil_moisture',
  }
  const key = keys[element]
  return key ? t(key) : element
}
