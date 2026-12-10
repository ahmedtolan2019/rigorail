import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { create } from 'zustand'

/**
 * What the current page shows in the phone stack header: its title and at most
 * one trailing action. `PageHeader` publishes it; pages with a custom header call
 * `useScreen` themselves. The shell reads it below `md` (back chevron, centered
 * title, trailing action); desktop ignores it.
 */
export interface Screen {
  /** Short title for the bar, for example a record reference. */
  title?: string
  /** One compact control (icon button) shown at the bar's end. */
  action?: ReactNode
}

export const useScreenStore = create<Screen & { owner: object | null }>(() => ({
  owner: null,
}))

export function useScreen({ title, action }: Screen) {
  const owner = useRef({})
  useLayoutEffect(() => {
    useScreenStore.setState({ owner: owner.current, title, action })
  }, [title, action])
  useLayoutEffect(() => {
    const self = owner.current
    return () => {
      // A newer page may already own the bar; only clear what this page set.
      if (useScreenStore.getState().owner === self)
        useScreenStore.setState({
          owner: null,
          title: undefined,
          action: undefined,
        })
    }
  }, [])
}
