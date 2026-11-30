import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): the 공개 전 점검 screen. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    shareScreen: {
      title: '공개 전 점검',
      choose: '공유할 것 고르기',
      chooseHelp: '내 글 템플릿이나 썸네일 템플릿 하나를 골라 공개본을 점검해요.',
      missing: '공유할 템플릿을 찾지 못했어요.',
    },
  },
  en: {
    shareScreen: {
      title: 'Check before sharing',
      choose: 'Choose what to share',
      chooseHelp: 'Pick one of your post or thumbnail templates to check its public copy.',
      missing: 'The template to share could not be found.',
    },
  },
} as const satisfies I18nFragment
