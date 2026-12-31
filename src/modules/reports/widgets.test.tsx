import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import i18n from '@/shared/i18n/core'
import type { RequestReport } from './schema'
import { Kpis } from './widgets'

const report: RequestReport = {
  from: '2026-10-03',
  to: '2026-12-31',
  bucket: 'week',
  totals: {
    count: 65,
    amountMinor: 7_960_000,
    approvedCount: 39,
    approvedAmountMinor: 4_940_000,
    approvalRate: 0.72,
    cycleDays: 5.6,
  },
  previous: null,
  series: [],
  byStatus: { draft: 11, pending: 15, approved: 39 },
  breakdown: { category: [], owner: [] },
  owners: [],
}

afterEach(() => act(async () => void (await i18n.changeLanguage('en'))))

test('Arabic amounts can wrap between words, so a phone card never cuts them', async () => {
  await act(async () => void (await i18n.changeLanguage('ar')))
  render(<Kpis report={report} />)
  // The formatter joins "79.6 ألف US$" with no-break spaces, which cannot wrap.
  // Read textContent directly: toHaveTextContent turns those into plain spaces.
  const [requested, approved] = screen
    .getAllByText(/ألف/)
    .map((element) => element.textContent)
  expect(requested).toMatch(/79\.6 ألف US\$/)
  expect(approved).toMatch(/49\.4 ألف US\$/)
})
