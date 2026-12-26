import { expect, test, type Locator, type Page } from '@playwright/test'

// The main flow with the keyboard alone: no clicks, every control reached with
// Tab, and focus back on the trigger whenever a dialog or sheet closes.
test.skip(({ isMobile }) => isMobile, 'Hardware keyboard flows.')

/** Presses Tab until `target` has focus; fails if it is not in the tab order. */
async function tabTo(page: Page, target: Locator, limit = 60) {
  for (let step = 0; step < limit; step++) {
    if (await target.evaluate((node) => node === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Not reachable with Tab: ${target}`)
}

const focused = (target: Locator) =>
  expect
    .poll(() => target.evaluate((node) => node === document.activeElement))
    .toBe(true)

test('creates, saves, submits and approves a request with the keyboard only', async ({
  page,
}) => {
  await page.goto('/requests')
  await expect(
    page.getByRole('heading', { name: 'Requests', level: 1 }),
  ).toBeVisible()

  // A sheet returns focus to the button that opened it.
  const filters = page.getByRole('button', { name: /^Filters/ })
  await tabTo(page, filters)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await focused(filters)

  await tabTo(
    page,
    page.getByRole('link', { name: 'New request', exact: true }),
  )
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'New request', level: 1 }),
  ).toBeVisible()

  await tabTo(page, page.getByLabel('Request', { exact: true }))
  await page.keyboard.type('Keyboard only purchase')
  const category = page.getByLabel('Category', { exact: true })
  await tabTo(page, category)
  await page.keyboard.press('Enter')
  const services = page.getByRole('option', { name: 'Services' })
  await expect(services).toBeVisible()
  while (!(await services.evaluate((node) => node === document.activeElement)))
    await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(category).toContainText('Services')
  await focused(category)
  await tabTo(page, page.getByLabel('Amount', { exact: true }))
  await page.keyboard.type('75')

  await tabTo(page, page.getByRole('button', { name: 'Save draft' }))
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Keyboard only purchase' }),
  ).toBeVisible()

  await tabTo(page, page.getByRole('button', { name: 'Submit for approval' }))
  await page.keyboard.press('Enter')
  await expect(
    page.getByText('Request submitted for approval.', { exact: true }),
  ).toBeVisible()

  // A confirmation dismissed with Escape returns focus to its trigger.
  const approve = page.getByRole('button', { name: 'Approve request' })
  await tabTo(page, approve)
  await page.keyboard.press('Enter')
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toContainText('Keyboard only purchase')
  await page.keyboard.press('Escape')
  await expect(confirm).toBeHidden()
  await focused(approve)

  await page.keyboard.press('Enter')
  await expect(confirm).toBeVisible()
  await tabTo(page, confirm.getByRole('button', { name: 'Approve request' }), 5)
  await page.keyboard.press('Enter')
  await expect(
    page.getByText('Request approved.', { exact: true }),
  ).toBeVisible()
})
