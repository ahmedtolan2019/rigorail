import assert from 'node:assert/strict'
import { test } from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { namedPaths } from './check-docs.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const file = path.join(root, 'docs', 'x.md')

test('reads backticked paths, with and without a line number', () => {
  assert.deepEqual(
    namedPaths(
      file,
      'See `src/app/demo/transport.ts:120` and `docs/presenter.md`.',
    ),
    ['src/app/demo/transport.ts', 'docs/presenter.md'],
  )
})

test('reads relative link targets and plain-text paths, not URLs or patterns', () => {
  const text =
    'Read [the rules](../src/modules/requests/rules.ts) and src/shared/ui/. ' +
    'See https://example.com/src/x and `src/modules/*/permissions.ts` and `src/<block>/`.'
  assert.deepEqual(namedPaths(file, text), [
    'src/modules/requests/rules.ts',
    'src/shared/ui/',
  ])
})

test('a code span that wraps onto the next line still names its path, without a stray backtick', () => {
  const text =
    'Tests: `npx vitest run src/app/demo/shop/warehouses.test.ts\nsrc/app/demo/shop/movements.test.ts`.'
  const named = namedPaths(file, text)
  assert.ok(named.includes('src/app/demo/shop/movements.test.ts'))
  assert.ok(named.every((item) => !item.includes('`')))
})

test('a stray backtick in one paragraph does not hide the paths of a later span', () => {
  const text =
    'A stray ` here.\n\nLater: `docs/composition-authoring.md` is named.'
  assert.ok(namedPaths(file, text).includes('docs/composition-authoring.md'))
})

test('records of the past under ai/ are not checked, living guidance is', async () => {
  const { isRecord } = await import('./check-docs.mjs')
  for (const rel of [
    'ai/client/inbox/2026-12-25-1/session-notes.md',
    'ai/research/tax/notes.md',
    'ai/rounds/handoff.md',
    'ai/feedback/done/item.md',
    'ai/rounds.md',
  ])
    assert.equal(isRecord(rel), true, rel)
  for (const rel of ['ai/plan.md', 'ai/prd.md', 'ai/feedback.md', 'docs/x.md'])
    assert.equal(isRecord(rel), false, rel)
})
