import { useEffect, useState } from 'react'

const editable = (node: EventTarget | null) =>
  node instanceof HTMLElement &&
  (node.isContentEditable ||
    node instanceof HTMLTextAreaElement ||
    (node instanceof HTMLInputElement &&
      !['button', 'checkbox', 'radio', 'range', 'submit', 'file'].includes(
        node.type,
      )))

/**
 * Tracks the on-screen keyboard on touch devices: whether a text field has focus,
 * and how much of the layout viewport the keyboard covers (`inset`, in px). With
 * `interactive-widget=resizes-content` (Chromium) the page already shrinks and
 * the inset stays 0; Safari overlays the keyboard, so the inset lifts bars above it.
 */
export function useSoftKeyboard() {
  const [state, setState] = useState({ open: false, inset: 0 })
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    const viewport = window.visualViewport
    let focused = editable(document.activeElement)
    const update = () => {
      const inset = viewport
        ? Math.max(
            0,
            Math.round(
              window.innerHeight - viewport.height - viewport.offsetTop,
            ),
          )
        : 0
      setState((current) =>
        current.open === focused && current.inset === inset
          ? current
          : { open: focused, inset },
      )
    }
    let pressing = false
    let pending = false
    const settle = () => {
      pending = false
      focused = editable(document.activeElement)
      update()
    }
    const onFocusOut = () => {
      // A press that moves focus (tapping Save) must land before bars move back
      // into place, or the release would hit whatever slid under the finger.
      if (pressing) pending = true
      // Focus moving between fields keeps the keyboard up.
      else setTimeout(settle, 50)
    }
    const onFocusIn = (event: FocusEvent) => {
      if (editable(event.target)) {
        focused = true
        update()
      } else onFocusOut()
    }
    const onPointerDown = () => {
      pressing = true
    }
    const onPointerUp = () => {
      pressing = false
      // After the click this release produces.
      if (pending) setTimeout(settle, 50)
    }
    update()
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointerup', onPointerUp, true)
    window.addEventListener('pointercancel', onPointerUp, true)
    viewport?.addEventListener('resize', update)
    viewport?.addEventListener('scroll', update)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointerup', onPointerUp, true)
      window.removeEventListener('pointercancel', onPointerUp, true)
      viewport?.removeEventListener('resize', update)
      viewport?.removeEventListener('scroll', update)
    }
  }, [])
  return state
}
