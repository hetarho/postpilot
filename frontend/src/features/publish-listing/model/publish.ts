import type { CoverFrame } from '@/entities/cover'
import {
  publishListing,
  recordSale,
  sellerCredits,
  type Listing,
  type MarketCategory,
  type PublicProfile,
} from '@/entities/market'
import { recordCredits } from '@/entities/plan'
import type { PublicTexts } from './public-copy'

/** How long after a paid listing goes public the prototype's first buyer arrives, so a sale and
 *  its 70% can be seen landing in the account menu. */
export const FIRST_SALE_MS = 6000

const USAGE_DETAILS = [
  '내 글의 대표 이미지와 본문 구조에 써도 돼요.',
  '받은 그대로 다시 팔거나 나눌 수 없어요.',
  '참고 디자인은 만든 사람이 직접 만들었다고 확인했어요.',
  '실제 사진, 제목, 고정 문구, 글꼴 파일은 들어 있지 않아요.',
]

/** Publishes the public copy of one of the owner's frames — and its paired template, as a set —
 *  under their public name. The original stays private and unchanged. */
export function publishFrame({
  profile,
  frame,
  template,
  texts,
  price,
  categories,
}: {
  profile: PublicProfile
  frame: CoverFrame
  template?: { name: string; titleArea: string }
  texts: PublicTexts
  price: number
  categories: MarketCategory[]
}): Listing {
  const listing = publishListing(profile, {
    name: frame.name,
    kind: template ? 'set' : 'thumbnail',
    price,
    changeNote: '처음 공개한 판',
    categories,
    thumbnail: {
      name: frame.name,
      look: frame.look,
      variants: frame.references.map((reference) => reference.variant),
      layouts: frame.layouts,
      memo: texts.memo,
    },
    template: template && {
      name: template.name,
      description: texts.description,
      titleArea: template.titleArea,
      body: texts.body,
    },
    usage: { summary: '받은 사람의 블로그 글에 쓸 수 있어요', details: USAGE_DETAILS },
    sourceFrameId: frame.id,
  })
  if (price > 0)
    window.setTimeout(() => {
      const credits = sellerCredits(price)
      recordSale(listing.id, credits)
      recordCredits({ kind: 'sale', credits, label: 'market-sale' })
    }, FIRST_SALE_MS)
  return listing
}
