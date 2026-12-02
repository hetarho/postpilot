import { useState } from 'react'
import { clsx } from 'clsx'
import { twMerge } from '@/shared/lib'

export interface GuideStep<T extends string> {
  value: T
  /** The step's short name under its segment. A count of like steps — the learning chat's
   *  answers, a review's candidates — names none, and the row is then the segments alone. */
  label?: string
}

type StepState = 'done' | 'current' | 'visited' | 'todo'

const BAR: Record<StepState, string> = {
  done: 'bg-progress-step-done',
  current: 'bg-progress-step-done',
  visited: 'bg-progress-step-visited',
  todo: 'bg-progress-step-todo',
}

const LABEL: Record<StepState, string> = {
  done: 'text-content-secondary font-medium',
  current: 'text-content-primary font-bold',
  visited: 'text-content-secondary font-medium',
  todo: 'text-content-tertiary font-medium',
}

/** Guide: the ONE way the app shows where the owner is in a sequence — the writing guide, the
 *  template wizards, first-use setup, the learning chat's answers and the candidate review. One
 *  rounded segment per step, with each step's short name under its segment, the current one in
 *  ink, on a longer segment than the rest. A segment is in one of three states besides the current one: a step behind is filled, a
 *  step the owner already reached and then stepped back from is a faded fill, and a step never
 *  reached is a recess.
 *
 *  When the flow lets the owner jump (`onSelect`), a step behind is always a button: a busy owner
 *  who wants to change the photos from the summary taps 사진 rather than pressing 이전 twice. A
 *  step ahead is a button only once the owner has reached it, and only while `canEnter` lets the
 *  flow enter it; a step never reached is not a control. The bar remembers every step it has drawn
 *  as current, so a flow needs no state of its own for that. The current step carries
 *  `aria-current="step"`, so the position is announced, not only painted. */
export function GuideProgress<T extends string>({
  steps,
  current,
  onSelect,
  reached,
  canEnter,
  ariaLabel,
  className,
}: {
  steps: readonly GuideStep<T>[]
  current: T
  onSelect?: (value: T) => void
  /** The furthest step the owner has been on, when the flow knows more than this bar has drawn —
   *  a reopened draft whose later screens are already answered. */
  reached?: T
  /** Whether a reached step AHEAD of the current one may be entered now — false while an answer
   *  a step between rests on was taken back. Steps behind are always open. */
  canEnter?: (value: T) => boolean
  ariaLabel: string
  className?: string
}) {
  const indexOf = (value: T | undefined) => steps.findIndex((step) => step.value === value)
  const index = Math.max(0, indexOf(current))
  // Every step drawn as current, adjusted during render (React's "state from a changed prop"
  // pattern) so the segment a step back leaves behind is already faded on the same paint.
  const [seen, setSeen] = useState<ReadonlySet<T>>(() => new Set([current]))
  if (!seen.has(current)) setSeen(new Set(seen).add(current))
  const furthest = Math.max(index, indexOf(reached), ...Array.from(seen, indexOf))
  const labelled = steps.some((step) => step.label)
  // A long row (the writing flow's eleven steps) names only the current step on a phone; the
  // others keep their names for a screen reader and come back from `sm:`.
  const crowded = steps.length > 6
  // Unlabelled segments carry no text row, so the row is only as tall as a segment.
  const cell = labelled
    ? 'flex min-h-11 w-full flex-col items-start justify-center gap-1.5'
    : 'flex w-full flex-col items-start justify-center'
  return (
    <nav aria-label={ariaLabel} className={twMerge('w-full', className)}>
      <ol className={clsx('flex w-full', labelled ? 'gap-1.5' : 'gap-1')}>
        {steps.map((step, position) => {
          const state: StepState =
            position < index
              ? 'done'
              : position === index
                ? 'current'
                : position <= furthest
                  ? 'visited'
                  : 'todo'
          const here = state === 'current'
          const open =
            !!onSelect &&
            (state === 'done' || here || (state === 'visited' && (canEnter?.(step.value) ?? true)))
          const body = (
            <>
              <span
                aria-hidden="true"
                className={clsx(
                  'duration-slow ease-standard block h-1.5 w-full rounded-full transition-colors',
                  BAR[state],
                )}
              />
              {labelled ? (
                <span
                  className={clsx(
                    'text-meta duration-base ease-standard block max-w-full truncate leading-tight transition-colors',
                    LABEL[state],
                    open && !here && 'group-hover:text-content-primary',
                    crowded && !here && 'max-sm:sr-only',
                  )}
                >
                  {step.label}
                </span>
              ) : (
                here && (
                  <span className="sr-only">
                    {position + 1} / {steps.length}
                  </span>
                )
              )}
            </>
          )
          return (
            // The current step takes a longer segment and the others a shorter one, so where the
            // owner is reads first; the lengths travel when the step changes.
            <li
              key={step.value}
              className={clsx(
                'duration-slow ease-standard min-w-0 basis-0 transition-[flex-grow]',
                here ? 'grow-[1.5]' : 'grow',
              )}
            >
              {open ? (
                <button
                  type="button"
                  aria-current={here ? 'step' : undefined}
                  onClick={() => onSelect(step.value)}
                  className={clsx(cell, 'group rounded-sm text-left')}
                >
                  {body}
                </button>
              ) : (
                <span aria-current={here ? 'step' : undefined} className={cell}>
                  {body}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
