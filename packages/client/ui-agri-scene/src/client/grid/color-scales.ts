/**
 * Meteorological discrete color scales, thresholds, and formatting helpers
 * matching the GRIB-parsed JSON grid specification (tem, pre, rhu, win, vis).
 *
 * @module @deepseek-ai/dsh-client-ui-agri-scene/grid/color-scales
 */

/** Supported forecast grid elements rendered on the Leaflet map. */
export type GridElementCode = 'tem' | 'pre' | 'rhu' | 'win' | 'vis'

/** One discrete legend scale definition. */
export interface GridColorScale {
  readonly code: GridElementCode
  readonly unit: string
  readonly decimals: number
  /** Ordered hex color swatches (length = levels.length + 1). */
  readonly colors: readonly string[]
  /** Ascending boundary thresholds between adjacent swatches. */
  readonly levels: readonly number[]
}

/** Resolved threshold bucket for one scalar grid reading. */
export interface GridThresholdMatch {
  readonly id: number
  readonly color: string
}

const TEM_SCALE: GridColorScale = {
  code: 'tem',
  unit: '℃',
  decimals: 1,
  colors: [
    '#800080', '#00309e', '#185ab4', '#2073dc', '#41a0e6', '#72d2fa',
    '#96e2f0', '#befaff', '#f0faff', '#dcffd5', '#c0feb3', '#b4ff82',
    '#fafa8f', '#fff2c0', '#ffdfb0', '#ffae76', '#ff878a', '#ff5600',
    '#8f0814',
  ],
  levels: [-32, -28, -24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24, 28, 32, 35],
}

const PRE_SCALE: GridColorScale = {
  code: 'pre',
  unit: 'mm',
  decimals: 1,
  colors: ['#ffffff', '#a3f28f', '#3dba3d', '#61b8ff', '#0500e1', '#fa00fa', '#800040'],
  levels: [0.1, 1.6, 7, 15, 40, 50],
}

const RHU_SCALE: GridColorScale = {
  code: 'rhu',
  unit: '%',
  decimals: 0,
  colors: [
    '#983200', '#e97116', '#ff9b2b', '#ffc350', '#ffe48f',
    '#bcdef0', '#7fbad9', '#4393c3', '#1f62ac', '#073060',
  ],
  levels: [10, 20, 30, 40, 50, 60, 70, 80, 90],
}

const WIN_SCALE: GridColorScale = {
  code: 'win',
  unit: 'm/s',
  decimals: 1,
  colors: [
    '#ffffff', '#9bbce8', '#6b9de1', '#3b7edb', '#2b5cc2', '#049122',
    '#edca0a', '#fe9900', '#fe7500', '#fe5500', '#fe2a00', '#fa0025',
    '#f00087',
  ],
  levels: [0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7],
}

const VIS_SCALE: GridColorScale = {
  code: 'vis',
  unit: 'km',
  decimals: 1,
  colors: [
    '#712700', '#9c00ff', '#ff0000', '#fc5506', '#ffbf3c',
    '#fff27a', '#d8f0ff', '#ffffff', '#c8ffd7', '#74ff30',
  ],
  levels: [0.2, 0.5, 1, 2, 3, 5, 10, 20, 30],
}

const SCALES: Readonly<Record<GridElementCode, GridColorScale>> = {
  tem: TEM_SCALE,
  pre: PRE_SCALE,
  rhu: RHU_SCALE,
  win: WIN_SCALE,
  vis: VIS_SCALE,
}

/**
 * Normalize an arbitrary backend product code (such as `tem_ots` or `pre_ots`) to a display scale code.
 * @param productCode - Raw product code from tool action or grid catalog.
 * @returns Normalized element code.
 */
export function normalizeGridElement(productCode: string): GridElementCode {
  const base = productCode.trim().toLowerCase().split('_')[0]
  if (base === 'pre' || base === 'rhu' || base === 'win' || base === 'vis') return base
  return 'tem'
}

/**
 * Return the discrete meteorological color scale for one element.
 * @param code - Element code.
 * @returns Color swatches, threshold levels, unit, and decimal precision.
 */
export function gridColorScale(code: GridElementCode): GridColorScale {
  return SCALES[code]
}

/**
 * Map one scalar grid reading to its discrete threshold bucket and hex color.
 * @param code - Element code.
 * @param value - Numeric reading (values >= 999 or non-finite are ignored).
 * @returns Matched bucket id and hex color, or null for missing values.
 */
export function resolveGridThreshold(code: GridElementCode, value: number | null | undefined): GridThresholdMatch | null {
  if (value === null || value === undefined || !Number.isFinite(value) || value >= 999) return null
  const scale = SCALES[code]
  for (let i = 0; i < scale.levels.length; i += 1) {
    const level = scale.levels[i]
    const color = scale.colors[i]
    if (level !== undefined && color !== undefined && value < level) {
      return { id: i, color }
    }
  }
  const last = scale.colors.length - 1
  const lastColor = scale.colors[last]
  return lastColor === undefined ? null : { id: last, color: lastColor }
}

/**
 * Format a grid value with its element precision and unit for map cell labels.
 * @param code - Element code.
 * @param value - Scalar value.
 * @returns Formatted label such as `11.4℃` or `58%`.
 */
export function formatGridValue(code: GridElementCode, value: number): string {
  const scale = SCALES[code]
  return `${value.toFixed(scale.decimals)}${scale.unit}`
}

/**
 * Compute zoom-adaptive grid value sampling stride to avoid overlapping labels at low zooms.
 * @param zoom - Current Leaflet zoom level.
 * @returns Sampling stride in grid cells.
 */
export function gridValueSampleStep(zoom: number): number {
  if (zoom < 8) return 5
  if (zoom < 9) return 4
  if (zoom < 10) return 3
  if (zoom < 11) return 2
  return 1
}
