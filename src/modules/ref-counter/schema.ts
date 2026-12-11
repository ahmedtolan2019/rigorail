import { z } from 'zod'
import { searchText } from '@/shared/lib/search'

// The counter's API contract: catalog items, sales and returns. Amounts are
// integers in minor units; item names are bilingual catalog labels. See contract.md.

/** A catalog label in both app languages; people's names are plain strings. */
export const label = z.object({ en: z.string(), ar: z.string() })
export type Label = z.infer<typeof label>

export const itemCategories = [
  'audio',
  'lighting',
  'kitchen',
  'power',
  'phone',
  'storage',
  'smart-home',
  'home-care',
] as const
export const itemCategory = z.enum(itemCategories)
export type ItemCategory = z.infer<typeof itemCategory>

export const itemSchema = z.object({
  /** Internal identifier for API calls. Never shown to users. */
  id: z.string(),
  /** The printed barcode (8 digits) a scanner types; shown and searchable. */
  code: z.string(),
  name: label,
  category: itemCategory,
  priceMinor: z.number().int().positive(),
  /** Units on the shelf; the counter cannot sell more than this. */
  stock: z.number().int().nonnegative(),
})
export type CounterItem = z.infer<typeof itemSchema>
export const itemListSchema = z.object({
  items: z.array(itemSchema),
  total: z.number().int().nonnegative(),
})
export type ItemList = z.infer<typeof itemListSchema>
export const ITEM_LIMIT = 48

export const itemSearch = z.object({
  q: searchText,
  category: itemCategory.optional().catch(undefined),
})
export type ItemSearch = z.infer<typeof itemSearch>

export const paymentMethods = ['cash', 'card'] as const
export const paymentMethod = z.enum(paymentMethods)
export type PaymentMethod = z.infer<typeof paymentMethod>

export const saleLineSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  code: z.string(),
  name: label,
  quantity: z.number().int().positive(),
  unitMinor: z.number().int().positive(),
  /** Discount on the whole line, in minor units. */
  discountMinor: z.number().int().nonnegative(),
  /** Units already brought back on earlier returns. */
  returnedQuantity: z.number().int().nonnegative(),
})
export type SaleLine = z.infer<typeof saleLineSchema>

export const paymentSchema = z.object({
  method: paymentMethod,
  amountMinor: z.number().int().positive(),
  /** Cash handed over; change is tendered minus amount. */
  tenderedMinor: z.number().int().nonnegative().optional(),
})
export type Payment = z.infer<typeof paymentSchema>

export const saleReturnSchema = z.object({
  id: z.string(),
  /** Business reference of the return, for example RT-3105. */
  reference: z.string(),
  createdAt: z.string().datetime(),
  cashierName: z.string(),
  method: paymentMethod,
  refundMinor: z.number().int().positive(),
  lines: z.array(
    z.object({
      lineId: z.string(),
      quantity: z.number().int().positive(),
      amountMinor: z.number().int().nonnegative(),
    }),
  ),
})
export type SaleReturn = z.infer<typeof saleReturnSchema>

export const saleStatuses = [
  'completed',
  'partly-returned',
  'returned',
] as const
export const saleStatus = z.enum(saleStatuses)
export type SaleStatus = z.infer<typeof saleStatus>

export const saleSchema = z.object({
  /** Internal identifier for URLs and API calls. Never shown to users. */
  id: z.string(),
  /** Receipt number printed and searched, for example SL-20418. */
  reference: z.string(),
  createdAt: z.string().datetime(),
  cashierName: z.string(),
  lines: z.array(saleLineSchema).min(1),
  payments: z.array(paymentSchema).min(1),
  returns: z.array(saleReturnSchema),
  subtotalMinor: z.number().int().nonnegative(),
  discountMinor: z.number().int().nonnegative(),
  totalMinor: z.number().int().positive(),
  status: saleStatus,
  version: z.number().int(),
})
export type Sale = z.infer<typeof saleSchema>

/** What the counter sends to record a sale; the server prices it again. */
export const saleInput = z.object({
  lines: z
    .array(
      z.object({
        itemId: z.string(),
        quantity: z.number().int().positive().max(999),
        discountMinor: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(100),
  payments: z.array(paymentSchema).min(1).max(2),
})
export type SaleInput = z.infer<typeof saleInput>

export const returnInput = z.object({
  lines: z
    .array(
      z.object({
        lineId: z.string(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
  method: paymentMethod,
  /** The sale version the cashier saw; a stale one is a conflict. */
  version: z.number().int(),
})
export type ReturnInput = z.infer<typeof returnInput>

/** The list's method filter: one method, or sales paid with both (split). */
export const methodFilters = ['all', 'cash', 'card', 'split'] as const
export type MethodFilter = (typeof methodFilters)[number]
export const periods = ['today', 'week', 'all'] as const
export type Period = (typeof periods)[number]
export const SALE_PAGE_SIZES = [20, 50] as const
export const saleSearch = z.object({
  q: searchText,
  method: z.enum(methodFilters).catch('all'),
  period: z.enum(periods).catch('today'),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  size: z.coerce
    .number()
    .refine((value) => (SALE_PAGE_SIZES as readonly number[]).includes(value))
    .catch(SALE_PAGE_SIZES[0]),
})
export type SaleSearch = z.infer<typeof saleSearch>
export const defaultSaleSearch = saleSearch.parse({})

export const saleListSchema = z.object({
  items: z.array(saleSchema),
  total: z.number().int().nonnegative(),
  /** Figures for the same period and method, before paging. */
  summary: z.object({
    salesMinor: z.number().int().nonnegative(),
    receipts: z.number().int().nonnegative(),
    refundsMinor: z.number().int().nonnegative(),
    returns: z.number().int().nonnegative(),
  }),
})
export type SaleList = z.infer<typeof saleListSchema>

/** The API query for the sales list (the period is added by `salesOptions`). */
export function toSaleQuery(search: SaleSearch) {
  const query = new URLSearchParams()
  if (search.q) query.set('q', search.q)
  if (search.method !== 'all') query.set('method', search.method)
  query.set('page', String(search.page))
  query.set('size', String(search.size))
  return query
}
