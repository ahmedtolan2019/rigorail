import { expect, test, type Page } from '@playwright/test'

// Phone patterns (docs/screen-recipes.md, "Phones"): tab bar, stack header with
// back, bottom sheets, cards instead of tables and a save bar above the keyboard.
test.use({ viewport: { width: 375, height: 812 } })
test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, 'Phone patterns run on the mobile project.')
})

type Presenter = Window & {
  __presenter?: {
    check: () => Promise<{ cycle: string; step: string; ok: boolean }[]>
  }
}

// Compare with clientWidth: on a phone an overflowing page widens innerWidth with it.
async function noHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)
}

for (const language of ['en', 'ar'] as const) {
  test(`${language}: list, detail, form and reports fit a 375px screen`, async ({
    page,
  }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('rigorail:language', value),
      language,
    )
    const heading = language === 'en' ? 'Requests' : 'الطلبات'
    await page.goto('/requests')
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expect(page.locator('[data-layout="cards"] li').first()).toBeVisible()
    await noHorizontalOverflow(page)

    await page.locator('[data-guide="requests.card"]').first().click()
    await expect(page).toHaveURL(/\/requests\/[^/]+$/)
    await expect(page.locator('[data-guide="shell.back"]')).toBeVisible()
    await noHorizontalOverflow(page)

    await page.goto('/requests/new')
    await expect(page.locator('[data-slot="form-actions"]')).toBeVisible()
    await noHorizontalOverflow(page)

    await page.goto('/reports')
    await expect(page.locator('.recharts-surface').first()).toBeVisible()
    await noHorizontalOverflow(page)
  })
}

for (const language of ['en', 'ar'] as const) {
  test(`${language}: reports fit a 320px screen with a long requester name`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript(
      (value) => localStorage.setItem('rigorail:language', value),
      language,
    )
    await page.goto('/reports')
    await expect(page.locator('.recharts-surface').first()).toBeVisible()
    await noHorizontalOverflow(page)

    const requester = page.locator('main li > button bdi').first()
    await requester.evaluate((name) => {
      name.textContent = 'Aleksandra Wiśniewska-Kowalczyk van der Westhuizen'
    })
    await noHorizontalOverflow(page)
    // The name gives way; the amount beside it stays whole and inside the card.
    const amount = await requester.evaluate((name) => {
      const card = name.closest('[data-slot="card"]')!.getBoundingClientRect()
      const box = name.nextElementSibling!.getBoundingClientRect()
      return box.left >= card.left && box.right <= card.right
    })
    expect(amount).toBe(true)

    // A custom range and an active filter make the filter line its longest.
    await page.goto(
      '/reports?preset=custom&from=2026-01-01&to=2026-12-31&category=%5B%22software%22%5D',
    )
    await expect(
      page.locator('[data-slot="scroll-fade"]').first(),
    ).toBeVisible()
    await noHorizontalOverflow(page)
  })
}

test('tab bar, More sheet and the stack header back control', async ({
  page,
}) => {
  await page.goto('/requests')
  const tabBar = page.locator('[data-slot="tab-bar"]')
  await expect(
    tabBar.getByRole('link', { name: 'Requests', exact: true }),
  ).toHaveAttribute('aria-current', 'page')

  await tabBar.getByRole('button', { name: 'More' }).click()
  const more = page.getByRole('dialog', { name: 'More' })
  await more.getByRole('link', { name: 'Appearance' }).click()
  await expect(page).toHaveURL(/\/appearance/)
  await expect(more).toBeHidden()

  await tabBar.getByRole('link', { name: 'Requests', exact: true }).click()
  await page.locator('[data-guide="requests.card"]').first().click()
  await expect(page).toHaveURL(/\/requests\/[^/]+$/)
  await page.locator('[data-guide="shell.back"]').click()
  await expect(page).toHaveURL(/\/requests$/)
  await expect(page.getByRole('heading', { name: 'Requests' })).toBeVisible()

  // A deep link has no history to go back to: back opens the parent screen.
  await page.goto('/requests/north-1')
  await page.locator('[data-guide="shell.back"]').click()
  await expect(page).toHaveURL(/\/requests$/)
})

test('menus open as bottom sheets that swipe down to dismiss', async ({
  page,
}) => {
  await page.goto('/requests/north-1')
  await page.getByRole('button', { name: 'Actions' }).click()
  const sheet = page.locator('[data-vaul-drawer]')
  await expect(sheet.getByRole('menuitem', { name: 'Print' })).toBeVisible()

  // vaul ignores drags in the first moments after opening (it reads them as a
  // scroll); a person whose swipe did not take simply swipes again.
  await expect(async () => {
    const box = await sheet.boundingBox()
    if (!box) throw new Error('The sheet has no box.')
    const x = box.x + box.width / 2
    await page.mouse.move(x, box.y + 12)
    await page.mouse.down()
    for (let step = 1; step <= 10; step++)
      await page.mouse.move(x, box.y + 12 + step * 30)
    await page.mouse.up()
    await expect(sheet).toHaveCount(0, { timeout: 1500 })
  }).toPass({ timeout: 10_000 })

  // Filters use the same sheet, with Clear and Done in its footer.
  await page.goto('/requests')
  await page.getByRole('button', { name: 'Filters' }).click()
  const filters = page.getByRole('dialog', { name: 'Filters' })
  await filters.getByRole('checkbox', { name: /Draft/ }).click()
  await filters.getByRole('button', { name: 'Done' }).click()
  await expect(filters).toBeHidden()
  await expect(page).toHaveURL(/status=/)
})

test('the back button closes the open sheet before leaving the screen', async ({
  page,
}) => {
  await page.goto('/requests')
  await page.locator('[data-guide="requests.card"]').first().click()
  await expect(page).toHaveURL(/\/requests\/[^/]+$/)
  const detail = page.url()
  await page.getByRole('button', { name: 'Actions' }).click()
  const sheet = page.locator('[data-vaul-drawer]')
  await expect(sheet.getByRole('menuitem', { name: 'Print' })).toBeVisible()
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  expect(page.url()).toBe(detail)
  // With no sheet open, back leaves the screen as usual.
  await page.goBack()
  await expect(page).toHaveURL(/\/requests$/)

  // A dirty form asks first, as a sheet; keeping the draft stays on the form.
  await page.getByRole('link', { name: 'New request' }).first().click()
  await page.getByLabel('Request', { exact: true }).fill('Unsaved draft')
  await page.goBack()
  const leave = page.getByRole('alertdialog', {
    name: 'Discard unsaved changes?',
  })
  await leave.getByRole('button', { name: 'Keep editing' }).click()
  await expect(leave).toBeHidden()
  await expect(page).toHaveURL(/\/requests\/new$/)
  await expect(page.getByLabel('Request', { exact: true })).toHaveValue(
    'Unsaved draft',
  )
  await page.goBack()
  await leave.getByRole('button', { name: 'Discard changes' }).click()
  await expect(page).toHaveURL(/\/requests$/)
})

test('cards select, sort and page, with the pagination pinned above the tab bar', async ({
  page,
}) => {
  await page.goto('/requests?size=50')
  const cards = page.locator('[data-layout="cards"] li')
  await expect(cards).toHaveCount(50)
  await page.evaluate(() => window.scrollBy(0, 1200))
  const tabBar = await page.locator('[data-slot="tab-bar"]').boundingBox()
  const pager = page.getByRole('button', { name: 'Next' }).last()
  await expect(pager).toBeInViewport()
  const box = await pager.boundingBox()
  expect(box!.y + box!.height).toBeLessThanOrEqual(tabBar!.y)

  await page.getByRole('button', { name: 'Sort' }).click()
  await page.getByRole('menuitemradio', { name: 'Amount' }).click()
  await expect(page).toHaveURL(/sort=amount/)

  await page.getByRole('button', { name: /1–50 of/ }).click()
  await page.getByRole('menuitemradio', { name: '20' }).click()
  await expect(cards).toHaveCount(20)

  await page.getByRole('checkbox', { name: 'Select all on this page' }).click()
  await expect(
    page.getByRole('region', { name: 'Bulk actions' }),
  ).toContainText('20 selected')
})

test('the save bar stays on screen while a field has focus', async ({
  page,
}) => {
  await page.goto('/requests/new')
  const tabBar = page.locator('[data-slot="tab-bar"]')
  await expect(tabBar).toBeVisible()
  await page.getByLabel('Request', { exact: true }).focus()
  // The tab bar steps aside for the keyboard; Save stays reachable.
  await expect(tabBar).toBeHidden()
  const save = page.locator('[data-slot="form-actions"]')
  await expect(
    save.getByRole('button', { name: 'Save draft' }),
  ).toBeInViewport()
  const box = await save.boundingBox()
  expect(box!.y + box!.height).toBeLessThanOrEqual(812)
})

test('every presenter cycle passes the self-check on a phone', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('/requests')
  await page.waitForFunction(() => Boolean((window as Presenter).__presenter))
  const results = await page.evaluate(() =>
    (window as Presenter).__presenter!.check(),
  )
  expect(results.length).toBeGreaterThan(0)
  expect(results.filter((result) => !result.ok)).toEqual([])
})

test('reduced motion: no screen slide, sheet slide or long animation', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/requests')
  // Watch for view transitions and for any animation or transition that runs
  // longer than the reduced-motion cutoff.
  await page.evaluate(() => {
    const seen = ((window as { __motion?: string[] }).__motion = [] as string[])
    const start = document.startViewTransition?.bind(document)
    if (start)
      document.startViewTransition = ((...args: [never]) => {
        seen.push('view transition')
        return start(...args)
      }) as typeof document.startViewTransition
    for (const type of ['animationstart', 'transitionrun'] as const)
      document.addEventListener(
        type,
        (event) => {
          const target = event.target as Element
          for (const animation of target.getAnimations())
            if (Number(animation.effect?.getTiming().duration) > 1)
              seen.push(`${type} ${target.tagName}`)
        },
        true,
      )
  })

  await page.locator('[data-guide="requests.card"]').first().click()
  await expect(page.locator('[data-guide="shell.back"]')).toBeVisible()
  await page.locator('[data-guide="shell.back"]').click()
  await expect(page).toHaveURL(/\/requests$/)

  const tabBar = page.locator('[data-slot="tab-bar"]')
  await tabBar.getByRole('button', { name: 'More' }).click()
  const more = page.getByRole('dialog', { name: 'More' })
  await expect(more).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(more).toBeHidden()

  expect(
    await page.evaluate(() => (window as { __motion?: string[] }).__motion),
  ).toEqual([])
})

test('the tab bar keeps its tabs while a persona or plan switch reloads the session', async ({
  page,
}) => {
  await page.goto('/access')
  const tabBar = page.locator('[data-slot="tab-bar"]')
  await expect(tabBar.getByRole('link').first()).toBeVisible()
  // Record every moment the tab bar has no tabs (or is gone) from here on.
  await page.evaluate(() => {
    const state = window as { __emptyTabs?: number }
    state.__emptyTabs = 0
    new MutationObserver(() => {
      if (!document.querySelector('[data-slot="tab-bar"] a'))
        state.__emptyTabs! += 1
    }).observe(document.body, { subtree: true, childList: true })
  })
  for (const [label, option] of [
    ['Demo persona', 'Viewer'],
    ['Demo persona', 'Manager'],
    ['Subscription and usage', 'Starter'],
  ] as const) {
    await page.getByLabel(label, { exact: true }).click()
    await page.getByRole('option', { name: option }).click()
    await expect(page.getByLabel(label, { exact: true })).toContainText(option)
  }
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  expect(
    await page.evaluate(() => (window as { __emptyTabs?: number }).__emptyTabs),
  ).toBe(0)
})
