import type { FeatureBundle } from 'motion/react'

/** Requests the animation library's feature bundle. When the chunk fails to load the returned
 *  promise stays pending, with the rejection handled here, so nothing in the app sees an unhandled
 *  rejection and the `m.*` primitives keep rendering as plain elements (the static state is
 *  complete). No retry and no message: there is nothing the user can act on. */
export function loadMotionFeatures(
  load: () => Promise<FeatureBundle> = () =>
    import('./motion-features').then((module) => module.default),
): Promise<FeatureBundle> {
  return load().catch(() => new Promise<never>(() => {}))
}
