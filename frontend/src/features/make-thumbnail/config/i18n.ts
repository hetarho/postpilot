import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): one run of the image AI, its
 *  approval and what it cost. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    make: {
      quote: '최대 {{max, number}} 크레딧 / 현재 {{balance, number}} 크레딧',
      quoteUnlimited: '최대 {{max, number}} 크레딧 / 크레딧 무제한',
      balanceLoading: '최대 {{max, number}} 크레딧 / 잔액 확인 중',
      running: 'AI가 사진 위에 그리는 중이에요.',
      again: '다시 만들기',
      insufficient:
        '크레딧이 부족해요. 최대 {{max, number}} 크레딧이 필요한데 지금 {{balance, number}} 크레딧이 있어요.',
      plans: '크레딧 더 받기',
      settlementTitle: '이번 이미지의 크레딧',
      used: '{{amount, number}} 크레딧 사용',
      usedOfMax: '최대 {{max, number}} 크레딧 중 {{amount, number}} 크레딧을 썼어요.',
      returned: '쓰지 않은 {{amount, number}} 크레딧은 돌려드렸어요.',
      model: '{{model}}로 만들었어요.',
    },
  },
  en: {
    make: {
      quote: 'Up to {{max, number}} credits / {{balance, number}} credits now',
      quoteUnlimited: 'Up to {{max, number}} credits / unlimited credits',
      balanceLoading: 'Up to {{max, number}} credits / checking your balance',
      running: 'The AI is drawing on your photo.',
      again: 'Make again',
      insufficient:
        'Not enough credits. This needs up to {{max, number}} and you have {{balance, number}}.',
      plans: 'Get more credits',
      settlementTitle: 'Credits for this image',
      used: '{{amount, number}} credits used',
      usedOfMax: 'Used {{amount, number}} of up to {{max, number}} credits.',
      returned: 'The {{amount, number}} unused credits came back to you.',
      model: 'Made with {{model}}.',
    },
  },
} as const satisfies I18nFragment
