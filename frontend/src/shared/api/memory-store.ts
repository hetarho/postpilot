/** A value held in memory with the subscribe/snapshot pair `useSyncExternalStore` reads: the data
 *  source of a feature with no server half yet. It lives for the session only — nothing here is
 *  persisted or sent anywhere. */
export interface MemoryStore<T> {
  get: () => T
  set: (next: T | ((previous: T) => T)) => void
  subscribe: (listener: () => void) => () => void
}

export function createMemoryStore<T>(initial: T): MemoryStore<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next) => {
      value = typeof next === 'function' ? (next as (previous: T) => T)(value) : next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
