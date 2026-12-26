import { expect, test, type Page } from '@playwright/test'

/**
 * Follows a main navigation link. Phones use the tab bar, then its More sheet for
 * the remaining sections (or the sidebar sheet when the tab bar is turned off).
 */
async function navigate(page: Page, name: string | RegExp) {
  const shell = page.locator('[data-shell]')
  await shell.waitFor()
  const mobile = (page.viewportSize()?.width ?? 1280) < 768
  const exact = typeof name === 'string'
  const tabBar = page.locator('[data-slot="tab-bar"]')
  if (mobile && (await tabBar.isVisible())) {
    // Let a previous sheet finish its exit animation, as a user would.
    await expect(page.locator('[data-vaul-drawer]')).toHaveCount(0)
    // includeHidden: a closing Select can leave the shell aria-hidden for a moment.
    const tab = tabBar.getByRole('link', { name, exact, includeHidden: true })
    const brand = page
      .locator('[data-slot="app-header"]')
      .getByRole('link', { name, exact, includeHidden: true })
      .filter({ visible: true })
    // A demo control remounts the session scope; gated tabs return once its
    // capabilities load, so give them a moment before trying the More sheet.
    const tabbed = await tab
      .first()
      .waitFor({ state: 'attached', timeout: 2000 })
      .then(
        () => true,
        () => false,
      )
    if (tabbed) return tab.first().click()
    // Tab roots show the brand at the top (the title replaces it once scrolled).
    await page.evaluate(() => window.scrollTo(0, 0))
    const branded = await brand
      .first()
      .waitFor({ timeout: 1000 })
      .then(
        () => true,
        () => false,
      )
    if (branded) return brand.first().click()
    await tabBar.getByRole('button', { name: /^(More|المزيد)$/ }).click()
    return page
      .getByRole('dialog')
      .getByRole('link', { name, exact })
      .first()
      .click()
  }
  if (mobile && (await shell.getAttribute('data-shell')) === 'sidebar') {
    await expect(page.locator('[data-mobile="true"]')).toHaveCount(0)
    await page.locator('[data-sidebar="trigger"]').click()
  }
  await page
    .locator('[data-sidebar="sidebar"], nav')
    .getByRole('link', { name, exact })
    .first()
    .click()
}
/**
 * Uses a header control. Phones keep these in the tab bar's More sheet; a setting
 * leaves the sheet open, so it is closed again for the next step to see the page.
 */
async function headerControl(page: Page, name: string, phoneName: RegExp) {
  const tabBar = page.locator('[data-slot="tab-bar"]')
  if (!(await tabBar.isVisible()))
    return page.getByRole('button', { name, exact: true }).click()
  await tabBar.getByRole('button', { name: /^(More|المزيد)$/ }).click()
  const sheet = page.getByRole('dialog', { name: /^(More|المزيد)$/ })
  const control = sheet.getByRole('button', { name: phoneName })
  const opensDialog = (await control.getAttribute('aria-haspopup')) === 'dialog'
  await control.click()
  if (!opensDialog) await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
}

/** Returns from a record to its list: the header link, or the phone back control. */
async function backToList(page: Page, name: string) {
  const back = page.locator('[data-guide="shell.back"]')
  if (await back.isVisible()) return back.click()
  await page.getByRole('link', { name }).click()
}

/** Picks an option in a Radix Select identified by its label. */
async function choose(page: Page, label: string, option: string | RegExp) {
  await page.getByLabel(label, { exact: true }).click()
  await page.getByRole('option', { name: option }).click()
  await expect(page.getByLabel(label, { exact: true })).toContainText(option)
}

test('creates, reviews an AI suggestion, submits and approves a request', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/requests')
  await page.getByRole('link', { name: 'New request', exact: true }).click()
  await page
    .getByLabel('Request', { exact: true })
    .fill('Site inspection equipment')
  await choose(page, 'Category', 'Services')
  await page.getByLabel('Amount', { exact: true }).fill('150.50')
  await page.getByRole('button', { name: 'Suggest description' }).click()
  await expect(
    page.getByRole('button', { name: 'Apply to draft' }),
  ).toBeVisible()
  await expect(page.getByLabel('Description', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: 'Apply to draft' }).click()
  await expect(page.getByLabel('Description', { exact: true })).not.toHaveValue(
    '',
  )
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(
    page.getByRole('heading', { name: 'Site inspection equipment' }),
  ).toBeVisible()
  await expect(page.getByText('Services', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Submit for approval' }).click()
  await expect(
    page.getByText('Request submitted for approval.', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Approve request' }).click()
  // Approval is final, so it asks first and summarizes the record.
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toContainText('Site inspection equipment')
  await confirm.getByRole('button', { name: 'Approve request' }).click()
  await expect(
    page.getByText('Request approved.', { exact: true }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('preserves filters on detail return and protects unsaved edits', async ({
  page,
}) => {
  await page.goto('/requests?q=Office&sort=title&dir=asc')
  await page
    .getByRole('link', { name: /Office equipment/ })
    .first()
    .click()
  await backToList(page, 'Back to requests')
  await expect(
    page.getByRole('searchbox', { name: 'Search requests' }),
  ).toHaveValue('Office')
  await expect(page).toHaveURL(/sort=title/)
  await page.getByRole('link', { name: 'New request', exact: true }).click()
  await page.getByLabel('Request', { exact: true }).fill('Unsaved draft')
  await page.getByRole('link', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page.getByLabel('Request', { exact: true })).toHaveValue(
    'Unsaved draft',
  )
  await page.getByRole('link', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Discard changes' }).click()
  await expect(
    page.getByRole('heading', { name: 'Requests', exact: true }),
  ).toBeVisible()
})

test('a shared link searching for a number keeps the search', async ({
  page,
}) => {
  await page.goto('/requests?q=1239')
  await expect(
    page.getByRole('searchbox', { name: 'Search requests' }),
  ).toHaveValue('1239')
  await expect(page).toHaveURL(/q=/)
})

test('the header role switch shows the demo through another persona', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones switch roles from the More sheet.')
  await page.goto('/requests')
  const role = page.getByRole('button', { name: 'Viewing as Manager' })
  await role.click()
  await page.getByRole('menuitemradio', { name: /Viewer/ }).click()
  await expect(
    page.getByRole('button', { name: 'Viewing as Viewer' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Requests' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'New request' })).toBeDisabled()
})

test('enforces persona, quotas, subscription and flags across navigation', async ({
  page,
}) => {
  await page.goto('/access')
  await choose(page, 'Demo persona', 'Viewer')
  await navigate(page, 'Requests')
  await expect(page.getByRole('button', { name: 'New request' })).toBeDisabled()
  await navigate(page, 'Access')
  await choose(page, 'Demo persona', 'Manager')
  await choose(page, 'Subscription and usage', 'Starter')
  await navigate(page, 'Requests')
  await expect(
    page.getByText('Your workspace has reached its usage limit.'),
  ).toBeVisible()
  await navigate(page, 'Access')
  await choose(page, 'Subscription and usage', 'No subscription')
  await expect(
    page.locator('[data-sidebar="sidebar"], nav').getByRole('link', {
      name: 'Requests',
      exact: true,
    }),
  ).toHaveCount(0)
  // The brand still routes to the module; the direct route is denied.
  // In-app navigation keeps the in-memory demo backend state.
  await navigate(page, /Rigorail/)
  await expect(
    page.getByText(
      'Your workspace subscription does not include this feature.',
    ),
  ).toBeVisible()
  await navigate(page, 'Access')
  await choose(page, 'Subscription and usage', 'Pro')
  await choose(page, 'Requests feature flag', 'Disabled')
  await navigate(page, /Rigorail/)
  await expect(
    page.getByText('This module is currently disabled.'),
  ).toBeVisible()
})

test('Arabic RTL, Arabic amount entry, appearance and catalog work without page overflow', async ({
  page,
}, testInfo) => {
  await page.goto('/requests')
  await expect(
    page.getByRole('heading', { name: 'Requests', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Office equipment/ }).first(),
  ).toBeVisible()
  await page.screenshot({
    path: testInfo.outputPath('english.png'),
    fullPage: true,
  })
  await headerControl(page, 'العربية', /^Language\s*العربية$/)
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(
    page.getByRole('heading', { name: 'الطلبات', exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  const firstRecord = await page
    .getByRole('link', { name: /Office equipment/ })
    .first()
    .boundingBox()
  const tableViewport = await page
    .locator('[data-slot="data-table"]')
    .boundingBox()
  expect(firstRecord!.x).toBeGreaterThanOrEqual(tableViewport!.x)
  expect(firstRecord!.x + firstRecord!.width).toBeLessThanOrEqual(
    tableViewport!.x + tableViewport!.width,
  )
  await page.screenshot({
    path: testInfo.outputPath('arabic.png'),
    fullPage: true,
  })
  await page.getByRole('link', { name: 'طلب جديد', exact: true }).click()
  await page.getByLabel('الطلب', { exact: true }).fill('معدات الموقع')
  await page.getByLabel('المبلغ', { exact: true }).fill('١٢٣٫٥٠')
  await page.getByRole('button', { name: 'حفظ المسودة' }).click()
  await expect(
    page.getByRole('heading', { name: 'معدات الموقع' }),
  ).toBeVisible()
  await navigate(page, 'المظهر')
  await page.getByRole('radio', { name: 'داكنة' }).click()
  await page.getByRole('radio', { name: 'قائمة علوية' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('[data-shell]')).toHaveAttribute(
    'data-shell',
    'topbar',
  )
  // Reference screens are reachable by URL only outside `npm run dev:reference`.
  await page.goto('/design-system')
  await page.getByRole('tab', { name: 'الفهرس' }).click()
  await page.getByRole('searchbox', { name: 'ابحث عن مكون' }).fill('calendar')
  await expect(page.getByText('calendar', { exact: true })).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})

test('blocked storage does not break startup or preferences', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('Blocked', 'SecurityError')
    }
    Storage.prototype.setItem = () => {
      throw new DOMException('Blocked', 'SecurityError')
    }
  })
  await page.goto('/appearance')
  await page.getByRole('radio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await headerControl(page, 'العربية', /^Language\s*العربية$/)
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
})

test('workspace switch replaces cached records and business limits', async ({
  page,
}) => {
  await page.goto('/requests')
  await expect(
    page.getByRole('link', { name: /Office equipment/ }).first(),
  ).toHaveAttribute('href', /north-1/)
  await navigate(page, 'Access')
  await choose(page, 'Active workspace', 'South workspace')
  await expect(
    page.getByText('Workspace limit: $2,500.00', { exact: true }),
  ).toBeVisible()
  await navigate(page, 'Requests')
  await expect(
    page.getByRole('link', { name: /Office equipment/ }).first(),
  ).toHaveAttribute('href', /south-1/)
  await page.getByRole('link', { name: 'New request', exact: true }).click()
  await page.getByLabel('Request', { exact: true }).fill('Over budget request')
  await page.getByLabel('Amount', { exact: true }).fill('2501')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(
    page.getByText('The amount exceeds the current workspace limit.'),
  ).toBeVisible()
  await expect(page.getByLabel('Request', { exact: true })).toHaveValue(
    'Over budget request',
  )
})

test('empty searches and missing records/pages offer clear feedback', async ({
  page,
}) => {
  await page.goto('/requests?q=does-not-exist')
  await expect(
    page.getByText('No matching records', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).last().click()
  await expect(
    page.getByRole('link', { name: /Office equipment/ }).first(),
  ).toBeVisible()
  await page.goto('/requests/missing-record')
  await expect(page.getByRole('alert')).toContainText(
    /This record no longer exists/,
  )
  await navigate(page, 'Requests')
  await expect(
    page.getByRole('link', { name: /Office equipment/ }).first(),
  ).toBeVisible()
  await page.goto('/unknown-page')
  await expect(page.getByText('Page not found', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Go to the start page' }).click()
  await expect(
    page.getByRole('heading', { name: 'Requests', exact: true }),
  ).toBeVisible()
})

test('search text follows browser back and forward navigation', async ({
  page,
}) => {
  await page.goto('/requests?q=Office')
  const search = page.getByRole('searchbox', { name: 'Search requests' })
  await search.fill('Team')
  await search.press('Enter')
  await expect(page).toHaveURL(/q=Team/)
  await expect(
    page.getByRole('link', { name: /Team training/ }).first(),
  ).toBeVisible()
  await page.goBack()
  await expect(search).toHaveValue('Office')
  await expect(
    page.getByRole('link', { name: /Office equipment/ }).first(),
  ).toBeVisible()
  await page.goForward()
  await expect(search).toHaveValue('Team')
})

test('back pressed again while the leave question is open keeps the draft', async ({
  page,
}) => {
  await page.goto('/requests')
  await page.getByRole('link', { name: 'New request' }).first().click()
  await expect(page).toHaveURL(/\/requests\/new$/)
  const title = page.getByLabel('Request', { exact: true })
  await title.fill('Unsaved draft')
  const leave = page.getByRole('alertdialog', {
    name: 'Discard unsaved changes?',
  })
  await page.goBack()
  await expect(leave).toBeVisible()
  // The address is put back at once, so a second back cannot leave the form:
  // it dismisses the question, as back does on a native app.
  await expect(page).toHaveURL(/\/requests\/new$/)
  await page.goBack()
  await expect(leave).toBeHidden()
  await expect(page).toHaveURL(/\/requests\/new$/)
  await expect(title).toHaveValue('Unsaved draft')
  await page.goBack()
  await leave.getByRole('button', { name: 'Discard changes' }).click()
  await expect(page).toHaveURL(/\/requests$/)
})

test('table filters, sorting, page size and cross-page bulk approval', async ({
  page,
}) => {
  await page.goto('/requests')
  await page.getByRole('tab', { name: /Pending/ }).click()
  await expect(page).toHaveURL(/status=/)
  await page.getByRole('button', { name: /^Filters/ }).click()
  await page.getByRole('checkbox', { name: /Equipment/ }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page).toHaveURL(/category=/)
  // Phones show the same rows as cards, with sorting and page size in sheets.
  const phone = (page.viewportSize()?.width ?? 1280) < 768
  const rows = page.locator(
    phone ? '[data-layout="cards"] li' : '[data-slot="data-table"] tbody tr',
  )
  await expect(rows.first()).toContainText('Equipment')
  if (phone) {
    await page.getByRole('button', { name: 'Sort', exact: true }).click()
    await page.getByRole('menuitemradio', { name: 'Request' }).click()
  } else {
    // The title column is pinned by default, so its name ends with ", pinned".
    await page.getByRole('button', { name: /^Request\s*(, pinned)?$/ }).click()
    await page.getByRole('menuitem', { name: 'Sort ascending' }).click()
  }
  await expect(page).toHaveURL(/sort=title/)
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(page).not.toHaveURL(/category=/)
  if (phone) {
    await page.getByRole('button', { name: /1–10 of/ }).click()
    await page.getByRole('menuitemradio', { name: '20' }).click()
  } else {
    await page.getByLabel('Rows per page').click()
    await page.getByRole('option', { name: '20' }).click()
  }
  await expect(rows).toHaveCount(20)
  await page.getByRole('tab', { name: /Pending/ }).click()
  await expect(page).toHaveURL(/status=/)
  // Select only once the filtered page has loaded; a refetch clears the selection.
  await expect(page.locator('[data-slot="data-table"]')).toHaveAttribute(
    'aria-busy',
    'false',
  )
  await expect(rows.first()).toContainText('Pending')
  await expect(
    page.getByRole('checkbox', { name: 'Select row' }).first(),
  ).toBeEnabled()
  await page.getByRole('checkbox', { name: 'Select all on this page' }).click()
  const selectAll = page.getByRole('button', {
    name: /Select all \d+ matching/,
  })
  if (await selectAll.isVisible()) await selectAll.click()
  await page
    .getByRole('region', { name: 'Bulk actions' })
    .getByRole('button', { name: 'Approve' })
    .click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /^Approve \d+ requests?$/ })
    .click()
  await expect(page.getByText(/requests? updated\./)).toBeVisible()
  await expect(
    page.getByText('No matching records', { exact: true }),
  ).toBeVisible()
})

test('reports: date range, drill-down and Excel export', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/reports')
  await expect(
    page.getByText('Requests created', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: /Last 90 days/ }).click()
  await page.getByRole('button', { name: 'Last 12 months' }).click()
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page).toHaveURL(/preset=12m/)
  await expect(page.locator('.recharts-surface').first()).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  await page.getByRole('menuitem', { name: /Excel/ }).click()
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/)
  await page
    .locator('[data-slot="data-table"] tbody tr', { hasText: 'Equipment' })
    .click()
  await expect(page).toHaveURL(/\/requests\?.*category=/)
  await expect(page.getByText('Created:', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})

// index.html sets `interactive-widget` for Chromium's soft keyboard. WebKit does not
// know the key, ignores it and says so as a console error; nothing else is excused.
const webkitViewportNotice =
  'Viewport argument key "interactive-widget" not recognized and ignored.'

test('design system grid and command palette', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text() !== webkitViewportNotice)
      errors.push(message.text())
  })
  await page.goto('/design-system?tab=patterns')
  await expect(page.getByText(/10,000 rows/)).toBeVisible()
  await page.getByLabel('Group by').click()
  await page.getByRole('option', { name: 'Region' }).click()
  await expect(
    page.getByRole('button', { name: /North \(\d+\)/ }),
  ).toBeVisible()
  // Phones have no shortcut; the header search button opens the same palette.
  if ((page.viewportSize()?.width ?? 1280) < 768)
    await headerControl(page, 'Search or jump to…', /^Search or jump to/)
  else await page.keyboard.press('ControlOrMeta+k')
  await page.getByPlaceholder('Type a page or action…').fill('Reports')
  await page.getByRole('option', { name: 'Reports', exact: true }).click()
  await expect(page).toHaveURL(/\/reports/)
  expect(errors).toEqual([])
})

test('owner search, column pinning and stable scroll on in-page changes', async ({
  page,
}) => {
  await page.goto('/requests')
  await page.getByRole('button', { name: /^Filters/ }).click()
  await page.getByRole('searchbox', { name: /Search Owner/ }).fill('karim')
  await page.getByRole('checkbox', { name: /Karim Mansour/ }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('list', { name: 'Filters' })).toContainText(
    'Karim Mansour',
  )
  // Phones show pinned columns over the scrolled area; pinning is a wider-screen task.
  if ((page.viewportSize()?.width ?? 1280) >= 768) {
    await page.getByRole('button', { name: 'Owner', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Pin to start' }).click()
    await expect(
      page.getByRole('button', { name: /^Owner\s*, pinned/ }),
    ).toBeVisible()
  }
  await page.goto('/reports')
  await page
    .getByRole('tab', { name: 'Owner', exact: true })
    .scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(0)
  await page.getByRole('tab', { name: 'Owner', exact: true }).click()
  await expect(page).toHaveURL(/breakdown=owner/)
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before / 2)
})
