import { useMediaQuery } from './use-media-query'

/** Tailwind's `md` breakpoint: below it the app behaves like a phone app. */
export const MOBILE_BREAKPOINT = 768
const phoneQuery = `(max-width: ${MOBILE_BREAKPOINT - 0.02}px)`

/**
 * True below `md`. Shared primitives (modal, action menu, pickers, confirmations)
 * switch to bottom sheets with it, so modules never branch on the device. It reads
 * the media query synchronously, so a sheet never renders first as a dialog.
 */
export function useIsMobile() {
  return useMediaQuery(phoneQuery)
}
