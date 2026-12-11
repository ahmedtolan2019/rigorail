import { z } from 'zod'
import { searchText } from '@/shared/lib/search'

// The purchasing API contract: what the backend sends and accepts. The demo
// backend (app/demo/reference/procurement.ts) implements it; business decisions
// the screens need live in rules.ts.

/** Text the backend stores in both app languages (catalog items). */
export const bilingual = z.object({ en: z.string(), ar: z.string() })
export type Bilingual = z.infer<typeof bilingual>

export const sites = [
  'harbour-hotel',
  'old-town-hotel',
  'garden-cafe',
  'airport-lounge',
  'central-kitchen',
] as const
export const departments = [
  'housekeeping',
  'kitchen',
  'front-office',
  'maintenance',
  'laundry',
] as const
export const units = [
  'piece',
  'box',
  'pack',
  'set',
  'kg',
  'litre',
  'roll',
  'carton',
] as const
/**
 * draft -> approval -> quoting -> ordered -> partial -> received. A rejected
 * requisition stops at approval.
 */
export const statuses = [
  'draft',
  'approval',
  'quoting',
  'ordered',
  'partial',
  'received',
  'rejected',
] as const
export const approvalLevels = ['department', 'finance'] as const
/** "My work": what waits on the signed-in person. */
export const queues = ['approve', 'order', 'receive', 'drafts'] as const

export const site = z.enum(sites)
export const department = z.enum(departments)
export const unit = z.enum(units)
export const status = z.enum(statuses)
export const approvalLevel = z.enum(approvalLevels)
export const queue = z.enum(queues)
export type Site = z.infer<typeof site>
export type Department = z.infer<typeof department>
export type Unit = z.infer<typeof unit>
export type Status = z.infer<typeof status>
export type ApprovalLevel = z.infer<typeof approvalLevel>
export type Queue = z.infer<typeof queue>

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const minor = z.number().int().nonnegative()

export const lineSchema = z.object({
  /** Internal id of the line (receipts refer to it). Never shown. */
  id: z.string(),
  /** Catalog code shown to buyers, for example LIN-104. */
  code: z.string(),
  name: bilingual,
  unit,
  quantity: z.number().int().positive(),
  /** Requester's estimate per unit, in minor units. */
  estimateMinor: minor,
  received: z.number().int().nonnegative(),
})
export type Line = z.infer<typeof lineSchema>

export const approvalSchema = z.object({
  level: approvalLevel,
  /** `waiting`: an earlier level has not decided yet. */
  state: z.enum(['waiting', 'pending', 'approved', 'rejected']),
  by: z.string().optional(),
  at: z.string().datetime().optional(),
  note: z.string().optional(),
})
export type Approval = z.infer<typeof approvalSchema>

export const quoteSchema = z.object({
  id: z.string(),
  supplier: z.string(),
  /** Days from order to delivery. */
  leadDays: z.number().int().positive(),
  /** Unit price per requisition line id, in minor units. */
  prices: z.record(z.string(), minor),
  validUntil: day,
  note: bilingual.optional(),
})
export type Quote = z.infer<typeof quoteSchema>

export const eventTypes = [
  'created',
  'submitted',
  'approved',
  'rejected',
  'quotes',
  'chosen',
  'ordered',
  'received',
] as const
export const eventSchema = z.object({
  id: z.string(),
  type: z.enum(eventTypes),
  actor: z.string(),
  at: z.string().datetime(),
  /** Approval level, supplier or receipt reference the event is about. */
  subject: z.string().optional(),
  note: z.string().optional(),
})
export type HistoryEvent = z.infer<typeof eventSchema>

export const receiptSchema = z.object({
  id: z.string(),
  /** Goods receipt reference, for example GR-50211. */
  reference: z.string(),
  at: z.string().datetime(),
  by: z.string(),
  lines: z.array(
    z.object({ lineId: z.string(), quantity: z.number().int().positive() }),
  ),
})
export type Receipt = z.infer<typeof receiptSchema>

export const requisitionSchema = z.object({
  /** Internal id for URLs and API calls. Never shown. */
  id: z.string(),
  /** Business reference shown everywhere, for example PR-24017. */
  reference: z.string(),
  title: z.string(),
  site,
  department,
  requesterId: z.string(),
  requesterName: z.string(),
  neededBy: day,
  justification: z.string(),
  status,
  lines: z.array(lineSchema).min(1),
  approvals: z.array(approvalSchema),
  quotes: z.array(quoteSchema),
  choice: z
    .object({ quoteId: z.string(), reason: z.string().optional() })
    .optional(),
  order: z
    .object({
      /** Purchase order reference, for example PO-31042. */
      reference: z.string(),
      supplier: z.string(),
      issuedAt: z.string().datetime(),
      expectedOn: day,
      totalMinor: minor,
    })
    .optional(),
  receipts: z.array(receiptSchema),
  history: z.array(eventSchema),
  version: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})
export type Requisition = z.infer<typeof requisitionSchema>

export const PAGE_SIZES = [10, 20, 50] as const
export const listFilter = z.object({
  q: searchText,
  status: status.optional().catch(undefined),
  queue: queue.optional().catch(undefined),
})
export const listSearch = listFilter.extend({
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  size: z.coerce
    .number()
    .refine((value) => (PAGE_SIZES as readonly number[]).includes(value))
    .catch(PAGE_SIZES[0]),
})
export type ListSearch = z.infer<typeof listSearch>
export const defaultListSearch = listSearch.parse({})

/** API query string for a list search; defaults are left out. */
export function toListQuery(search: Partial<ListSearch>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(search))
    if (
      value !== undefined &&
      value !== '' &&
      value !== defaultListSearch[key as keyof ListSearch]
    )
      query.set(key, String(value))
  return query
}

export const listSchema = z.object({
  items: z.array(requisitionSchema),
  total: z.number().int().nonnegative(),
  /** Matching records per status, ignoring the status filter. */
  statusCounts: z.record(status, z.number().int().nonnegative()),
  /** What waits on the signed-in person, by queue. */
  queueCounts: z.record(queue, z.number().int().nonnegative()),
})
export type RequisitionList = z.infer<typeof listSchema>

export const catalogItemSchema = z.object({
  code: z.string(),
  name: bilingual,
  unit,
  /** A typical price, used as the requester's first estimate. */
  typicalMinor: minor,
})
export type CatalogItem = z.infer<typeof catalogItemSchema>
export const catalogSearchSchema = z.object({
  items: z.array(catalogItemSchema),
  total: z.number().int().nonnegative(),
})

const count = z
  .string()
  .regex(/^\d{1,5}$/, 'quantity')
  .refine((value) => Number(value) > 0, 'quantity')
const price = z
  .string()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, 'price')
  .refine((value) => Number(value) > 0, 'price')

/** The requisition form; quantities and prices stay typed text until saved. */
export const requisitionInput = z.object({
  title: z.string().trim().min(3, 'title').max(120, 'title'),
  site,
  department,
  neededBy: day,
  justification: z.string().trim().max(1000),
  lines: z
    .array(
      z.object({
        code: z.string().min(1),
        name: bilingual,
        unit,
        quantity: count,
        price,
      }),
    )
    .min(1, 'lines')
    .max(40, 'lines'),
})
export type RequisitionInput = z.infer<typeof requisitionInput>
export type LineInput = RequisitionInput['lines'][number]

/** What the API receives: quantities as integers, prices in minor units. */
export const requisitionBody = z.object({
  title: z.string().trim().min(3).max(120),
  site,
  department,
  neededBy: day,
  justification: z.string().trim().max(1000),
  lines: z
    .array(
      z.object({
        code: z.string().min(1),
        quantity: z.number().int().positive().max(99_999),
        estimateMinor: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(40),
  /** The version the edit started from; omitted when creating. */
  version: z.number().int().optional(),
})
export type RequisitionBody = z.infer<typeof requisitionBody>

export const versionBody = z.object({ version: z.number().int() })
export const decisionBody = versionBody.extend({
  note: z.string().trim().max(500).optional(),
})
export const choiceBody = versionBody.extend({
  quoteId: z.string(),
  reason: z.string().trim().max(500).optional(),
})
export const receiptBody = versionBody.extend({
  lines: z
    .array(
      z.object({
        lineId: z.string(),
        quantity: z.number().int().nonnegative(),
      }),
    )
    .min(1),
})
export type ReceiptBody = z.infer<typeof receiptBody>
