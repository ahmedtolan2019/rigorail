// @vitest-environment node
import { expect, test } from 'vitest'
import type { Session } from '@/shared/auth/model'
import { createClock } from '../kit/clock'
import { memoryStore } from '../kit/storage'
import { createCounter, seedCounter } from './counter'

// Tests read the JSON as the screens would; the module schema stays the
// backend's contract (architecture: tests do not import module internals).
type State = ReturnType<typeof seedCounter>
type Item = State['items'][number]
type Sale = State['sales'][number]
const itemListSchema = { parse: (body: unknown) => body as { items: Item[] } }
const saleListSchema = { parse: (body: unknown) => body as { items: Sale[] } }
const saleSchema = { parse: (body: unknown) => body as Sale }

const SEEDED_AT = Date.parse('2026-03-10T15:00:00Z')
const actor = { user: { name: 'Maya Chen' } } as Session
function setup(
  allowedActions = [
    'ref-counter.read',
    'ref-counter.sell',
    'ref-counter.refund',
  ],
) {
  const notified: unknown[] = []
  const domain = createCounter({
    storage: memoryStore(),
    key: (name, version) => `test:${name}:v${version}`,
    clock: createClock({ pinned: SEEDED_AT }),
    notify: (event) => notified.push(event),
  })
  const call = async (path: string, init?: RequestInit) => {
    const url = new URL(path, 'http://demo')
    const response = await domain.handle(
      new Request(url, init),
      url,
      actor,
      (action) => allowedActions.includes(action),
    )
    return response!
  }
  return { domain, call, notified }
}
const post = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'content-type': 'application/json' },
})

test('the seed is large, bilingual and deterministic', () => {
  const first = seedCounter(SEEDED_AT)
  expect(first.items.length).toBeGreaterThanOrEqual(200)
  expect(first.sales.length).toBeGreaterThanOrEqual(200)
  expect(new Set(first.items.map((item) => item.code)).size).toBe(
    first.items.length,
  )
  expect(first.items.every((item) => item.name.en && item.name.ar)).toBe(true)
  expect(seedCounter(SEEDED_AT)).toEqual(first)
  expect(first.sales.some((sale) => sale.returns.length > 0)).toBe(true)
  // The presenter cycle sells these two; they must be on the shelf.
  const kettle = first.items.find(
    (item) => item.name.en === 'Electric kettle, black',
  )
  const tv = first.items.find((item) => item.code === '62010002')
  expect(kettle?.stock).toBeGreaterThanOrEqual(2)
  expect(tv?.name.en).toBe('Smart TV 55 in')
  expect(tv?.stock).toBeGreaterThanOrEqual(1)
})

test('items are found by name in either language or by an exact code first', async () => {
  const { call } = setup()
  const byCode = itemListSchema.parse(
    await (await call('/counter/items?q=62010002')).json(),
  )
  expect(byCode.items[0]?.code).toBe('62010002')
  const arabic = itemListSchema.parse(
    await (
      await call(`/counter/items?q=${encodeURIComponent('غلاية')}`)
    ).json(),
  )
  expect(arabic.items.length).toBeGreaterThan(0)
  const sales = saleListSchema.parse(
    await (await call('/counter/sales?method=split&size=50')).json(),
  )
  expect(sales.items.every((sale) => sale.payments.length === 2)).toBe(true)
})

test('a paid sale is priced by the server, takes stock and can be returned once', async () => {
  const { call, notified } = setup()
  const items = itemListSchema.parse(
    await (await call('/counter/items?q=62010002')).json(),
  )
  const tv = items.items[0]!
  const response = await call(
    '/counter/sales',
    post({
      lines: [{ itemId: tv.id, quantity: 1, discountMinor: 0 }],
      payments: [
        {
          method: 'cash',
          amountMinor: tv.priceMinor,
          tenderedMinor: tv.priceMinor + 1_000,
        },
      ],
    }),
  )
  expect(response.status).toBe(201)
  const sale = saleSchema.parse(await response.json())
  expect(sale.cashierName).toBe('Maya Chen')
  expect(sale.totalMinor).toBe(tv.priceMinor)
  expect(notified).toHaveLength(1)
  const after = itemListSchema.parse(
    await (await call('/counter/items?q=62010002')).json(),
  )
  expect(after.items[0]!.stock).toBe(tv.stock - 1)

  const line = sale.lines[0]!
  const returned = await call(
    `/counter/sales/${sale.id}/returns`,
    post({
      lines: [{ lineId: line.id, quantity: 1 }],
      method: 'cash',
      version: 1,
    }),
  )
  expect(returned.status).toBe(200)
  const updated = saleSchema.parse(await returned.json())
  expect(updated.status).toBe('returned')
  expect(updated.returns[0]!.refundMinor).toBe(tv.priceMinor)

  // A second return of the same unit, or a stale version, is refused.
  const again = await call(
    `/counter/sales/${sale.id}/returns`,
    post({
      lines: [{ lineId: line.id, quantity: 1 }],
      method: 'cash',
      version: 2,
    }),
  )
  expect(again.status).toBe(422)
  const stale = await call(
    `/counter/sales/${sale.id}/returns`,
    post({
      lines: [{ lineId: line.id, quantity: 1 }],
      method: 'cash',
      version: 1,
    }),
  )
  expect(stale.status).toBe(409)
})

test('payments that do not cover the total, and viewers, are refused', async () => {
  const { call } = setup()
  const items = itemListSchema.parse(
    await (await call('/counter/items?q=62010002')).json(),
  )
  const tv = items.items[0]!
  const short = await call(
    '/counter/sales',
    post({
      lines: [{ itemId: tv.id, quantity: 1, discountMinor: 0 }],
      payments: [
        { method: 'cash', amountMinor: tv.priceMinor, tenderedMinor: 100 },
      ],
    }),
  )
  expect(short.status).toBe(422)
  const viewer = setup(['ref-counter.read'])
  const denied = await viewer.call(
    '/counter/sales',
    post({
      lines: [{ itemId: tv.id, quantity: 1, discountMinor: 0 }],
      payments: [{ method: 'card', amountMinor: tv.priceMinor }],
    }),
  )
  expect(denied.status).toBe(403)
})
