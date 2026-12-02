import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'
import { afterEach, inject } from 'vitest'
import { configureI18n } from '@/app/providers/i18n/configure'

// The catalogs arrive as data, evaluated once for the run by `i18n-global-setup.ts`: importing
// them here made every DOM file evaluate ~120 catalog modules and their imports of its own, about
// 0.9 s of setup per file. Watch mode provides none, so a file there imports them itself.
// Either way i18next is configured by the product's own `configureI18n`, with the same options
// and formatters.
const catalogs = inject('i18nResources')
if (catalogs) configureI18n(catalogs, 'ko')
else (await import('@/app/providers/i18n')).initializeI18n('ko')

// The suite runs 290 files in parallel, so a page-level `findBy*` can exceed testing-library's
// 1s default from scheduling pressure alone rather than from anything being wrong — PostsPage's
// first render did, on roughly half of full-suite runs, long before this line existed. Only the
// deadline moves; every assertion stays exactly as strict, and a genuinely broken query still
// fails, just later.
//
// 5s was this line's first value and stopped being enough as the suite grew: the clip pages,
// which mount the heaviest route tree the product has, expired it in whichever files happened
// to be scheduled beside them. The deadline sits under `testTimeout` with room to spare, so a
// wait that genuinely never resolves is still reported as itself rather than as the test
// running out of time.
configure({ asyncUtilTimeout: 15_000 })

// jsdom has no layout engine, so every router navigation would otherwise log
// "Not implemented: Window's scrollTo()" and bury the real test output.
window.scrollTo = () => {}

// jsdom implements no ResizeObserver, and the virtualized catalog list measures each mounted row
// with one. A no-op is the honest stand-in rather than a fake measurement: with no layout engine
// every element is 0×0, so the virtualizer keeps its estimated sizes and still renders the rows
// a test asserts on — which is what those tests are about, not pixel geometry.
class NoopResizeObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoopResizeObserver

// Node 26 installs its own `localStorage` global whose getter returns undefined unless the
// process was started with --localstorage-file, and in vitest's jsdom environment `globalThis`
// IS the window, so that getter takes the place jsdom's storage would occupy — a bare
// `localStorage` in app code reads undefined here while it works in a browser and on CI's
// pinned Node 24. Installing a spec-shaped in-memory Storage makes every runner agree; jsdom's
// own implementation is in-memory per origin too, so nothing about the tests changes.
class MemoryStorage implements Storage {
  #entries = new Map<string, string>()
  get length() {
    return this.#entries.size
  }
  key(index: number) {
    return [...this.#entries.keys()][index] ?? null
  }
  getItem(key: string) {
    return this.#entries.get(String(key)) ?? null
  }
  setItem(key: string, value: string) {
    this.#entries.set(String(key), String(value))
  }
  removeItem(key: string) {
    this.#entries.delete(String(key))
  }
  clear() {
    this.#entries.clear()
  }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (globalThis[name] === undefined) {
    Object.defineProperty(globalThis, name, {
      value: new MemoryStorage(),
      configurable: true,
      writable: true,
    })
  }
}

// The editor and the clip workspace keep the step each post or clip was last shown on in this
// storage (POST-44, CLIP-36); a case never opens one where an earlier case left it.
afterEach(() => {
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index)
    if (key?.startsWith('postpilot:editor-step:') || key?.startsWith('postpilot:clip-step:'))
      localStorage.removeItem(key)
  }
})

// jsdom implements no `matchMedia`, and a component that asks it about motion therefore hears
// "no preference" and runs its animations for real — measuring, scheduling frames and holding
// React updates open while a test waits on them. The heaviest suites lost tests to that alone.
// The honest stand-in is the preference a headless environment actually has: it paints nothing,
// so it wants no motion. Every animation then completes in one frame and nothing else changes —
// what an animation ends AT is what a test asserts on, and that is unaffected.
if (typeof globalThis.matchMedia !== 'function') {
  Object.defineProperty(globalThis, 'matchMedia', {
    value: (query: string): MediaQueryList =>
      ({
        matches: /prefers-reduced-motion:\s*reduce/.test(query),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
    configurable: true,
    writable: true,
  })
}
