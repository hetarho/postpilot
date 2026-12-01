import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): the 썸네일 kit screen. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    list: {
      title: '썸네일',
      statement: '내 사진 위에 AI가 글자와 꾸밈을 그려 대표 이미지를 만들어요.',
      create: '새 템플릿',
      findInMarket: '마켓에서 찾기',
      saved: '내 썸네일 템플릿',
      empty: '아직 썸네일 템플릿이 없어요.',
      loadFailed: '썸네일 템플릿을 불러오지 못했어요.',
    },
  },
  en: {
    list: {
      title: 'Thumbnails',
      statement: 'AI draws words and decoration onto your own photo to make a cover image.',
      create: 'New template',
      findInMarket: 'Find in the market',
      saved: 'My thumbnail templates',
      empty: 'No thumbnail template yet.',
      loadFailed: 'Could not load your thumbnail templates.',
    },
  },
} as const satisfies I18nFragment
