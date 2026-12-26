import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keyProblems } from './check-query-keys.mjs'

const file = 'src/modules/requests/queries.ts'

test('a key helper that starts with another word is reported', () => {
  const problems = keyProblems(
    'requests',
    file,
    "export const requestKeys = { all: (scope: string) => ['request-lists', scope] as const }",
  )
  assert.equal(problems.length, 1)
  assert.match(problems[0], /must start with "requests"/)
})

test('queries built from helpers or with the module id pass', () => {
  const text = `
    export const requestKeys = {
      all: (scope: string) => ['requests', scope] as const,
      list: (scope: string) => ['requests', scope, 'list'] as const,
    }
    export const listOptions = (scope: string) =>
      queryOptions({ queryKey: requestKeys.list(scope), queryFn: () => null })
  `
  assert.deepEqual(keyProblems('requests', file, text), [])
})

test('invalidations of shared keys are not query definitions', () => {
  const text = "client.invalidateQueries({ queryKey: ['configuration'] })"
  assert.deepEqual(keyProblems('requests', file, text), [])
})

test('a query defined with a key that is not a helper or an array is reported', () => {
  const text =
    'const o = queryOptions({ queryKey: someKey, queryFn: () => null })'
  assert.equal(keyProblems('requests', file, text).length, 1)
})

test('a key array member of a *Keys object is checked even though it is not called', () => {
  const text = `
    export const dayKeys = {
      all: ['day'] as const,
      today: ['day', 'today'] as const,
      sales: ['sales-today'] as const,
    }
  `
  const problems = keyProblems('day', file, text)
  assert.equal(problems.length, 1)
  assert.match(problems[0], /"sales-today"/)
})

test('a queryKey that names a *Keys member without calling it passes', () => {
  const text = `
    export const dayKeys = { today: ['day', 'today'] as const }
    export const todayOptions = () =>
      queryOptions({ queryKey: dayKeys.today, queryFn: () => null })
  `
  assert.deepEqual(keyProblems('day', file, text), [])
})

test('a key outside its module passes only with a reason on the line above', () => {
  const withReason = `
    export const salesKeys = {
      // query-key: outside the module, the screen owns the drafts.
      drafts: ['sales-drafts'] as const,
    }
  `
  const withoutReason = withReason.replace(', the screen owns the drafts.', '')
  assert.deepEqual(keyProblems('sales', file, withReason), [])
  assert.equal(keyProblems('sales', file, withoutReason).length, 1)
})
