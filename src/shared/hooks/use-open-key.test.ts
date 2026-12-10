import { renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { useLastDefined, useOpenKey } from './use-open-key'

test('the key changes on every opening, not on closing', () => {
  const { result, rerender } = renderHook(({ open }) => useOpenKey(open), {
    initialProps: { open: false },
  })
  const closed = result.current
  rerender({ open: true })
  const first = result.current
  expect(first).not.toBe(closed)
  rerender({ open: false })
  expect(result.current).toBe(first)
  rerender({ open: true })
  expect(result.current).not.toBe(first)
})

test('a closing dialog keeps its last record', () => {
  const { result, rerender } = renderHook(
    ({ value }) => useLastDefined<string>(value),
    { initialProps: { value: null as string | null } },
  )
  expect(result.current).toBeNull()
  rerender({ value: 'REQ-1042' })
  expect(result.current).toBe('REQ-1042')
  rerender({ value: null })
  expect(result.current).toBe('REQ-1042')
})
