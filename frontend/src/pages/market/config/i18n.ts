import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): the 마켓 tab. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    marketPage: {
      title: '마켓',
      lead: '다른 크리에이터가 나눈 글 구조와 썸네일 템플릿',
      share: '공유하기',
      search: '이름이나 용도 검색',
      kind: '종류',
      all: '전체',
      categories: '분류',
      items: '공유된 항목',
      saved: '담아 둠',
      mine: '내가 올림',
      hidden_one: '숨긴 항목 {{count}}개',
      hidden_other: '숨긴 항목 {{count}}개',
      showHidden: '다시 보기',
      empty: '아직 공유된 항목이 없어요.',
      shareOwn: '내 형식 공유하기',
      noMatch: '조건에 맞는 항목이 없어요.',
      clear: '조건 지우기',
    },
  },
  en: {
    marketPage: {
      title: 'Market',
      lead: 'Post structures and thumbnail templates other creators shared',
      share: 'Share',
      search: 'Search by name or use',
      kind: 'Kind',
      all: 'All',
      categories: 'Category',
      items: 'Shared items',
      saved: 'Kept',
      mine: 'Yours',
      hidden_one: '{{count}} hidden item',
      hidden_other: '{{count}} hidden items',
      showHidden: 'Show again',
      empty: 'Nothing has been shared yet.',
      shareOwn: 'Share one of yours',
      noMatch: 'Nothing matches.',
      clear: 'Clear filters',
    },
  },
} as const satisfies I18nFragment
