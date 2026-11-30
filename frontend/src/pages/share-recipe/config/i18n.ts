import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): the 올리기 screens' frame. */
export const i18n = {
  namespace: 'covers',
  ko: {
    shareScreen: {
      styleMissing: '올릴 스타일을 찾을 수 없어요.',
      templateMissing: '올릴 템플릿을 찾을 수 없어요.',
    },
  },
  en: {
    shareScreen: {
      styleMissing: 'The style to share could not be found.',
      templateMissing: 'The template to share could not be found.',
    },
  },
} as const satisfies I18nFragment
