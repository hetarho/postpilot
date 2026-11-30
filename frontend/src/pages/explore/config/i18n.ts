import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): the 둘러보기 tab. */
export const i18n = {
  namespace: 'covers',
  ko: {
    explore: {
      title: '둘러보기',
      lead: '다른 크리에이터의 만드는 법',
      kindAria: '무엇의 만드는 법',
      categoryAria: '분류',
      sortAria: '순서',
      sort: { latest: '최신', referenced: '많이 참고된' },
      list: '만드는 법 목록',
      empty: '아직 올라온 만드는 법이 없어요.',
      share: '내 만드는 법 올리기',
      savedBadge: '담아 둠',
      mineBadge: '내가 올림',
      memoLines: '구성 {{count}}줄',
      note: '완성된 그림이나 글이 아니라 만드는 방법만 나눠요. 받는 사람은 자기 것을 새로 만들어요. 모두 무료예요.',
    },
  },
  en: {
    explore: {
      title: 'Explore',
      lead: 'How other creators make theirs',
      kindAria: 'Recipes for',
      categoryAria: 'Category',
      sortAria: 'Order',
      sort: { latest: 'Latest', referenced: 'Most used' },
      list: 'Recipes',
      empty: 'Nothing has been shared yet.',
      share: 'Share my recipe',
      savedBadge: 'Saved',
      mineBadge: 'Mine',
      memoLines: '{{count}} lines',
      note: 'Only the way of making is shared, never a finished picture or post. Whoever takes it makes their own. All free.',
    },
  },
} as const satisfies I18nFragment
