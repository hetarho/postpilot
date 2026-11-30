import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): the 공개 전 점검 screen. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    shareScreen: {
      title: '공개 전 점검',
      choose: '공유할 것 고르기',
      chooseHelp: '내 템플릿이나 썸네일 틀 하나를 골라 공개본을 점검해요.',
      missing: '공유할 템플릿이나 틀을 찾지 못했어요.',
    },
  },
  en: {
    shareScreen: {
      title: 'Check before sharing',
      choose: 'Choose what to share',
      chooseHelp: 'Pick one of your templates or thumbnail frames to check its public copy.',
      missing: 'The template or frame to share could not be found.',
    },
  },
} as const satisfies I18nFragment
