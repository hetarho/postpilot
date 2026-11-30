// Stands in for `@connectrpc/connect-web` inside `shared/api/transport.ts` when the dev server
// runs with VITE_SHOWCASE_MOCK=1 (`build/showcase-mock.ts`). The app keeps its own transport
// object and interceptors; only the HTTP hop is replaced by the in-memory fake in `./backend`.
import { createContextValues, type Interceptor, type Transport } from '@connectrpc/connect'
import { runStreamingCall, runUnaryCall } from '@connectrpc/connect/protocol'

let backend: Promise<Transport> | undefined

/** Built on the first call, not at import: `shared/api` is still evaluating when this module
 *  loads, and the fake backend is made of that same `shared/api`. */
function showcaseBackend(): Promise<Transport> {
  backend ??= import('./backend').then(({ createShowcaseBackend }) => createShowcaseBackend())
  return backend
}

export function createConnectTransport(options: { interceptors?: Interceptor[] }): Transport {
  const interceptors = options.interceptors ?? []
  const request = (method: { name: string; parent: { typeName: string } }) => ({
    requestMethod: 'POST',
    url: `/api/${method.parent.typeName}/${method.name}`,
  })
  return {
    unary(method, signal, timeoutMs, header, input, contextValues) {
      return runUnaryCall({
        interceptors,
        signal,
        timeoutMs,
        req: {
          stream: false,
          service: method.parent,
          method,
          ...request(method),
          header: new Headers(header),
          contextValues: contextValues ?? createContextValues(),
          message: input,
        },
        next: async (req) =>
          (await showcaseBackend()).unary(
            req.method,
            req.signal,
            undefined,
            req.header,
            req.message,
            req.contextValues,
          ),
      })
    },
    stream(method, signal, timeoutMs, header, input, contextValues) {
      return runStreamingCall({
        interceptors,
        signal,
        timeoutMs,
        req: {
          stream: true,
          service: method.parent,
          method,
          ...request(method),
          header: new Headers(header),
          contextValues: contextValues ?? createContextValues(),
          message: input,
        },
        next: async (req) =>
          (await showcaseBackend()).stream(
            req.method,
            req.signal,
            undefined,
            req.header,
            req.message,
            req.contextValues,
          ),
      })
    },
  }
}
