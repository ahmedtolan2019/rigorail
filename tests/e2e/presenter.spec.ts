import { expect, test } from '@playwright/test'

// Presenter mode is demo-only (docs/presenter.md). The self-check plays every
// cycle through the real UI; this spec also checks activation and the RTL caption.
type Presenter = Window & {
  __presenter?: {
    check: () => Promise<{ cycle: string; step: string; ok: boolean }[]>
  }
}

test('presenter activates by key or URL and stays out of the shortcut help', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Presenter mode is a desktop presenting tool.')
  await page.goto('/requests')
  await expect(page.getByRole('heading', { name: 'Requests' })).toBeVisible()
  await page.keyboard.press('Shift+?')
  await expect(
    page.getByRole('dialog', { name: 'Keyboard shortcuts' }),
  ).not.toContainText('Presenter')
  await page.keyboard.press('Escape')

  await page.keyboard.press('Alt+Shift+KeyP')
  const panel = page.getByRole('complementary', { name: 'Presenter' })
  await expect(panel).toBeVisible()
  await expect(
    panel.getByRole('heading', { name: 'Requests list' }),
  ).toBeVisible()
  // The panel follows navigation.
  await page.getByRole('link', { name: 'Reports' }).first().click()
  await expect(
    panel.getByRole('heading', { name: 'Spend reports' }),
  ).toBeVisible()

  // Activation persists across reloads until the presenter exits.
  await page.reload()
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: 'Exit presenter mode' }).click()
  await expect(panel).toBeHidden()
  await page.goto('/requests?presenter=1')
  await expect(panel).toBeVisible()
})

test('every cycle passes the self-check', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Presenter mode is a desktop presenting tool.')
  test.setTimeout(90_000)
  await page.goto('/requests')
  await expect(page.getByRole('heading', { name: 'Requests' })).toBeVisible()
  await page.waitForFunction(() => Boolean((window as Presenter).__presenter))
  const results = await page.evaluate(() =>
    (window as Presenter).__presenter!.check(),
  )
  expect(results.length).toBeGreaterThan(0)
  expect(results.filter((result) => !result.ok)).toEqual([])
})

test('a cycle plays in Arabic with a right-to-left caption and toolbar', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Presenter mode is a desktop presenting tool.')
  await page.addInitScript(() =>
    localStorage.setItem('rigorail:language', 'ar'),
  )
  await page.goto('/requests?presenter=1')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  const panel = page.getByRole('complementary', { name: 'وضع العرض' })
  await panel.getByRole('tab', { name: 'الدورات' }).click()
  await panel.getByRole('button', { name: 'تشغيل' }).click()

  const caption = page.locator('[data-presenter-caption]')
  await expect(caption).toContainText('الخطوة 1 من 11')
  await expect(caption).toContainText('يفتح الموظف قائمة الطلبات.')
  await expect(caption).toHaveCSS('direction', 'rtl')
  const toolbar = page.getByRole('toolbar', { name: 'أدوات التحكم في الدورة' })
  await expect(toolbar).toBeVisible()

  // Clicker keys work; the player clicks "New request" for the presenter.
  await page.keyboard.press('PageDown')
  await expect(caption).toContainText('الخطوة 2 من 11')
  await page.keyboard.press('PageDown')
  await expect(page).toHaveURL(/\/requests\/new/)
  await expect(caption).toContainText('الخطوة 3 من 11')

  // Back re-shows the earlier explanation without undoing it.
  await page.keyboard.press('PageUp')
  await expect(caption).toContainText('الخطوة 2 من 11')
  await expect(caption).toContainText('حدث بالفعل')

  // Alt+Shift+P focuses the controls while a cycle is active.
  await page.keyboard.press('Alt+Shift+KeyP')
  await expect(toolbar.getByRole('button').first()).toBeFocused()
  await toolbar.getByRole('button', { name: 'إيقاف', exact: true }).click()
  await expect(toolbar).toBeHidden()
})

test('an app dialog opened mid-cycle keeps Escape and the step announcements', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Hardware keyboard shortcuts.')
  await page.goto('/requests?presenter=1')
  const panel = page.getByRole('complementary', { name: 'Presenter' })
  await panel.getByRole('tab', { name: 'Cycles' }).click()
  await panel.getByRole('button', { name: 'Play' }).first().click()
  const toolbar = page.getByRole('toolbar', { name: 'Cycle controls' })
  await expect(toolbar).toBeVisible()

  await page.keyboard.press('Shift+?')
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(help).toBeVisible()
  // The modal hides the app from assistive technology, not the presenter.
  await expect(toolbar).toBeVisible()
  // Role queries skip aria-hidden nodes, so these fail if the modal hid them.
  for (const name of ['Next', 'Pause'])
    await expect(toolbar.getByRole('button', { name })).toBeVisible()
  await expect(toolbar.locator('[aria-live="polite"]')).toContainText(
    'Step 1 of',
  )
  // Escape belongs to the app dialog; the cycle keeps running.
  await page.keyboard.press('Escape')
  await expect(help).toBeHidden()
  await expect(toolbar).toBeVisible()

  // Presenter clicks never dismiss an open app dialog.
  await page.keyboard.press('Shift+?')
  await expect(help).toBeVisible()
  await toolbar.getByRole('button', { name: 'Pause' }).click()
  await expect(help).toBeVisible()
})
