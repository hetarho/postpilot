import type { FeatureBundle } from 'motion/react'

/** Requests the animation library's feature bundle: `importFeatures` is the dynamic import of the
 *  chunk's module, whose default export is the bundle. When the chunk fails to load the returned
 *  promise stays pending, with the rejection handled here, so nothing in the app sees an unhandled
 *  rejection and the `m.*` primitives keep rendering as plain elements (the static state is
 *  complete). No retry and no message: there is nothing the user can act on. */
export function loadMotionFeatures(
  importFeatures: () => Promise<{ default: FeatureBundle }> = () => import('./motion-features'),
): Promise<FeatureBundle> {
  return importFeatures()
    .then((module) => module.default)
    .catch(() => new Promise<never>(() => {}))
}
