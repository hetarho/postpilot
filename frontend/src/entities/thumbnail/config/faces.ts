import type { CoverFont } from '../model/types'

/** The bundled faces a cover's words are set in — the clip captions' own three (CDS-17), so the
 *  file the canvas draws and the preview on screen use the very same glyphs. */
export const COVER_FACES: Record<CoverFont, { family: string; weight: number }> = {
  gothic: { family: 'Wanted Sans Variable', weight: 800 },
  serif: { family: 'NanumMyeongjo', weight: 800 },
  hand: { family: 'Jua', weight: 400 },
}
