import { useSyncExternalStore } from 'react'
import {
  accountOf,
  marketStore,
  nextMarketId,
  writeAccount,
  type MarketAccount,
} from '../model/store'
import { netCredits, startingChoices } from '../model/structure'
import type {
  Listing,
  ListingDraft,
  MarketItem,
  MarketKind,
  ReceivedTemplate,
} from '../model/types'

/** How long the operators' look at an application takes here. */
export const REVIEW_DELAY_MS = 2500

function useMarketState() {
  return useSyncExternalStore(marketStore.subscribe, marketStore.get)
}

export function useMarketItems(): MarketItem[] {
  return useMarketState().items
}
export function useMarketItem(id: string): MarketItem | undefined {
  return useMarketState().items.find((item) => item.id === id)
}

/** One account's part in the market: what it took home, put up, prepared and spent. */
export function useMarketAccount(ownerId: string): MarketAccount {
  return accountOf(useMarketState(), ownerId)
}

export function useReceivedTemplate(ownerId: string, id: string): ReceivedTemplate | undefined {
  return useMarketAccount(ownerId).received.find((copy) => copy.id === id)
}

/** The application for one of the account's templates or styles, if it sent one. */
export function listingFor(
  account: MarketAccount,
  kind: MarketKind,
  sourceId: string,
): Listing | undefined {
  return account.listings.find((listing) => listing.kind === kind && listing.sourceId === sourceId)
}
export function useListingFor(ownerId: string, kind: MarketKind, sourceId: string) {
  return listingFor(useMarketAccount(ownerId), kind, sourceId)
}

/** The balance the market spends from: the account's own (`undefined` while it loads) with what
 *  sales brought and this session spent. */
export function useNetCredits(ownerId: string, base: number | undefined): number | undefined {
  const { ledger } = useMarketAccount(ownerId)
  return base === undefined ? undefined : netCredits(base, ledger)
}

function spend(ownerId: string, label: string, credits: number) {
  if (credits <= 0) return
  writeAccount(ownerId, ({ ledger }) => ({
    ledger: { ...ledger, spent: [...ledger.spent, { id: nextMarketId('spent'), label, credits }] },
  }))
}

/** Takes one shelf item home: the price is paid in credits, the shelf counts one more, and a
 *  template arrives as a `준비 중` copy. Returns the copy's id for a template, '' for a style
 *  (whose copy the thumbnail list keeps). */
export function receiveItem(ownerId: string, item: MarketItem): string {
  spend(ownerId, item.name, item.price)
  marketStore.set((state) => ({
    ...state,
    items: state.items.map((each) =>
      each.id === item.id ? { ...each, taken: each.taken + 1 } : each,
    ),
  }))
  if (item.kind !== 'template' || !item.parts) return ''
  const copy: ReceivedTemplate = {
    id: nextMarketId('received'),
    itemId: item.id,
    itemName: item.name,
    step: 1,
    parts: item.parts,
    ...startingChoices(item.parts),
    finalName: item.shortName ?? item.name,
    description: '',
  }
  writeAccount(ownerId, ({ received }) => ({ received: [...received, copy] }))
  return copy.id
}

export function updateReceived(ownerId: string, id: string, change: Partial<ReceivedTemplate>) {
  writeAccount(ownerId, ({ received }) => ({
    received: received.map((copy) => (copy.id === id ? { ...copy, ...change } : copy)),
  }))
}

/** Records credits a market action spent outside a purchase — a suggestion run. */
export function recordSpend(ownerId: string, label: string, credits: number) {
  spend(ownerId, label, credits)
}

export function saveListingDraft(ownerId: string, key: string, draft: ListingDraft) {
  writeAccount(ownerId, ({ drafts }) => ({ drafts: { ...drafts, [key]: draft } }))
}

/** Sends an application. The operators answer after a moment: anything that still looks like an
 *  address, a phone number or a link sends it back with the reason; otherwise it goes on the
 *  shelf. */
export function submitListing(
  ownerId: string,
  application: {
    kind: MarketKind
    sourceId: string
    sourceName: string
    displayName: string
    price: number
    summary: string
    category: MarketItem['category']
    parts?: MarketItem['parts']
    look?: MarketItem['look']
    /** Why the operators would send it back: the flagged spans the owner chose to keep. */
    kept: readonly string[]
  },
) {
  const id = nextMarketId('listing')
  const listing: Listing = {
    id,
    kind: application.kind,
    sourceId: application.sourceId,
    sourceName: application.sourceName,
    displayName: application.displayName,
    price: application.price,
    status: 'review',
    sold: 0,
  }
  writeAccount(ownerId, ({ listings }) => ({
    listings: [
      ...listings.filter(
        (each) => !(each.kind === listing.kind && each.sourceId === listing.sourceId),
      ),
      listing,
    ],
  }))
  setTimeout(() => {
    const needsFix = application.kept.length > 0
    writeAccount(ownerId, ({ listings }) => ({
      listings: listings.map((each): Listing =>
        each.id !== id
          ? each
          : needsFix
            ? { ...each, status: 'needsFix', reason: application.kept[0] }
            : { ...each, status: 'published' },
      ),
    }))
    if (needsFix) return
    const item: MarketItem = {
      id: nextMarketId('item'),
      kind: application.kind,
      name: application.sourceName,
      category: application.category,
      price: application.price,
      creator: application.displayName,
      summary: application.summary,
      taken: 0,
      parts: application.parts,
      look: application.look,
      sharedBy: ownerId,
    }
    marketStore.set((state) => ({ ...state, items: [...state.items, item] }))
  }, REVIEW_DELAY_MS)
  return id
}
