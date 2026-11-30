import { createMemoryStore } from '@/shared/api'
import {
  DEMO_MARKET_ACCOUNT,
  DEMO_OWNER,
  DEMO_SHELF,
} from '@/showcase/variant/thumbnail-marketplace'
import type { Listing, ListingDraft, MarketItem, MarketLedger, ReceivedTemplate } from './types'

/** What one account took home, put up and spent on the shelf. */
export interface MarketAccount {
  received: ReceivedTemplate[]
  listings: Listing[]
  drafts: Record<string, ListingDraft>
  ledger: MarketLedger
}

/** The shelf and each account's part in it, kept for the session with no server half yet. An
 *  account starts empty; the showcase account starts on its demo history. */
export interface MarketState {
  items: MarketItem[]
  accounts: Record<string, MarketAccount>
}

const EMPTY_ACCOUNT: MarketAccount = {
  received: [],
  listings: [],
  drafts: {},
  ledger: { spent: [], earned: [] },
}

export const marketStore = createMemoryStore<MarketState>({
  items: DEMO_SHELF,
  accounts: { [DEMO_OWNER]: DEMO_MARKET_ACCOUNT },
})

/** One account's part, the same object until it changes — `useSyncExternalStore` compares it. */
export function accountOf(state: MarketState, ownerId: string): MarketAccount {
  return state.accounts[ownerId] ?? EMPTY_ACCOUNT
}

/** Changes one account's part. */
export function writeAccount(
  ownerId: string,
  change: (account: MarketAccount) => Partial<MarketAccount>,
) {
  marketStore.set((state) => {
    const account = accountOf(state, ownerId)
    return {
      ...state,
      accounts: { ...state.accounts, [ownerId]: { ...account, ...change(account) } },
    }
  })
}

let counter = 0
export function nextMarketId(prefix: string): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}`
}
