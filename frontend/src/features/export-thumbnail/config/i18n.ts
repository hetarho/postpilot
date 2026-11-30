import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): a post's 대표 이미지 on ⑤ 완성. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    finish: {
      heading: '대표 이미지',
      make: '대표 이미지 만들기',
      alt: '“{{title}}”의 대표 이미지',
      needPhoto: '사진을 먼저 넣어 주세요',
      save: '이미지 저장',
      copy: '이미지 복사',
      remake: '다시 만들기',
      saved: '저장함 · 네이버 편집기에 넣은 뒤 대표로 지정해 주세요.',
      copied: '복사함 · 네이버 편집기에 붙여 넣은 뒤 대표로 지정해 주세요.',
      fileName: '대표이미지-{{slug}}.webp',
      condition: '내가 적은 대표 이미지 조건 “{{text}}”',
      conditionMet: '확인했어요',
      conditionOpen: '대표 이미지에서 확인해 주세요',
    },
  },
  en: {
    finish: {
      heading: 'Cover image',
      make: 'Make a cover image',
      alt: 'Cover image of “{{title}}”',
      needPhoto: 'Add a photo first',
      save: 'Save image',
      copy: 'Copy image',
      remake: 'Make again',
      saved: 'Saved · Add it in the Naver editor, then set it as the cover.',
      copied: 'Copied · Paste it in the Naver editor, then set it as the cover.',
      fileName: 'cover-{{slug}}.webp',
      condition: 'Your cover condition “{{text}}”',
      conditionMet: 'Checked',
      conditionOpen: 'Check it on the cover image',
    },
  },
} as const satisfies I18nFragment
