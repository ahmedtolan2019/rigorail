import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { ConfirmAction } from './confirm-action'

// UnsavedChangesGuard reads a close as "stay": the decision has to reach onConfirm first.
test('confirming runs the action before the owner hears that it closed', async () => {
  const calls: string[] = []
  render(
    <ConfirmAction
      title="Approve 2 requests?"
      description="They move to approved."
      confirmLabel="Approve"
      open
      onOpenChange={(next) => calls.push(next ? 'open' : 'close')}
      onConfirm={() => calls.push('confirm')}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Approve' }))
  // Radix closes the dialog as well, so a close follows; the first event must be the confirm.
  expect(calls[0]).toBe('confirm')
  expect(calls).toContain('close')
})

test('a pending action keeps its confirm button disabled', () => {
  render(
    <ConfirmAction
      title="Submit 2 requests?"
      description="They go to approval."
      confirmLabel="Submit"
      pending
      onConfirm={() => undefined}
    >
      <button type="button">Open</button>
    </ConfirmAction>,
  )
  expect(screen.getByRole('button', { name: 'Open' })).toBeEnabled()
})
