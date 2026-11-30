import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import { routeSchemasPastPageIndex } from './build/route-schemas'
import { NODE_UNIT_TEST_FILES } from './build/vitest-projects'
import { showcaseMock } from './build/showcase-mock'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function preserveRenderBlockingEntry(): Plugin {
  return {
    name: 'preserve-render-blocking-entry',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Vite replaces the source entry tag during build, so restore its standard render token.
        return html.replace(
          /<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="[^"]+")(?![^>]*\bblocking=)[^>]*>/,
          (entry) => entry.replace('<script', '<script blocking="render"'),
        )
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  // A single repo-root .env is shared by FE and BE (`cp .env.example .env`). Vite's
  // default envDir is the project root (= frontend/), so raise it explicitly —
  // otherwise VITE_* is never read.
  const envDir = path.resolve(__dirname, '..')
  const env = loadEnv(mode, envDir, '')
  const apiUrl = env.VITE_API_URL || 'http://localhost:7678'

  return {
    envDir,
    plugins: [
      react(),
      tailwindcss(),
      preserveRenderBlockingEntry(),
      routeSchemasPastPageIndex(path.resolve(__dirname, 'src/pages')),
      showcaseMock(env.VITE_SHOWCASE_MOCK === '1'),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // 2564 = B-L-O-G on a phone keypad (the api is 7678 = P-O-S-T).
      port: 2564,
      strictPort: true,
      proxy: {
        // The Connect transport uses baseUrl '/api' (shared/api/transport.ts); strip the
        // prefix so '/api/postpilot.v1.HealthService/Ping' reaches the backend at root '/'.
        '/api': { target: apiUrl, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
        '/health': { target: apiUrl, changeOrigin: true },
      },
    },
    build: {
      // Keep the default warning budget visible; current chunk measurements belong in task
      // verification. Media workers are separate outputs, loaded only by their media operation.
      chunkSizeWarningLimit: 500,
    },
    test: {
      globals: true,
      css: true,
      projects: [
        {
          extends: true,
          test: {
            name: 'node',
            environment: 'node',
            include: NODE_UNIT_TEST_FILES,
          },
        },
        {
          extends: true,
          test: {
            name: 'dom',
            environment: 'jsdom',
            // Evaluates the i18n catalogs once per run for `setup.ts` (see the file).
            globalSetup: ['./src/test/i18n-global-setup.ts'],
            setupFiles: ['./src/test/setup.ts'],
            exclude: [...configDefaults.exclude, ...NODE_UNIT_TEST_FILES],
          },
        },
      ],
      // Every rendered instant goes through Intl with the machine's own zone (localization/
      // format.ts), which is right in a browser and non-deterministic in a test: an assertion
      // written against a wall clock passes in KST on a contributor's machine and fails in UTC
      // on CI. Pinning the runner to the product's home zone makes those assertions mean one
      // thing everywhere; a test that cares about another zone still sets its own.
      env: { TZ: 'Asia/Seoul' },
      // Not an assertion budget: almost every test here mounts the REAL route tree against a
      // fake transport, so a run is CPU-bound and vitest's 5s default starts expiring on a busy
      // machine — in whichever files happen to be scheduled together, not in a failing one. The
      // waits inside the tests are `findBy`/`waitFor`, which resolve as soon as the app does.
      //
      // It stays above the 15s testing-library deadline in `test/setup.ts` so that a wait which
      // never resolves is reported as the query it was, naming the element it wanted, rather
      // than as a test that ran out of time.
      testTimeout: 30_000,
    },
  }
})
