import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
// The app binds i18n to React in main.tsx; tests get the same binding here.
import '@/shared/i18n/web'

// jsdom has no matchMedia. Default to a wide screen with a fine pointer and no
// motion preference; tests that need another answer stub it.
if (typeof window !== 'undefined' && !window.matchMedia)
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) satisfies MediaQueryList

afterEach(() => {
  cleanup()
  if (typeof document !== 'undefined') {
    localStorage.clear()
    document.documentElement.className = ''
    document.documentElement.style.colorScheme = ''
  }
  vi.unstubAllGlobals()
})
