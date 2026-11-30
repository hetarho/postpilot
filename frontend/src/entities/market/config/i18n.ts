import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16): how a shelf item, its price, its
 *  kind and an application's state are named everywhere they appear. */
export const i18n = {
  namespace: 'market',
  ko: {
    item: {
      kind: { template: '글 템플릿', style: '썸네일 스타일' },
      category: { all: '전체', food: '맛집', cafe: '카페', stay: '숙소', beauty: '뷰티' },
      free: '무료',
      price: '{{count}} 크레딧',
      taken: '가져감 {{count}}',
      takenOf: '가져감 {{count}} / {{cap}}',
      anonymous: '익명 크리에이터',
      by: '{{name}} 님이 나눔',
      mine: '내가 올림',
    },
    listing: {
      status: { review: '검토 중', published: '공개됨', needsFix: '수정 필요' },
      sold: '{{count}}번 팔림',
    },
    ledger: {
      sales: '판매로 받은 크레딧',
      noExpiry: '만료 없음',
    },
  },
  en: {
    item: {
      kind: { template: 'Post template', style: 'Thumbnail style' },
      category: { all: 'All', food: 'Food', cafe: 'Cafés', stay: 'Stays', beauty: 'Beauty' },
      free: 'Free',
      price: '{{count}} credits',
      taken: 'Taken {{count}}',
      takenOf: 'Taken {{count}} / {{cap}}',
      anonymous: 'Anonymous creator',
      by: 'Shared by {{name}}',
      mine: 'Shared by you',
    },
    listing: {
      status: { review: 'In review', published: 'Published', needsFix: 'Needs changes' },
      sold: 'Sold {{count}} times',
    },
    ledger: {
      sales: 'Credits from sales',
      noExpiry: 'No expiry',
    },
  },
} as const satisfies I18nFragment
