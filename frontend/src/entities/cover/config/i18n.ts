import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): the words a cover and a style are
 *  described in, wherever they are shown. */
export const i18n = {
  namespace: 'covers',
  ko: {
    cover: {
      drawing: { flat: '색면·무늬', line: '선 그림', watercolor: '수채' },
      texture: { none: '없음', paper: '거친 종이', canvas: '캔버스', newsprint: '신문지' },
      ratio: { square: '1:1', landscape: '4:3', portrait: '세로 9:16' },
      font: { gothic: '고딕', myeongjo: '명조', hand: '손글씨' },
      textSpot: { top: '위', middle: '가운데', bottom: '아래' },
      badgeSpot: {
        'top-left': '왼쪽 위',
        'top-right': '오른쪽 위',
        'bottom-left': '왼쪽 아래',
        'bottom-right': '오른쪽 아래',
      },
      colors: {
        apricot: '살구',
        charcoal: '진회색',
        cream: '크림',
        sky: '하늘',
        olive: '올리브',
        ink: '먹색',
        pink: '분홍',
        mustard: '겨자',
        navy: '남색',
        mint: '민트',
      },
      avoid: {
        realThings: '실제 제품·가게·사람',
        marks: '상표',
        letters: '글자',
        names: '특정 작가·브랜드 이름',
      },
      aiBadge: 'AI로 만든 그림',
      previewAlt: '표지: {{title}} · {{badge}}',
      draftAlt: '초안 {{number}}',
      sampleAlt: '{{name}}로 그린 그림 {{number}}',
    },
  },
  en: {
    cover: {
      drawing: { flat: 'Colour fields', line: 'Line drawing', watercolor: 'Watercolour' },
      texture: { none: 'None', paper: 'Rough paper', canvas: 'Canvas', newsprint: 'Newsprint' },
      ratio: { square: '1:1', landscape: '4:3', portrait: 'Vertical 9:16' },
      font: { gothic: 'Sans', myeongjo: 'Serif', hand: 'Handwritten' },
      textSpot: { top: 'Top', middle: 'Middle', bottom: 'Bottom' },
      badgeSpot: {
        'top-left': 'Top left',
        'top-right': 'Top right',
        'bottom-left': 'Bottom left',
        'bottom-right': 'Bottom right',
      },
      colors: {
        apricot: 'Apricot',
        charcoal: 'Charcoal',
        cream: 'Cream',
        sky: 'Sky',
        olive: 'Olive',
        ink: 'Ink',
        pink: 'Pink',
        mustard: 'Mustard',
        navy: 'Navy',
        mint: 'Mint',
      },
      avoid: {
        realThings: 'Real products, shops, people',
        marks: 'Trademarks',
        letters: 'Letters',
        names: 'Named artists or brands',
      },
      aiBadge: 'AI-drawn picture',
      previewAlt: 'Cover: {{title}} · {{badge}}',
      draftAlt: 'Draft {{number}}',
      sampleAlt: 'Drawn with {{name}} {{number}}',
    },
  },
} as const satisfies I18nFragment
