import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '@/shared/api/client'
import {
  ITEM_LIMIT,
  itemListSchema,
  saleListSchema,
  saleSchema,
  toSaleQuery,
  type ItemSearch,
  type ReturnInput,
  type SaleInput,
  type SaleSearch,
} from './schema'

/** Where the sales list starts: a calendar day and the zone it is read in. */
export interface SalePeriod {
  from?: string
  timeZone?: string
}

export const counterKeys = {
  all: (scope: string) => ['ref-counter', scope] as const,
  items: (scope: string, search: ItemSearch) =>
    ['ref-counter', scope, 'items', search] as const,
  sales: (scope: string, search: SaleSearch, period: SalePeriod) =>
    ['ref-counter', scope, 'sales', search, period] as const,
  sale: (scope: string, id: string) =>
    ['ref-counter', scope, 'sale', id] as const,
}

/** Catalog search: by name in either language, or by a scanned code. */
export const itemsOptions = (
  api: ApiClient,
  scope: string,
  search: ItemSearch,
) =>
  queryOptions({
    queryKey: counterKeys.items(scope, search),
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({ limit: String(ITEM_LIMIT) })
      if (search.q) query.set('q', search.q)
      if (search.category) query.set('category', search.category)
      return api.request(`/counter/items?${query}`, itemListSchema, { signal })
    },
    // Shelf counts change with every sale; keep them fresh but never flash.
    staleTime: 10_000,
  })

export const salesOptions = (
  api: ApiClient,
  scope: string,
  search: SaleSearch,
  period: SalePeriod,
) =>
  queryOptions({
    queryKey: counterKeys.sales(scope, search, period),
    queryFn: ({ signal }) => {
      const query = toSaleQuery(search)
      if (period.from) query.set('from', period.from)
      if (period.timeZone) query.set('tz', period.timeZone)
      return api.request(`/counter/sales?${query}`, saleListSchema, { signal })
    },
  })

export const saleOptions = (api: ApiClient, scope: string, id: string) =>
  queryOptions({
    queryKey: counterKeys.sale(scope, id),
    queryFn: ({ signal }) =>
      api.request(`/counter/sales/${encodeURIComponent(id)}`, saleSchema, {
        signal,
      }),
  })

/** Records a paid sale; the server prices the lines again and checks stock. */
export const recordSale = (api: ApiClient, input: SaleInput) =>
  api.request('/counter/sales', saleSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  })

/** Brings units back and refunds them; `version` guards a sale changed meanwhile. */
export const recordReturn = (api: ApiClient, id: string, input: ReturnInput) =>
  api.request(`/counter/sales/${encodeURIComponent(id)}/returns`, saleSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  })
