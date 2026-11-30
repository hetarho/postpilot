import { useSyncExternalStore } from 'react'
import type { MarketItem, MarketMarks } from '../model/types'
import { marketStore } from './market-store'

function useMarketState() {
  return useSyncExternalStore(marketStore.subscribe, marketStore.snapshot, marketStore.snapshot)
}

/** Everything shared, newest first, with this account's own marks. */
export function useMarketItems(): { items: readonly MarketItem[]; marks: MarketMarks } {
  const state = useMarketState()
  return { items: state.items, marks: state.marks }
}

export function useMarketItem(id: string): { item?: MarketItem; marks: MarketMarks } {
  const state = useMarketState()
  return { item: state.items.find((item) => item.id === id), marks: state.marks }
}
