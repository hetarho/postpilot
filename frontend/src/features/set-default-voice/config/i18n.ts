import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `voices` namespace (ARCH-16). */
export const i18n = {
  namespace: 'voices',
  ko: {
    setDefault: {
      action: '기본으로 설정',
      clear: '기본 해제',
      unmade: '아직 만드는 중인 말투는 기본으로 설정할 수 없어요.',
    },
    defaultChoice: { empty: '아직 만든 말투가 없어요. 말투 화면에서 만들 수 있어요.' },
  },
  en: {
    setDefault: {
      action: 'Make default',
      clear: 'Remove default',
      unmade: 'A style still being made cannot be the default yet.',
    },
    defaultChoice: {
      empty: 'No writing style yet. You can make one on the writing styles screen.',
    },
  },
} as const satisfies I18nFragment
