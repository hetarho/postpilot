import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): how a shared 만드는 법 is described. */
export const i18n = {
  namespace: 'covers',
  ko: {
    recipe: {
      category: {
        all: '전체',
        food: '맛집',
        cafe: '카페',
        stay: '숙소',
        beauty: '뷰티',
        living: '생활',
      },
      kind: { style: '표지 스타일', template: '글 템플릿' },
      references: '참고 {{count}}',
      age: {
        today: '오늘',
        days: '{{count}}일 전',
        weeks: '{{count}}주 전',
        months: '{{count}}달 전',
      },
      memo: {
        write: '쓸 것 · {{text}}',
        photo: '사진 {{count}}장',
        ask: '물어볼 것 · {{text}}',
        repeat: '사진마다 아래를 되풀이',
        fixed: '고정 문구 자리 (비워 둠)',
      },
      free: '무료',
    },
  },
  en: {
    recipe: {
      category: {
        all: 'All',
        food: 'Food',
        cafe: 'Cafés',
        stay: 'Stays',
        beauty: 'Beauty',
        living: 'Living',
      },
      kind: { style: 'Cover styles', template: 'Post templates' },
      references: 'Used {{count}}',
      age: {
        today: 'Today',
        days: '{{count}}d ago',
        weeks: '{{count}}w ago',
        months: '{{count}}mo ago',
      },
      memo: {
        write: 'Write · {{text}}',
        photo: '{{count}} photo(s)',
        ask: 'Ask · {{text}}',
        repeat: 'Repeat below for each photo',
        fixed: 'Fixed phrase (left blank)',
      },
      free: 'Free',
    },
  },
} as const satisfies I18nFragment
