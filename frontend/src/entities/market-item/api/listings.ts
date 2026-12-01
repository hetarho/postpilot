import { useMemo } from 'react'
import { useMutation, useQuery, useTransport } from '@connectrpc/connect-query'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import {
  MarketCategory as WireCategory,
  MarketKind as WireKind,
  MarketService,
  appFailureFromConnect,
} from '@/shared/api'
import { invalidateTemplates } from '@/entities/template/@x/market-item'
import { invalidateThumbnailTemplates } from '@/entities/thumbnail-template/@x/market-item'
import type { MarketFilter, MarketItem, MarketKind } from '../model/types'
import { invalidateListings } from './cache'
import { WIRE_CATEGORY, WIRE_KIND, toMarketItem } from './mappers'

/** What 마켓 lists, newest first, narrowed on the server: kind, category, name search and the
 *  viewer's 담아 둠 list. What the viewer hid or reported never arrives (MARKET-9 →MARKET-11). An
 *  empty market is an empty list: nothing is seeded and no count is invented (MARKET-12). */
export function useMarketItems(filter: MarketFilter = {}): {
  items: readonly MarketItem[]
  isPending: boolean
  isError: boolean
  refetch: () => void
} {
  // The rows of the narrowing before stay on screen while the next one is read.
  const { data, isPending, isError, refetch } = useQuery(
    MarketService.method.listListings,
    {
      kind: filter.kind ? WIRE_KIND[filter.kind] : WireKind.UNSPECIFIED,
      category: filter.category ? WIRE_CATEGORY[filter.category] : WireCategory.UNSPECIFIED,
      query: filter.query?.trim() ?? '',
      keptOnly: !!filter.keptOnly,
    },
    { placeholderData: keepPreviousData },
  )
  const items = useMemo(() => (data?.listings ?? []).map(toMarketItem), [data])
  return {
    items,
    isPending,
    isError,
    refetch: () => {
      void refetch()
    },
  }
}

/** One listing as the server holds it. A missing id is its own answer, never an empty item:
 *  `isError` tells the screen to say so. */
export function useMarketItem(id: string): {
  item: MarketItem | undefined
  isPending: boolean
  isError: boolean
} {
  const { data, isPending, isError } = useQuery(
    MarketService.method.getListing,
    { id },
    { enabled: !!id },
  )
  const item = useMemo(() => (data?.listing ? toMarketItem(data.listing) : undefined), [data])
  return { item, isPending: !!id && isPending, isError }
}

export interface ShareInput {
  kind: MarketKind
  /** The sharer's own post template or thumbnail template. */
  sourceId: string
  category: MarketItem['category']
  /** 글 구조: the public copy the check built. */
  titleArea: string
  body: string
  /** 썸네일 템플릿: the examples kept at the check; any other is left out. */
  keptExampleIds: readonly string[]
}

/** Publishes the check's public copy and answers with the listing as the market now shows it. */
export function useShareListing() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(MarketService.method.shareListing, {
    onSuccess: () => invalidateListings(queryClient, transport),
  })
  return {
    isPending: mutation.isPending,
    failure: mutation.error ? appFailureFromConnect(mutation.error) : undefined,
    share: async (input: ShareInput): Promise<MarketItem> => {
      const { listing } = await mutation.mutateAsync({
        kind: WIRE_KIND[input.kind],
        sourceId: input.sourceId,
        category: WIRE_CATEGORY[input.category],
        titleArea: input.titleArea,
        body: input.body,
        keptExampleIds: [...input.keptExampleIds],
      })
      if (!listing) throw new Error('The market service returned no listing')
      return toMarketItem(listing)
    },
  }
}

export interface ImportedListing {
  kind: MarketKind
  /** The copy: a post template (/templates) or a thumbnail template (/thumbnails). */
  itemId: string
  name: string
}

/** 가져오기: the viewer's own private copy (MARKET-7). A 글 구조's marked empty places are filled
 *  in order by `blankTexts`; an empty text leaves its place out. The copy lands in the importer's
 *  directory and the listing's import count rises, so both are stale. */
export function useImportListing(ownerId: string) {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(MarketService.method.importListing, {
    onSuccess: () => {
      invalidateListings(queryClient, transport)
      invalidateTemplates(queryClient, transport, ownerId)
      invalidateThumbnailTemplates(queryClient, transport)
    },
  })
  return {
    isPending: mutation.isPending,
    failure: mutation.error ? appFailureFromConnect(mutation.error) : undefined,
    take: async (
      listingId: string,
      blankTexts: readonly string[] = [],
    ): Promise<ImportedListing> => {
      const response = await mutation.mutateAsync({ listingId, blankTexts: [...blankTexts] })
      const kind = response.kind === WireKind.STRUCTURE ? 'structure' : 'thumbnail'
      return { kind, itemId: response.itemId, name: response.name }
    },
  }
}

/** The three marks a viewer puts on a listing and their undo: 담아 두기, 숨기기, 신고 (MARKET-11). */
export function useMarkListing() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const onSuccess = () => invalidateListings(queryClient, transport)
  const keep = useMutation(MarketService.method.keepListing, { onSuccess })
  const unkeep = useMutation(MarketService.method.unkeepListing, { onSuccess })
  const hide = useMutation(MarketService.method.hideListing, { onSuccess })
  const unhide = useMutation(MarketService.method.unhideListing, { onSuccess })
  const report = useMutation(MarketService.method.reportListing, { onSuccess })
  const failure = [keep, unkeep, hide, unhide, report].find((each) => each.error)?.error
  return {
    isPending: [keep, unkeep, hide, unhide, report].some((each) => each.isPending),
    failure: failure ? appFailureFromConnect(failure) : undefined,
    keep: (listingId: string, on: boolean) =>
      on ? keep.mutateAsync({ listingId }) : unkeep.mutateAsync({ listingId }),
    hide: (listingId: string, on: boolean) =>
      on ? hide.mutateAsync({ listingId }) : unhide.mutateAsync({ listingId }),
    report: (listingId: string, reason: string) => report.mutateAsync({ listingId, reason }),
  }
}
