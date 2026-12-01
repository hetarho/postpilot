import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CLIP_BROWSER_COMPOSITION,
  CLIP_BROWSER_FONTS,
  CLIP_BROWSER_STATIC_CAPTIONS,
} from './browser-composition'

// The same file backend/internal/clip's TestBrowserKnownResourceVersionsMatchTheFrontendContract
// reads for the Go side.
const contract: {
  compositionVersion: string
  componentVersion: string
  fontVersion: string
  assetVersion: string
  staticCaptions: string[]
  fontSha256: string[]
} = JSON.parse(
  readFileSync(
    resolve(
      import.meta.dirname,
      '../../../../../backend/internal/clip/testdata/browser-composition.json',
    ),
    'utf8',
  ),
)

describe('browser composition contract', () => {
  it('matches the backend version ids', () => {
    expect(CLIP_BROWSER_COMPOSITION.renderer).toBe(contract.compositionVersion)
    expect(CLIP_BROWSER_COMPOSITION.components).toBe(contract.componentVersion)
    expect(CLIP_BROWSER_COMPOSITION.fonts).toBe(contract.fontVersion)
    expect(CLIP_BROWSER_COMPOSITION.assets).toBe(contract.assetVersion)
  })

  it('matches the backend static caption styles and font hashes', () => {
    expect([...CLIP_BROWSER_STATIC_CAPTIONS]).toEqual(contract.staticCaptions)
    expect(CLIP_BROWSER_FONTS.map((font) => font.sha256)).toEqual(contract.fontSha256)
  })
})
