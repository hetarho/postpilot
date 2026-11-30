import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): taking a copy from 마켓. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    importItem: {
      structure: '내 템플릿에 가져오기',
      frame: '내 틀로 가져오기',
      noDecoration: '장식은 들어 있지 않아요. 배치만 들어와요.',
      importedStructure:
        '내 템플릿에 “{{name}}”을 넣었어요. 이제 글 생성의 템플릿 고르기에 보여요.',
      importedFrame: '내 틀에 “{{name}}”을 넣었어요. 장식 없이 배치만 들어왔어요.',
      blanksTitle: '빈 문구 자리 {{count}}개를 채워 볼까요',
      blanksHelp:
        '고정 문구는 비어서 왔어요. 내 문구를 적으면 글마다 그대로 들어가고, 비워 두면 그 자리 없이 쓰여요.',
      blankLabel: '빈 문구 자리 {{number}}',
      blankPlaceholder: '예: 오늘도 들러 주셔서 고마워요',
      fill: '채워서 저장',
      filled: '채운 문구를 저장했어요.',
      skip: '비워 두기',
      openTemplate: '내 템플릿에서 보기',
      write: '이 템플릿으로 글쓰기',
      openFrame: '썸네일 틀에서 보기',
      failed: '가져오지 못했어요. 다시 시도해 주세요.',
    },
  },
  en: {
    importItem: {
      structure: 'Add to my templates',
      frame: 'Add to my frames',
      noDecoration: 'No decoration is included — only the layout.',
      importedStructure: '“{{name}}” is in your templates and now shows in the template picker.',
      importedFrame: '“{{name}}” is in your frames, as a layout with no decoration.',
      blanksTitle: 'Fill the {{count}} blank text places?',
      blanksHelp:
        'Fixed text came blank. What you write goes into every post; a place left blank is skipped.',
      blankLabel: 'Blank text place {{number}}',
      blankPlaceholder: 'e.g. Thanks for stopping by again',
      fill: 'Save the text',
      filled: 'Your text is saved.',
      skip: 'Leave blank',
      openTemplate: 'See it in my templates',
      write: 'Write with this template',
      openFrame: 'See it in my frames',
      failed: 'It could not be added. Try again.',
    },
  },
} as const satisfies I18nFragment
