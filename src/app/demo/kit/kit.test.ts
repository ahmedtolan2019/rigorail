// @vitest-environment node
import { expect, test } from 'vitest'
import { z } from 'zod'
import { createClock } from './clock'
import { delay, fail, readBody } from './http'
import { pick, seedFrom, seededRandom } from './random'
import { demoKey, memoryStore, persisted } from './storage'

test('persisted data survives a reload, is versioned per app and resets to the seed', () => {
  const storage = memoryStore()
  const key = demoKey('clinic', 'visits', 2)
  expect(key).toBe('clinic:demo:visits:v2')
  const seed = () => ({ count: 1 })
  const store = persisted({ storage, key, seed })
  const data = store.load()
  data.count = 5
  store.save(data)
  expect(persisted({ storage, key, seed }).load()).toEqual({ count: 5 })
  expect(store.reset()).toEqual({ count: 1 })
  expect(store.load()).toEqual({ count: 1 })
})

test('saved data that no longer matches the schema, or broken storage, falls back to the seed', () => {
  const storage = memoryStore()
  const key = demoKey('app', 'orders', 1)
  storage.setItem(key, JSON.stringify({ count: 'many' }))
  const schema = z.object({ count: z.number() })
  expect(
    persisted({ storage, key, seed: () => ({ count: 0 }), schema }).load(),
  ).toEqual({ count: 0 })
  storage.setItem(key, '{not json')
  expect(
    persisted({ storage, key, seed: () => ({ count: 0 }) }).load(),
  ).toEqual({ count: 0 })
  const blocked = {
    getItem: () => {
      throw new Error('blocked')
    },
    setItem: () => {
      throw new Error('blocked')
    },
    removeItem: () => {
      throw new Error('blocked')
    },
  }
  const store = persisted({ storage: blocked, key, seed: () => ({ count: 0 }) })
  expect(store.load()).toEqual({ count: 0 })
  expect(() => store.save({ count: 1 })).not.toThrow()
  expect(store.reset()).toEqual({ count: 0 })
})

test('seeded random numbers repeat for the same seed', () => {
  const a = seededRandom(seedFrom('north'))
  const b = seededRandom(seedFrom('north'))
  const values = Array.from({ length: 5 }, a)
  expect(Array.from({ length: 5 }, b)).toEqual(values)
  expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
  expect(seedFrom('north')).not.toBe(seedFrom('south'))
  expect(['x', 'y', 'z']).toContain(pick(a, ['x', 'y', 'z']))
})

test('a pinned clock gives the same seed anchor and write time on every run', () => {
  const clock = createClock({ pinned: Date.UTC(2026, 0, 5, 9) })
  expect(clock.seededAt).toBe(Date.UTC(2026, 0, 5, 9))
  expect(clock.now()).toBe(clock.seededAt)
  const live = createClock()
  expect(live.seededAt % 3_600_000).toBe(0)
  expect(live.now()).toBeGreaterThanOrEqual(live.seededAt)
})

test('responses follow the API error contract and bodies are validated', async () => {
  const error = fail(409, 'conflict', 'Changed by someone else.')
  expect(error.status).toBe(409)
  expect(await error.json()).toEqual({
    code: 'conflict',
    message: 'Changed by someone else.',
  })
  const schema = z.object({ title: z.string().min(1) })
  const request = (body: string) =>
    new Request('http://demo.local/orders', { method: 'POST', body })
  expect(await readBody(request('{"title":"Desk"}'), schema)).toEqual({
    data: { title: 'Desk' },
  })
  const invalid = await readBody(request('{"title":""}'), schema)
  expect('error' in invalid && (await invalid.error.json())).toMatchObject({
    code: 'invalid',
    fields: { title: expect.any(String) },
  })
  const broken = await readBody(request('nope'), schema)
  expect('error' in broken && broken.error.status).toBe(400)
})

test('latency stops when the request is cancelled', async () => {
  const controller = new AbortController()
  const waiting = delay(10_000, controller.signal)
  controller.abort(new Error('cancelled'))
  await expect(waiting).rejects.toThrow('cancelled')
  await expect(delay(1, new AbortController().signal)).resolves.toBeUndefined()
})
