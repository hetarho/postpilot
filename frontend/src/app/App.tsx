import { useEffect } from 'react'
import { TransportProvider } from '@connectrpc/connect-query'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { LazyMotion } from 'motion/react'
import { transport } from '@/shared/api'
import { registerAuthRedirect } from './providers/auth-redirect'
import { queryClient } from './providers/query-client'
import { ThemeProvider, type ThemeBootstrapSnapshot } from './providers/theme'
import { router } from './routes/router'

/** The animation library's feature bundle is requested once, here at module scope, so the request
 *  starts at boot and not at the first render; until it lands (or if the chunk fails) the `m.*`
 *  primitives render as plain elements and nothing waits on it. */
const loadMotionFeatures = () =>
  import('./providers/motion-features').then((module) => module.default)
const motionFeatures = loadMotionFeatures()

/** TransportProvider sits OUTSIDE QueryClientProvider (connect-query v2's documented
 *  order) so query keys resolve against the single shared transport instance. */
export function App({ themeSnapshot }: { themeSnapshot: ThemeBootstrapSnapshot }) {
  // Registered in an effect (not at module scope) so it unsubscribes cleanly — React
  // StrictMode mounts twice in dev and would otherwise leave a duplicate listener.
  useEffect(() => registerAuthRedirect({ router, queryClient, transport }), [])

  return (
    <LazyMotion strict features={() => motionFeatures}>
      <ThemeProvider initialSnapshot={themeSnapshot}>
        <TransportProvider transport={transport}>
          <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
          </QueryClientProvider>
        </TransportProvider>
      </ThemeProvider>
    </LazyMotion>
  )
}
