import { useTranslation } from 'react-i18next'
import type { ListingStatus, MarketItem } from '../model/types'

/** The words a shelf item is read with, on every screen that shows one. */
export function useMarketText() {
  const { t } = useTranslation('market')
  const price = (credits: number) =>
    credits > 0 ? t('item.price', { count: credits }) : t('item.free')
  return {
    price,
    kind: (kind: MarketItem['kind']) => t(`item.kind.${kind}`),
    /** Who shared it — "내가 올림" when `ownerId` did. */
    creator: (item: Pick<MarketItem, 'creator' | 'sharedBy'>, ownerId: string) =>
      item.sharedBy && item.sharedBy === ownerId
        ? t('item.mine')
        : t('item.by', { name: item.creator || t('item.anonymous') }),
    taken: (item: Pick<MarketItem, 'taken' | 'cap'>) =>
      item.cap
        ? t('item.takenOf', { count: item.taken, cap: item.cap })
        : t('item.taken', { count: item.taken }),
    status: (status: ListingStatus) => t(`listing.status.${status}`),
    /** One line: what it is and what it costs. */
    line: (item: Pick<MarketItem, 'kind' | 'price'>) =>
      `${t(`item.kind.${item.kind}`)} · ${price(item.price)}`,
  }
}
