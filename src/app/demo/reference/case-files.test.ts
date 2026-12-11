// @vitest-environment node
import { expect, test } from 'vitest'
import type { Session } from '@/shared/auth/model'
import type { RealtimeEvent } from '@/shared/realtime/events'
import { createClock } from '../kit/clock'
import { demoKey, memoryStore } from '../kit/storage'
import { createCaseFiles } from './case-files'

// The response fields these tests read; the handler validates against the schema.
interface FileBody {
  reference: string
  status: string
  version: number
  nextFollowUp: string | null
  equipment: { id: string; kind: string }[]
  visits: { reference: string; coveredMinor: number; chargedMinor: number }[]
}
interface ListBody {
  total: number
  items: unknown[]
}

const pinned = Date.parse('2026-06-15T09:00:00Z')
const actor = { user: { id: 'u-1', name: 'Mona Saleh' } } as Session

function domain(allowed: (action: string) => boolean = () => true) {
  const events: RealtimeEvent[] = []
  const store = createCaseFiles({
    storage: memoryStore(),
    key: (name, version) => demoKey('test', name, version),
    clock: createClock({ pinned }),
    notify: (event) => events.push(event),
  })
  const call = async (path: string, init?: RequestInit) => {
    const url = new URL(path, 'https://demo.local')
    const response = await store.handle(
      new Request(url, init),
      url,
      actor,
      allowed,
    )
    return response!
  }
  return { store, events, call }
}

test('seeds 200+ files deterministically and leaves other paths alone', async () => {
  const first = domain()
  const second = domain()
  const list = (await (
    await first.call('/ref/case-files?size=50')
  ).json()) as ListBody
  expect(list.total).toBeGreaterThanOrEqual(200)
  expect(list.items).toHaveLength(50)
  expect(await (await second.call('/ref/case-files?size=50')).json()).toEqual(
    list,
  )
  const story = (await (
    await first.call('/ref/case-files/cf-1')
  ).json()) as FileBody
  expect(story.reference).toBe('CF-1001')
  expect(story.status).toBe('active')
  const url = new URL('https://demo.local/uploads')
  expect(
    await first.store.handle(new Request(url), url, actor, () => true),
  ).toBeUndefined()
})

test('recording a visit updates status, follow-up, charges and notifies', async () => {
  const { call, events } = domain()
  const file = (await (await call('/ref/case-files/cf-1')).json()) as FileBody
  const unit = file.equipment.find((item) => item.kind === 'air-conditioner')!
  const response = await call('/ref/case-files/cf-1/visits', {
    method: 'POST',
    body: JSON.stringify({
      reason: 'repair',
      equipmentId: unit.id,
      technician: 'Karim Saleh',
      findings: ['not-cooling'],
      findingsNote: '',
      work: 'Replaced the run capacitor.',
      parts: [{ partId: 'capacitor', quantity: 1 }],
      laborMinor: 25_000,
      outcome: 'follow-up',
      followUpOn: '2026-06-29',
      version: file.version,
    }),
  })
  expect(response.status).toBe(200)
  const saved = (await response.json()) as FileBody
  expect(saved.status).toBe('follow-up')
  expect(saved.nextFollowUp).toBe('2026-06-29')
  expect(saved.version).toBe(file.version + 1)
  const visit = saved.visits[0]!
  expect(visit.reference).toMatch(/^VS-\d+$/)
  // Under warranty: the part is free; the Plus plan pays half of the labor.
  expect(visit.coveredMinor).toBe(9_500 + 12_500)
  expect(visit.chargedMinor).toBe(12_500)
  expect(events).toEqual([{ topic: 'ref-case-file', ids: ['cf-1'] }])
})

test('rejects a stale version and a viewer write', async () => {
  const { call } = domain()
  const stale = await call('/ref/case-files/cf-1/notes', {
    method: 'POST',
    body: JSON.stringify({ text: 'ok' }),
  })
  expect(stale.status).toBe(200)
  const conflict = await call('/ref/case-files/cf-1/visits', {
    method: 'POST',
    body: JSON.stringify({
      reason: 'maintenance',
      equipmentId: 'eq-1-1',
      technician: 'Karim Saleh',
      findings: [],
      findingsNote: '',
      work: 'Cleaned the unit.',
      parts: [],
      laborMinor: 0,
      outcome: 'resolved',
      followUpOn: null,
      version: 1,
    }),
  })
  expect(conflict.status).toBe(409)
  const viewer = domain((action) => action === 'ref-case-file.read')
  const denied = await viewer.call('/ref/case-files/cf-1/notes', {
    method: 'POST',
    body: JSON.stringify({ text: 'Not allowed' }),
  })
  expect(denied.status).toBe(403)
})
