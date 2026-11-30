import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): the 썸네일 kit screen. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    list: {
      title: '썸네일 틀',
      statement:
        '글의 대표 이미지에 쓰는 틀이에요. 한 번 만들어 두면 글마다 내 사진을 고르고 제목만 다듬으면 돼요.',
      create: '새 틀 만들기',
      findInMarket: '마켓에서 찾기',
      saved: '내 썸네일 틀',
      menu: '{{name}} 메뉴',
      edit: '편집',
      share: '마켓에 공유하기',
      empty:
        '아직 만든 틀이 없어요. 틀이 없어도 글은 쓸 수 있고, 대표 이미지는 사진에 제목만 얹어 만들 수 있어요.',
    },
  },
  en: {
    list: {
      title: 'Thumbnail frames',
      statement:
        'Frames for your posts’ cover images. Make one once, then pick your photo and trim the title for each post.',
      create: 'New frame',
      findInMarket: 'Find in the market',
      saved: 'My thumbnail frames',
      menu: '{{name}} menu',
      edit: 'Edit',
      share: 'Share to the market',
      empty:
        'No frame yet. You can still write, and a cover image can be just your photo with the title on it.',
    },
  },
} as const satisfies I18nFragment
