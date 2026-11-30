import i18next from 'i18next'
import type { FrameLayout, FrameRatio } from '../model/types'

export const RATIO_KEY: Record<FrameRatio, 'square' | 'landscape'> = {
  '1:1': 'square',
  '4:3': 'landscape',
}

/** `1:1 · 글자 아래`: a frame's layout in one line, as every list names it. */
export function frameSummary(layout: FrameLayout): string {
  return i18next.t('frame.summary', {
    ns: 'thumbnails',
    ratio: i18next.t(`frame.ratio.${RATIO_KEY[layout.ratio]}`, { ns: 'thumbnails' }),
    place: i18next.t(`frame.textPlace.${layout.textPlace}`, { ns: 'thumbnails' }),
  })
}
