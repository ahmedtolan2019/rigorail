import { addDays } from '@/shared/lib/day'
import { permissions } from './permissions'
import type { Booking, BookingStatus, LaneStatus, Setup } from './schema'

// Business decisions for the schedule. Pages render; rules decide. Plain
// TypeScript with no React or browser APIs, so a native app copies it unchanged
// (docs/porting-to-expo.md). The backend enforces the same rules; these let the
// screen offer only slots and moves that will succeed.

/** "Now" on the business calendar: the day and minutes from midnight. */
export interface Now {
  day: string
  minutes: number
}

/** The current day and minute in a time zone (the workspace's). */
export function nowIn(instant: number, timeZone?: string): Now {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    day: `${part('year')}-${part('month')}-${part('day')}`,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  }
}

/** 0 Sunday … 6 Saturday, from the day alone. */
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()

/** Opening hours of a day, or undefined when the center is closed. */
export function hoursOn(day: string, setup: Pick<Setup, 'hours'>) {
  const hours = setup.hours.find((entry) => entry.weekday === weekday(day))
  return hours && hours.close > hours.open ? hours : undefined
}

/** Start times of the booking grid for a day (empty when closed). */
export function slotsOn(
  day: string,
  setup: Pick<Setup, 'hours' | 'slotMinutes'>,
) {
  const hours = hoursOn(day, setup)
  if (!hours) return []
  const slots: number[] = []
  for (let at = hours.open; at < hours.close; at += setup.slotMinutes)
    slots.push(at)
  return slots
}

type Slot = Pick<Booking, 'day' | 'start' | 'minutes' | 'bayId'>
/** Bookings that hold their bay: everything except cancelled ones. */
export const holdsBay = (booking: { status: BookingStatus }) =>
  booking.status !== 'cancelled'

/** Two slots of the same bay and day that share at least a minute. */
export function overlaps(a: Slot, b: Slot) {
  return (
    a.day === b.day &&
    a.bayId === b.bayId &&
    a.start < b.start + b.minutes &&
    b.start < a.start + a.minutes
  )
}

/** The booking a slot would collide with, ignoring `except` (the one being moved). */
export function conflictWith(
  slot: Slot,
  bookings: readonly Booking[],
  except?: string,
) {
  return bookings.find(
    (booking) =>
      booking.id !== except && holdsBay(booking) && overlaps(slot, booking),
  )
}

/**
 * Why a slot cannot be booked, or undefined when it can:
 * - `past`: it starts before now;
 * - `closed`: the center is closed or the slot starts outside opening hours;
 * - `overrun`: the service would end after closing;
 * - `bay`: the bay is not equipped for the service;
 * - `conflict`: another booking holds the bay then.
 */
export type SlotBlock = 'past' | 'closed' | 'overrun' | 'bay' | 'conflict'
export function slotBlock(
  slot: Slot & { serviceId: string },
  {
    setup,
    bookings,
    now,
    except,
  }: {
    setup: Setup
    bookings: readonly Booking[]
    now: Now
    except?: string
  },
): SlotBlock | undefined {
  if (slot.day < now.day || (slot.day === now.day && slot.start < now.minutes))
    return 'past'
  const hours = hoursOn(slot.day, setup)
  if (!hours || slot.start < hours.open || slot.start >= hours.close)
    return 'closed'
  if (slot.start + slot.minutes > hours.close) return 'overrun'
  const service = setup.services.find((item) => item.id === slot.serviceId)
  if (!service?.bays.includes(slot.bayId)) return 'bay'
  if (conflictWith(slot, bookings, except)) return 'conflict'
  return undefined
}

/** Free gaps of one bay on a day, from now on: what a phone agenda lists. */
export function freeGaps(
  day: string,
  bayId: string,
  {
    setup,
    bookings,
    now,
  }: { setup: Setup; bookings: readonly Booking[]; now: Now },
) {
  const hours = hoursOn(day, setup)
  if (!hours || day < now.day) return []
  const step = setup.slotMinutes
  // Today the first gap starts at the next grid line, never in the past.
  let from =
    day === now.day
      ? Math.max(hours.open, Math.ceil(now.minutes / step) * step)
      : hours.open
  const held = bookings
    .filter((booking) => booking.bayId === bayId && holdsBay(booking))
    .sort((a, b) => a.start - b.start)
  const gaps: { start: number; end: number }[] = []
  for (const booking of held) {
    if (booking.start > from)
      gaps.push({ start: from, end: Math.min(booking.start, hours.close) })
    from = Math.max(from, booking.start + booking.minutes)
  }
  if (from < hours.close) gaps.push({ start: from, end: hours.close })
  return gaps.filter((gap) => gap.end - gap.start >= step)
}

/**
 * Where a booking could move to on a day: the earliest bookable starts across
 * the bays equipped for its service, one per start time, at most `limit`.
 */
export function suggestions(
  booking: Pick<Booking, 'id' | 'serviceId' | 'minutes'>,
  day: string,
  context: { setup: Setup; bookings: readonly Booking[]; now: Now },
  limit = 6,
) {
  const service = context.setup.services.find(
    (item) => item.id === booking.serviceId,
  )
  if (!service) return []
  const found: { start: number; bayId: string }[] = []
  for (const start of slotsOn(day, context.setup)) {
    const bayId = service.bays.find(
      (bay) =>
        !slotBlock(
          {
            day,
            start,
            minutes: booking.minutes,
            bayId: bay,
            serviceId: service.id,
          },
          { ...context, except: booking.id },
        ),
    )
    if (bayId) found.push({ start, bayId })
    if (found.length >= limit) break
  }
  return found
}

/** The board's next lane for a car, or undefined at the end (or cancelled). */
export function nextStatus(status: BookingStatus): LaneStatus | undefined {
  const flow: Partial<Record<BookingStatus, LaneStatus>> = {
    booked: 'arrived',
    arrived: 'in_service',
    in_service: 'ready',
    ready: 'collected',
  }
  return flow[status]
}

/**
 * Whether a car can move on the board now: only today's bookings move, and
 * only with the operate permission (the caller checks it with `permission`).
 */
export function advance(booking: Pick<Booking, 'status' | 'day'>, now: Now) {
  const to = nextStatus(booking.status)
  if (!to || booking.day !== now.day) return undefined
  return { to, permission: permissions.operate } as const
}

/** Booked and still not here after the grace period: the board flags it. */
export function isLate(
  booking: Pick<Booking, 'status' | 'day' | 'start'>,
  now: Now,
  graceMinutes: number,
) {
  return (
    booking.status === 'booked' &&
    (booking.day < now.day ||
      (booking.day === now.day && now.minutes > booking.start + graceMinutes))
  )
}

/**
 * Only a car that has not arrived can move or be cancelled, and not after its
 * day: a late car can still be moved to a later slot when the customer calls.
 */
export function canChange(booking: Pick<Booking, 'status' | 'day'>, now: Now) {
  return booking.status === 'booked' && booking.day >= now.day
}

/** The six weeks shown for a month (YYYY-MM), starting on `weekStart`. */
export function monthGrid(month: string, weekStart: number) {
  const first = `${month}-01`
  const lead = (weekday(first) - weekStart + 7) % 7
  const start = addDays(first, -lead)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

/** The month (YYYY-MM) `delta` months after `month`. */
export function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split('-').map(Number) as [number, number]
  const total = year * 12 + (value - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** How full a day is, 0 (empty or closed) to 4 (nearly full), for the heat map. */
export function load(bookedMinutes: number, capacityMinutes: number) {
  if (!capacityMinutes || !bookedMinutes) return 0
  const share = bookedMinutes / capacityMinutes
  return share >= 0.75 ? 4 : share >= 0.5 ? 3 : share >= 0.25 ? 2 : 1
}
