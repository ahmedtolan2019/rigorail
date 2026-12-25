// Release-time performance check (not part of `npm run check`: timings are noisy).
// Owner only: it launches Chromium, so agents never run it (AGENTS.md).
// Run after `npm run build:demo`. Serves dist with `vite preview`, drives Chromium
// with 4x CPU throttling and reads the browser's own performance entries.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = 4319
const ORIGIN = `http://127.0.0.1:${PORT}`
const THROTTLE = 4
// Timed metrics are the median of several samples: one slow sample on a busy
// machine (a GC pause, a background process) must not fail the run, and a real
// regression still moves the median. Targets are unchanged.
const SAMPLES = Number(process.env.PERF_SAMPLES ?? 5)
const targets = {
  lcp: 2000,
  cls: 0.05,
  route: 300,
  interaction: 200,
}

if (!existsSync('dist/index.html')) {
  console.error('No build in dist/. Run npm run build:demo first.')
  process.exit(1)
}

const server = spawn(
  'npx',
  [
    'vite',
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    String(PORT),
    '--strictPort',
  ],
  { stdio: 'ignore' },
)
const stop = () => server.kill()
process.on('exit', stop)

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}
/** A row from samples: the median is judged, the range is shown. */
const sampled = (name, values, limit, unit) => [
  name,
  median(values),
  limit,
  unit,
  values,
]

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(ORIGIN)).ok) return
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`vite preview did not start on ${ORIGIN}`)
}

// Collects LCP, layout shifts (without recent input) and event timings.
const observe = () => {
  const metrics = { lcp: 0, cls: 0, events: [], clickAt: 0 }
  window.__perf = metrics
  addEventListener(
    'click',
    () => {
      metrics.clickAt = performance.now()
    },
    true,
  )
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) metrics.lcp = entry.startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (!entry.hadRecentInput) metrics.cls += entry.value
  }).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (entry.name === 'click' || entry.name === 'pointerup')
        metrics.events.push(entry.duration)
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 })
}

async function newPage(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  })
  await context.addInitScript(observe)
  // Presenter mode stays off (it is per browser profile; this one is fresh).
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
  return page
}

/**
 * Milliseconds from a click to the frame that renders an h1 with `text`. Timed
 * inside the page (a DOM observer, then the next animation frame), so Playwright's
 * polling and round trips at 4x throttle do not count against the app.
 */
async function timeToHeading(page, click, text) {
  await page.evaluate((text) => {
    const perf = window.__perf
    perf.reachedAt = 0
    const found = () =>
      [...document.querySelectorAll('h1')].some(
        (node) => node.textContent === text,
      )
    const observer = new MutationObserver(() => {
      if (!found()) return
      observer.disconnect()
      requestAnimationFrame(() => {
        perf.reachedAt = performance.now()
      })
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  }, text)
  await click()
  await page.waitForFunction(() => window.__perf.reachedAt > 0)
  return page.evaluate(() => window.__perf.reachedAt - window.__perf.clickAt)
}

await waitForServer()
const browser = await chromium.launch()
const rows = []
try {
  // Cold load of the main list, each sample in a fresh browser context.
  const lcps = []
  for (let sample = 0; sample < SAMPLES; sample++) {
    const cold = await newPage(browser)
    await cold.goto(`${ORIGIN}/requests?presenter=0`, {
      waitUntil: 'networkidle',
    })
    await cold.getByRole('heading', { name: 'Requests', exact: true }).waitFor()
    await cold.waitForTimeout(500)
    lcps.push(await cold.evaluate(() => window.__perf.lcp))
    await cold.context().close()
  }
  rows.push(sampled('LCP /requests (cold)', lcps, targets.lcp, 'ms'))

  // Layout stability on the audited routes, each loaded fresh.
  for (const route of [
    '/requests',
    '/requests/north-1',
    '/requests/new',
    '/reports',
  ]) {
    const fresh = await newPage(browser)
    await fresh.goto(`${ORIGIN}${route}`, { waitUntil: 'networkidle' })
    await fresh.waitForTimeout(800)
    const cls = await fresh.evaluate(() => window.__perf.cls)
    rows.push([`CLS ${route}`, cls, targets.cls, ''])
    await fresh.context().close()
  }

  // Warm route change: Reports once to load its chunk, then back and again.
  const page = await newPage(browser)
  await page.goto(`${ORIGIN}/requests?presenter=0`, {
    waitUntil: 'networkidle',
  })
  await page.getByRole('heading', { name: 'Requests', exact: true }).waitFor()
  const nav = page.locator('[data-sidebar="sidebar"]')
  const toReports = () => nav.getByRole('link', { name: 'Reports' }).click()
  const toRequests = () => nav.getByRole('link', { name: 'Requests' }).click()
  const heading = (name) =>
    page.waitForFunction(
      (text) =>
        [...document.querySelectorAll('h1')].some(
          (node) => node.textContent === text,
        ),
      name,
    )
  await toReports()
  await heading('Reports')
  await toRequests()
  await heading('Requests')
  const routes = []
  for (let sample = 0; sample < SAMPLES; sample++) {
    await page.waitForTimeout(300)
    routes.push(await timeToHeading(page, toReports, 'Reports'))
    await toRequests()
    await heading('Requests')
  }
  rows.push(
    sampled('Warm route change to heading', routes, targets.route, 'ms'),
  )
  await page.waitForTimeout(500)

  // Tab and filter changes: input to next paint from Event Timing. Each sample
  // is the worst of three tab changes.
  const worsts = []
  for (let sample = 0; sample < SAMPLES; sample++) {
    await page.evaluate(() => {
      window.__perf.events = []
    })
    for (const name of [/^Pending/, /^Approved/, /^All/]) {
      await page.getByRole('tab', { name }).click()
      await page.waitForTimeout(400)
    }
    const events = await page.evaluate(() => window.__perf.events)
    worsts.push(events.length ? Math.max(...events) : 0)
  }
  rows.push(
    sampled(
      'Tab change to next paint (worst of 3)',
      worsts,
      targets.interaction,
      'ms',
    ),
  )
} finally {
  await browser.close()
  stop()
}

const format = (value, unit) =>
  unit === 'ms' ? `${Math.round(value)} ms` : value.toFixed(3)
const width = Math.max(...rows.map(([name]) => name.length))
console.log(
  `Performance at ${THROTTLE}x CPU throttling (demo build, vite preview); timings are the median of ${SAMPLES} samples`,
)
let failed = 0
for (const [name, value, limit, unit, values] of rows) {
  const ok = value <= limit
  if (!ok) failed++
  const range = values
    ? `  samples ${format(Math.min(...values), unit)} to ${format(Math.max(...values), unit)}`
    : ''
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(width)}  ${format(value, unit).padStart(9)}  (target <= ${format(limit, unit)})${range}`,
  )
}
if (failed) {
  console.error(`${failed} performance target(s) missed.`)
  process.exit(1)
}
console.log('All performance targets met.')
