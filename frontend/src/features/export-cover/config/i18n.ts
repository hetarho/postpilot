import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `covers` namespace (ARCH-16): the cover as an image to save or copy. */
export const i18n = {
  namespace: 'covers',
  ko: {
    cover: {
      imageAlt: '대표 이미지: {{title}}',
      save: '이미지 저장',
      copy: '이미지 복사',
      notInBody: '본문에 자동으로 넣지 않아요. 네이버 글쓰기에서 대표 이미지로 직접 골라 주세요.',
      savedBadge: '기기에 저장함',
      naverBadge: '네이버 대표로 설정함',
      naverSet: '네이버에서 대표 이미지로 설정했어요',
      feedback: {
        saved: '기기에 저장했어요',
        copied: '복사했어요. 네이버 글쓰기에 붙여 넣을 수 있어요',
        unsupported: '이 브라우저는 이미지 복사를 지원하지 않아요. 이미지 저장을 써 주세요',
        refused: '복사가 막혔어요. 다시 눌러 주세요',
        blocked: '지금은 복사할 수 없어요. 이미지 저장을 써 주세요',
        unreadable: '이미지를 다 그리지 못했어요. 잠시 뒤 다시 눌러 주세요',
      },
    },
  },
  en: {
    cover: {
      imageAlt: 'Cover image: {{title}}',
      save: 'Save image',
      copy: 'Copy image',
      notInBody:
        'It is not put into the post body. Choose it as the cover image in the Naver editor yourself.',
      savedBadge: 'Saved to device',
      naverBadge: 'Set as Naver cover',
      naverSet: 'I set it as the cover image on Naver',
      feedback: {
        saved: 'Saved to your device',
        copied: 'Copied. Paste it into the Naver editor',
        unsupported: 'This browser cannot copy images. Use Save image',
        refused: 'The copy was blocked. Press it again',
        blocked: 'It cannot be copied now. Use Save image',
        unreadable: 'The image is not drawn yet. Press it again in a moment',
      },
    },
  },
} as const satisfies I18nFragment
