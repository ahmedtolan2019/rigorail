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
