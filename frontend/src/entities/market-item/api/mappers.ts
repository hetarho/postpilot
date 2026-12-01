import {
  MarketCategory as WireCategory,
  MarketKind as WireKind,
  type MarketListing as ProtoMarketListing,
} from '@/shared/api'
import { textChoiceOf } from '@/entities/thumbnail-template/@x/market-item'
import type { MarketCategory, MarketItem, MarketKind } from '../model/types'

/** The wire's members and the screens' ids are two closed lists; an unspecified member is a
 *  listing the screens cannot draw, so it is refused instead of read as some default (ARCH-3). */
export const WIRE_KIND: Readonly<Record<MarketKind, WireKind>> = {
  structure: WireKind.STRUCTURE,
  thumbnail: WireKind.THUMBNAIL,
}

export const WIRE_CATEGORY: Readonly<Record<MarketCategory, WireCategory>> = {
  food: WireCategory.FOOD,
  cafe: WireCategory.CAFE,
  stay: WireCategory.STAY,
  beauty: WireCategory.BEAUTY,
  life: WireCategory.LIFE,
}

function idOf<Id extends string>(
  table: Readonly<Record<Id, number>>,
  wire: number,
): Id | undefined {
  return (Object.keys(table) as Id[]).find((id) => table[id] === wire)
}

export function toMarketItem(wire: ProtoMarketListing): MarketItem {
  const kind = idOf(WIRE_KIND, wire.kind)
  const category = idOf(WIRE_CATEGORY, wire.category)
  if (!kind || !category) throw new Error(`The market returned listing ${wire.id} without a kind`)
  const base = {
    id: wire.id,
    kind,
    name: wire.name,
    category,
    handle: wire.handleNumber,
    receivers: wire.importCount,
    sharedAt: wire.sharedAt,
    kept: wire.kept,
  }
  if (kind === 'structure') {
    return { ...base, titleArea: wire.titleArea, body: wire.body }
  }
  return {
    ...base,
    thumbnail: {
      request: wire.request,
      text: textChoiceOf(wire.words),
      examples: wire.examples.map((example, index) => ({
        photo: `${wire.id}-${index + 1}`,
        before: example.beforeUrl,
        after: example.afterUrl,
        ...(example.words ? { text: example.words } : {}),
      })),
    },
  }
}
