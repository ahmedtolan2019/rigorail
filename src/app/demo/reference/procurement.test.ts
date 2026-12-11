// @vitest-environment node
import { describe, expect, test } from 'vitest'
import type { Session } from '@/shared/auth/model'
import {
  listSchema,
  requisitionSchema,
  type Requisition,
} from '@/modules/ref-procurement/schema'
import { createClock } from '../kit/clock'
import type { DemoAllowed } from '../kit/domain'
import { memoryStore } from '../kit/storage'
import { procurementDomain, seedProcurement } from './procurement'

const PINNED = Date.UTC(2026, 0, 15, 9)
const actor: Session = {
  user: { id: 'sam', name: 'Sam Taylor' },
  workspace: { id: 'north', name: 'North' },
  revision: '1',
  grants: [],
}

// Like the grant adapter: record actions are allowed only with the record.
const onRecord = new Set(['edit', 'submit', 'approve', 'order', 'receive'])
const everything: DemoAllowed = (action, resource) =>
  !onRecord.has(action.split('.')[1]!) || Boolean(resource)

function setup(allowed: DemoAllowed = everything) {
  const events: unknown[] = []
  const domain = procurementDomain({
    storage: memoryStore(),
    key: (name, version) => `test:${name}:v${version}`,
    clock: createClock({ pinned: PINNED }),
    notify: (event) => events.push(event),
  })
  const call = async (method: string, path: string, body?: unknown) => {
    const url = new URL(path, 'http://demo.local')
    const response = await domain.handle(
      new Request(url, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      url,
      actor,
      allowed,
    )
    if (!response) throw new Error(`Unhandled ${method} ${path}`)
    return { status: response.status, body: await response.json() }
  }
  return { domain, call, events }
}

describe('procurement demo backend', () => {
  test('seeds 220 requisitions in every state, the same on every run', () => {
    const first = seedProcurement(PINNED)
    expect(first.records).toHaveLength(220)
    expect(seedProcurement(PINNED)).toEqual(first)
    const statuses = new Set(first.records.map((record) => record.status))
    for (const status of [
      'draft',
      'approval',
      'quoting',
      'ordered',
      'partial',
      'received',
      'rejected',
    ])
      expect(statuses).toContain(status)
    for (const record of first.records) {
      requisitionSchema.parse(record)
      for (const line of record.lines)
        expect(line.received).toBeLessThanOrEqual(line.quantity)
      if (record.status === 'partial')
        expect(record.lines.some((line) => line.received < line.quantity)).toBe(
          true,
        )
      if (record.status === 'received')
        expect(
          record.lines.every((line) => line.received === line.quantity),
        ).toBe(true)
    }
  })

  test('lists with counts and per-person queues', async () => {
    const { call } = setup()
    const { status, body } = await call(
      'GET',
      '/ref/procurement/requisitions?status=approval',
    )
    expect(status).toBe(200)
    const list = listSchema.parse(body)
    expect(list.items.every((item) => item.status === 'approval')).toBe(true)
    expect(list.total).toBe(list.statusCounts.approval)
    expect(list.queueCounts.approve).toBe(list.statusCounts.approval)
  })

  test('a requisition goes from draft to a partly received order', async () => {
    const { call, events } = setup()
    const created = await call('POST', '/ref/procurement/requisitions', {
      title: 'Linen for the spring season',
      site: 'harbour-hotel',
      department: 'housekeeping',
      neededBy: '2026-02-01',
      justification: '',
      lines: [
        { code: 'LIN-104', quantity: 40, estimateMinor: 1850 },
        { code: 'KIT-218', quantity: 6, estimateMinor: 32_000 },
      ],
    })
    expect(created.status).toBe(200)
    let record = created.body as Requisition
    expect(record.reference).toMatch(/^PR-\d+$/)
    const step = async (path: string, body: object = {}) => {
      const result = await call(
        'POST',
        `/ref/procurement/requisitions/${record.id}/${path}`,
        { version: record.version, ...body },
      )
      expect(result.status).toBe(200)
      record = result.body as Requisition
    }
    await step('submit')
    // 2,660.00 is above the finance limit: two approvals.
    expect(record.approvals.map((approval) => approval.level)).toEqual([
      'department',
      'finance',
    ])
    await step('approve')
    expect(record.status).toBe('approval')
    await step('approve')
    expect(record.status).toBe('quoting')
    expect(record.quotes).toHaveLength(3)
    const cheapest = [...record.quotes].sort(
      (a, b) =>
        record.lines.reduce((s, l) => s + a.prices[l.id]! * l.quantity, 0) -
        record.lines.reduce((s, l) => s + b.prices[l.id]! * l.quantity, 0),
    )[0]!
    await step('choose', { quoteId: cheapest.id })
    await step('order')
    expect(record.order?.reference).toMatch(/^PO-\d+$/)
    await step('receipts', {
      lines: [{ lineId: record.lines[0]!.id, quantity: 20 }],
    })
    expect(record.status).toBe('partial')
    expect(record.receipts[0]?.reference).toMatch(/^GR-\d+$/)
    expect(events.length).toBeGreaterThan(0)
  })

  test('rejects over-receipts, stale versions, unexplained choices and missing grants', async () => {
    const { call } = setup()
    const list = listSchema.parse(
      (
        await call(
          'GET',
          '/ref/procurement/requisitions?status=ordered&size=10',
        )
      ).body,
    )
    const ordered = list.items[0]!
    const line = ordered.lines[0]!
    const over = await call(
      'POST',
      `/ref/procurement/requisitions/${ordered.id}/receipts`,
      {
        version: ordered.version,
        lines: [{ lineId: line.id, quantity: line.quantity + 1 }],
      },
    )
    expect(over.status).toBe(400)
    const stale = await call(
      'POST',
      `/ref/procurement/requisitions/${ordered.id}/receipts`,
      {
        version: ordered.version - 1,
        lines: [{ lineId: line.id, quantity: 1 }],
      },
    )
    expect(stale.status).toBe(409)

    const quoting = listSchema
      .parse(
        (
          await call(
            'GET',
            '/ref/procurement/requisitions?status=quoting&size=50',
          )
        ).body,
      )
      .items.find((item) => !item.choice)!
    const priciest = [...quoting.quotes].sort((a, b) => b.leadDays - a.leadDays)
    const fastest = priciest[priciest.length - 1]!
    const unexplained = await call(
      'POST',
      `/ref/procurement/requisitions/${quoting.id}/choose`,
      { version: quoting.version, quoteId: fastest.id },
    )
    expect(unexplained.status).toBe(400)

    const viewer = setup((action) => action === 'ref-procurement.read')
    const denied = await viewer.call(
      'POST',
      `/ref/procurement/requisitions/${ordered.id}/receipts`,
      { version: ordered.version, lines: [{ lineId: line.id, quantity: 1 }] },
    )
    expect(denied.status).toBe(403)
  })
})
