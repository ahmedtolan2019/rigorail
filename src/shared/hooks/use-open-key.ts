import { useState } from 'react'

/**
 * A key that changes each time a dialog or sheet opens. Key the form inside with
 * it so every opening starts fresh, while the content stays rendered during the
 * close animation (resetting or unmounting on close makes it flash empty as it
 * fades out).
 */
export function useOpenKey(open: boolean) {
  const [key, setKey] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setKey((value) => value + 1)
  }
  return key
}

/** The last non-null value, so a closing dialog keeps showing what it showed. */
export function useLastDefined<T>(value: T | null): T | null {
  const [last, setLast] = useState(value)
  if (value !== null && value !== last) setLast(value)
  return value ?? last
}
