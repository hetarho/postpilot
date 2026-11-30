import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16): taking a shelf item home. */
export const i18n = {
  namespace: 'market',
  ko: {
    receive: {
      price: '가격',
      balance: '현재 잔액',
      after: '받은 뒤 잔액',
      credits: '{{count}} 크레딧',
      loading: '확인 중',
      paid: '{{count}} 크레딧으로 받기',
      free: '받기',
      short: '크레딧이 {{price}} 필요한데 {{balance}}만 남았어요.',
      charge: '크레딧 충전하기',
      copyNote: '가져온 항목은 내 계정의 독립 사본이에요. 원작자가 고쳐도 바뀌지 않아요.',
      templateNote: '받은 템플릿은 비어 있는 문구 자리를 내 말로 정해야 글에 쓸 수 있어요.',
      styleNote: '받은 스타일은 내 이름을 붙여 저장해야 대표 이미지에 쓸 수 있어요.',
    },
  },
  en: {
    receive: {
      price: 'Price',
      balance: 'Balance',
      after: 'After taking it',
      credits: '{{count}} credits',
      loading: 'Checking',
      paid: 'Take it for {{count}} credits',
      free: 'Take it',
      short: 'It needs {{price}} credits and {{balance}} are left.',
      charge: 'Buy credits',
      copyNote:
        'What you take is your own independent copy. The author’s later edits do not reach it.',
      templateNote: 'Fill the empty phrase places in your own words before writing with it.',
      styleNote: 'Save it under your own name before using it on a cover.',
    },
  },
} as const satisfies I18nFragment
