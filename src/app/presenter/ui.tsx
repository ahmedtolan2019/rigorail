import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { openChannel, type ChannelMessage, type Command } from './channel'
import { useMatchedRoutes } from './hooks'
import { Overlay } from './overlay'
import { Panel } from './panel'
import { back, next, pause, resume, stop } from './player'
import { usePresenter } from './store'

const commands: Record<Command, () => void> = {
  next,
  back,
  pause,
  play: resume,
  stop,
}

/**
 * Lazy presenter UI: the panel, the cycle overlay and notes window sync, in one
 * root on <body>. `data-outside-ignore` keeps presenter clicks from dismissing the
 * app's sheets and dialogs.
 */
export default function PresenterUi() {
  useNotesSync()
  useClickerKeys()
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  useStayAnnounced(root)
  return createPortal(
    <div ref={setRoot} data-presenter-root="" data-outside-ignore="">
      <Panel />
      <Overlay />
    </div>,
    document.body,
  )
}

/**
 * A modal app dialog hides the rest of the page from assistive technology
 * (`aria-hidden` plus a `data-aria-hidden` marker, from Radix's hideOthers). The
 * presenter controls and their step announcements must stay reachable while a
 * cycle drives such a dialog, so anything hidden that way inside this root is
 * revealed again. The presenter's own decorative `aria-hidden` stays untouched.
 */
function useStayAnnounced(root: HTMLElement | null) {
  useEffect(() => {
    if (!root) return
    const reveal = (node: Element) => {
      if (node.hasAttribute('data-aria-hidden'))
        node.removeAttribute('aria-hidden')
      if (node.hasAttribute('inert')) node.removeAttribute('inert')
    }
    const revealAll = () => {
      reveal(root)
      for (const node of root.querySelectorAll('[data-aria-hidden], [inert]'))
        reveal(node)
    }
    revealAll()
    const observer = new MutationObserver((records) => {
      for (const record of records)
        if (record.target instanceof Element) reveal(record.target)
    })
    observer.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-hidden', 'inert'],
    })
    return () => observer.disconnect()
  }, [root])
}
/** The app window is the source of truth; it answers the notes window's hello. */
function useNotesSync() {
  const routes = useMatchedRoutes().join('\n')
  const { i18n } = useTranslation()
  const run = usePresenter((state) => state.run)
  useEffect(() => {
    const snapshot = () => ({
      type: 'state' as const,
      state: {
        routes: routes.split('\n'),
        language: i18n.language,
        run: usePresenter.getState().run,
      },
    })
    const channel = openChannel((message: ChannelMessage) => {
      if (message.type === 'hello') channel.post(snapshot())
      if (message.type === 'command') commands[message.command]()
    })
    channel.post(snapshot())
    return () => channel.close()
  }, [routes, i18n.language, run])
}

/** PageDown/PageUp (presentation clickers), even while an app dialog traps focus. */
function useClickerKeys() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'PageDown' && event.key !== 'PageUp') return
      if (!usePresenter.getState().run || event.altKey || event.ctrlKey) return
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'PageDown') next()
      else back()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])
}
