/**
 * Interactive meteorological discrete color-ramp legend bar stacked above the
 * time ruler. Clicking a swatch filters rendered grid cells and labels to
 * that threshold bucket; clicking again clears the filter.
 */
import type { ReactNode } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import { gridColorScale, type GridElementCode } from './color-scales.ts'
import css from '../ScenePanel.module.css'

/** Props for the interactive discrete grid legend bar. */
export interface GridLegendBarProps {
  readonly element: GridElementCode
  readonly label: string
  readonly validTimeText: string
  readonly isObsSlot: boolean
  readonly filterRange: readonly [number, number] | null
  readonly t: TranslateNS<'scene'>
  readonly onFilterChange: (range: readonly [number, number] | null) => void
}

/**
 * Render the segmented meteorological color legend with click-to-filter support.
 * @param props - Active element, labels, current filter range, and filter callback.
 * @returns Compact floating legend bar.
 */
export function GridLegendBar({
  element,
  label,
  validTimeText,
  isObsSlot,
  filterRange,
  t,
  onFilterChange,
}: GridLegendBarProps): ReactNode {
  const scale = gridColorScale(element)

  const handleSwatchClick = (index: number): void => {
    if (filterRange !== null && filterRange[0] === index && filterRange[1] === index) {
      onFilterChange(null)
      return
    }
    onFilterChange([index, index])
  }

  return (
    <div className={css.gridLegendBar} role="region" aria-label={label}>
      <div className={css.gridLegendHeader}>
        <span className={css.gridLegendTitle}>{label} ({scale.unit})</span>
        <span className={css.gridLegendMeta}>
          {isObsSlot ? t('grid.obsHint') : validTimeText}
        </span>
        {filterRange !== null ? (
          <button
            type="button"
            className={css.gridLegendReset}
            onClick={() => { onFilterChange(null) }}
          >
            {t('grid.resetFilter')}
          </button>
        ) : null}
      </div>
      <div className={css.gridLegendSwatches}>
        {scale.colors.map((color, idx) => {
          const active = filterRange === null || (idx >= filterRange[0] && idx <= filterRange[1])
          const level = idx < scale.levels.length ? scale.levels[idx] : undefined
          const sparse = scale.levels.length > 12
          const showTick = level !== undefined && (!sparse || idx % 2 === 0 || level === 0)
          const tick = showTick ? String(level) : ''
          return (
            <button
              key={`${element}-${idx}`}
              type="button"
              className={active ? css.gridLegendCell : `${css.gridLegendCell} ${css.gridLegendCellDim}`}
              onClick={() => { handleSwatchClick(idx) }}
              title={idx === 0
                ? `< ${scale.levels[0]}${scale.unit}`
                : idx === scale.levels.length
                  ? `≥ ${scale.levels[idx - 1]}${scale.unit}`
                  : `${scale.levels[idx - 1]} ~ ${scale.levels[idx]}${scale.unit}`}
            >
              <span className={css.gridLegendSwatch} style={{ background: color }} />
              <span className={css.gridLegendTick}>{tick}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
