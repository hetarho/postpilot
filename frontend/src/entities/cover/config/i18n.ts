import type { I18nFragment } from '@/shared/lib'

/** The cover entity's share of the `covers` namespace (ARCH-16): what a frame and a cover are
 *  called wherever they are shown. */
export const i18n = {
  namespace: 'covers',
  ko: {
    follow: { color: '색', ornament: '여백과 장식', layout: '글자 배치' },
    ratio: { '1:1': '1:1', '4:3': '4:3', '9:16': '9:16' },
    frame: {
      set: '세트',
      own: '내가 만든 틀',
      received: '{{creator}}에서 받음 · 판 {{version}}',
      version: '판 {{version}}',
      references: '참고 디자인 {{count}}장',
      savedDecor: '저장한 장식 있음',
      pairedWith: '짝 템플릿 · {{name}}',
      referenceLabel: '{{name}} 참고 디자인 {{index}}',
    },
    cover: {
      linked: '이 글에 연결됨',
      saved: '이미지 저장함',
      naverSet: '네이버에 대표로 설정함',
      label: '{{title}} 대표 이미지',
    },
  },
  en: {
    follow: { color: 'Colour', ornament: 'Margin and decoration', layout: 'Text placement' },
    ratio: { '1:1': '1:1', '4:3': '4:3', '9:16': '9:16' },
    frame: {
      set: 'Set',
      own: 'Made by you',
      received: 'From {{creator}} · version {{version}}',
      version: 'Version {{version}}',
      references: '{{count}} reference designs',
      savedDecor: 'Saved decoration',
      pairedWith: 'Paired template · {{name}}',
      referenceLabel: '{{name}} reference design {{index}}',
    },
    cover: {
      linked: 'Linked to this post',
      saved: 'Image saved',
      naverSet: 'Set as cover on Naver',
      label: '{{title}} cover image',
    },
  },
} as const satisfies I18nFragment
