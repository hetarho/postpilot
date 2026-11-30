import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): one 마켓 item. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    item: {
      missing: '이 항목을 찾지 못했어요. 내려갔거나 숨긴 항목일 수 있어요.',
      backToMarket: '마켓으로',
      published: '공개했어요. 마켓에는 이렇게 보여요.',
      sharedBy: '{{sharer}} · 받은 사람 {{count}} · {{when}}',
      structureEmpty: '고정 문구와 소제목은 비어 있어요.',
      frameEmpty: '사진과 장식 없이 배치만 있어요.',
      goals: '목표 {{length, number}}자 · 태그 {{tags}}개 이상',
      goalLength: '목표 {{length, number}}자',
      goalTags: '태그 {{tags}}개 이상',
      frameDetail: '글꼴 {{font}} · 여백 {{margin}}',
      actions: '이 항목에 할 일',
      save: '담아 두기',
      hide: '숨기기',
      unhide: '다시 보이기',
      report: '신고',
      reported: '신고했어요. 운영자가 확인해요.',
      reportTitle: '이 항목을 신고할까요?',
      reportBody:
        '다른 사람의 것을 베꼈거나 개인 정보가 남아 있으면 신고해 주세요. 신고한 항목은 내 목록에서 숨겨져요.',
      reportConfirm: '신고하기',
    },
  },
  en: {
    item: {
      missing: 'This item could not be found. It may have been taken down or hidden.',
      backToMarket: 'Back to the market',
      published: 'Published. This is how it shows in the market.',
      sharedBy: '{{sharer}} · {{count}} took it · {{when}}',
      structureEmpty: 'Fixed text and headings are blank.',
      frameEmpty: 'A layout only, with no photo and no decoration.',
      goals: '{{length, number}} characters · {{tags}}+ tags',
      goalLength: '{{length, number}} characters',
      goalTags: '{{tags}}+ tags',
      frameDetail: 'Face {{font}} · margin {{margin}}',
      actions: 'Actions for this item',
      save: 'Keep',
      hide: 'Hide',
      unhide: 'Show again',
      report: 'Report',
      reported: 'Reported. An operator will check it.',
      reportTitle: 'Report this item?',
      reportBody:
        'Report it if it copies someone else’s work or still holds personal details. A reported item is hidden from your list.',
      reportConfirm: 'Report',
    },
  },
} as const satisfies I18nFragment
