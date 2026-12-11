import { z } from 'zod'
import { searchText } from '@/shared/lib/search'
import { attachmentSchema } from '@/shared/uploads/model'

// The API contract of customer files: what the backend sends and accepts. The demo
// backend (app/demo/reference/case-files.ts) implements it; pages never build
// endpoints or parse responses themselves (queries.ts does).

/** Text the business keeps in both app languages: catalog names, areas. */
export const bilingual = z.object({ en: z.string(), ar: z.string() })
export type Bilingual = z.infer<typeof bilingual>

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const fileStatuses = ['active', 'follow-up', 'closed'] as const
export const fileStatus = z.enum(fileStatuses)
export type FileStatus = z.infer<typeof fileStatus>

export const plans = ['none', 'basic', 'plus', 'premium'] as const
export const plan = z.enum(plans)
export type Plan = z.infer<typeof plan>

export const equipmentKinds = [
  'air-conditioner',
  'water-heater',
  'washing-machine',
  'refrigerator',
  'dishwasher',
  'oven',
] as const
export const equipmentKind = z.enum(equipmentKinds)
export type EquipmentKind = z.infer<typeof equipmentKind>

export const visitReasons = [
  'maintenance',
  'repair',
  'installation',
  'inspection',
  'warranty',
] as const
export const visitReason = z.enum(visitReasons)
export type VisitReason = z.infer<typeof visitReason>

export const visitOutcomes = [
  'resolved',
  'follow-up',
  'parts-ordered',
  'replace',
] as const
export const visitOutcome = z.enum(visitOutcomes)
export type VisitOutcome = z.infer<typeof visitOutcome>

/** What a technician can tick on the findings checklist. */
export const findings = [
  'not-cooling',
  'not-heating',
  'leak',
  'noise',
  'no-power',
  'error-code',
  'dirty-filter',
  'worn-part',
] as const
export const finding = z.enum(findings)
export type Finding = z.infer<typeof finding>

export const fileFlags = [
  'priority',
  'pets',
  'gate-code',
  'call-ahead',
] as const
export const fileFlag = z.enum(fileFlags)
export type FileFlag = z.infer<typeof fileFlag>

export const equipmentSchema = z.object({
  /** Internal id; never shown. */
  id: z.string(),
  kind: equipmentKind,
  brand: z.string(),
  model: z.string(),
  /** Serial number printed on the unit: a business identifier the customer reads. */
  serial: z.string(),
  installedOn: day,
  warrantyUntil: day.nullable(),
})
export type Equipment = z.infer<typeof equipmentSchema>

export const partLineSchema = z.object({
  partId: z.string(),
  name: bilingual,
  quantity: z.number().int().positive(),
  unitMinor: z.number().int().nonnegative(),
})
export type PartLine = z.infer<typeof partLineSchema>

export const visitSchema = z.object({
  id: z.string(),
  /** Business reference shown to users, for example VS-20418. */
  reference: z.string(),
  at: z.string().datetime(),
  technician: z.string(),
  reason: visitReason,
  equipmentId: z.string(),
  findings: z.array(finding),
  findingsNote: z.string(),
  work: z.string(),
  parts: z.array(partLineSchema),
  laborMinor: z.number().int().nonnegative(),
  /** What the customer pays after warranty and plan cover. */
  chargedMinor: z.number().int().nonnegative(),
  coveredMinor: z.number().int().nonnegative(),
  outcome: visitOutcome,
  followUpOn: day.nullable(),
})
export type Visit = z.infer<typeof visitSchema>

export const noteSchema = z.object({
  id: z.string(),
  at: z.string().datetime(),
  author: z.string(),
  text: z.string(),
})
export type Note = z.infer<typeof noteSchema>

export const fileAttachmentSchema = attachmentSchema.extend({
  addedAt: z.string().datetime(),
  addedBy: z.string(),
})
export type FileAttachment = z.infer<typeof fileAttachmentSchema>

export const areaSchema = z.object({ id: z.string(), name: bilingual })
export type Area = z.infer<typeof areaSchema>

/** One row of the list: the cover facts without the folder's contents. */
export const fileSummarySchema = z.object({
  id: z.string(),
  /** Business reference, for example CF-1042. */
  reference: z.string(),
  customer: z.string(),
  phone: z.string(),
  area: areaSchema,
  plan,
  status: fileStatus,
  equipmentKinds: z.array(equipmentKind),
  visitCount: z.number().int().nonnegative(),
  lastVisitAt: z.string().datetime().nullable(),
  nextFollowUp: day.nullable(),
  updatedAt: z.string().datetime(),
})
export type FileSummary = z.infer<typeof fileSummarySchema>

export const caseFileSchema = fileSummarySchema.extend({
  email: z.string().nullable(),
  address: z.object({ building: z.number().int(), street: z.number().int() }),
  since: day,
  planUntil: day.nullable(),
  flags: z.array(fileFlag),
  equipment: z.array(equipmentSchema),
  /** Newest first. */
  visits: z.array(visitSchema),
  attachments: z.array(fileAttachmentSchema),
  /** Newest first. */
  notes: z.array(noteSchema),
  version: z.number().int(),
})
export type CaseFile = z.infer<typeof caseFileSchema>

const counts = <T extends z.ZodEnum>(keys: T) =>
  z.record(keys, z.number().int().nonnegative())
export const fileListSchema = z.object({
  items: z.array(fileSummarySchema),
  total: z.number().int().nonnegative(),
  /** Each facet applies every other filter, so options stay discoverable. */
  facets: z.object({
    status: counts(fileStatus),
    plan: counts(plan),
    area: z.array(areaSchema.extend({ count: z.number().int() })),
  }),
  /** Workspace-wide figures for the stat strip, independent of the filters. */
  stats: z.object({
    active: z.number().int(),
    dueThisWeek: z.number().int(),
    overdue: z.number().int(),
    visitsThisMonth: z.number().int(),
  }),
})
export type FileList = z.infer<typeof fileListSchema>

/** Pickers of the visit wizard: who can visit and which parts exist, with prices. */
export const catalogSchema = z.object({
  technicians: z.array(z.string()),
  parts: z.array(
    z.object({ id: z.string(), name: bilingual, unitMinor: z.number().int() }),
  ),
})
export type Catalog = z.infer<typeof catalogSchema>

// List search state, kept in the URL.
export const PAGE_SIZES = [10, 20, 50] as const
export const fileSorts = ['updated', 'customer', 'follow-up'] as const
/** `due`: follow-up within the next 7 days; `overdue`: its date has passed. */
export const followFilters = ['all', 'due', 'overdue'] as const
export const fileSearch = z.object({
  q: searchText,
  status: z.array(fileStatus).max(3).catch([]),
  plan: z.array(plan).max(4).catch([]),
  area: z.array(z.string().max(32)).max(12).catch([]),
  follow: z.enum(followFilters).catch('all'),
  sort: z.enum(fileSorts).catch('updated'),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  size: z.coerce
    .number()
    .refine((value) => (PAGE_SIZES as readonly number[]).includes(value))
    .catch(PAGE_SIZES[0]),
})
export type FileSearch = z.infer<typeof fileSearch>
export const defaultFileSearch = fileSearch.parse({})

/** Serializes list search for the API: repeated keys for lists, defaults omitted. */
export function toFileQuery(search: Partial<FileSearch>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (Array.isArray(value)) for (const item of value) query.append(key, item)
    else if (
      value !== undefined &&
      value !== '' &&
      value !== defaultFileSearch[key as keyof FileSearch]
    )
      query.set(key, String(value))
  }
  return query
}
/** Parses the API query string produced by `toFileQuery`. */
export function fromFileQuery(query: URLSearchParams) {
  return fileSearch.parse({
    ...Object.fromEntries(query),
    status: query.getAll('status'),
    plan: query.getAll('plan'),
    area: query.getAll('area'),
  })
}

/** Sections of a file; the detail route keeps the open one in `?section=`. */
export const fileSections = [
  'overview',
  'visits',
  'equipment',
  'attachments',
  'notes',
] as const
export const fileSection = z.enum(fileSections)
export type FileSection = z.infer<typeof fileSection>
export const detailSearch = z.object({
  section: fileSection.catch('overview'),
})
export type DetailSearch = z.infer<typeof detailSearch>

// Writes.
export const visitInput = z.object({
  reason: visitReason,
  equipmentId: z.string().min(1),
  technician: z.string().min(1),
  findings: z.array(finding).max(findings.length),
  findingsNote: z.string().trim().max(1000),
  work: z.string().trim().min(3).max(2000),
  parts: z
    .array(
      z.object({
        partId: z.string(),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .max(12),
  laborMinor: z.number().int().nonnegative().max(10_000_000),
  outcome: visitOutcome,
  followUpOn: day.nullable(),
  /** The file version the visit was recorded against. */
  version: z.number().int(),
})
export type VisitInput = z.infer<typeof visitInput>

export const noteInput = z.object({ text: z.string().trim().min(2).max(2000) })
export type NoteInput = z.infer<typeof noteInput>

/** A finished upload attached to the file (`POST …/attachments`). */
export const attachInput = attachmentSchema
