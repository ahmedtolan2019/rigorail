import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { UnsavedChangesGuard } from './unsaved-changes'

type Blocker = {
  blockerFn: (args: {
    action: string
    currentLocation: unknown
    nextLocation: unknown
  }) => boolean
  enableBeforeUnload: () => boolean
}
const history = vi.hoisted(() => ({
  blocker: undefined as undefined | Blocker,
  block: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  go: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
}))
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ history }),
}))
const at = (index: number, href = `/page-${index}`) => ({
  href,
  state: { __TSR_index: index },
})
function navigate(action: string, to = at(1)) {
  let blocked = false
  act(() => {
    blocked = history.blocker!.blockerFn({
      action,
      currentLocation: at(2),
      nextLocation: to,
    })
  })
  return blocked
}
const dialog = () => screen.queryByRole('alertdialog')
beforeEach(() => {
  history.block.mockImplementation((blocker: Blocker) => {
    history.blocker = blocker
    return () => undefined
  })
})

test('blocks navigation and closing the tab only while there is unsaved work', () => {
  const { rerender } = render(<UnsavedChangesGuard when={false} />)
  expect(navigate('PUSH')).toBe(false)
  expect(history.blocker!.enableBeforeUnload()).toBe(false)
  rerender(<UnsavedChangesGuard when />)
  expect(history.blocker!.enableBeforeUnload()).toBe(true)
  expect(navigate('BACK')).toBe(true)
  expect(dialog()).toHaveTextContent('Discard unsaved changes?')
})

test('keep editing stays on the page; discard replays the navigation', () => {
  render(<UnsavedChangesGuard when />)
  navigate('PUSH', at(3, '/reports'))
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(dialog()).toBeNull()
  expect(history.push).not.toHaveBeenCalled()
  navigate('PUSH', at(3, '/reports'))
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
  expect(history.push).toHaveBeenCalledWith(
    '/reports',
    { __TSR_index: 3 },
    { ignoreBlocker: true },
  )
  navigate('BACK')
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
  expect(history.back).toHaveBeenCalledWith({ ignoreBlocker: true })
  navigate('GO', at(0))
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
  expect(history.go).toHaveBeenCalledWith(-2, { ignoreBlocker: true })
})

test('back pressed again while the question is open keeps editing instead of leaving', () => {
  render(<UnsavedChangesGuard when />)
  expect(navigate('BACK')).toBe(true)
  expect(dialog()).not.toBeNull()
  // The second back is refused too, and dismisses the question.
  expect(navigate('BACK')).toBe(true)
  expect(dialog()).toBeNull()
  expect(history.back).not.toHaveBeenCalled()
})
