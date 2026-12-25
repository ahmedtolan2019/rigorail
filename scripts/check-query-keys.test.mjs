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
