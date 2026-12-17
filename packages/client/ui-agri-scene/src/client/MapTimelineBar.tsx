/** Time-proportional map ruler and playback controls for native weather timestamps. */
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import {
  IconChevronLeftOutlineRegular,
  IconChevronRightOutlineRegular,
  IconPauseOutlineRegular,
  IconPlayOutlineRegular,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { TimelineState } from './scene-store.ts'
import { formatLocalHour } from './contract/format.ts'
import css from './MapTimelineBar.module.css'

/** Props for the map's time ruler and playback controls. */
export interface MapTimelineBarProps {
  readonly timeline: TimelineState
  readonly pivotIndex?: number
  readonly t: TranslateNS<'scene'>
  readonly variant?: 'default' | 'compact'
  /** Scale granularity for ruler ticks and default slot labels (`hour` for weather, `day` for seasonal calendars). */
  readonly granularity?: 'hour' | 'day'
  /** Whether to render the observation/forecast segment switcher or mode badge. */
  readonly showModeSwitch?: boolean
  /** Playback step interval in milliseconds. */
  readonly intervalMs?: number
  /** Whether playback wraps to the start after reaching the last slot. */
  readonly loop?: boolean
  /** Optional quick controls placed in the timeline toolbar (e.g. date picker, Today, demo shortcuts). */
  readonly leadingActions?: ReactNode
  /** Optional display formatter overriding the default hour/day timestamp text. */
  readonly formatSlot?: (slot: string) => string
  readonly onScrub: (index: number) => void
  readonly onTogglePlay: (playing: boolean) => void
  /** Global switch between observation and forecast modes. */
  readonly onSwitchMode?: (mode: 'observation' | 'forecast') => void
}

interface TimeTick {
  readonly index: number
  readonly iso: string
  readonly milliseconds: number
  readonly position: number
  readonly clock: string
  readonly day: string
  readonly date: string
  readonly dayStart: boolean
}

/** Select readable labels while keeping the first, last, and separated date changes. */
function rulerLabels(ticks: readonly TimeTick[], count: number): TimeTick[] {
  const first = ticks[0]
  const last = ticks[ticks.length - 1]
  if (first === undefined || last === undefined) return []
  if (first === last) return [first]
  const chosen = [first, last]
  const gap = 1 / (count - 1)
  const candidates = [...ticks].sort((a, b) => Number(b.dayStart) - Number(a.dayStart) || a.index - b.index)
  for (const tick of candidates) {
    if (chosen.every(label => Math.abs(label.position - tick.position) >= gap)) chosen.push(tick)
  }
  return chosen.sort((a, b) => a.index - b.index)
}

/**
 * Render a time-proportional ruler that snaps selection to the supplied timestamps.
 * @param props - Native observation/forecast slots and playback/selection callbacks.
 * @returns Map controls, or null when no timestamps are available.
 */
export function MapTimelineBar({
  timeline,
  pivotIndex,
  t,
  variant = 'default',
  granularity = 'hour',
  showModeSwitch = true,
  intervalMs = 1200,
  loop = true,
  leadingActions,
  formatSlot,
  onScrub,
  onTogglePlay,
  onSwitchMode,
}: MapTimelineBarProps) {
  const { slots, activeIndex, playing } = timeline
  const resolvedPivot = pivotIndex ?? timeline.pivotIndex
  const hasObs = showModeSwitch && resolvedPivot > 0
  const hasFcst = showModeSwitch && resolvedPivot < slots.length
  const isObs = hasObs && activeIndex < resolvedPivot
  const rangeStart = hasObs && hasFcst ? (isObs ? 0 : resolvedPivot) : 0
  const rangeEnd = hasObs && hasFcst
    ? (isObs ? resolvedPivot - 1 : slots.length - 1)
    : Math.max(0, slots.length - 1)
  const canPlay = rangeEnd > rangeStart
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const activeIndexRef = useRef(activeIndex)
  activeIndexRef.current = activeIndex
  const onScrubRef = useRef(onScrub)
  onScrubRef.current = onScrub
  const onTogglePlayRef = useRef(onTogglePlay)
  onTogglePlayRef.current = onTogglePlay

  useEffect(() => {
    if (!playing || !canPlay) return
    const timer = setInterval(() => {
      const current = activeIndexRef.current
      if (!loop && current >= rangeEnd) {
        onTogglePlayRef.current(false)
        return
      }
      const next = current < rangeStart || current >= rangeEnd ? rangeStart : current + 1
      activeIndexRef.current = next
      onScrubRef.current(next)
    }, intervalMs)
    return () => { clearInterval(timer) }
  }, [canPlay, intervalMs, loop, playing, rangeEnd, rangeStart])

  if (slots.length === 0) return null

  const formatDisplay = formatSlot ?? (granularity === 'day'
    ? (slot: string) => slot.slice(0, 10)
    : formatLocalHour)
  const activeSlot = slots[activeIndex] ?? slots[rangeStart] ?? ''
  const startTime = Date.parse(slots[rangeStart] ?? activeSlot)
  const endTime = Date.parse(slots[rangeEnd] ?? activeSlot)
  const duration = endTime - startTime
  const ticks: TimeTick[] = slots.slice(rangeStart, rangeEnd + 1).map((iso, offset) => {
    const milliseconds = Date.parse(iso)
    if (granularity === 'day') {
      const dayText = iso.slice(0, 10)
      const prevDayText = (slots[rangeStart + offset - 1] ?? iso).slice(0, 10)
      return {
        index: rangeStart + offset,
        iso,
        milliseconds,
        position: duration > 0 ? (milliseconds - startTime) / duration : 0.5,
        clock: dayText.slice(5, 10),
        day: dayText.slice(0, 7),
        date: dayText.slice(0, 4),
        dayStart: offset === 0 || dayText.slice(0, 7) !== prevDayText.slice(0, 7),
      }
    }
    const stamp = formatLocalHour(iso)
    return {
      index: rangeStart + offset,
      iso,
      milliseconds,
      position: duration > 0 ? (milliseconds - startTime) / duration : 0.5,
      clock: stamp.slice(11),
      day: stamp.slice(0, 10),
      date: stamp.slice(5, 10),
      dayStart: offset === 0 || stamp.slice(0, 10) !== formatLocalHour(slots[rangeStart + offset - 1] ?? iso).slice(0, 10),
    }
  })
  const activePosition = duration > 0 ? (Date.parse(activeSlot) - startTime) / duration : 0.5
  const preview = previewIndex === null ? undefined : ticks.find(tick => tick.index === previewIndex)
  const labels = [
    { density: 'wide', ticks: rulerLabels(ticks, 9), marks: rulerLabels(ticks, 64) },
    { density: 'medium', ticks: rulerLabels(ticks, 5), marks: rulerLabels(ticks, 36) },
    { density: 'compact', ticks: rulerLabels(ticks, 3), marks: rulerLabels(ticks, 20) },
  ]

  const nearestTick = (milliseconds: number): TimeTick | undefined => ticks.reduce<TimeTick | undefined>((nearest, tick) => (
    nearest === undefined || Math.abs(tick.milliseconds - milliseconds) < Math.abs(nearest.milliseconds - milliseconds) ? tick : nearest
  ), undefined)

  const selectIndex = (index: number): void => {
    onTogglePlay(false)
    onScrub(Math.max(rangeStart, Math.min(rangeEnd, index)))
  }
  const previewPointer = (event: PointerEvent<HTMLInputElement>): void => {
    const rect = event.currentTarget.parentElement?.getBoundingClientRect()
    if (rect === undefined || rect.width === 0) return
    const position = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    setPreviewIndex(nearestTick(startTime + position * duration)?.index ?? null)
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    let next: number
    switch (event.key) {
      case 'ArrowRight': case 'ArrowUp': next = activeIndex + 1; break
      case 'ArrowLeft': case 'ArrowDown': next = activeIndex - 1; break
      case 'Home': next = rangeStart; break
      case 'End': next = rangeEnd; break
      case 'PageUp': next = activeIndex + Math.max(1, Math.round((rangeEnd - rangeStart) / 10)); break
      case 'PageDown': next = activeIndex - Math.max(1, Math.round((rangeEnd - rangeStart) / 10)); break
      default: return
    }
    event.preventDefault()
    setPreviewIndex(null)
    selectIndex(next)
  }
  const switchMode = (mode: 'observation' | 'forecast'): void => {
    onTogglePlay(false)
    setPreviewIndex(null)
    if (onSwitchMode !== undefined) onSwitchMode(mode)
    else onScrub(mode === 'observation' ? Math.max(0, resolvedPivot - 1) : resolvedPivot)
  }

  const isCompact = variant === 'compact'
  const iconStepSize = isCompact ? 14 : 16
  const iconPlaySize = isCompact ? 14 : 18

  return (
    <div className={isCompact ? `${css.timelineBar} ${css.timelineBarCompact}` : css.timelineBar} role="region" aria-label={t('timeline.label')}>
      <div className={css.toolbar}>
        <div className={css.transport}>
          <Tooltip portal side="top" label={t('timeline.previous')}>
            <button type="button" className={css.stepButton} disabled={activeIndex <= rangeStart}
              aria-label={t('timeline.previous')} onClick={() => { selectIndex(activeIndex - 1) }}>
              <IconChevronLeftOutlineRegular size={iconStepSize} />
            </button>
          </Tooltip>
          <Tooltip portal side="top" label={playing && canPlay ? t('timeline.pause') : t('timeline.play')}>
            <button type="button" className={css.playButton} disabled={!canPlay}
              onClick={() => { onTogglePlay(!playing) }}
              aria-label={playing && canPlay ? t('timeline.pause') : t('timeline.play')} aria-pressed={playing && canPlay}>
              {playing && canPlay ? <IconPauseOutlineRegular size={iconPlaySize} /> : <IconPlayOutlineRegular size={iconPlaySize} />}
            </button>
          </Tooltip>
          <Tooltip portal side="top" label={t('timeline.next')}>
            <button type="button" className={css.stepButton} disabled={activeIndex >= rangeEnd}
              aria-label={t('timeline.next')} onClick={() => { selectIndex(activeIndex + 1) }}>
              <IconChevronRightOutlineRegular size={iconStepSize} />
            </button>
          </Tooltip>
        </div>
        {showModeSwitch ? (
          hasObs && hasFcst ? (
            <div className={css.modeSwitch} role="group" aria-label={t('timeline.label')}>
              <button type="button" className={css.modeButton} aria-pressed={isObs}
                onClick={() => { switchMode('observation') }}>{t('timeline.observation')}</button>
              <button type="button" className={css.modeButton} aria-pressed={!isObs}
                onClick={() => { switchMode('forecast') }}>{t('timeline.forecast')}</button>
            </div>
          ) : <span className={css.modeBadge}>{t(isObs ? 'timeline.observation' : 'timeline.forecast')}</span>
        ) : null}
        {leadingActions === undefined ? null : <div className={css.leadingActions}>{leadingActions}</div>}
        <time className={css.timestamp} dateTime={activeSlot}>{formatDisplay(activeSlot)}</time>
      </div>
      <div className={css.ruler}>
        <div className={css.scale}>
          <div className={css.track} aria-hidden="true">
            <div className={css.progress} style={{ width: `${activePosition * 100}%` }} />
          </div>
          {labels.map(group => (
            <div key={group.density} className={css.graduations} data-density={group.density} aria-hidden="true">
              <div className={css.ticks}>
                {group.marks.map(tick => (
                  <span key={tick.iso} className={css.tick} data-day-start={tick.dayStart}
                    style={{ left: `${tick.position * 100}%` }} />
                ))}
              </div>
              <div className={css.labels}>
                {group.ticks.map((tick, index) => (
                  <span key={tick.iso} className={css.tickLabel}
                    data-edge={group.ticks.length === 1 ? 'middle' : index === 0 ? 'start' : index === group.ticks.length - 1 ? 'end' : 'middle'}
                    style={{ left: `${tick.position * 100}%` }}>
                    <span>{tick.clock}</span>
                    {index === 0 || tick.day !== group.ticks[index - 1]?.day ? <span className={css.dateLabel}>{tick.date}</span> : null}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <div className={css.cursor} aria-hidden="true" style={{ left: `${activePosition * 100}%` }}>
            <span className={css.thumb} />
          </div>
          {preview === undefined ? null : (
            <span className={css.preview} aria-hidden="true" style={{ left: `clamp(64px, ${preview.position * 100}%, calc(100% - 64px))` }}>
              {formatDisplay(preview.iso)}
            </span>
          )}
          <input type="range" className={css.timelineInput} min={startTime} max={Math.max(startTime + 1, endTime)}
            step="any" value={Date.parse(activeSlot)} disabled={!canPlay}
            aria-label={t('timeline.label')} aria-valuetext={formatDisplay(activeSlot)}
            onChange={(event) => {
              const tick = nearestTick(Number(event.target.value))
              if (tick !== undefined) { setPreviewIndex(tick.index); selectIndex(tick.index) }
            }}
            onKeyDown={handleKeyDown}
            onPointerMove={(event) => { if (event.pointerType !== 'touch') previewPointer(event) }}
            onPointerDown={previewPointer}
            onPointerLeave={() => { setPreviewIndex(null) }}
            onPointerUp={() => { setPreviewIndex(null) }}
            onPointerCancel={() => { setPreviewIndex(null) }}
            onBlur={() => { setPreviewIndex(null) }} />
        </div>
      </div>
    </div>
  )
}
