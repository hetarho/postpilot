import type { CoverRatio } from './types'

/** A ratio's word key: `1:1` cannot be one, since `:` separates a namespace in a translation key. */
export function coverRatioKey(ratio: CoverRatio): 'square' | 'landscape' | 'portrait' {
  return ratio === '1:1' ? 'square' : ratio === '4:3' ? 'landscape' : 'portrait'
}
