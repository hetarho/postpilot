import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FeatureBundle } from 'motion/react'
import { loadMotionFeatures } from './motion-loader'

const drain = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('loadMotionFeatures', () => {
  const unhandled = vi.fn()
  afterEach(() => {
    process.off('unhandledRejection', unhandled)
    unhandled.mockReset()
  })

  it('stays pending, with no unhandled rejection, when the chunk fails to load', async () => {
    process.on('unhandledRejection', unhandled)
    const settled = vi.fn()
    loadMotionFeatures(() => Promise.reject(new Error('chunk failed'))).then(settled, settled)

    await drain()
    await drain()

    expect(settled).not.toHaveBeenCalled()
    expect(unhandled).not.toHaveBeenCalled()
  })

  it("resolves to the module's default export when the chunk loads", async () => {
    const features = { renderer: () => null } as unknown as FeatureBundle
    await expect(
      loadMotionFeatures(() => Promise.resolve({ default: features, other: 1 })),
    ).resolves.toBe(features)
  })
})
