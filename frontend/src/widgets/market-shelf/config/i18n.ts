import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16). */
export const i18n = {
  namespace: 'market',
  ko: {
    shelf: {
      templateMark: '글 구조',
      referenceLabel: '{{name}} 참고 디자인',
      received: '받음',
    },
  },
  en: {
    shelf: {
      templateMark: 'Post structure',
      referenceLabel: '{{name}} reference design',
      received: 'Received',
    },
  },
} as const satisfies I18nFragment
