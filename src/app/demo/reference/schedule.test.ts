// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Session } from '@/shared/auth/model'
import { addDays, calendarDay } from '@/shared/lib/day'
import { createClock } from '../kit/clock'
import { memoryStore } from '../kit/storage'
import { createScheduleDomain, seedBookings } from './schedule'

const pinned = Date.parse('2026-12-10T09:00:00Z')
const actor: Session = {
  user: { id: 'u1', name: 'Nadia Saleh' },
  workspace: { id: 'w1', name: 'Demo' },
  revision: '1',
  grants: [],
}
function setup(allowed: (action: string) => boolean = () => true) {
  const events: unknown[] = []
  const domain = createScheduleDomain({
    storage: memoryStore(),
    key: (name, version) => `test:demo:${name}:v${version}`,
    clock: createClock({ pinned }),
    notify: (event) => events.push(event),
  })
  const call = async (path: string, body?: unknown) => {
    const url = new URL(`http://demo${path}`)
    const request = new Request(url, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      headers: { 'content-type': 'application/json' },
    })
    const response = await domain.handle(request, url, actor, allowed)
    return { status: response?.status, body: await response?.json() }
  }
  return { call, events }
}

describe('schedule demo backend', () => {
  it('seeds 200+ deterministic bookings without double bookings', () => {
    const first = seedBookings(pinned)
    expect(first.length).toBeGreaterThan(200)
    expect(seedBookings(pinned)).toEqual(first)
    for (const a of first)
      for (const b of first)
        if (
          a !== b &&
          a.status !== 'cancelled' &&
          b.status !== 'cancelled' &&
          a.day === b.day &&
          a.bayId === b.bayId
        )
          expect(
            a.start + a.minutes <= b.start || b.start + b.minutes <= a.start,
          ).toBe(true)
  })

  it('books a free slot and rejects a conflicting one', async () => {
    const { call, events } = setup()
    // 12 December 2026 is a Saturday: open 08:00-20:00.
    const day = addDays(calendarDay(pinned), 2)
    const list = await call(`/ref/schedule/bookings?day=${day}`)
    const taken = (
      list.body as { items: { start: number; bayId: string; status: string }[] }
    ).items.find((item) => item.status !== 'cancelled')!
    const input = {
      day,
      start: taken.start,
      bayId: taken.bayId,
      serviceId:
        taken.bayId === 'lane'
          ? 'oil'
          : taken.bayId === 'studio'
            ? 'interior'
            : 'express',
      customer: 'Karim Adel',
      phone: '',
      plate: 'KAR 2024',
      note: '',
    }
    const conflict = await call('/ref/schedule/bookings', input)
    expect(conflict.status).toBe(409)

    const month = await call(`/ref/schedule/month?month=${day.slice(0, 7)}`)
    expect(month.status).toBe(200)
    type Item = {
      start: number
      minutes: number
      bayId: string
      status: string
    }
    const held = (list.body as { items: Item[] }).items.filter(
      (item) => item.bayId === 'wash-1' && item.status !== 'cancelled',
    )
    const free = Array.from(
      { length: 24 },
      (_, index) => 480 + index * 30,
    ).find(
      (start) =>
        !held.some(
          (item) =>
            item.start < start + 30 && start < item.start + item.minutes,
        ),
    )!
    const created = await call('/ref/schedule/bookings', {
      ...input,
      start: free,
      bayId: 'wash-1',
      serviceId: 'express',
    })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({
      status: 'booked',
      reference: expect.stringMatching(/^BK-\d+$/),
    })
    expect(events).toContainEqual(
      expect.objectContaining({ topic: 'ref-schedule' }),
    )
  })

  it('refuses writes without the permission and stale versions', async () => {
    const viewer = setup((action) => action === 'ref-schedule.read')
    const day = calendarDay(pinned)
    const list = await viewer.call(`/ref/schedule/bookings?day=${day}`)
    const booking = (list.body as { items: { id: string; version: number }[] })
      .items[0]!
    const denied = await viewer.call(
      `/ref/schedule/bookings/${booking.id}/advance`,
      { version: booking.version },
    )
    expect(denied.status).toBe(403)
    const editor = setup()
    const stale = await editor.call(
      `/ref/schedule/bookings/${booking.id}/advance`,
      { version: booking.version + 5 },
    )
    expect(stale.status).toBe(409)
  })
})
