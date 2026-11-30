import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16): 받기 and its receipt. */
export const i18n = {
  namespace: 'market',
  ko: {
    acquire: {
      aria: '받기',
      balance: '현재 {{count}} 크레딧',
      buy: '{{count}} 크레딧으로 받기',
      free: '받기',
      newVersion: '새 판을 별도 사본으로 받기',
      newer:
        '판 {{version}}이 나왔어요. 받은 판 {{received}}과 그걸로 쓴 글은 그대로예요. 이미 받은 항목이라 새 판은 크레딧 없이 받아요.',
      received: '받았어요 · 판 {{version}} · {{at}}',
      pairNote:
        '썸네일 틀과 글 템플릿은 따로 저장했어요. 둘을 묶을지는 썸네일 화면에서 정해 주세요.',
      useInStudio: '스튜디오에서 쓰기',
      openTemplate: '글 템플릿 보기',
      plans: '크레딧 충전하기',
      failed: '받지 못했어요. 다시 눌러 주세요.',
    },
  },
  en: {
    acquire: {
      aria: 'Receive',
      balance: '{{count}} credits now',
      buy: 'Receive for {{count}} credits',
      free: 'Receive',
      newVersion: 'Receive the new version as a separate copy',
      newer:
        'Version {{version}} is out. Your version {{received}} and the posts written with it stay as they are. You received this before, so the new version is free.',
      received: 'Received · version {{version}} · {{at}}',
      pairNote:
        'The frame and the post template were saved apart. Decide on the thumbnails screen whether to pair them.',
      useInStudio: 'Use in the studio',
      openTemplate: 'Open the post template',
      plans: 'Get credits',
      failed: 'It could not be received. Press it again.',
    },
  },
} as const satisfies I18nFragment
