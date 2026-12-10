import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { UnsavedChangesGuard } from './unsaved-changes'

const blocker = vi.hoisted(() => ({
  status: 'blocked' as 'blocked' | 'idle',
  proceed: vi.fn(),
  reset: vi.fn(),
  options: undefined as
    | undefined
    | {
        shouldBlockFn: (args: { action: string }) => boolean
        enableBeforeUnload: () => boolean
      },
}))
vi.mock('@tanstack/react-router', () => ({
  useBlocker: (options: typeof blocker.options) => {
    blocker.options = options
    return blocker
  },
}))
beforeEach(() => {
  blocker.proceed.mockClear()
  blocker.reset.mockClear()
})

test('blocks navigation and closing the tab only while there is unsaved work', () => {
  const { rerender } = render(<UnsavedChangesGuard when={false} />)
  expect(blocker.options!.shouldBlockFn({ action: 'PUSH' })).toBe(false)
  expect(blocker.options!.enableBeforeUnload()).toBe(false)
  rerender(<UnsavedChangesGuard when />)
  expect(blocker.options!.shouldBlockFn({ action: 'PUSH' })).toBe(true)
  expect(blocker.options!.enableBeforeUnload()).toBe(true)
  expect(blocker.options!.shouldBlockFn({ action: 'BACK' })).toBe(true)
})

test('keep editing stays on the page; discard leaves it', () => {
  render(<UnsavedChangesGuard when />)
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'Discard unsaved changes?',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(blocker.reset).toHaveBeenCalled()
  expect(blocker.proceed).not.toHaveBeenCalled()
  blocker.reset.mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
  // Proceed is decided first; the close that follows cannot cancel it.
  expect(blocker.proceed).toHaveBeenCalledTimes(1)
  expect(blocker.proceed.mock.invocationCallOrder[0]).toBeLessThan(
    blocker.reset.mock.invocationCallOrder[0] ?? Infinity,
  )
})
