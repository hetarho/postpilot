import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16). */
export const i18n = {
  namespace: 'market',
  ko: {
    curate: {
      save: '담아 두기',
      saved: '담아 둠',
      hide: '숨기기',
      unhide: '숨김 풀기',
      hideCreator: '이 크리에이터 숨기기',
      unhideCreator: '숨김 풀기',
      report: '신고',
      reported: '신고했어요',
      reportTitle: '{{name}}을(를) 신고할까요?',
      reportBody: '운영팀이 확인하고 처리해요. 신고한 사실은 상대에게 알리지 않아요.',
    },
  },
  en: {
    curate: {
      save: 'Save',
      saved: 'Saved',
      hide: 'Hide',
      unhide: 'Unhide',
      hideCreator: 'Hide this creator',
      unhideCreator: 'Unhide',
      report: 'Report',
      reported: 'Reported',
      reportTitle: 'Report {{name}}?',
      reportBody: 'The operators review it. The other side is not told who reported.',
    },
  },
} as const satisfies I18nFragment
