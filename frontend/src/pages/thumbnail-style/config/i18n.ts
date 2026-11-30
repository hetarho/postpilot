import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): one style's own screen. */
export const i18n = {
  namespace: 'covers',
  ko: {
    styleScreen: {
      edit: '스타일 편집',
      new: '새 스타일',
      menu: '스타일 메뉴',
      share: '만드는 법 올리기',
      shareHelp: '고른 내용만 담은 공개본을 둘러보기에 올려요',
      delete: '삭제',
      deleteHelp: '이 스타일로 그린 표지는 그대로 남아요',
      notFound: '스타일을 찾을 수 없어요.',
      recipeMissing: '참고하려던 만드는 법을 찾을 수 없어요. 빈 스타일로 시작해요.',
    },
  },
  en: {
    styleScreen: {
      edit: 'Edit style',
      new: 'New style',
      menu: 'Style menu',
      share: 'Share how it is made',
      shareHelp: 'Publish a copy with only what you choose to Explore',
      delete: 'Delete',
      deleteHelp: 'Covers drawn with it stay as they are',
      notFound: 'This style could not be found.',
      recipeMissing: 'The recipe could not be found. Starting from a blank style.',
    },
  },
} as const satisfies I18nFragment
