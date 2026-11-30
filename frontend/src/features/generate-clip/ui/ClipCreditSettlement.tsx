import type { ClipAccounting } from '@/entities/clip-project'
import { isTerminal, type GenerationJob } from '@/entities/generation-job'
import { CreditSettlement } from '@/entities/plan'
import { formatDateTime } from '@/shared/lib'

/** What this generation cost, read from the clip's accounting into the one settlement every AI run
 *  shows (`CreditSettlement`, CLIP-81): the credits it used once settled, and a pending word until
 *  then. The ceiling, the reservation and the cancellation split are the server's bookkeeping and
 *  stay out of the workspace.
 *
 *  An exempt (master) account is never debited; the server records what the run WOULD have cost
 *  as a reference amount, and that is the figure shown for it. */
export function ClipCreditSettlement({
  job,
  accounting,
}: {
  job?: GenerationJob
  accounting?: ClipAccounting
}) {
  if (!job || job.kind !== 'generate_clip') return null
  const a = accounting?.jobId === job.id ? accounting : undefined
  const exempt = a?.status === 'exempt'
  const reference = a?.shadowConfirmedChargeCredits ?? a?.shadowChargeCredits ?? 0
  const status =
    !a || a.status === 'unavailable'
      ? 'pending'
      : a.settled
        ? 'settled'
        : isTerminal(job)
          ? 'settling'
          : 'pending'
  return (
    <CreditSettlement
      status={status}
      exempt={exempt}
      used={exempt ? reference : (a?.finalChargeCredits ?? 0)}
      debit={a ? (a.confirmedChargeCredits ?? a.finalChargeCredits ?? 0) : undefined}
      returned={a?.refundCredits ?? 0}
      compensation={
        a && (a.compensationCredits ?? 0) > 0
          ? {
              amount: a.compensationCredits ?? 0,
              at: a.compensationExpiresAt ? formatDateTime(a.compensationExpiresAt) : '—',
            }
          : undefined
      }
      net={a ? (a.netDebitCredits ?? a.finalChargeCredits ?? 0) : undefined}
    />
  )
}
