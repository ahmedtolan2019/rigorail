// @vitest-environment node
import { expect, test, vi } from 'vitest'
import { z } from 'zod'
import { ApiClient } from '@/shared/api/client'
import { requestPermissions, requestSchema } from '@/modules/requests/public'
import {
  reportPermissions,
  requestReportSchema,
} from '@/modules/reports/public'
import { createDemoTransport } from './transport'
import { createClock } from './kit/clock'
import type { DemoDomainFactory } from './kit/domain'
import { fail, json } from './kit/http'
import { memoryStore, persisted } from './kit/storage'

const list = z.object({
  items: z.array(requestSchema),
  total: z.number(),
  facets: z.object({
    status: z.record(z.string(), z.number()),
    category: z.record(z.string(), z.number()),
    owner: z.array(z.object({ id: z.string(), count: z.number() })),
  }),
})
const bulk = z.object({
  succeeded: z.array(z.string()),
  failed: z.array(z.object({ id: z.string(), code: z.string() })),
})
const setup = () => {
  const demo = createDemoTransport([
    ...requestPermissions,
    ...reportPermissions,
  ])
  return { demo, api: new ApiClient('https://demo.local', demo.transport) }
}

test('reference transport enforces workspace, ownership, quotas and optimistic concurrency', async () => {
  const { demo, api } = setup()
  const values = {
    title: 'New equipment',
    category: 'equipment',
    description: '',
    amount: '12.50',
  }
  const item = await api.request('/requests', requestSchema, {
    method: 'POST',
    body: JSON.stringify(values),
  })
  expect(item.amountMinor).toBe(1250)
  const updated = await api.request(`/requests/${item.id}`, requestSchema, {
    method: 'PATCH',
    body: JSON.stringify({ ...values, version: item.version }),
  })
  expect(updated.version).toBe(2)
  await expect(
    api.request(`/requests/${item.id}`, requestSchema, {
      method: 'PATCH',
      body: JSON.stringify({ ...values, version: 1 }),
    }),
  ).rejects.toMatchObject({ status: 409 })
  demo.setWorkspace('south')
  await expect(
    api.request(`/requests/${item.id}`, requestSchema),
  ).rejects.toMatchObject({ status: 404 })
  demo.setPersona('editor')
  const { items } = await api.request('/requests?status=draft&size=50', list)
  const foreign = items.find((item) => item.ownerId !== 'sam')!
  await expect(
    api.request(`/requests/${foreign.id}`, requestSchema, {
      method: 'PATCH',
      body: JSON.stringify({ ...values, version: foreign.version }),
    }),
  ).rejects.toMatchObject({ status: 403 })
  demo.setPlan('starter')
  await expect(
    api.request('/requests', requestSchema, {
      method: 'POST',
      body: JSON.stringify(values),
    }),
  ).rejects.toMatchObject({ code: 'quota' })
  demo.setRequestsEnabled(false)
  await expect(api.request('/requests', z.unknown())).rejects.toMatchObject({
    status: 403,
  })
})

test('list supports multi-value filters, sorting, page size and exclusive facets', async () => {
  const { api } = setup()
  const all = await api.request('/requests?size=50', list)
  expect(all.items).toHaveLength(50)
  const filtered = await api.request(
    '/requests?status=draft&status=pending&category=software&sort=amount&dir=asc&size=50',
    list,
  )
  expect(filtered.items.every((item) => item.category === 'software')).toBe(
    true,
  )
  expect(filtered.items.every((item) => item.status !== 'approved')).toBe(true)
  const amounts = filtered.items.map((item) => item.amountMinor)
  expect(amounts).toEqual([...amounts].sort((a, b) => a - b))
  // A facet ignores its own filter so other options stay visible with counts.
  expect(filtered.facets.status.approved).toBeGreaterThan(0)
  expect(filtered.facets.category.software).toBe(filtered.total)
})

test('bulk commands accept ids or a filter and report per-record failures', async () => {
  const { demo, api } = setup()
  const pending = await api.request('/requests?status=pending&size=50', list)
  const draft = await api.request('/requests?status=draft&size=10', list)
  const byIds = await api.request('/requests/bulk', bulk, {
    method: 'POST',
    body: JSON.stringify({
      action: 'approve',
      target: {
        mode: 'ids',
        ids: [pending.items[0]!.id, draft.items[0]!.id, 'missing'],
      },
    }),
  })
  expect(byIds.succeeded).toEqual([pending.items[0]!.id])
  expect(byIds.failed.map((item) => item.code).sort()).toEqual([
    'conflict',
    'not_found',
  ])
  const excluded = pending.items[1]!.id
  const byFilter = await api.request('/requests/bulk', bulk, {
    method: 'POST',
    body: JSON.stringify({
      action: 'approve',
      target: {
        mode: 'all',
        excluded: [excluded],
        filter: { q: '', status: ['pending'], category: [], owner: [] },
      },
    }),
  })
  expect(byFilter.succeeded).toHaveLength(pending.total - 2)
  expect(byFilter.succeeded).not.toContain(excluded)
  demo.setPersona('viewer')
  const denied = await api.request('/requests/bulk', bulk, {
    method: 'POST',
    body: JSON.stringify({
      action: 'approve',
      target: { mode: 'ids', ids: [excluded] },
    }),
  })
  expect(denied.failed).toEqual([{ id: excluded, code: 'forbidden' }])
})

test('reports aggregate a date window, filters and an aligned comparison', async () => {
  const { api } = setup()
  const iso = (days: number) =>
    new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
  for (const [days, bucket] of [
    [30, 'day'],
    [90, 'week'],
    [365, 'month'],
  ] as const) {
    const report = await api.request(
      `/reports/requests?from=${iso(days - 1)}&to=${iso(0)}`,
      requestReportSchema,
    )
    expect(report.bucket).toBe(bucket)
    expect(report.series.reduce((sum, item) => sum + item.created, 0)).toBe(
      report.totals.count,
    )
    expect(
      Object.values(report.byStatus).reduce((sum, value) => sum + value, 0),
    ).toBe(report.totals.count)
    expect(report.previous).not.toBeNull()
    expect(report.series.every((item) => item.previousCreated !== null)).toBe(
      true,
    )
  }
  const filtered = await api.request(
    `/reports/requests?from=${iso(364)}&to=${iso(0)}&category=software&compare=false`,
    requestReportSchema,
  )
  expect(filtered.previous).toBeNull()
  expect(
    filtered.breakdown.category
      .filter((row) => row.key !== 'software')
      .every((row) => row.count === 0),
  ).toBe(true)
  await expect(
    api.request('/reports/requests?from=2026-02-01&to=2026-01-01', z.unknown()),
  ).rejects.toMatchObject({ status: 422 })
})

test('exports return every matching record with business references', async () => {
  const { api } = setup()
  const exported = await api.request(
    '/requests/export?category=equipment&sort=amount&dir=desc',
    z.object({
      items: z.array(requestSchema),
      total: z.number(),
      truncated: z.boolean(),
    }),
  )
  expect(exported.items).toHaveLength(exported.total)
  expect(exported.truncated).toBe(false)
  expect(exported.items.every((item) => /^REQ-\d+$/.test(item.reference))).toBe(
    true,
  )
})

test('owner facets stay small and owner search scales to large rosters', async () => {
  const { api } = setup()
  const owners = z.object({
    items: z.array(
      z.object({ id: z.string(), name: z.string(), count: z.number() }),
    ),
  })
  const page = await api.request(
    '/requests?owner=p40',
    list.extend({
      facets: list.shape.facets.extend({ ownerTotal: z.number() }),
    }),
  )
  expect(page.facets.ownerTotal).toBeGreaterThan(8)
  // Top owners by count, plus any selected owner outside the top.
  expect(page.facets.owner.length).toBeLessThanOrEqual(9)
  expect(page.facets.owner.some((owner) => owner.id === 'p40')).toBe(true)
  const found = await api.request('/requests/owners?name=karim', owners)
  expect(found.items.length).toBeGreaterThan(0)
  expect(found.items.every((item) => /karim/i.test(item.name))).toBe(true)
  const counts = found.items.map((item) => item.count)
  expect(counts).toEqual([...counts].sort((a, b) => b - a))
})

test('reset restores the seeded records and saved views', async () => {
  const { demo, api } = setup()
  const total = async () => (await api.request('/requests?size=10', list)).total
  const before = await total()
  const item = await api.request('/requests', requestSchema, {
    method: 'POST',
    body: JSON.stringify({
      title: 'Temporary',
      category: 'training',
      description: '',
      amount: '10',
    }),
  })
  const reference = await api.request('/requests?size=10', list)
  const seeded = reference.items.find(
    (record) => record.status === 'draft' && record.id !== item.id,
  )!
  await api.request(`/requests/${seeded.id}`, requestSchema, {
    method: 'PATCH',
    body: JSON.stringify({
      title: 'Changed',
      category: seeded.category,
      description: '',
      amount: '1',
      version: seeded.version,
    }),
  })
  expect(await total()).toBe(before + 1)
  demo.reset()
  expect(await total()).toBe(before)
  await expect(
    api.request(`/requests/${item.id}`, requestSchema),
  ).rejects.toMatchObject({ status: 404 })
  expect(
    (await api.request(`/requests/${seeded.id}`, requestSchema)).title,
  ).not.toBe('Changed')
})

test('the simulated teammate approves only while simulation is on', async () => {
  vi.useFakeTimers()
  try {
    const { demo } = setup()
    const events: unknown[] = []
    const stop = demo.events((event) => events.push(event))
    demo.setSimulation(false)
    expect(demo.simulation).toBe(false)
    await vi.advanceTimersByTimeAsync(46_000)
    expect(events).toEqual([])
    demo.setSimulation(true)
    await vi.advanceTimersByTimeAsync(46_000)
    expect(events).toEqual([{ topic: 'requests', ids: [expect.any(String)] }])
    stop()
  } finally {
    vi.useRealTimers()
  }
})

test('the list handler answers within 100 ms at 5,000 records', async () => {
  const demo = createDemoTransport(
    [...requestPermissions, ...reportPermissions],
    // Handler time only: no simulated network latency.
    { sizes: { north: 5000, south: 0 }, latencyMs: 0 },
  )
  const api = new ApiClient('https://demo.local', demo.transport)
  const queries = [
    '/requests?page=1&size=50',
    '/requests?status=pending&category=equipment&sort=amount&dir=desc&size=50',
    '/requests?q=equipment&sort=title&dir=asc&page=3&size=20',
  ]
  // Warm up once (JIT), then take the slowest of several rounds.
  for (const path of queries) await api.request(path, list)
  let slowest = 0
  for (let round = 0; round < 3; round++)
    for (const path of queries) {
      const started = performance.now()
      const page = await api.request(path, list)
      slowest = Math.max(slowest, performance.now() - started)
      expect(page.total).toBeGreaterThan(0)
    }
  expect(slowest).toBeLessThanOrEqual(100)
})

test('registered demo domains answer first, persist through the given storage and reset with the demo', async () => {
  const local = memoryStore()
  const counter = z.object({ count: z.number(), actor: z.string() })
  const orders: DemoDomainFactory = ({ storage, key, clock, notify }) => {
    const store = persisted({
      storage,
      key: key('orders', 1),
      seed: () => ({ count: 0, at: clock.seededAt }),
    })
    let data = store.load()
    return {
      handle(request, url, actor, allowed) {
        if (url.pathname !== '/orders') return undefined
        if (!allowed('requests.create')) return fail(403, 'forbidden', 'No.')
        if (request.method === 'POST') {
          data.count++
          store.save(data)
          notify({ topic: 'orders', ids: [] })
        }
        return json({ count: data.count, actor: actor.user.id })
      },
      reset() {
        data = store.reset()
      },
    }
  }
  const options = {
    storage: { local },
    appId: 'shop',
    clock: createClock({ pinned: Date.UTC(2026, 0, 5) }),
    domains: [orders],
    latencyMs: 0,
  }
  const demo = createDemoTransport(requestPermissions, options)
  const api = new ApiClient('https://demo.local', demo.transport)
  const heard: string[] = []
  const stop = demo.events((event) => heard.push(event.topic))
  await api.request('/orders', counter, { method: 'POST' })
  expect(await api.request('/orders', counter)).toEqual({
    count: 1,
    actor: 'sam',
  })
  expect(heard).toEqual(['orders'])
  stop()
  expect(local.getItem('shop:demo:orders:v1')).toContain('"count":1')
  // A reload reads the saved data; unknown paths still reach the reference handlers.
  const reloaded = createDemoTransport(requestPermissions, options)
  const again = new ApiClient('https://demo.local', reloaded.transport)
  expect((await again.request('/orders', counter)).count).toBe(1)
  await expect(again.request('/nothing', z.unknown())).rejects.toMatchObject({
    status: 404,
  })
  reloaded.setPersona('viewer')
  await expect(again.request('/orders', counter)).rejects.toMatchObject({
    status: 403,
  })
  reloaded.reset()
  reloaded.setPersona('manager')
  expect((await again.request('/orders', counter)).count).toBe(0)
  expect(reloaded.personas.map((item) => item.id)).toEqual([
    'manager',
    'editor',
    'viewer',
  ])
})
