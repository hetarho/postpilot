import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): 홈 > 썸네일, the owner's styles. */
export const i18n = {
  namespace: 'covers',
  ko: {
    thumbnails: {
      title: '썸네일',
      statement:
        '글 목록과 검색에 먼저 보이는 대표 그림을 그리는 법이에요. 사진 대신 AI가 내 스타일로 그림을 새로 그리고, 제목 글자는 앱이 얹어요.',
      newStyle: '새 스타일',
      explore: '둘러보기에서 찾기',
      styles: '내 스타일',
      covers: '그린 표지 {{count}}장',
      fromRecipe: '둘러보기 ‘{{name}}’ 참고',
      emptyTitle: '아직 내 스타일이 없어요',
      emptyBody:
        '그림체와 색, 느낌, 글자 자리를 정해 두면 글마다 그 방법으로 새로 그려요. 둘러보기에서 다른 크리에이터의 만드는 법을 참고해도 돼요.',
      saved: '담아 둔 만드는 법',
      recent: '최근 표지',
      savedNotice: '내 스타일에 저장했어요.',
    },
  },
  en: {
    thumbnails: {
      title: 'Thumbnails',
      statement:
        'How the picture shown first in post lists and search is drawn. Instead of a photo, the AI draws a new picture in your style, and the app adds the title.',
      newStyle: 'New style',
      explore: 'Find in Explore',
      styles: 'My styles',
      covers: '{{count}} cover(s) drawn',
      fromRecipe: 'Based on ‘{{name}}’ in Explore',
      emptyTitle: 'No styles yet',
      emptyBody:
        'Set the drawing, colours, mood and the letters’ place, and every post gets a new picture drawn that way. You can also start from another creator’s recipe in Explore.',
      saved: 'Saved recipes',
      recent: 'Recent covers',
      savedNotice: 'Saved to your styles.',
    },
  },
} as const satisfies I18nFragment
