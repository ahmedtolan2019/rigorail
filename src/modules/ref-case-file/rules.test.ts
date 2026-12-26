import { expect, test } from 'vitest'
import {
  canRecordVisit,
  emptyVisitDraft,
  fileHistory,
  firstInvalidStep,
  followUpState,
  isUnderWarranty,
  statusAfterVisit,
  stepErrors,
  suggestedFollowUp,
  toVisitInput,
  visitCharges,
  type VisitDraft,
} from './rules'

const today = '2026-06-15'
const complete: VisitDraft = {
  ...emptyVisitDraft({ equipment: [] }),
  reason: 'repair',
  equipmentId: 'eq-1',
  technician: 'Karim Saleh',
  findings: ['leak'],
  work: 'Replaced the drain pump.',
  parts: [{ partId: 'pump', quantity: 1 }],
  labor: '١٥٠٫٥٠',
  outcome: 'follow-up',
  followUpOn: '2026-06-29',
}

test('follow-ups are due within 7 days and overdue once the day passed', () => {
  expect(followUpState(null, today)).toBe('none')
  expect(followUpState('2026-06-14', today)).toBe('overdue')
  expect(followUpState('2026-06-15', today)).toBe('due')
  expect(followUpState('2026-06-22', today)).toBe('due')
  expect(followUpState('2026-06-23', today)).toBe('scheduled')
})

test('the outcome decides the file status and the proposed follow-up', () => {
  expect(statusAfterVisit('resolved')).toBe('active')
  expect(statusAfterVisit('replace')).toBe('active')
  expect(statusAfterVisit('follow-up')).toBe('follow-up')
  expect(statusAfterVisit('parts-ordered')).toBe('follow-up')
  expect(suggestedFollowUp('follow-up', today)).toBe('2026-06-29')
  expect(suggestedFollowUp('parts-ordered', today)).toBe('2026-06-22')
  expect(suggestedFollowUp('resolved', today)).toBeNull()
  expect(canRecordVisit({ status: 'closed' })).toBe(false)
  expect(canRecordVisit({ status: 'follow-up' })).toBe(true)
})

test('warranty pays the parts and the plan pays its share of labor', () => {
  const lines = [{ quantity: 2, unitMinor: 4_500 }]
  expect(
    visitCharges({
      parts: lines,
      laborMinor: 20_000,
      reason: 'repair',
      underWarranty: true,
      plan: 'plus',
    }),
  ).toMatchObject({
    partsMinor: 9_000,
    totalMinor: 29_000,
    warrantyMinor: 9_000,
    planMinor: 10_000,
    chargedMinor: 10_000,
    cover: ['warranty', 'plan'],
  })
  expect(
    visitCharges({
      parts: lines,
      laborMinor: 20_000,
      reason: 'maintenance',
      underWarranty: false,
      plan: 'none',
    }),
  ).toMatchObject({ coveredMinor: 0, chargedMinor: 29_000, cover: [] })
  expect(isUnderWarranty({ warrantyUntil: today }, today)).toBe(true)
  expect(isUnderWarranty({ warrantyUntil: '2026-06-14' }, today)).toBe(false)
  expect(isUnderWarranty({ warrantyUntil: null }, today)).toBe(false)
})

test('each step checks only its own fields', () => {
  const empty = emptyVisitDraft({ equipment: [] })
  expect(stepErrors('reason', empty, today)).toEqual({
    reason: 'required',
    equipmentId: 'required',
    technician: 'required',
  })
  expect(stepErrors('findings', { ...complete, findings: [] }, today)).toEqual({
    findings: 'findingRequired',
  })
  expect(
    stepErrors(
      'findings',
      { ...complete, reason: 'maintenance', findings: [] },
      today,
    ),
  ).toEqual({})
  expect(
    stepErrors('work', { ...complete, work: 'ok', labor: '1.234' }, today),
  ).toEqual({ work: 'workShort', labor: 'invalidAmount' })
  expect(
    stepErrors('outcome', { ...complete, followUpOn: today }, today),
  ).toEqual({ followUpOn: 'followUpPast' })
  expect(
    stepErrors(
      'outcome',
      { ...complete, outcome: 'resolved', followUpOn: null },
      today,
    ),
  ).toEqual({})
})

test('a complete draft becomes the request body; an incomplete one names its step', () => {
  expect(firstInvalidStep(complete, today)).toBeUndefined()
  expect(firstInvalidStep({ ...complete, work: '' }, today)).toBe('work')
  expect(toVisitInput(complete, 4)).toMatchObject({
    laborMinor: 15_050,
    followUpOn: '2026-06-29',
    version: 4,
  })
  expect(
    toVisitInput({ ...complete, outcome: 'resolved' }, 4).followUpOn,
  ).toBeNull()
  // One unit: the wizard picks it.
  expect(
    emptyVisitDraft({
      equipment: [
        {
          id: 'only',
          kind: 'oven',
          brand: 'Kesta',
          model: 'Range',
          serial: 'OV1',
          installedOn: today,
          warrantyUntil: null,
        },
      ],
    }).equipmentId,
  ).toBe('only')
})

test('history is newest first and ends with the opening', () => {
  const events = fileHistory({
    since: '2024-01-01',
    visits: [
      {
        id: 'v1',
        reference: 'VS-1',
        at: '2026-05-01T10:00:00.000Z',
        technician: 'Karim Saleh',
        reason: 'repair',
        equipmentId: 'eq',
        findings: [],
        findingsNote: '',
        work: 'x',
        parts: [],
        laborMinor: 0,
        chargedMinor: 0,
        coveredMinor: 0,
        outcome: 'resolved',
        followUpOn: null,
      },
    ],
    notes: [
      { id: 'n1', at: '2026-06-01T10:00:00.000Z', author: 'Sara', text: 'hi' },
    ],
    attachments: [],
  })
  expect(events.map((event) => event.kind)).toEqual(['note', 'visit', 'opened'])
})
