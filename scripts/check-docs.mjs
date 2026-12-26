// Every repository path a markdown file names must exist. Module maps and docs name
// files by hand; after a rename they kept pointing at the old file and nothing said so.
// Reads backticked paths, relative link targets and paths in running text, skipping
// patterns (`src/*.ts`), placeholders (`<block>`) and the files a client copy creates
// (WILL_EXIST). Part of `npm run check:fast`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TOP =
  /^(src|docs|tests|scripts|contracts|ai|packages|public|\.github|\.claude)\//
/** Created by the client copy, as docs/demo-playbook.md says; never in the template. */
const WILL_EXIST = new Set(['ai/domain.md', 'ai/feedback.md'])
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage'])
/**
 * Records of the past, not guidance: a file renamed later is not a fault there, and
 * some (client notes) must not be edited. Anything else under ai/ is living guidance.
 */
const RECORDS = [
  'ai/client',
  'ai/research',
  'ai/rounds',
  'ai/feedback',
  'ai/rounds.md',
]
export const isRecord = (rel) =>
  RECORDS.some((record) => rel === record || rel.startsWith(`${record}/`))

function markdownFiles(dir = root) {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP_DIRS.has(name)) return []
    const full = path.join(dir, name)
    if (isRecord(path.relative(root, full))) return []
    if (statSync(full).isDirectory()) return markdownFiles(full)
    return name.endsWith('.md') ? [full] : []
  })
}

/** The repository paths a markdown file names, each once. */
export function namedPaths(file, text) {
  const found = new Set()
  const add = (token) => {
    const clean = token
      .replace(/^[("'`]+/, '')
      .replace(/[)"'`.,;:]+$/, '')
      .replace(/:\d+(:\d+)?$/, '')
    if (TOP.test(clean) && !/[*<>{}$]/.test(clean)) found.add(clean)
  }
  // A code span may wrap onto the next line but never across a blank line, so backticks
  // pair up inside one paragraph only; a stray backtick then cannot shift later spans.
  const paragraphs = text.split(/\n\s*\n/)
  for (const paragraph of paragraphs)
    for (const [, span] of paragraph.matchAll(/`([^`]+)`/g))
      for (const word of span.split(/\s+/)) add(word)
  for (const [, target] of text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
    if (/^[a-z]+:/i.test(target)) continue
    const resolved = path.relative(
      root,
      path.resolve(path.dirname(file), target),
    )
    if (!resolved.startsWith('..')) add(resolved)
  }
  // Running text: links, URLs and code spans are read above, not here.
  for (const paragraph of paragraphs) {
    const prose = paragraph
      .replace(/`[^`]*`/g, ' ')
      .replace(/\]\([^)]*\)/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
    for (const word of prose.split(/\s+/)) add(word)
  }
  return [...found]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = []
  for (const file of markdownFiles())
    for (const named of namedPaths(file, readFileSync(file, 'utf8')))
      if (!WILL_EXIST.has(named) && !existsSync(path.join(root, named)))
        problems.push(
          `${path.relative(root, file)} names ${named}, which does not exist: fix the path or remove the line`,
        )
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('Docs: every repository path named in the markdown exists.')
}
