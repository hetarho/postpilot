import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): the cover's places in the editor —
 *  its entry at ③ and its image at ⑤. */
export const coverEditorI18n = {
  namespace: 'covers',
  ko: {
    coverEntry: {
      title: '표지에 보여 줄 장면 고르기',
      body: '이 글의 사진 두세 장을 칸에 나눠 대표 이미지를 만들어요. 건너뛰어도 글은 그대로 쓸 수 있어요.',
      open: '표지에 보여 줄 장면 고르기',
      chosen: '표지를 정했어요',
      chosenBody: '‘{{name}}’ 틀로 만든 표지예요. ⑤ 완성에서 저장하거나 복사해요.',
      change: '표지 바꾸기',
    },
    finishCover: {
      title: '대표 이미지',
      none: '아직 표지가 없어요. 장면을 골라 사진 두세 장으로 만들 수 있어요.',
      titleFollowed:
        '가제가 ‘{{from}}’에서 ‘{{to}}’(으)로 바뀌어 표지 제목에도 그대로 반영했어요. AI는 쓰지 않았어요.',
      change: '표지 다시 고르기',
    },
  },
  en: {
    coverEntry: {
      title: 'Pick scenes for the cover',
      body: 'Place two or three of this post’s photos in cells to make its cover image. You can skip it and keep writing.',
      open: 'Pick scenes for the cover',
      chosen: 'Cover chosen',
      chosenBody: 'Made with “{{name}}”. Save or copy it at ⑤ Finish.',
      change: 'Change the cover',
    },
    finishCover: {
      title: 'Cover image',
      none: 'No cover yet. Pick scenes and make one from two or three photos.',
      titleFollowed:
        'The working title changed from “{{from}}” to “{{to}}”, so the cover title follows it. No AI was used.',
      change: 'Pick the cover again',
    },
  },
} as const satisfies I18nFragment
