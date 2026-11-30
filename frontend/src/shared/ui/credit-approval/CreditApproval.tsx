import type { ReactNode } from 'react'
import { Button } from '../button/Button'

/** The ONE approval a charged AI action gets: what it will hold at most, the work it pays for,
 *  the refusals that stop it and the one action that starts it, with the ceiling on the action
 *  itself. A ceiling the balance cannot cover is refused here, before anything starts, so no
 *  caller writes that check (or its notice's place) again.
 *
 *  Presentation only: the caller words every line and owns the quote. A clip's generation and
 *  revision (`ClipQuoteApproval`) and a cover's 구분 장식 both draw it. */
export function CreditApproval({
  maxCredits,
  balance,
  head,
  children,
  refusal,
  insufficient,
  after,
  approveLabel,
  approveVariant = 'cta',
  approveDisabled = false,
  pending = false,
  onApprove,
}: {
  /** The most the action may hold; absent while it is being worked out. */
  maxCredits?: number
  /** The owner's balance, when it is known. */
  balance?: { credits: number; unlimited: boolean }
  /** The approval's first lines: what it costs at most, against what is held. */
  head?: ReactNode
  /** What this particular action says about its work. */
  children?: ReactNode
  /** Refusals other than the balance's, above the action. */
  refusal?: ReactNode
  /** How the balance's refusal reads, shown only when `maxCredits` exceeds the balance. */
  insufficient?: ReactNode
  /** A second, quieter action between the refusals and the approval (다시 확인). */
  after?: ReactNode
  approveLabel: string
  /** `secondary` where the approval is not the screen's one big action. */
  approveVariant?: 'cta' | 'secondary'
  approveDisabled?: boolean
  pending?: boolean
  onApprove: () => void
}) {
  const short =
    maxCredits !== undefined && !!balance && !balance.unlimited && maxCredits > balance.credits
  return (
    <div className="w-full min-w-0 space-y-2">
      {head}
      {children}
      {refusal}
      {short && insufficient}
      {after}
      <Button
        variant={approveVariant}
        className="w-full whitespace-normal"
        disabled={approveDisabled || short}
        pending={pending}
        onClick={() => {
          if (!short) onApprove()
        }}
      >
        {approveLabel}
      </Button>
    </div>
  )
}
