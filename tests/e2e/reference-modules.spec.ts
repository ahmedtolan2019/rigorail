import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { referenceURL } from './reference'

// The deep reference modules (src/app/reference.ts) exist only on the reference
// server. Each landing screen passes axe in English and Arabic at every viewport
// of the run (desktop and the 375px phone project), with no sideways overflow,
// and every presenter cycle, theirs included, passes the self-check.
test.use({ baseURL: referenceURL })

type Presenter = Window & {
  __presenter?: {
    check: () => Promise<{ cycle: string; step: string; ok: boolean }[]>
  }
}

async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(' | ')}`,
  )
}

const screens = [
  { path: '/ref/case-files', guide: 'ref-case-file' },
  { path: '/ref/counter', guide: 'ref-counter' },
  { path: '/ref/procurement', guide: 'ref-procurement' },
]

for (const language of ['en', 'ar'] as const)
  for (const { path } of screens)
    test(`${language}: ${path} passes axe and fits the screen`, async ({
      page,
    }) => {
      await page.addInitScript(
        (value) => localStorage.setItem('rigorail:language', value),
        language,
      )
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('[role="status"][aria-busy]')).toHaveCount(0)
      expect(await audit(page)).toEqual([])
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0)
    })

for (const language of ['en', 'ar'] as const)
  test(`${language}: every presenter cycle passes the self-check with the reference modules`, async ({
    page,
  }) => {
    test.setTimeout(240_000)
    await page.addInitScript(
      (value) => localStorage.setItem('rigorail:language', value),
      language,
    )
    await page.goto('/ref/counter')
    await page.waitForFunction(() => Boolean((window as Presenter).__presenter))
    const results = await page.evaluate(() =>
      (window as Presenter).__presenter!.check(),
    )
    const cycles = new Set(results.map((result) => result.cycle))
    expect(cycles.size).toBeGreaterThanOrEqual(4)
    expect(results.filter((result) => !result.ok)).toEqual([])
  })
