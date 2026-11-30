import { useSyncExternalStore } from 'react'
import { SEED_ITEMS } from '../model/seed'
import type { MarketItem, MarketReview, TakenTemplate } from '../model/types'

/** The market as this tab knows it, with what this account hid, reported, took and shared. No
 *  RPC carries the market yet, so it lives in memory: kept across screens, reset by a reload. */
interface MarketState {
  items: readonly MarketItem[]
  hidden: readonly string[]
  reported: readonly string[]
  taken: readonly TakenTemplate[]
  /** The account's market-only nickname, once it has shared under one. */
  nickname: string
}

function emptyAccount(): boolean {
  return (
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mock') === 'empty'
  )
}

let state: MarketState = {
  items: emptyAccount() ? [] : SEED_ITEMS.map((item) => ({ ...item })),
  hidden: [],
  reported: [],
  taken: [],
  nickname: '달밤',
}
const listeners = new Set<() => void>()
function update(change: (current: MarketState) => MarketState) {
  state = change(state)
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function useMarketState<T>(select: (current: MarketState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  )
}

/** Every item, hidden ones included: a list filters out `useHiddenItems`. */
export function useMarketItems(): readonly MarketItem[] {
  return useMarketState((current) => current.items)
}

export function useMarketItem(id: string | undefined): MarketItem | undefined {
  return useMarketState((current) => current.items.find((item) => item.id === id))
}

export function useHiddenItems(): readonly string[] {
  return useMarketState((current) => current.hidden)
}

export function useReportedItems(): readonly string[] {
  return useMarketState((current) => current.reported)
}

export function hideItem(id: string) {
  update((current) => ({ ...current, hidden: [...current.hidden, id] }))
}

export function unhideItem(id: string) {
  update((current) => ({ ...current, hidden: current.hidden.filter((each) => each !== id) }))
}

export function reportItem(id: string) {
  update((current) => ({ ...current, reported: [...current.reported, id] }))
}

let nextId = 0
const mintId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(nextId += 1)}`

export function addReview(itemId: string, review: Omit<MarketReview, 'id'>) {
  update((current) => ({
    ...current,
    items: current.items.map((item) =>
      item.id === itemId
        ? { ...item, reviews: [{ ...review, id: mintId('review') }, ...item.reviews] }
        : item,
    ),
  }))
}

/** Shares a public copy; returns the new item's id. */
export function publishItem(item: Omit<MarketItem, 'id' | 'publishedAt' | 'reviews' | 'mine'>) {
  const id = mintId('market')
  update((current) => ({
    ...current,
    nickname: item.nickname,
    items: [
      { ...item, id, reviews: [], mine: true, publishedAt: new Date().toISOString() },
      ...current.items,
    ],
  }))
  return id
}

export function useMarketNickname(): string {
  return useMarketState((current) => current.nickname)
}

export function useTakenTemplates(): readonly TakenTemplate[] {
  return useMarketState((current) => current.taken)
}

/** Keeps a post template taken from the market as the owner's own copy; returns its id. */
export function saveTakenTemplate(taken: Omit<TakenTemplate, 'id'>): string {
  const id = mintId('taken')
  update((current) => ({ ...current, taken: [{ ...taken, id }, ...current.taken] }))
  return id
}
