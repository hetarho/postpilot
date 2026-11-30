import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): what a 마켓 item is. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    market: {
      kind: { structure: '글 구조', thumbnail: '썸네일 템플릿' },
      category: { food: '맛집', cafe: '카페', stay: '숙소', beauty: '뷰티', life: '생활' },
      places: '자리 {{count}}개',
      receivers: '받은 사람 {{count}}',
      part: {
        photo: '사진',
        photoCount: '사진 자리 ({{count}}장)',
        blank: '빈 문구',
        blankPlace: '(빈 문구 자리)',
        write: 'AI가 쓸 자리: {{topic}}',
        ask: '사용자에게 묻는 자리: {{label}}',
        askShort: '{{label}} 질문',
        repeat: '{{topic}} 반복',
        repeatGroup: '반복 묶음',
      },
      structureMeta: '{{category}} · {{kind}} · 자리 {{count}}개',
      free: '무료',
    },
  },
  en: {
    market: {
      kind: { structure: 'Post structure', thumbnail: 'Thumbnail template' },
      category: { food: 'Food', cafe: 'Café', stay: 'Stays', beauty: 'Beauty', life: 'Living' },
      places: '{{count}} places',
      receivers: '{{count}} took it',
      part: {
        photo: 'Photo',
        photoCount: 'Photo place ({{count}})',
        blank: 'Blank text',
        blankPlace: '(blank text place)',
        write: 'AI writes: {{topic}}',
        ask: 'Asks you: {{label}}',
        askShort: '{{label}} question',
        repeat: '{{topic}} repeated',
        repeatGroup: 'Repeated group',
      },
      structureMeta: '{{category}} · {{kind}} · {{count}} places',
      free: 'Free',
    },
  },
} as const satisfies I18nFragment
