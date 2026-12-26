import { expect, test } from 'vitest'
import { permissions } from './permissions'
import { isEditable, nextAction, saveBlock, statusAfter } from './rules'

test('only drafts and new requests are editable', () => {
  expect(isEditable()).toBe(true)
  expect(isEditable({ status: 'draft' })).toBe(true)
  expect(isEditable({ status: 'pending' })).toBe(false)
  expect(isEditable({ status: 'approved' })).toBe(false)
})

test('a draft is submitted, a pending request approved, an approved one is done', () => {
  expect(nextAction({ status: 'draft' })).toEqual({
    action: 'submit',
    permission: permissions.submit,
  })
  expect(nextAction({ status: 'pending' })).toEqual({
    action: 'approve',
    permission: permissions.approve,
  })
  expect(nextAction({ status: 'approved' })).toBeUndefined()
})

test('each action moves the request one step along the workflow', () => {
  expect(statusAfter('submit')).toBe('pending')
  expect(statusAfter('approve')).toBe('approved')
  for (const status of ['draft', 'pending'] as const) {
    const next = nextAction({ status })!
    expect(nextAction({ status: statusAfter(next.action) })).not.toEqual(next)
  }
})

test('a save is blocked when locked, unconfigured or over the limit', () => {
  const base = { amount: '150.50', limitMinor: 250000 }
  expect(saveBlock(base)).toBeUndefined()
  expect(saveBlock({ ...base, record: { status: 'draft' } })).toBeUndefined()
  // Locked wins: nothing else matters once the request left draft.
  expect(
    saveBlock({
      ...base,
      record: { status: 'pending' },
      limitMinor: undefined,
    }),
  ).toBe('locked')
  expect(saveBlock({ ...base, limitMinor: undefined })).toBe('configuration')
  expect(saveBlock({ ...base, amount: '2500.00' })).toBeUndefined()
  expect(saveBlock({ ...base, amount: '2500.01' })).toBe('limit')
})
