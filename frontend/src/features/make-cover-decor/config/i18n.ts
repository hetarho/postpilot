import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): one 구분 장식 run. */
export const i18n = {
  namespace: 'covers',
  ko: {
    decor: {
      stage: '구분 장식',
      noPhotos: '사진과 글자는 보내지 않아요',
      perImage: '1장 {{credits}} 크레딧',
      quote: '{{images}}장 · 최대 {{max}} 크레딧',
      balance: '현재 {{credits}} 크레딧',
      unlimited: '현재 크레딧 제한 없음',
      balanceLoading: '잔액 확인 중',
      approve: '구분 장식 만들기 · 최대 {{max}} 크레딧',
      running: '{{model}}이(가) 구분 장식을 그리는 중이에요…',
      plans: '크레딧·요금제 확인',
      compare: {
        title: '새 후보와 비교',
        current: '지금',
        candidate: '새 후보',
        aria: '{{side}} 표지',
        use: '새 후보 쓰기',
        keep: '지금 것 유지',
      },
      settlement: {
        title: '이번 작업의 크레딧',
        used: '{{amount}} 크레딧 사용',
        returned: '최대 {{max}} 크레딧 중 쓰지 않은 {{amount}} 크레딧은 돌려받았어요',
      },
    },
  },
  en: {
    decor: {
      stage: 'Divider decoration',
      noPhotos: 'No photo or text is sent',
      perImage: '{{credits}} credits per image',
      quote: '{{images}} image · up to {{max}} credits',
      balance: '{{credits}} credits now',
      unlimited: 'No credit limit now',
      balanceLoading: 'Checking balance',
      approve: 'Make a divider decoration · up to {{max}} credits',
      running: '{{model}} is drawing the decoration…',
      plans: 'Check credits and plans',
      compare: {
        title: 'Compare with the new candidate',
        current: 'Current',
        candidate: 'New candidate',
        aria: '{{side}} cover',
        use: 'Use the new candidate',
        keep: 'Keep the current one',
      },
      settlement: {
        title: 'Credits for this run',
        used: '{{amount}} credits used',
        returned: '{{amount}} of the {{max}} reserved credits were returned',
      },
    },
  },
} as const satisfies I18nFragment
