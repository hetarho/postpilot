import { useId, useState, type ReactNode } from 'react'
import { Button } from '../button/Button'
import { Typography } from '../typography/Typography'

/** Guide: the ONE approval a charged AI action gets (CLIP-19, CLIP-81) — a live status line with
 *  the breakdown folded away behind its toggle, then what this action says about the work it pays
 *  for (its children: the ceiling and the balance, the cancellation rule, a refusal), then the one
 *  full-width action. A clip's generation and revision and a cover's decoration run all draw it;
 *  each keeps its own quote and its own words. */
export function CreditApproval({
  status,
  detailsHelp,
  details,
  detailsLabels,
  children,
  approveLabel,
  approveDisabled = false,
  pending = false,
  onApprove,
}: {
  /** The live line: a quote on its way, an expired one. One region whose TEXT changes. */
  status?: ReactNode
  /** What the status line says while the breakdown is open and nothing else is to be said. */
  detailsHelp?: ReactNode
  /** The breakdown that repeats what the action already states, folded away. */
  details?: ReactNode
  /** The fold's toggle; absent, the approval has no breakdown. */
  detailsLabels?: { show: string; hide: string }
  /** What the owner approves beyond the action's own label, standing outside the fold. */
  children?: ReactNode
  approveLabel: string
  approveDisabled?: boolean
  pending?: boolean
  onApprove: () => void
}) {
  const detailsId = useId()
  const [open, setOpen] = useState(false)
  // The toggle stands wherever the caller names it, even before its breakdown has arrived.
  const folds = !!detailsLabels
  return (
    <div className="w-full min-w-0 space-y-2">
      {(folds || status !== undefined) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          {/* One live region whose TEXT changes: a region mounted only when it already holds its
              message announces nothing. */}
          <Typography variant="meta" role="status" className="min-w-0 flex-1">
            {status || (open ? detailsHelp : '')}
          </Typography>
          {folds && (
            <Button
              variant="ghost"
              className="-mr-3 shrink-0"
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => setOpen(!open)}
            >
              {open ? detailsLabels.hide : detailsLabels.show}
            </Button>
          )}
        </div>
      )}
      {folds && (
        <div id={detailsId} hidden={!open} className="space-y-2">
          {details}
        </div>
      )}
      {children}
      <Button
        variant="cta"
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
