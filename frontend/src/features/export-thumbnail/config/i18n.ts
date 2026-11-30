import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): a post's 대표 이미지 on ⑤ 완성. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    finish: {
      heading: '대표 이미지',
      lead: '네이버 글 목록과 검색에 먼저 보이는 그림이에요. 사진은 그대로 두고 글자만 얹어요.',
      make: '대표 이미지 만들기',
      needPhoto: '사진을 먼저 넣어 주세요',
      save: '이미지 저장',
      copy: '이미지 복사',
      edit: '다시 편집',
      saved: '저장함 · 네이버 편집기에 넣은 뒤 대표로 지정해 주세요.',
      copied: '복사함 · 네이버 편집기에 붙여 넣은 뒤 대표로 지정해 주세요.',
      preparing: '이미지를 준비하는 중이에요.',
      prepareFailed: '이미지를 만들지 못했어요. 다시 편집에서 사진을 확인해 주세요.',
      titleChanged: '제목이 바뀌었어요',
      useCurrentTitle: '현재 제목으로 바꾸기',
      fileName: '대표이미지-{{slug}}.png',
      condition: '내가 적은 대표 이미지 조건 “{{text}}”',
      conditionMet: '확인했어요',
      conditionOpen: '대표 이미지에서 확인해 주세요',
    },
  },
  en: {
    finish: {
      heading: 'Cover image',
      lead: 'The picture Naver shows first in lists and search. Your photo stays as it is; only words are laid on it.',
      make: 'Make a cover image',
      needPhoto: 'Add a photo first',
      save: 'Save image',
      copy: 'Copy image',
      edit: 'Edit again',
      saved: 'Saved · Add it in the Naver editor, then set it as the cover.',
      copied: 'Copied · Paste it in the Naver editor, then set it as the cover.',
      preparing: 'Preparing the image.',
      prepareFailed: 'The image could not be made. Check the photo in Edit again.',
      titleChanged: 'The title changed',
      useCurrentTitle: 'Use the current title',
      fileName: 'cover-{{slug}}.png',
      condition: 'Your cover condition “{{text}}”',
      conditionMet: 'Checked',
      conditionOpen: 'Check it on the cover image',
    },
  },
} as const satisfies I18nFragment
