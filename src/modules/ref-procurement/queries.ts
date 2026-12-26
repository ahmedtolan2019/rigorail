import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '@/shared/api/client'
import {
  catalogItemSchema,
  catalogSearchSchema,
  listSchema,
  requisitionSchema,
  toListQuery,
  type ListSearch,
  type RequisitionBody,
} from './schema'

// API calls of the purchasing reference. Pages never build endpoints or bodies.
const base = '/ref/procurement'
const one = (id: string) => `${base}/requisitions/${encodeURIComponent(id)}`

export const procurementKeys = {
  all: (scope: string) => ['ref-procurement', scope] as const,
  list: (scope: string, search: ListSearch) =>
    ['ref-procurement', scope, 'list', search] as const,
  detail: (scope: string, id: string) =>
    ['ref-procurement', scope, 'detail', id] as const,
  catalog: (scope: string) => ['ref-procurement', scope, 'catalog'] as const,
}

export const listOptions = (
  api: ApiClient,
  scope: string,
  search: ListSearch,
) =>
  queryOptions({
    queryKey: procurementKeys.list(scope, search),
    queryFn: ({ signal }) =>
      api.request(`${base}/requisitions?${toListQuery(search)}`, listSchema, {
        signal,
      }),
  })

export const detailOptions = (api: ApiClient, scope: string, id: string) =>
  queryOptions({
    queryKey: procurementKeys.detail(scope, id),
    queryFn: ({ signal }) =>
      api.request(one(id), requisitionSchema, { signal }),
  })

/** Catalog search for the line picker (`q`, `limit`); never the whole catalog. */
export const searchCatalog = (api: ApiClient, q: string, signal: AbortSignal) =>
  api.request(
    `${base}/items?${new URLSearchParams({ q, limit: '20' })}`,
    catalogSearchSchema,
    { signal },
  )
export const catalogItem = (
  api: ApiClient,
  code: string,
  signal: AbortSignal,
) =>
  api.request(`${base}/items/${encodeURIComponent(code)}`, catalogItemSchema, {
    signal,
  })

/** Creates a draft, or updates one from the version the edit started with. */
export const saveRequisition = (
  api: ApiClient,
  body: RequisitionBody,
  existing?: { id: string; version: number },
) =>
  api.request(
    existing ? one(existing.id) : `${base}/requisitions`,
    requisitionSchema,
    {
      method: existing ? 'PATCH' : 'POST',
      body: JSON.stringify(
        existing ? { ...body, version: existing.version } : body,
      ),
    },
  )

type Command =
  | { action: 'submit' }
  | { action: 'approve'; note?: string }
  | { action: 'reject'; note: string }
  | { action: 'choose'; quoteId: string; reason?: string }
  | { action: 'order' }
  | { action: 'receive'; lines: { lineId: string; quantity: number }[] }

/** Moves a requisition through its workflow; `version` guards against stale screens. */
export function runCommand(
  api: ApiClient,
  id: string,
  version: number,
  { action, ...body }: Command,
) {
  const path = action === 'receive' ? 'receipts' : action
  return api.request(`${one(id)}/${path}`, requisitionSchema, {
    method: 'POST',
    body: JSON.stringify({ ...body, version }),
  })
}
export type { Command }
