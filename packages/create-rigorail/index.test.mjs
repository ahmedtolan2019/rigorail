import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import {
  MAINTAINER_FILES,
  parseArgs,
  personalizePackage,
  toPackageName,
} from './index.mjs'
import { namedPaths } from '../../scripts/check-docs.mjs'

test('arguments: directory, ref, install and git flags', () => {
  assert.deepEqual(
    parseArgs(['my-app', '--ref', 'v1.0.0', '--install', '--no-git']),
    {
      directory: 'my-app',
      ref: 'v1.0.0',
      install: true,
      git: false,
      help: false,
    },
  )
  assert.equal(parseArgs(['--ref=next']).ref, 'next')
  assert.throws(() => parseArgs(['--unknown']), /Unknown option/)
  assert.throws(() => parseArgs(['a', 'b']), /Unexpected argument/)
})

test('project names become valid npm package names', () => {
  assert.equal(toPackageName('My Cool App'), 'my-cool-app')
  assert.equal(toPackageName('./apps/Inventory_UI'), 'inventory_ui')
  assert.equal(toPackageName('...'), 'my-app')
})

test('the manifest drops template identity and keeps scripts and dependencies', () => {
  const next = personalizePackage(
    {
      name: 'rigorail',
      version: '0.0.0',
      description: 'x',
      author: 'Ahmed Tolan',
      repository: {},
      scripts: {
        dev: 'vite',
        'format:check': 'prettier --check src packages docs',
        'check:tooling':
          'node --test scripts/a.test.mjs packages/create-rigorail/index.test.mjs',
      },
      dependencies: { react: '^19' },
    },
    'my-app',
  )
  assert.equal(next.name, 'my-app')
  assert.equal(next.version, '0.1.0')
  assert.equal(next.private, true)
  assert.equal(next.author, undefined)
  assert.deepEqual(next.scripts, {
    dev: 'vite',
    'format:check': 'prettier --check src docs',
    'check:tooling': 'node --test scripts/a.test.mjs',
  })
  assert.deepEqual(next.dependencies, { react: '^19' })
})

test('a new project names none of the files the initializer removes', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const read = (file) => readFileSync(path.join(root, file), 'utf8')
  // The initializer downloads a Git archive, and `export-ignore` in
  // .gitattributes keeps more files out of it. A project has no such file.
  const attributes = path.join(root, '.gitattributes')
  const ignored = existsSync(attributes)
    ? [
        ...readFileSync(attributes, 'utf8').matchAll(
          /^\/(\S+)\s+export-ignore$/gm,
        ),
      ].map((match) => match[1])
    : []
  const removed = (named) =>
    [...MAINTAINER_FILES, ...ignored].some(
      (file) => named === file || named.startsWith(`${file}/`),
    )

  const { scripts } = personalizePackage(
    JSON.parse(read('package.json')),
    'my-app',
  )
  for (const [name, command] of Object.entries(scripts))
    assert.doesNotMatch(command, /\bpackages\b/, `script ${name}`)

  const guides = ['', 'docs/', 'ai/'].flatMap((dir) =>
    readdirSync(path.join(root, dir))
      .filter((name) => name.endsWith('.md'))
      .map((name) => dir + name),
  )
  for (const file of guides.filter((name) => !removed(name)))
    assert.deepEqual(
      namedPaths(path.join(root, file), read(file)).filter(removed),
      [],
      file,
    )
})

test('the README explains every option', () => {
  const read = (file) =>
    readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8')
  const options = (text, pattern) =>
    [...text.matchAll(pattern)].map((match) => match[0]).sort()
  const help = read('./index.mjs').match(/const HELP = `([^]*?)`/)[1]
  const table = read('./README.md').match(/## Options([^]*?)\n## /)[1]
  assert.deepEqual(
    [...new Set(options(table.match(/^\|.*$/gm).join('\n'), /--[a-z][\w-]*/g))],
    options(help.split('Options:')[1], /--[a-z][\w-]*/g),
  )
})

test('runs when npm starts it through a node_modules/.bin symlink', () => {
  const bin = path.join(
    mkdtempSync(path.join(tmpdir(), 'create-rigorail-')),
    'create-rigorail',
  )
  symlinkSync(fileURLToPath(new URL('./index.mjs', import.meta.url)), bin)
  const result = spawnSync(process.execPath, [bin, '--help'], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 0)
  assert.match(result.stdout, /Usage: npm create rigorail@latest/)
})
