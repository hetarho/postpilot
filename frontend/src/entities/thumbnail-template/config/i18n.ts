import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): what a 썸네일 템플릿 is made of. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    template: {
      text: { title: '제목', custom: '직접 쓰기', none: '글자 없음' },
      before: '원본 사진',
      after: '{{name}} 결과',
      making: '만드는 중이에요',
      fromMarket: '마켓에서 가져옴',
    },
  },
  en: {
    template: {
      text: { title: 'Title', custom: 'Own words', none: 'No text' },
      before: 'Original photo',
      after: '{{name}} result',
      making: 'Making it',
      fromMarket: 'From the market',
    },
  },
} as const satisfies I18nFragment
