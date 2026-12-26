import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { AmountConfirm } from './amount-confirm'
import { MoneyInput } from './money-input'
import { StatusBadge } from './status-badge'
import { Stepper } from './stepper'
import { Timeline } from './timeline'

test('the stepper marks the current step and tells states apart without color', () => {
  const select = vi.fn()
  render(
    <Stepper
      label="Lifecycle"
      onSelect={select}
      steps={[
        { label: 'Draft', state: 'done' },
        { label: 'Approval', state: 'current' },
        { label: 'Ordered', state: 'upcoming' },
      ]}
    />,
  )
  const steps = within(
    screen.getByRole('list', { name: 'Lifecycle' }),
  ).getAllByRole('listitem')
  expect(steps[1]).toHaveAttribute('aria-current', 'step')
  // Done shows a check icon, upcoming its number: shape, not only color.
  expect(steps[0]!.querySelector('svg')).not.toBeNull()
  expect(steps[2]).toHaveTextContent('3')
  // Done steps are links back (a wizard's review); others are not.
  fireEvent.click(screen.getByRole('button', { name: 'Draft' }))
  expect(select).toHaveBeenCalledWith(0)
  expect(screen.queryByRole('button', { name: 'Ordered' })).toBeNull()
})

test('a status badge always carries its wording', () => {
  render(<StatusBadge tone="danger">Overdue</StatusBadge>)
  expect(screen.getByText('Overdue')).toHaveAttribute('data-tone', 'danger')
})

test('the timeline names the actor and the exact time', () => {
  render(
    <Timeline
      label="History"
      events={[
        {
          id: 'e1',
          title: 'Approved',
          actor: 'Omar Haddad',
          at: '2026-01-05T09:00:00.000Z',
        },
      ]}
    />,
  )
  const item = screen.getByRole('listitem')
  expect(item).toHaveTextContent('Omar Haddad')
  expect(item.querySelector('time')).toHaveAttribute(
    'datetime',
    '2026-01-05T09:00:00.000Z',
  )
})

test('the money input turns Arabic digits into a plain amount as the user types', () => {
  function Field() {
    const [value, setValue] = useState('')
    return (
      <>
        <MoneyInput
          aria-label="Amount"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <output>{value}</output>
      </>
    )
  }
  render(<Field />)
  fireEvent.change(screen.getByLabelText('Amount'), {
    target: { value: '١٢٥٠٫٥' },
  })
  expect(screen.getByRole('status')).toHaveTextContent('1250.5')
})

test('confirming cash needs the acknowledgement when one is asked', () => {
  const confirm = vi.fn()
  render(
    <AmountConfirm
      open
      onOpenChange={() => undefined}
      title="Did you take the money?"
      amount={125_000}
      acknowledge="I counted the cash"
      confirmLabel="Record payment"
      onConfirm={confirm}
    />,
  )
  const record = screen.getByRole('button', { name: 'Record payment' })
  expect(record).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: 'I counted the cash' }))
  expect(record).toBeEnabled()
  fireEvent.click(record)
  expect(confirm).toHaveBeenCalledTimes(1)
})
