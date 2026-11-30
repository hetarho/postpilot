import { useSyncExternalStore } from 'react'
import { useMyPlan } from './useMyPlan'

/** One movement of credits the plan service does not report yet: a cover's decoration run, a
 *  market purchase, a sale of the owner's own listing. Kept in memory for this session — the
 *  prototype's stand-in for the settlement a server would record — so every surface that shows
 *  the balance (the account menu, the studio, a listing) moves together. */
export interface CreditLedgerEntry {
  id: string
  /** `spend` takes credits away; `refund` gives back an unused part of a spend; `sale` is the
   *  seller's 70% of a sale of their listing. */
  kind: 'spend' | 'refund' | 'sale'
  credits: number
  label: string
  at: string
}

let entries: readonly CreditLedgerEntry[] = []
let sequence = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function recordCredits(entry: Omit<CreditLedgerEntry, 'id' | 'at'>): void {
  sequence += 1
  entries = [...entries, { ...entry, id: `ledger-${sequence}`, at: new Date().toISOString() }]
  for (const listener of listeners) listener()
}

function signed(entry: CreditLedgerEntry): number {
  return entry.kind === 'spend' ? -entry.credits : entry.credits
}

/** The session's movements, what they add up to, and what sales alone brought in. */
export function useCreditLedger() {
  const current = useSyncExternalStore(
    subscribe,
    () => entries,
    () => entries,
  )
  return {
    entries: current,
    delta: current.reduce((sum, entry) => sum + signed(entry), 0),
    sales: current
      .filter((entry) => entry.kind === 'sale')
      .reduce((sum, entry) => sum + entry.credits, 0),
  }
}

/** The balance a charged action is checked against: the plan's, moved by the session's ledger. */
export function useAvailableCredits(): {
  credits: number | undefined
  unlimited: boolean
  renewsAt: string
} {
  const { myPlan } = useMyPlan()
  const { delta } = useCreditLedger()
  const balance = myPlan?.balance
  return {
    credits: balance ? Math.max(0, balance.credits + delta) : undefined,
    unlimited: balance?.unlimited ?? false,
    renewsAt: balance?.renewsAt ?? '',
  }
}
