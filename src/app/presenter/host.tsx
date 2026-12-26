import { lazy, Suspense, useEffect } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useServices } from '@/shared/api/services'
import { registerEnvironment } from './env'
import { setActive, usePresenter, type CheckResult } from './store'

// Presenter entry, loaded by the shell in demo builds only. It stays tiny: it owns
// activation and the player environment and lazy-loads the panel and player.
const PresenterUi = lazy(() => import('./ui'))
const loadPlayer = () => import('./player')
let urlRead = false

declare global {
  interface Window {
    /** Demo builds only: `await window.__presenter.check()` plays every cycle. */
    __presenter?: {
      check: () => Promise<CheckResult[]>
      start: (cycleId: string) => Promise<void>
      stop: () => Promise<void>
    }
  }
}

function toggle() {
  const { active, run } = usePresenter.getState()
  if (active && run) void loadPlayer().then((player) => player.stop())
  setActive(!active)
}

export default function PresenterHost() {
  const router = useRouter()
  const services = useServices()
  const { i18n } = useTranslation()
  const active = usePresenter((state) => state.active)
  useEffect(
    () =>
      registerEnvironment({
        router,
        services,
        language: () => i18n.language,
      }),
    [router, services, i18n],
  )
  useEffect(() => {
    // Once per page load: a persona switch remounts the host mid-cycle.
    if (urlRead) return
    urlRead = true
    const flag = new URLSearchParams(window.location.search).get('presenter')
    if (flag === '1') setActive(true)
    else if (flag === '0') setActive(false)
  }, [])
  useEffect(() => {
    // A raw listener, not useShortcut: presenter keys never appear in the `?` help.
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !event.altKey ||
        !event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.code !== 'KeyP'
      )
        return
      event.preventDefault()
      const { active, run } = usePresenter.getState()
      if (active && run) {
        document
          .querySelector<HTMLElement>(
            '[data-presenter-toolbar] button:not(:disabled)',
          )
          ?.focus()
        return
      }
      toggle()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])
  useEffect(() => {
    window.__presenter = {
      check: async () => {
        setActive(true)
        return (await loadPlayer()).check()
      },
      start: async (cycleId) => {
        setActive(true)
        ;(await loadPlayer()).start(cycleId)
      },
      stop: async () => (await loadPlayer()).stop(),
    }
    return () => {
      delete window.__presenter
    }
  }, [])
  return active ? (
    <Suspense fallback={null}>
      <PresenterUi />
    </Suspense>
  ) : null
}
