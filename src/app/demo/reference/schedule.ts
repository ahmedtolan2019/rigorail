import {
  bookingInput,
  bookingSchema,
  rescheduleInput,
  versionInput,
  type Booking,
  type BookingStatus,
  type HistoryEntry,
  type Setup,
} from '@/modules/ref-schedule/schema'
import { addDays, calendarDay } from '@/shared/lib/day'
import type { DemoDomainFactory } from '../kit/domain'
import { fail, forbidden, json, notFound, readBody } from '../kit/http'
import { pick, seededRandom, seedFrom } from '../kit/random'
import { persisted } from '../kit/storage'
import { z } from 'zod'

// Demo backend of the schedule reference (`modules/ref-schedule`): a car care
// center with four bays. It stands in for the real API: it validates input,
// rejects double bookings and stale versions, and keeps data between visits.

const BASE = '/ref/schedule'
const TOPIC = 'ref-schedule'

export const scheduleSetup: Setup = {
  bays: [
    { id: 'wash-1', name: { en: 'Wash bay 1', ar: 'منصة الغسيل 1' } },
    { id: 'wash-2', name: { en: 'Wash bay 2', ar: 'منصة الغسيل 2' } },
    { id: 'studio', name: { en: 'Detailing studio', ar: 'استوديو التلميع' } },
    { id: 'lane', name: { en: 'Service lane', ar: 'مسار الصيانة' } },
  ],
  services: [
    {
      id: 'express',
      name: { en: 'Express wash', ar: 'غسيل سريع' },
      minutes: 30,
      priceMinor: 4500,
      bays: ['wash-1', 'wash-2'],
    },
    {
      id: 'full-wash',
      name: { en: 'Full wash, inside and out', ar: 'غسيل كامل داخلي وخارجي' },
      minutes: 60,
      priceMinor: 9000,
      bays: ['wash-1', 'wash-2'],
    },
    {
      id: 'polish',
      name: { en: 'Polish and wax', ar: 'تلميع وتشميع' },
      minutes: 120,
      priceMinor: 38000,
      bays: ['studio'],
    },
    {
      id: 'detailing',
      name: { en: 'Full detailing', ar: 'عناية تفصيلية كاملة' },
      minutes: 180,
      priceMinor: 65000,
      bays: ['studio'],
    },
    {
      id: 'interior',
      name: { en: 'Interior deep clean', ar: 'تنظيف داخلي عميق' },
      minutes: 90,
      priceMinor: 24000,
      bays: ['studio', 'wash-2'],
    },
    {
      id: 'oil',
      name: { en: 'Oil and filter change', ar: 'تغيير الزيت والفلتر' },
      minutes: 30,
      priceMinor: 18000,
      bays: ['lane'],
    },
    {
      id: 'tyres',
      name: { en: 'Tyre fitting and balancing', ar: 'تركيب الإطارات وترصيصها' },
      minutes: 60,
      priceMinor: 12000,
      bays: ['lane'],
    },
    {
      id: 'ac',
      name: { en: 'Air conditioning check', ar: 'فحص المكيف' },
      minutes: 60,
      priceMinor: 25000,
      bays: ['lane'],
    },
  ],
  // Saturday to Thursday 08:00-20:00, Friday 14:00-22:00.
  hours: [0, 1, 2, 3, 4, 6]
    .map((weekday) => ({ weekday, open: 480, close: 1200 }))
    .concat({ weekday: 5, open: 840, close: 1320 }),
  slotMinutes: 30,
  weekStart: 6,
  graceMinutes: 15,
}

const customers = [
  'Karim Nasser',
  'سارة المطيري',
  'Omar Haddad',
  'ليلى منصور',
  'Daniel Brooks',
  'نورة القحطاني',
  'Yousef Saleh',
  'Elena Duarte',
  'فهد العتيبي',
  'Priya Nair',
  'Hana Mansour',
  'خالد الشهري',
  'Tom Becker',
  'ريم الزهراني',
  'Lucas Silva',
  'Aisha Rahman',
  'عبدالله الحربي',
  'Mona Farouk',
  'James Carter',
  'منى إبراهيم',
  'Ravi Kumar',
  'Sofia Rossi',
  'ماجد الدوسري',
  'Nadia Saleh',
  'Chen Wei',
  'جود السبيعي',
  'Owen Price',
  'Leila Haddad',
  'سلمان الغامدي',
  'Diego Silva',
  'Ines Moreau',
  'هيفاء العمري',
  'Ahmed Fathy',
  'Maya Chen',
  'تركي القرني',
  'Grace Kim',
  'Samir Nasser',
  'لمى الشمري',
  'Victor Hugo Lima',
  'Dana Yousef',
]
const staff = ['Rami Aziz', 'دانة سالم', 'Lina Farouk', 'Marco Testa']
const notes = [
  '',
  '',
  '',
  'Customer will wait in the lounge.',
  'Leave the keys at reception.',
  'يرجى الاتصال عند الجاهزية',
  'Check the rear tyre pressure too.',
  '',
  'سيارة جديدة، انتباه للطلاء',
  'Child seat in the back, keep it in place.',
]
const letters = 'ABDEHJKLMNRSTUVXZ'

const DAY = 86_400_000
/** Bookings per bay and day are spread from 24 days ago to 30 days ahead. */
const PAST_DAYS = 24
const FUTURE_DAYS = 30

/** Minutes from midnight of an instant, in the runtime's time zone. */
function minutesOf(instant: number, timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  return value('hour') * 60 + value('minute')
}
const hoursOn = (day: string) =>
  scheduleSetup.hours.find(
    (entry) => entry.weekday === new Date(`${day}T00:00:00Z`).getUTCDay(),
  )
/** The instant of a minute on a day, for history timestamps. */
const instantOf = (day: string, minutes: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + minutes * 60_000).toISOString()

/** Deterministic bookings around the seed day; ~450 records. */
export function seedBookings(seededAt: number): Booking[] {
  const next = seededRandom(seedFrom('ref-schedule'))
  const today = calendarDay(seededAt)
  const nowMinutes = minutesOf(seededAt)
  const items: Omit<Booking, 'id' | 'reference'>[] = []
  for (let offset = -PAST_DAYS; offset <= FUTURE_DAYS; offset++) {
    const day = addDays(today, offset)
    const hours = hoursOn(day)
    if (!hours) continue
    // Busier toward the weekend and lighter further ahead, like real demand.
    const weekend = [4, 5, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())
    const ahead = offset > 7 ? 0.25 : offset > 2 ? 0.12 : 0
    const busy = (weekend ? 0.74 : 0.6) - ahead
    for (const bay of scheduleSetup.bays) {
      const services = scheduleSetup.services.filter((service) =>
        service.bays.includes(bay.id),
      )
      let at = hours.open + (next() < 0.5 ? 0 : 30)
      while (at < hours.close) {
        const service = pick(next, services)
        if (at + service.minutes > hours.close) break
        if (next() < busy) {
          items.push({
            day,
            start: at,
            minutes: service.minutes,
            bayId: bay.id,
            serviceId: service.id,
            customer: pick(next, customers),
            phone: `05${Math.floor(next() * 10)} ${String(Math.floor(next() * 900) + 100)} ${String(Math.floor(next() * 9000) + 1000)}`,
            plate: `${pick(next, [...letters])}${pick(next, [...letters])}${pick(next, [...letters])} ${Math.floor(next() * 9000) + 1000}`,
            note: pick(next, notes),
            status: 'booked',
            priceMinor: service.priceMinor,
            version: 1,
            history: [],
          })
          at += service.minutes
        }
        at += 30 * (1 + Math.floor(next() * 2))
      }
    }
  }
  items.sort((a, b) =>
    a.day === b.day ? a.start - b.start : a.day < b.day ? -1 : 1,
  )
  const bookings: Booking[] = items.map((item, index) => ({
    ...item,
    id: `bk-${3001 + index}`,
    reference: `BK-${3001 + index}`,
    status: statusFor(item, today, nowMinutes, next),
  }))
  // The arrival board always has cars to receive, even late in the evening: the
  // last of today's finished bookings become no-shows still marked booked (late).
  const todays = bookings.filter((item) => item.day === today)
  for (const item of todays
    .filter((booking) => booking.status !== 'cancelled')
    .slice(-6)
    .reverse()) {
    if (todays.filter((booking) => booking.status === 'booked').length >= 3)
      break
    if (item.status !== 'booked') item.status = 'booked'
  }
  for (const booking of bookings)
    booking.history = historyFor(booking, seededAt, next)
  return bookings
}

/** Past days are done (a few cancelled); today follows the clock. */
function statusFor(
  item: Pick<Booking, 'day' | 'start' | 'minutes'>,
  today: string,
  now: number,
  next: () => number,
): BookingStatus {
  if (item.day > today) return next() < 0.04 ? 'cancelled' : 'booked'
  if (item.day < today) return next() < 0.06 ? 'cancelled' : 'collected'
  const end = item.start + item.minutes
  if (end + 45 <= now) return 'collected'
  if (end <= now) return 'ready'
  if (item.start <= now) return 'in_service'
  if (item.start - 30 <= now) return next() < 0.6 ? 'arrived' : 'booked'
  return 'booked'
}

function historyFor(
  booking: Booking,
  seededAt: number,
  next: () => number,
): HistoryEntry[] {
  const made =
    Date.parse(instantOf(booking.day, booking.start)) -
    (1 + Math.floor(next() * 9)) * DAY
  const entries: HistoryEntry[] = [
    {
      id: `${booking.id}-h1`,
      kind: 'created',
      at: new Date(Math.min(made, seededAt - 3_600_000)).toISOString(),
      actor: pick(next, staff),
    },
  ]
  const steps: [BookingStatus, number][] = [
    ['arrived', -5],
    ['in_service', 0],
    ['ready', booking.minutes],
    ['collected', booking.minutes + 30],
  ]
  if (booking.status === 'cancelled')
    entries.push({
      id: `${booking.id}-h2`,
      kind: 'cancelled',
      at: new Date(made + DAY).toISOString(),
      actor: pick(next, staff),
    })
  const reached = steps.findIndex(([status]) => status === booking.status)
  steps.slice(0, reached + 1).forEach(([status, offset], index) =>
    entries.push({
      id: `${booking.id}-s${index}`,
      kind: status as HistoryEntry['kind'],
      at: instantOf(booking.day, booking.start + offset),
      actor: pick(next, staff),
    }),
  )
  return entries.reverse()
}

const dataSchema = z.object({ bookings: z.array(bookingSchema) })

export const createScheduleDomain: DemoDomainFactory = ({
  storage,
  key,
  clock,
  notify,
}) => {
  const store = persisted({
    storage,
    key: key('ref-schedule', 1),
    seed: () => ({ bookings: seedBookings(clock.seededAt) }),
    schema: dataSchema,
  })
  let data = store.load()
  const save = (ids: string[]) => {
    store.save(data)
    notify({ topic: TOPIC, ids })
  }
  const nowStamp = () => new Date(clock.now()).toISOString()
  const find = (id: string) => data.bookings.find((item) => item.id === id)
  /** The booking a slot collides with, ignoring `except`. */
  const conflict = (
    slot: Pick<Booking, 'day' | 'start' | 'minutes' | 'bayId'>,
    except?: string,
  ) =>
    data.bookings.find(
      (item) =>
        item.id !== except &&
        item.status !== 'cancelled' &&
        item.day === slot.day &&
        item.bayId === slot.bayId &&
        item.start < slot.start + slot.minutes &&
        slot.start < item.start + item.minutes,
    )
  /** The API's own checks; the screen runs the same rules before sending. */
  function invalidSlot(
    slot: Pick<Booking, 'day' | 'start' | 'minutes' | 'bayId' | 'serviceId'>,
    zone: string | undefined,
    except?: string,
  ) {
    const today = calendarDay(clock.now(), zone)
    if (
      slot.day < today ||
      (slot.day === today && slot.start < minutesOf(clock.now(), zone))
    )
      return fail(422, 'past', 'This time has already passed.')
    const hours = hoursOn(slot.day)
    if (
      !hours ||
      slot.start < hours.open ||
      slot.start + slot.minutes > hours.close
    )
      return fail(422, 'closed', 'The center is closed at this time.')
    const service = scheduleSetup.services.find((s) => s.id === slot.serviceId)
    if (!service?.bays.includes(slot.bayId))
      return fail(422, 'bay', 'This bay is not equipped for the service.')
    const taken = conflict(slot, except)
    if (taken)
      return fail(409, 'conflict', `The bay is taken by ${taken.reference}.`)
    return undefined
  }

  return {
    grants: {
      editor: [
        'ref-schedule.read',
        'ref-schedule.book',
        'ref-schedule.operate',
      ],
      viewer: ['ref-schedule.read'],
    },
    reset() {
      data = store.reset()
    },
    async handle(request, url, actor, allowed) {
      const path = url.pathname
      if (!path.startsWith(BASE)) return undefined
      if (!allowed('ref-schedule.read')) return forbidden()
      const method = request.method
      if (path === `${BASE}/setup` && method === 'GET')
        return json(scheduleSetup)
      if (path === `${BASE}/month` && method === 'GET') {
        const month = url.searchParams.get('month') ?? ''
        if (!/^\d{4}-\d{2}$/.test(month))
          return fail(400, 'invalid', 'Pass month=YYYY-MM.')
        const days: {
          day: string
          count: number
          bookedMinutes: number
          capacityMinutes: number
        }[] = []
        for (
          let day = `${month}-01`;
          day.startsWith(month);
          day = addDays(day, 1)
        ) {
          const hours = hoursOn(day)
          const held = data.bookings.filter(
            (item) => item.day === day && item.status !== 'cancelled',
          )
          days.push({
            day,
            count: held.length,
            bookedMinutes: held.reduce((sum, item) => sum + item.minutes, 0),
            capacityMinutes: hours
              ? (hours.close - hours.open) * scheduleSetup.bays.length
              : 0,
          })
        }
        return json({ month, days })
      }
      if (path === `${BASE}/bookings` && method === 'GET') {
        const day = url.searchParams.get('day') ?? ''
        return json({
          items: data.bookings
            .filter((item) => item.day === day)
            .sort((a, b) => a.start - b.start),
        })
      }
      if (path === `${BASE}/bookings` && method === 'POST') {
        if (!allowed('ref-schedule.book')) return forbidden()
        const body = await readBody(request, bookingInput)
        if ('error' in body) return body.error
        const service = scheduleSetup.services.find(
          (item) => item.id === body.data.serviceId,
        )
        if (!service)
          return fail(400, 'invalid', 'Unknown service.', {
            serviceId: 'unknown',
          })
        const slot = { ...body.data, minutes: service.minutes }
        const invalid = invalidSlot(slot, actor.workspace.timeZone)
        if (invalid) return invalid
        const number =
          Math.max(
            3000,
            ...data.bookings.map((item) => Number(item.reference.slice(3))),
          ) + 1
        const booking: Booking = {
          ...slot,
          id: `bk-${number}`,
          reference: `BK-${number}`,
          status: 'booked',
          priceMinor: service.priceMinor,
          version: 1,
          history: [
            {
              id: `bk-${number}-h1`,
              kind: 'created',
              at: nowStamp(),
              actor: actor.user.name,
            },
          ],
        }
        data.bookings.push(booking)
        save([booking.id])
        return json(booking, 201)
      }
      const match = path.match(
        new RegExp(
          `^${BASE}/bookings/([^/]+)(?:/(reschedule|cancel|advance))?$`,
        ),
      )
      if (!match) return undefined
      const booking = find(decodeURIComponent(match[1]!))
      if (!booking) return notFound()
      const command = match[2]
      if (!command && method === 'GET') return json(booking)
      if (method !== 'POST' || !command) return undefined
      const stamp = (kind: HistoryEntry['kind'], from?: HistoryEntry['from']) =>
        booking.history.unshift({
          id: `${booking.id}-h${booking.history.length + 1}`,
          kind,
          at: nowStamp(),
          actor: actor.user.name,
          ...(from ? { from } : {}),
        })
      if (command === 'reschedule') {
        if (!allowed('ref-schedule.book')) return forbidden()
        const body = await readBody(request, rescheduleInput)
        if ('error' in body) return body.error
        if (body.data.version !== booking.version)
          return fail(409, 'stale', 'Someone changed this booking meanwhile.')
        if (booking.status !== 'booked')
          return fail(
            409,
            'locked',
            'Only a booking that has not started can move.',
          )
        const slot = { ...booking, ...body.data }
        const invalid = invalidSlot(slot, actor.workspace.timeZone, booking.id)
        if (invalid) return invalid
        stamp('rescheduled', {
          day: booking.day,
          start: booking.start,
          bayId: booking.bayId,
        })
        Object.assign(booking, {
          day: body.data.day,
          start: body.data.start,
          bayId: body.data.bayId,
          version: booking.version + 1,
        })
        save([booking.id])
        return json(booking)
      }
      const body = await readBody(request, versionInput)
      if ('error' in body) return body.error
      if (body.data.version !== booking.version)
        return fail(409, 'stale', 'Someone changed this booking meanwhile.')
      if (command === 'cancel') {
        if (!allowed('ref-schedule.book')) return forbidden()
        if (booking.status !== 'booked')
          return fail(
            409,
            'locked',
            'Only a booking that has not started can be cancelled.',
          )
        booking.status = 'cancelled'
        stamp('cancelled')
      } else {
        if (!allowed('ref-schedule.operate')) return forbidden()
        const flow: Partial<Record<BookingStatus, BookingStatus>> = {
          booked: 'arrived',
          arrived: 'in_service',
          in_service: 'ready',
          ready: 'collected',
        }
        const to = flow[booking.status]
        if (
          !to ||
          booking.day !== calendarDay(clock.now(), actor.workspace.timeZone)
        )
          return fail(409, 'locked', 'Only today’s cars move on the board.')
        booking.status = to
        stamp(to as HistoryEntry['kind'])
      }
      booking.version++
      save([booking.id])
      return json(booking)
    },
  }
}
