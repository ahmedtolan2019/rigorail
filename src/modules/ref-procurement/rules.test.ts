import { describe, expect, test } from 'vitest'
import {
  approvalLevelsFor,
  bestQuotes,
  choiceProblem,
  estimateTotal,
  inputTotal,
  isEditable,
  nextAction,
  receiptProblems,
  receivedShare,
  stageStates,
  statusAfterReceipt,
  urgency,
} from './rules'
import type { Quote } from './schema'

const lines = [
  { id: 'a', quantity: 40, estimateMinor: 1850, received: 0 },
  { id: 'b', quantity: 6, estimateMinor: 32_000, received: 0 },
]
const quote = (id: string, leadDays: number, a: number, b: number): Quote => ({
  id,
  supplier: id,
  leadDays,
  prices: { a, b },
  validUntil: '2026-02-01',
})
const quotes = [
  quote('cheap', 9, 1700, 30_000),
  quote('fast', 2, 1900, 33_000),
  quote('middle', 5, 1800, 31_500),
]

describe('totals and approval levels', () => {
  test('estimates multiply quantity by unit price', () => {
    expect(estimateTotal(lines)).toBe(40 * 1850 + 6 * 32_000)
  })
  test('the form total reads typed text, Arabic digits included, and skips bad lines', () => {
    expect(
      inputTotal([
        { quantity: '40', price: '18.50' },
        { quantity: '6', price: '٣٢٠' },
        { quantity: 'x', price: '10' },
      ]),
    ).toBe(266_000)
  })
  test('finance approves only above the threshold', () => {
    expect(approvalLevelsFor(250_000)).toEqual(['department'])
    expect(approvalLevelsFor(250_001)).toEqual(['department', 'finance'])
  })
})

describe('workflow', () => {
  test('only drafts are editable', () => {
    expect(isEditable()).toBe(true)
    expect(isEditable({ status: 'draft' })).toBe(true)
    expect(isEditable({ status: 'approval' })).toBe(false)
  })
  test('each status offers one next step with its permission', () => {
    const base = { approvals: [], choice: undefined }
    expect(nextAction({ ...base, status: 'draft' })?.action).toBe('submit')
    expect(
      nextAction({
        ...base,
        status: 'approval',
        approvals: [
          { level: 'department', state: 'approved' },
          { level: 'finance', state: 'pending' },
        ],
      }),
    ).toMatchObject({ action: 'approve', level: 'finance' })
    expect(nextAction({ ...base, status: 'quoting' })?.action).toBe('choose')
    expect(
      nextAction({ ...base, status: 'quoting', choice: { quoteId: 'x' } })
        ?.action,
    ).toBe('order')
    expect(nextAction({ ...base, status: 'partial' })?.action).toBe('receive')
    expect(nextAction({ ...base, status: 'received' })).toBeUndefined()
    expect(nextAction({ ...base, status: 'rejected' })).toBeUndefined()
  })
  test('the lifecycle marks done, current and blocked stages', () => {
    expect(stageStates('quoting').map((stage) => stage.state)).toEqual([
      'done',
      'done',
      'current',
      'upcoming',
      'upcoming',
    ])
    expect(stageStates('rejected')[1]!.state).toBe('blocked')
    expect(
      stageStates('received').every((stage) => stage.state === 'done'),
    ).toBe(true)
  })
})

describe('quotes', () => {
  test('cheapest and fastest are found on the whole order', () => {
    expect(bestQuotes(quotes, lines)).toEqual({
      cheapest: 'cheap',
      fastest: 'fast',
    })
    expect(bestQuotes([], lines).cheapest).toBeUndefined()
  })
  test('a choice other than the cheapest needs a reason', () => {
    const args = { quotes, lines, reason: '' }
    expect(choiceProblem({ ...args, quoteId: undefined })).toBe('missing')
    expect(choiceProblem({ ...args, quoteId: 'cheap' })).toBeUndefined()
    expect(choiceProblem({ ...args, quoteId: 'fast' })).toBe('reason')
    expect(
      choiceProblem({
        ...args,
        quoteId: 'fast',
        reason: 'Needed before the weekend event',
      }),
    ).toBeUndefined()
  })
})

describe('receiving', () => {
  const ordered = [
    { id: 'a', quantity: 40, received: 30 },
    { id: 'b', quantity: 6, received: 0 },
  ]
  test('a receipt cannot be empty or exceed what is outstanding', () => {
    expect(receiptProblems(ordered, {}).empty).toBe(true)
    expect(receiptProblems(ordered, { a: 11 }).over).toEqual(['a'])
    expect(receiptProblems(ordered, { a: 10, b: 2 }).ok).toBe(true)
  })
  test('the order is received once every line is complete', () => {
    expect(statusAfterReceipt(ordered, { a: 10, b: 2 })).toBe('partial')
    expect(statusAfterReceipt(ordered, { a: 10, b: 6 })).toBe('received')
    expect(receivedShare(ordered)).toBeCloseTo(30 / 46)
  })
  test('needed-by dates at risk are flagged until received', () => {
    const today = '2026-01-10'
    expect(urgency({ status: 'ordered', neededBy: '2026-01-09' }, today)).toBe(
      'late',
    )
    expect(urgency({ status: 'approval', neededBy: '2026-01-12' }, today)).toBe(
      'soon',
    )
    expect(
      urgency({ status: 'ordered', neededBy: '2026-01-20' }, today),
    ).toBeUndefined()
    expect(
      urgency({ status: 'received', neededBy: '2026-01-01' }, today),
    ).toBeUndefined()
  })
})
