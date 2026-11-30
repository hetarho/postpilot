import { useCoverSpent } from '@/entities/cover'
import { useMyPlan } from '@/entities/plan'

/** The balance the next cover run is approved against: the plan's, less what the cover runs of
 *  this session have settled — the store keeps those apart until a server settles them into the
 *  account itself. Absent until the plan is known, which keeps every run shut. */
export function useCoverBalance() {
  const { myPlan } = useMyPlan()
  const spent = useCoverSpent()
  if (!myPlan) return undefined
  return {
    credits: Math.max(0, myPlan.balance.credits - spent),
    unlimited: myPlan.balance.unlimited,
    renewsAt: myPlan.balance.renewsAt,
  }
}
