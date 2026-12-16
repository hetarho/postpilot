import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { clsx } from 'clsx'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { twMerge } from '@/shared/lib'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  preview?: ReactNode
  /** Refuses this one option; the caller says why beside the control. */
  disabled?: boolean
}

interface SegmentedControlProps<T extends string> {
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
  ariaLabel: string
  /** id of the `role="tabpanel"` these tabs drive, when they are a tab row rather than a plain
   *  switch. Without it the panel is an orphan in the accessibility tree and a screen-reader user
   *  gets no signal that the panel changed. */
  controls?: string
  /** Refuses every switch while a change is in flight. The whole control greys, because a bounded
   *  switch has no single "pending" option to grey on its own. */
  disabled?: boolean
  /** `default` is the standalone control, at the 40px fine-pointer row and the 44px touch floor.
   *  `compact` is the same control inside a surface that is itself a control — the preferences in
   *  the account panel — where a full-height row reads as three buttons stacked in a popover
   *  rather than as one setting (owner decision 2026-09-22). It keeps a 32px row and a 36px touch
   *  floor: still a comfortable target for a switch whose options sit side by side. */
  size?: 'default' | 'compact'
  className?: string
}

/** The primitive for a bounded switch or a tab row. A slice never hand-rolls `role="tablist"`
 *  (THEME-10, THEME-29).
 *
 *  It scrolls horizontally rather than crushing or wrapping its labels: a Korean option set
 *  outgrows the width long before an English one does — four format names alone measure ~380px
 *  against 328px of content at 360px — and a clipped tab looks like a feature that does not exist.
 *  `flex-1` keeps the tabs sharing the width evenly whenever they do fit; `shrink-0` plus
 *  `basis-auto` lets them take their natural width and scroll once they do not. */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  controls,
  disabled = false,
  size = 'default',
  className,
}: SegmentedControlProps<T>) {
  const compact = size === 'compact'
  // The selected plane is ONE element that travels between the options instead of a background
  // that blinks from one to the next: the switch then shows which way the choice moved, which is
  // the whole point of laying the options out side by side (owner decision 2026-09-22). A shared
  // `layoutId` is what lets motion carry it across two different children; the id is per-instance
  // so two switches on one screen cannot trade thumbs.
  const thumbId = useId()
  const reduced = useReducedMotion()
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const current = options.findIndex((option) => option.value === value)
    const delta = event.key === 'ArrowRight' ? 1 : -1
    let next = current
    do next = (next + delta + options.length) % options.length
    while (options[next].disabled && next !== current)
    if (next === current) return
    onChange(options[next].value)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      // `overscroll-x-contain`: a swipe that reaches the end of the strip must not chain to the
      // page or to the browser's back gesture (THEME-25).
      className={twMerge(
        clsx(
          'bg-surface-recessed flex gap-1 overflow-x-auto overscroll-x-contain rounded-full p-1 select-none',
          compact ? 'min-h-8 pointer-coarse:min-h-9' : 'min-h-10 pointer-coarse:min-h-11',
          disabled && 'opacity-50',
        ),
        className,
      )}
    >
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          aria-label={option.preview ? option.label : undefined}
          aria-controls={controls}
          disabled={disabled || option.disabled}
          tabIndex={
            option.value === value || (!options.some((o) => o.value === value) && index === 0)
              ? 0
              : -1
          }
          onClick={() => onChange(option.value)}
          // No `focus-visible:ring-*` here: the global `:focus-visible` outline in
          // app/styles/index.css is the app's one focus indicator (THEME-33), and a second ring stacked
          // inside a `p-1` container paints across the neighbouring tabs.
          className={twMerge(
            clsx(
              'relative flex-1 shrink-0 rounded-full font-semibold whitespace-nowrap transition-colors',
              compact
                ? 'min-h-8 px-2 text-xs pointer-coarse:min-h-9'
                : 'text-label min-h-10 px-4 pointer-coarse:min-h-11',
              option.value === value
                ? 'text-content-primary'
                : option.disabled
                  ? 'text-content-disabled'
                  : 'text-content-secondary hover:bg-row-bg-hover active:bg-row-bg-active',
            ),
          )}
        >
          {option.value === value && (
            <m.span
              aria-hidden="true"
              layoutId={thumbId}
              transition={{ duration: reduced ? 0 : 0.2, ease: [0.2, 0, 0, 1] }}
              className="bg-surface-raised absolute inset-0 rounded-full shadow-sm"
            />
          )}
          {/* Above the travelling plane, which is painted inside the same button box. */}
          <span className="relative inline-flex items-center justify-center gap-1">
            {option.preview}
            {option.label}
          </span>
        </button>
      ))}
    </div>
  )
}
