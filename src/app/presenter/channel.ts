import { PRESENTER_SENTINEL } from '@/shared/presenter/model'
import { withBase } from '@/shared/routing/base'
import { appConfig } from '../config'
import type { Run } from './store'

/** Same-browser channel between the app window and the notes window. */
export const channelName = `${appConfig.id}:${PRESENTER_SENTINEL}`

export type Command = 'next' | 'back' | 'pause' | 'play' | 'stop'

/** The app window is the source of truth; the notes window mirrors it. */
export interface PresenterSnapshot {
  /** Matched route paths, deepest last. */
  routes: string[]
  language: string
  run: Run | null
}

export type ChannelMessage =
  | { type: 'state'; state: PresenterSnapshot }
  | { type: 'hello' }
  | { type: 'command'; command: Command }

export function openChannel(onMessage: (message: ChannelMessage) => void) {
  if (typeof BroadcastChannel === 'undefined')
    return { post: () => undefined, close: () => undefined }
  const channel = new BroadcastChannel(channelName)
  channel.onmessage = (event: MessageEvent<ChannelMessage>) =>
    onMessage(event.data)
  return {
    post: (message: ChannelMessage) => channel.postMessage(message),
    close: () => channel.close(),
  }
}

export function openNotesWindow(view?: 'map' | 'print') {
  const search = new URLSearchParams({ presenter: 'notes' })
  if (view) search.set('view', view)
  window.open(
    withBase(`/?${search}`),
    `${appConfig.id}-presenter-notes`,
    'popup,width=1100,height=900',
  )
}
