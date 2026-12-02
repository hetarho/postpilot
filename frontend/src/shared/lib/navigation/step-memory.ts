/** The step an object was last shown on, kept on this browser only (THEME-39): an object whose
 *  next station needs no run moves on without any persisted fact, so the screen reopens on the
 *  later of this and the step its facts put it in. The caller builds the key per account and
 *  object; storage that throws or holds a value outside `order` reads as nothing remembered. */
export function rememberedStep<T extends string>(
  key: string | undefined,
  order: readonly T[],
): T | undefined {
  if (!key) return undefined
  try {
    const value = window.localStorage.getItem(key)
    return order.find((step) => step === value)
  } catch {
    return undefined
  }
}

export function rememberStep(key: string, step: string): void {
  try {
    window.localStorage.setItem(key, step)
  } catch {
    // A browser that refuses storage reopens on the saved facts alone.
  }
}

/** The later of two steps in `order`. */
export function laterStep<T extends string>(order: readonly T[], a: T, b: T | undefined): T {
  if (!b) return a
  return order.indexOf(b) > order.indexOf(a) ? b : a
}
