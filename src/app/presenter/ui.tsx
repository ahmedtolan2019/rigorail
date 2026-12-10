import { useEffect } from 'react'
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

/** Lazy presenter UI: the panel, the cycle overlay and notes window sync. */
export default function PresenterUi() {
  useNotesSync()
  useClickerKeys()
  return (
    <>
      <Panel />
      <Overlay />
    </>
  )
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
