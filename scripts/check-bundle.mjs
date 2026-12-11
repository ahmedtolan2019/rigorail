import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))
const files = new Set(),
  visited = new Set()
function visit(key) {
  if (visited.has(key)) return
  visited.add(key)
  const entry = manifest[key]
  assert(entry, `Missing manifest entry: ${key}`)
  files.add(entry.file)
  for (const css of entry.css ?? []) files.add(css)
  for (const dependency of entry.imports ?? []) visit(dependency)
}
for (const [key, entry] of Object.entries(manifest))
  if (entry.isEntry) visit(key)
assert(files.size, 'No application entry found in the build manifest')
// Presenter code loads lazily in demo builds only; it must never be in the entry graph.
assert(
  ![...visited].some((key) => key.includes('/presenter')),
  'The static entry graph includes presenter code; load it only through the guarded dynamic imports.',
)
// The client demo build (build:demo without VITE_REFERENCE_SCREENS) never carries
// the deep reference modules, so a demo link can never open one.
assert(
  !Object.keys(manifest).some(
    (key) => key.includes('/modules/ref-') || key.includes('/demo/reference/'),
  ),
  'The demo build includes a deep reference module; it belongs to the reference server only.',
)
let js = 0,
  css = 0
for (const file of files) {
  const bytes = gzipSync(readFileSync(`dist/${file}`)).length
  if (file.endsWith('.js')) js += bytes
  if (file.endsWith('.css')) css += bytes
}
console.log(
  `Static entry graph: JS ${(js / 1024).toFixed(1)} KiB gzip, CSS ${(css / 1024).toFixed(1)} KiB gzip. Lazy route chunks excluded.`,
)
// Measured 196.5 KiB for the demo build in December 2026, plus 5%. Lower it when
// the entry shrinks; raising it needs a reason in ai/plan.md (hard ceiling 240).
const ENTRY_JS_KIB = 207
assert(
  ENTRY_JS_KIB <= 240,
  'The entry JavaScript budget may never exceed 240 KiB.',
)
assert(
  js <= ENTRY_JS_KIB * 1024,
  `Entry JavaScript exceeds the ${ENTRY_JS_KIB} KiB gzip budget; inspect eager dependencies.`,
)
assert(
  css <= 40 * 1024,
  'Entry CSS exceeds the 40 KiB gzip budget; inspect style growth.',
)

// Lazy chunks: one screen or feature each. Heavy, rarely loaded libraries get a
// named allowance (matched on the manifest key); anything else above 150 KiB
// should be split or deferred.
const LAZY_KIB = 150
const allowance = [
  // The shared Recharts chunk (shared/ui/chart.tsx), loaded by chart screens only.
  { key: /^_chart-/, kib: 200 },
  // Spreadsheet export, loaded on the first Excel download.
  { key: /write-excel-file/, kib: 250 },
]
const oversized = []
let largest = 0
for (const [key, entry] of Object.entries(manifest)) {
  if (visited.has(key) || !entry.file.endsWith('.js')) continue
  const kib = gzipSync(readFileSync(`dist/${entry.file}`)).length / 1024
  largest = Math.max(largest, kib)
  const limit = allowance.find((rule) => rule.key.test(key))?.kib ?? LAZY_KIB
  if (kib > limit) oversized.push(`${key} ${kib.toFixed(1)} KiB > ${limit}`)
}
console.log(`Largest lazy chunk: ${largest.toFixed(1)} KiB gzip.`)
assert(
  oversized.length === 0,
  `Lazy chunks over budget: ${oversized.join(', ')}. Split them or add a named allowance with a reason.`,
)
