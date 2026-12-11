import { describe, expect, it } from 'vitest'
import {
  advance,
  canChange,
  conflictWith,
  freeGaps,
  hoursOn,
  isLate,
  load,
  monthGrid,
  nextStatus,
  nowIn,
  overlaps,
  shiftMonth,
  slotBlock,
  slotsOn,
  suggestions,
} from './rules'
import type { Booking, Setup } from './schema'

const setup: Setup = {
  bays: [
    { id: 'wash', name: { en: 'Wash', ar: 'غسيل' } },
    { id: 'lane', name: { en: 'Lane', ar: 'مسار' } },
  ],
  services: [
    {
      id: 'quick',
      name: { en: 'Quick', ar: 'سريع' },
      minutes: 30,
      priceMinor: 1,
      bays: ['wash'],
    },
    {
      id: 'long',
      name: { en: 'Long', ar: 'طويل' },
      minutes: 120,
      priceMinor: 1,
      bays: ['wash'],
    },
    {
      id: 'oil',
      name: { en: 'Oil', ar: 'زيت' },
      minutes: 60,
      priceMinor: 1,
      bays: ['lane'],
    },
  ],
  // 2026-12-12 is a Saturday (6); Friday (5) is closed here.
  hours: [{ weekday: 6, open: 480, close: 720 }],
  slotMinutes: 30,
  weekStart: 6,
  graceMinutes: 15,
}
const day = '2026-12-12'
const booking = (over: Partial<Booking>): Booking => ({
  id: 'b1',
  reference: 'BK-1',
  day,
  start: 540,
  minutes: 60,
  bayId: 'wash',
  serviceId: 'quick',
  customer: 'Karim Adel',
  phone: '',
  plate: 'ABC 1234',
  note: '',
  status: 'booked',
  priceMinor: 0,
  version: 1,
  history: [],
  ...over,
})
const before = { day: '2026-12-11', minutes: 600 }

describe('opening hours and slots', () => {
  it('generates half-hour starts inside the hours', () => {
    expect(slotsOn(day, setup)).toEqual([
      480, 510, 540, 570, 600, 630, 660, 690,
    ])
  })
  it('returns no slots on a closed day', () => {
    expect(hoursOn('2026-12-11', setup)).toBeUndefined()
    expect(slotsOn('2026-12-11', setup)).toEqual([])
  })
})

describe('conflicts', () => {
  const taken = booking({})
  it('overlaps only on the same bay and shared minutes', () => {
    expect(
      overlaps(taken, { day, start: 570, minutes: 30, bayId: 'wash' }),
    ).toBe(true)
    expect(
      overlaps(taken, { day, start: 600, minutes: 30, bayId: 'wash' }),
    ).toBe(false)
    expect(
      overlaps(taken, { day, start: 540, minutes: 30, bayId: 'lane' }),
    ).toBe(false)
  })
  it('ignores cancelled bookings and the one being moved', () => {
    const slot = { day, start: 540, minutes: 30, bayId: 'wash' }
    expect(conflictWith(slot, [taken])).toBe(taken)
    expect(conflictWith(slot, [taken], 'b1')).toBeUndefined()
    expect(
      conflictWith(slot, [{ ...taken, status: 'cancelled' }]),
    ).toBeUndefined()
  })
  it('explains why a slot cannot be booked', () => {
    const context = { setup, bookings: [taken], now: before }
    const slot = { day, bayId: 'wash', serviceId: 'quick', minutes: 30 }
    expect(slotBlock({ ...slot, start: 480 }, context)).toBeUndefined()
    expect(slotBlock({ ...slot, start: 540 }, context)).toBe('conflict')
    expect(slotBlock({ ...slot, start: 450 }, context)).toBe('closed')
    expect(slotBlock({ ...slot, start: 660, minutes: 120 }, context)).toBe(
      'overrun',
    )
    expect(slotBlock({ ...slot, start: 480, bayId: 'lane' }, context)).toBe(
      'bay',
    )
    expect(
      slotBlock(
        { ...slot, start: 480 },
        { ...context, now: { day, minutes: 500 } },
      ),
    ).toBe('past')
  })
})

describe('free time', () => {
  it('lists gaps of a bay between bookings', () => {
    expect(
      freeGaps(day, 'wash', { setup, bookings: [booking({})], now: before }),
    ).toEqual([
      { start: 480, end: 540 },
      { start: 600, end: 720 },
    ])
  })
  it('starts today’s first gap at the next grid line', () => {
    expect(
      freeGaps(day, 'lane', {
        setup,
        bookings: [],
        now: { day, minutes: 610 },
      }),
    ).toEqual([{ start: 630, end: 720 }])
  })
  it('suggests the earliest fitting slots, skipping the moved booking', () => {
    const moving = booking({
      id: 'm',
      serviceId: 'long',
      minutes: 120,
      start: 570,
    })
    const found = suggestions(moving, day, {
      setup,
      bookings: [moving, booking({ start: 540, minutes: 30 })],
      now: before,
    })
    // Up to 540 it hits the other booking; 570 is its own slot (ignored); after
    // 600 it would run past closing.
    expect(found.map((slot) => slot.start)).toEqual([570, 600])
  })
})

describe('the board', () => {
  it('moves through the lanes and stops at collected', () => {
    expect(nextStatus('booked')).toBe('arrived')
    expect(nextStatus('ready')).toBe('collected')
    expect(nextStatus('collected')).toBeUndefined()
    expect(nextStatus('cancelled')).toBeUndefined()
  })
  it('moves only today’s cars', () => {
    expect(advance(booking({}), { day, minutes: 500 })?.to).toBe('arrived')
    expect(advance(booking({}), before)).toBeUndefined()
  })
  it('flags a booked car after the grace period', () => {
    const car = booking({ start: 540 })
    expect(isLate(car, { day, minutes: 555 }, 15)).toBe(false)
    expect(isLate(car, { day, minutes: 556 }, 15)).toBe(true)
    expect(
      isLate({ ...car, status: 'arrived' }, { day, minutes: 600 }, 15),
    ).toBe(false)
  })
  it('lets only bookings that have not started change', () => {
    expect(canChange(booking({}), before)).toBe(true)
    expect(canChange(booking({ status: 'arrived' }), before)).toBe(false)
    expect(canChange(booking({}), { day: '2026-12-13', minutes: 0 })).toBe(
      false,
    )
  })
})

describe('calendar', () => {
  it('builds six weeks starting on the week start', () => {
    const grid = monthGrid('2026-12', 6)
    expect(grid).toHaveLength(42)
    // 1 December 2026 is a Tuesday; the Saturday before is 28 November.
    expect(grid[0]).toBe('2026-11-28')
    expect(grid).toContain('2026-12-31')
  })
  it('shifts months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
  it('grades how full a day is', () => {
    expect(load(0, 100)).toBe(0)
    expect(load(10, 100)).toBe(1)
    expect(load(80, 100)).toBe(4)
    expect(load(10, 0)).toBe(0)
  })
  it('reads the business day and minute in a time zone', () => {
    expect(nowIn(Date.UTC(2026, 11, 12, 6, 30), 'Asia/Riyadh')).toEqual({
      day,
      minutes: 570,
    })
  })
})
