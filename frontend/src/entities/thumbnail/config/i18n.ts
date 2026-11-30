import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16): the names of a 썸네일 스타일's choices,
 *  read wherever a style is shown or changed. */
export const i18n = {
  namespace: 'market',
  ko: {
    thumbnail: {
      ratio: { square: '1:1', landscape: '4:3' },
      overlay: { on: '얹기', off: '얹지 않기' },
      place: { top: '위', center: '가운데', bottom: '아래' },
      font: { gothic: '고딕', serif: '명조', hand: '손글씨' },
      band: { none: '없음', white: '흰색', black: '검정' },
      textMode: { title: '제목과 같이', own: '따로 쓰기', none: '얹지 않기' },
      preparing: '준비 중',
      fromMarket: '마켓에서 받음',
      sampleText: '제목이 여기에',
      bandFact: '{{band}} 띠',
    },
  },
  en: {
    thumbnail: {
      ratio: { square: '1:1', landscape: '4:3' },
      overlay: { on: 'On photo', off: 'No words' },
      place: { top: 'Top', center: 'Middle', bottom: 'Bottom' },
      font: { gothic: 'Sans', serif: 'Serif', hand: 'Handwritten' },
      band: { none: 'None', white: 'White', black: 'Black' },
      textMode: { title: 'Same as title', own: 'Write my own', none: 'No words' },
      preparing: 'Preparing',
      fromMarket: 'From the market',
      sampleText: 'Your title here',
      bandFact: '{{band}} band',
    },
  },
} as const satisfies I18nFragment
