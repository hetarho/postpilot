import type { Transport } from '@connectrpc/connect'
import { createConnectQueryKey } from '@connectrpc/connect-query'
import type { QueryClient } from '@tanstack/react-query'
import { MarketService } from '@/shared/api'

/** A listing was shared, kept, hidden or reported: the list and every cached read of one listing
 *  are stale, whichever mutation changed them. */
export function invalidateListings(queryClient: QueryClient, transport: Transport) {
  void queryClient.invalidateQueries({
    queryKey: createConnectQueryKey({
      schema: MarketService.method.listListings,
      cardinality: 'finite',
      transport,
    }),
  })
  void queryClient.invalidateQueries({
    queryKey: createConnectQueryKey({
      schema: MarketService.method.getListing,
      cardinality: 'finite',
      transport,
    }),
  })
}
