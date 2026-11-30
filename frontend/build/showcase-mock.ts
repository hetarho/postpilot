import type { Plugin } from 'vite'

/** The one module whose Connect transport the showcase swaps out. Only its import of
 *  `@connectrpc/connect-web` is redirected, so every client, interceptor and query key the app
 *  builds on `transport` stays the app's own. */
const TRANSPORT_MODULE = '/src/shared/api/transport.ts'
const FAKE_CONNECT_WEB = '@/showcase/connect-web'
/** Where the fake storage host's presigned uploads land; `src/showcase/backend.ts` rewrites the
 *  fake's `https://storage.test/...` addresses to this prefix. */
const UPLOAD_PREFIX = '/showcase-upload'

/** Runs the real app against the in-memory fake backend in `src/showcase/` (showcase scaffold,
 *  never shipped). Off unless the dev server is started with VITE_SHOWCASE_MOCK=1; app code reads
 *  no flag, the bundler swaps the transport's HTTP layer. */
export function showcaseMock(enabled: boolean): Plugin {
  const uploads = new Map<string, { type: string; body: Buffer }>()
  return {
    name: 'showcase-mock',
    enforce: 'pre',
    apply: () => enabled,
    async resolveId(source, importer) {
      if (source !== '@connectrpc/connect-web' || !importer) return null
      if (!importer.split('?')[0].replaceAll('\\', '/').endsWith(TRANSPORT_MODULE)) return null
      return this.resolve(FAKE_CONNECT_WEB, importer, { skipSelf: true })
    },
    configureServer(server) {
      // A photo attached in the mock is PUT here and read back from here, so an upload shows the
      // file the owner picked rather than a broken image.
      server.middlewares.use(UPLOAD_PREFIX, (req, res) => {
        const key = (req.url ?? '').split('?')[0]
        if (req.method === 'PUT') {
          const chunks: Buffer[] = []
          req.on('data', (chunk: Buffer) => chunks.push(chunk))
          req.on('end', () => {
            uploads.set(key, {
              type: req.headers['content-type'] ?? 'application/octet-stream',
              body: Buffer.concat(chunks),
            })
            res.statusCode = 200
            res.end()
          })
          return
        }
        const stored = uploads.get(key)
        if (!stored) {
          res.statusCode = 404
          res.end()
          return
        }
        res.setHeader('Content-Type', stored.type)
        res.end(stored.body)
      })
    },
  }
}
