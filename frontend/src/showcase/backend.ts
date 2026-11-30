// The showcase's backend: the route tests' fake (`@/test/session`) over the seed, plus the data
// state chosen by `?mock=` and the storage host the dev server stands in for. Loaded lazily by
// `./connect-web` on the first call, so it is never part of an ordinary build or test.
import { Code, type Transport } from '@connectrpc/connect'
import { connectAppError } from '@/test/app-error'
import { FAKE_STORAGE_ORIGIN } from '@/test/posts'
import { createFakeAuthTransport } from '@/test/session'
import { SLOW_MS, mockState } from './mock-state'
import { showcaseSeed } from './seed'

/** `build/showcase-mock.ts` keeps PUT bodies under this prefix and serves them back. */
const UPLOAD_PREFIX = '/showcase-upload'

/** The reads the error and loading states hold back: everything a screen lists or opens, never
 *  the session, so the signed-in shell still stands around the state. */
function heldBack(name: string): boolean {
  return /^(List|Get)/.test(name) && name !== 'GetMe'
}

/** The fake answers uploads with `https://storage.test/...` addresses nothing serves; point them
 *  at the dev server's upload store, so an attached photo PUTs there and reads back from there. */
function localizeStorage(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (typeof item === 'string') value[index] = localStorageUrl(item)
      else localizeStorage(item)
    })
    return
  }
  if (!value || typeof value !== 'object' || value instanceof Uint8Array) return
  const record = value as Record<string, unknown>
  for (const [key, item] of Object.entries(record)) {
    if (typeof item === 'string') record[key] = localStorageUrl(item)
    else localizeStorage(item)
  }
}

function localStorageUrl(text: string): string {
  return text.startsWith(`${FAKE_STORAGE_ORIGIN}/`)
    ? `${UPLOAD_PREFIX}${text.slice(FAKE_STORAGE_ORIGIN.length).split('?')[0]}`
    : text
}

async function stateGate(name: string): Promise<void> {
  if (mockState === 'slow') await new Promise((resolve) => setTimeout(resolve, SLOW_MS))
  if (mockState === 'loading' && heldBack(name)) await new Promise(() => {})
  if (mockState === 'error' && heldBack(name))
    throw connectAppError('NETWORK_UNAVAILABLE', Code.Unavailable)
}

export function createShowcaseBackend(): Transport {
  const fake = createFakeAuthTransport(showcaseSeed(mockState))
  return {
    async unary(method, signal, timeoutMs, header, input, contextValues) {
      await stateGate(method.name)
      const response = await fake.unary(method, signal, timeoutMs, header, input, contextValues)
      localizeStorage(response.message)
      return response
    },
    async stream(method, signal, timeoutMs, header, input, contextValues) {
      await stateGate(method.name)
      return fake.stream(method, signal, timeoutMs, header, input, contextValues)
    },
  }
}
