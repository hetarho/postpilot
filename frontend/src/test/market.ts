// Shared fake MarketService for tests: what accounts shared, and what this viewer kept, hid and
// reported. It models what the screens depend on — a list never holds a hidden or reported
// listing, a listing's import count rises only when someone imports it, and an empty market is an
// empty list (MARKET-12).
import { Code, createRouterTransport } from '@connectrpc/connect'
import { create } from '@bufbuild/protobuf'
import {
  GetListingResponseSchema,
  HideListingResponseSchema,
  ImportListingResponseSchema,
  KeepListingResponseSchema,
  ListListingsResponseSchema,
  MarketCategory,
  MarketKind,
  MarketService,
  ReportListingResponseSchema,
  ShareListingResponseSchema,
  ThumbnailWords,
  UnhideListingResponseSchema,
  UnkeepListingResponseSchema,
  type MarketListing,
} from '@/shared/api'
import { connectAppError } from './app-error'

type ConnectRouter = Parameters<Parameters<typeof createRouterTransport>[0]>[0]

export interface FakeMarketOptions {
  listings?: Array<Pick<MarketListing, 'id' | 'name'> & Partial<MarketListing>>
  /** Every request the market received, by RPC name. */
  requests?: Array<{ rpc: string; request: unknown }>
  /** Every RPC name in the order it arrived. */
  calls?: string[]
}

export function registerMarketService(router: ConnectRouter, options: FakeMarketOptions = {}) {
  const { rpc } = router
  const calls = options.calls
  const note = (name: string, request: unknown) => {
    calls?.push(name)
    options.requests?.push({ rpc: name, request })
  }
  let listings: MarketListing[] = (options.listings ?? []).map(
    (listing) =>
      ({
        $typeName: 'postpilot.v1.MarketListing',
        kind: MarketKind.STRUCTURE,
        category: MarketCategory.LIFE,
        handleNumber: 7,
        importCount: 0,
        sharedAt: '2026-12-01T00:00:00Z',
        body: '',
        titleArea: '',
        request: '',
        words: ThumbnailWords.TITLE,
        customWords: '',
        examples: [],
        kept: false,
        ...listing,
      }) as MarketListing,
  )
  const hidden = new Set<string>()
  const found = (id: string) => {
    const listing = listings.find((each) => each.id === id)
    if (!listing) throw connectAppError('MARKET_LISTING_NOT_FOUND', Code.NotFound)
    return listing
  }
  const patch = (id: string, change: Partial<MarketListing>) => {
    found(id)
    listings = listings.map((each) => (each.id === id ? { ...each, ...change } : each))
  }
  let counter = 0

  rpc(MarketService.method.listListings, (request) => {
    note('ListListings', request)
    const query = request.query.trim().toLowerCase()
    return create(ListListingsResponseSchema, {
      listings: listings.filter(
        (each) =>
          !hidden.has(each.id) &&
          (request.kind === MarketKind.UNSPECIFIED || each.kind === request.kind) &&
          (request.category === MarketCategory.UNSPECIFIED || each.category === request.category) &&
          (!query || each.name.toLowerCase().includes(query)) &&
          (!request.keptOnly || each.kept),
      ),
    })
  })
  rpc(MarketService.method.getListing, (request) => {
    note('GetListing', request)
    return create(GetListingResponseSchema, { listing: found(request.id) })
  })
  rpc(MarketService.method.shareListing, (request) => {
    note('ShareListing', request)
    counter += 1
    const listing = {
      $typeName: 'postpilot.v1.MarketListing',
      id: `shared-${counter}`,
      kind: request.kind,
      name: request.sourceId,
      category: request.category,
      handleNumber: 117,
      importCount: 0,
      sharedAt: '2026-12-01T01:00:00Z',
      body: request.body,
      titleArea: request.titleArea,
      request: '',
      words: ThumbnailWords.TITLE,
      customWords: '',
      examples: [],
      kept: false,
    } as MarketListing
    listings = [listing, ...listings]
    return create(ShareListingResponseSchema, { listing })
  })
  rpc(MarketService.method.importListing, (request) => {
    note('ImportListing', request)
    const listing = found(request.listingId)
    patch(listing.id, { importCount: listing.importCount + 1 })
    counter += 1
    return create(ImportListingResponseSchema, {
      kind: listing.kind,
      itemId: `copy-${counter}`,
      name: listing.name,
    })
  })
  rpc(MarketService.method.keepListing, (request) => {
    note('KeepListing', request)
    patch(request.listingId, { kept: true })
    return create(KeepListingResponseSchema, {})
  })
  rpc(MarketService.method.unkeepListing, (request) => {
    note('UnkeepListing', request)
    patch(request.listingId, { kept: false })
    return create(UnkeepListingResponseSchema, {})
  })
  rpc(MarketService.method.hideListing, (request) => {
    note('HideListing', request)
    found(request.listingId)
    hidden.add(request.listingId)
    return create(HideListingResponseSchema, {})
  })
  rpc(MarketService.method.unhideListing, (request) => {
    note('UnhideListing', request)
    hidden.delete(request.listingId)
    return create(UnhideListingResponseSchema, {})
  })
  rpc(MarketService.method.reportListing, (request) => {
    note('ReportListing', request)
    found(request.listingId)
    hidden.add(request.listingId)
    return create(ReportListingResponseSchema, {})
  })
}
