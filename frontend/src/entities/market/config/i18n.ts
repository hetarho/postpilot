import type { I18nFragment } from '@/shared/lib'

/** The market entity's share of the `market` namespace (ARCH-16): what a listing is called. */
export const i18n = {
  namespace: 'market',
  ko: {
    kind: { set: '세트', template: '글 템플릿', thumbnail: '썸네일' },
    category: {
      restaurant: '맛집',
      cafe: '카페',
      stay: '숙소',
      beauty: '뷰티',
      campaign: '협찬용',
    },
    price: { free: '무료', credits: '{{count}} 크레딧' },
    version: '판 {{version}}',
    received: '받음 {{count}}',
    mine: '내 항목',
    mark: { phone: '전화번호', address: '주소', link: '링크' },
  },
  en: {
    kind: { set: 'Set', template: 'Post template', thumbnail: 'Thumbnail' },
    category: {
      restaurant: 'Restaurants',
      cafe: 'Cafés',
      stay: 'Stays',
      beauty: 'Beauty',
      campaign: 'Sponsored',
    },
    price: { free: 'Free', credits: '{{count}} credits' },
    version: 'Version {{version}}',
    received: '{{count}} received',
    mine: 'Yours',
    mark: { phone: 'Phone number', address: 'Address', link: 'Link' },
  },
} as const satisfies I18nFragment
