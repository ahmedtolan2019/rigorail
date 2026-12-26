// @vitest-environment node
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'
import { createClock } from './kit/clock'
import type { DemoContext, DemoDomainFactory } from './kit/domain'
import { demoKey, memoryStore } from './kit/storage'
import { seedFiles, createCaseFiles } from './reference/case-files'
import { createCounter, seedCounter } from './reference/counter'
import { procurementDomain, seedProcurement } from './reference/procurement'

// Demo data is saved in the visitor's browser under a versioned key. A visitor who
// saved data before a change still holds the old copy, so when the shape of that data
// changes, the key version must rise or the old copy is read as if it fits. This test
// fingerprints the SHAPE of each seed (its fields and their types, never its values) and
// fails when the shape changed but the version did not. Ordinary edits of numbers and
// text leave the shape alone. Clearing a list the seed fills, or adding a field the seed
// does not fill, does change the shape: then bump the version on purpose.

const PINNED = Date.UTC(2026, 0, 15)
const sets: {
  name: string
  factory: DemoDomainFactory
  seed: () => unknown
}[] = [
  {
    name: 'counter',
    factory: createCounter,
    seed: () => seedCounter(PINNED),
  },
  {
    name: 'case-files',
    factory: createCaseFiles,
    seed: () => seedFiles(PINNED),
  },
  {
    name: 'procurement',
    factory: procurementDomain,
    seed: () => seedProcurement(PINNED),
  },
]

/** Every field path of a value, with the types found there; values are not kept. */
export function shapeOf(value: unknown): string[] {
  const types = new Map<string, Set<string>>()
  const walk = (node: unknown, at: string) => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item, `${at}[]`)
      return
    }
    if (node !== null && typeof node === 'object') {
      for (const [field, inner] of Object.entries(node))
        walk(inner, `${at}.${field}`)
      return
    }
    const seen = types.get(at) ?? new Set<string>()
    types.set(at, seen)
    // null says nothing about the shape: an optional value is null in some copies.
    if (node !== null) seen.add(typeof node)
  }
  // The stored copy is JSON, so undefined fields are not part of it.
  walk(JSON.parse(JSON.stringify(value)), '')
  return [...types]
    .map(
      ([at, seen]) =>
        `${at || '(root)'}: ${[...seen].sort().join('|') || 'null'}`,
    )
    .sort()
}

const digest = (value: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(shapeOf(value)))
    .digest('hex')
    .slice(0, 12)

/**
 * The version and shape each stored data set had when last recorded. Bumping a key
 * version or changing a shape means updating this list in the same change.
 */
const recorded: Record<string, { version: number; shape: string }> = {
  counter: { version: 1, shape: 'ae3adb6774a8' },
  'case-files': { version: 1, shape: 'fe4972f6e4c4' },
  procurement: { version: 1, shape: '53b9c3a2c54e' },
}

test('a stored demo data set changes shape only with a version bump', () => {
  const problems: string[] = []
  for (const set of sets) {
    const versions = new Map<string, number>()
    const context: DemoContext = {
      storage: memoryStore(),
      key: (name, version) => {
        versions.set(name, version)
        return demoKey('shapes', name, version)
      },
      clock: createClock({ pinned: PINNED }),
      notify: () => {},
    }
    set.factory(context)
    const version = versions.get(set.name)
    const shape = digest(set.seed())
    const known = recorded[set.name]
    if (version === undefined)
      problems.push(`${set.name}: no key() call found for this data set`)
    else if (known?.version === version && known.shape !== shape)
      problems.push(
        `stored demo data "${set.name}" changed shape (a field added, removed or retyped) but its key is still version ${version}. Visitors with the old copy would read data that no longer fits. Raise key("${set.name}", ${version}) to ${version + 1} in its factory, then record the new version and shape in this file.`,
      )
    else if (known?.version !== version || known.shape !== shape)
      problems.push(
        `stored demo data "${set.name}" is now version ${version} with shape ${shape}: record it in this file as { version: ${version}, shape: "${shape}" }.`,
      )
  }
  expect(problems).toEqual([])
})

test('every stored demo data set is recorded here', () => {
  const root = path.join(process.cwd(), 'src/app/demo')
  const problems = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.ts$/.test(file) && !/\.test\.ts$/.test(file))
    .filter((file) => file !== path.join('kit', 'storage.ts'))
    .flatMap((file) => {
      const text = readFileSync(path.join(root, file), 'utf8')
      if (!/\bpersisted\s*[<(]/.test(text)) return []
      const names = [...text.matchAll(/\bkey\(\s*'([^']+)'/g)].map(
        ([, name]) => name,
      )
      if (!names.length)
        return [
          `src/app/demo/${file} stores demo data without key('<name>', 1)`,
        ]
      return names
        .filter((name) => !sets.some((set) => set.name === name))
        .map(
          (name) =>
            `src/app/demo/${file} stores demo data "${name}" that this file does not watch: add its factory and seed to \`sets\`, then record its version and shape.`,
        )
    })
  expect(problems).toEqual([])
})
