import { z } from 'zod'

// API contract of the schedule reference: a car care center's bays, services,
// opening hours and bookings. Times are minutes from midnight on a calendar day
// (YYYY-MM-DD), so a booking never shifts with time zones or daylight saving.

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const isoMonth = z.string().regex(/^\d{4}-\d{2}$/)
/** A label the backend sends in both app languages (catalog data). */
export const label = z.object({ en: z.string(), ar: z.string() })
export type Label = z.infer<typeof label>

export const bookingStatuses = [
  'booked',
  'arrived',
  'in_service',
  'ready',
  'collected',
  'cancelled',
] as const
export const bookingStatus = z.enum(bookingStatuses)
export type BookingStatus = z.infer<typeof bookingStatus>
/** The statuses of a car on the arrival board, in order. */
export const laneStatuses = [
  'booked',
  'arrived',
  'in_service',
  'ready',
  'collected',
] as const satisfies readonly BookingStatus[]
export type LaneStatus = (typeof laneStatuses)[number]

export const baySchema = z.object({ id: z.string(), name: label })
export type Bay = z.infer<typeof baySchema>
export const serviceSchema = z.object({
  id: z.string(),
  name: label,
  minutes: z.number().int().positive(),
  priceMinor: z.number().int().nonnegative(),
  /** Bays equipped for this service. */
  bays: z.array(z.string()).min(1),
})
export type Service = z.infer<typeof serviceSchema>
/** Opening hours per weekday (0 Sunday … 6 Saturday); a missing day is closed. */
export const hoursSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  open: z.number().int().min(0).max(1440),
  close: z.number().int().min(0).max(1440),
})
export const setupSchema = z.object({
  bays: z.array(baySchema),
  services: z.array(serviceSchema),
  hours: z.array(hoursSchema),
  /** Booking grid step, in minutes. */
  slotMinutes: z.number().int().positive(),
  /** First day of the week in the month grid (6 is Saturday). */
  weekStart: z.number().int().min(0).max(6),
  /** Minutes after the start before a booked car counts as late. */
  graceMinutes: z.number().int().nonnegative(),
})
export type Setup = z.infer<typeof setupSchema>

export const historyKinds = [
  'created',
  'rescheduled',
  'arrived',
  'in_service',
  'ready',
  'collected',
  'cancelled',
] as const
export type HistoryKind = (typeof historyKinds)[number]
export const historySchema = z.object({
  id: z.string(),
  kind: z.enum(historyKinds),
  at: z.string().datetime(),
  actor: z.string(),
  /** For a reschedule: the slot it moved from. */
  from: z
    .object({ day: isoDay, start: z.number().int(), bayId: z.string() })
    .optional(),
})
export type HistoryEntry = z.infer<typeof historySchema>

export const bookingSchema = z.object({
  /** Internal identifier for URLs and API calls. Never shown to users. */
  id: z.string(),
  /** Business reference shown to people, for example BK-3104. */
  reference: z.string(),
  day: isoDay,
  /** Minutes from midnight. */
  start: z.number().int().min(0).max(1440),
  minutes: z.number().int().positive(),
  bayId: z.string(),
  serviceId: z.string(),
  customer: z.string(),
  phone: z.string(),
  plate: z.string(),
  note: z.string(),
  status: bookingStatus,
  priceMinor: z.number().int().nonnegative(),
  version: z.number().int(),
  history: z.array(historySchema),
})
export type Booking = z.infer<typeof bookingSchema>
export const bookingListSchema = z.object({ items: z.array(bookingSchema) })

export const monthSchema = z.object({
  month: isoMonth,
  days: z.array(
    z.object({
      day: isoDay,
      count: z.number().int().nonnegative(),
      /** Booked minutes across all bays. */
      bookedMinutes: z.number().int().nonnegative(),
      /** Open minutes across all bays (0 when closed). */
      capacityMinutes: z.number().int().nonnegative(),
    }),
  ),
})
export type MonthSummary = z.infer<typeof monthSchema>
export type DaySummary = MonthSummary['days'][number]

export const bookingInput = z.object({
  day: isoDay,
  start: z.number().int().min(0).max(1440),
  bayId: z.string().min(1),
  serviceId: z.string().min(1),
  customer: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30),
  plate: z.string().trim().min(2).max(16),
  note: z.string().trim().max(500),
})
export type BookingInput = z.infer<typeof bookingInput>
export const rescheduleInput = z.object({
  day: isoDay,
  start: z.number().int().min(0).max(1440),
  bayId: z.string().min(1),
  version: z.number().int(),
})
export type RescheduleInput = z.infer<typeof rescheduleInput>
export const versionInput = z.object({ version: z.number().int() })

/** Search of the month screen: the month shown and the day picked in it. */
export const monthSearch = z.object({
  month: isoMonth.optional().catch(undefined),
  day: isoDay.optional().catch(undefined),
})
export type MonthSearch = z.infer<typeof monthSearch>
/** Search of the day screen: the bay shown on phones. */
export const daySearch = z.object({
  bay: z.string().max(40).optional().catch(undefined),
})
export type DaySearch = z.infer<typeof daySearch>
/** Search of the board: the lane shown on phones. */
export const boardSearch = z.object({
  lane: z.enum(laneStatuses).optional().catch(undefined),
})
export type BoardSearch = z.infer<typeof boardSearch>
