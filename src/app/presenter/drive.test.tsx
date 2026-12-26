import { useState } from 'react'
import { render, screen, waitFor as settled } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { Button } from '@/shared/ui/button'
import { Combobox } from '@/shared/ui/combobox'
import { ConfirmAction } from '@/shared/ui/confirm-action'
import { Input } from '@/shared/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { choose, click, fill } from './drive'

// The player drives real shared controls with synthetic events. jsdom has no
// layout, so give every element a box and stub the APIs Radix calls.
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 20),
  ] as unknown as DOMRectList)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 20),
  )
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.hasPointerCapture = vi.fn(() => false)
  Element.prototype.releasePointerCapture = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

test('click activates a Button and submits its form', async () => {
  const onClick = vi.fn()
  const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
  render(
    <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
      <Button type="button" onClick={onClick}>
        Plain
      </Button>
      <Button type="submit">Save</Button>
    </form>,
  )
  click(screen.getByRole('button', { name: 'Plain' }))
  expect(onClick).toHaveBeenCalledOnce()
  click(screen.getByRole('button', { name: 'Save' }))
  expect(onSubmit).toHaveBeenCalledOnce()
})

test('fill types into a controlled Input through React', async () => {
  function Field() {
    const [value, setValue] = useState('')
    return (
      <>
        <Input
          aria-label="Title"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <output>{value}</output>
      </>
    )
  }
  render(<Field />)
  await fill(screen.getByRole('textbox', { name: 'Title' }), 'Laptops')
  expect(screen.getByRole('status')).toHaveTextContent('Laptops')
  // A wrapper target fills its inner field, instantly in self-check mode.
  const wrapper = screen.getByRole('textbox').parentElement!
  await fill(wrapper, 'Monitors', { instant: true })
  expect(screen.getByRole('status')).toHaveTextContent('Monitors')
})

test('choose opens a Select and picks the option by its visible text', async () => {
  function Category() {
    const [value, setValue] = useState('equipment')
    return (
      <>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger aria-label="Category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="equipment">Equipment</SelectItem>
            <SelectItem value="software">Software</SelectItem>
          </SelectContent>
        </Select>
        <output>{value}</output>
      </>
    )
  }
  render(<Category />)
  await choose(screen.getByRole('combobox', { name: 'Category' }), 'Software')
  await settled(() =>
    expect(screen.getByRole('status')).toHaveTextContent('software'),
  )
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
})

test('choose picks an option in a searchable Combobox', async () => {
  function Owner() {
    const [value, setValue] = useState<string | null>(null)
    return (
      <>
        <Combobox
          aria-label="Owner"
          value={value}
          onChange={setValue}
          options={[
            { value: 'sam', label: 'Sam Taylor' },
            { value: 'lina', label: 'Lina Farouk' },
          ]}
        />
        <output>{value}</output>
      </>
    )
  }
  render(<Owner />)
  await choose(screen.getByRole('combobox', { name: 'Owner' }), 'Lina Farouk')
  await settled(() =>
    expect(screen.getByRole('status')).toHaveTextContent('lina'),
  )
})

test('click opens a ConfirmAction and confirms it', async () => {
  const onConfirm = vi.fn()
  render(
    <ConfirmAction
      title="Approve this request?"
      description="Approval is final."
      confirmLabel="Approve request"
      onConfirm={onConfirm}
    >
      <Button>Approve</Button>
    </ConfirmAction>,
  )
  click(screen.getByRole('button', { name: 'Approve' }))
  const confirm = await screen.findByRole('button', {
    name: 'Approve request',
  })
  expect(confirm).toHaveAttribute('data-guide', 'confirm-action.confirm')
  click(confirm)
  expect(onConfirm).toHaveBeenCalledOnce()
  await settled(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
  )
})
