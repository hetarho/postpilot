import { useId, useState, type ReactNode } from 'react'
import { Button } from '../button/Button'
import { Typography } from '../typography/Typography'

/** Guide: the ONE approval a charged AI action gets before it starts — what it may cost at most,
 *  the rule beside it and every refusal in plain sight, then the action itself. A clip's
 *  generation and a frame's decoration are different requests but the same promise, so each
 *  binds its own figures and words to this and neither draws its own.
 *
 *  What the approval must state stays outside the fold: the ceiling rides the action or the line
 *  above it, and a refusal is never behind a control the owner has no reason to press. Only a
 *  breakdown that repeats those folds away (`details`). */
export function CreditApproval({
  status,
  details,
  children,
  refusal,
  refresh,
  approveLabel,
  approveDisabled = false,
  approveVariant = 'cta',
  pending = false,
  onApprove,
}: {
  /** The live line over the approval — checking, expired, running — `''` when it has nothing to
   *  say; absent draws no line at all unless there is a breakdown to fold. */
  status?: string
  /** A breakdown folded under a toggle, with the line its open state reads. */
  details?: { content: ReactNode; showLabel: string; hideLabel: string; help?: string }
  /** What the owner approves: the figures, what the run reuses, the rule beside the action. */
  children?: ReactNode
  /** Why the action cannot start now: a failure, a balance short of the ceiling. */
  refusal?: ReactNode
  /** The way to ask for a fresh ceiling, when one is needed. */
  refresh?: ReactNode
  approveLabel: string
  approveDisabled?: boolean
  /** `secondary` where the screen's own big action is something else (a frame's 틀 저장). */
  approveVariant?: 'cta' | 'secondary'
  pending?: boolean
  onApprove: () => void
}) {
  const detailsId = useId()
  // The panel may be docked, so on a phone its explanations would cover the step behind it.
  const [open, setOpen] = useState(false)
  const line = status || (open ? (details?.help ?? '') : '')
  return (
    <div className="w-full min-w-0 space-y-2">
      {(status !== undefined || details) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          {/* One live region whose TEXT changes: a region mounted only when it already holds its
              message announces nothing. */}
          <Typography variant="meta" role="status" className="min-w-0 flex-1">
            {line}
          </Typography>
          {details && (
            <Button
              variant="ghost"
              className="-mr-3 shrink-0"
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => setOpen(!open)}
            >
              {open ? details.hideLabel : details.showLabel}
            </Button>
          )}
        </div>
      )}
      {details && (
        <div id={detailsId} hidden={!open} className="space-y-2">
          {details.content}
        </div>
      )}
      {children}
      {refusal}
      {refresh}
      <Button
        variant={approveVariant}
        className="w-full whitespace-normal"
        disabled={approveDisabled}
        pending={pending}
        onClick={() => {
          if (!approveDisabled) onApprove()
        }}
      >
        {approveLabel}
      </Button>
    </div>
  )
}
