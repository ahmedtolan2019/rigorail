import { create } from 'zustand'
import { appConfig } from '../config'

// Module-level on purpose: a persona switch remounts the session scope and the
// shell, and presenter state (panel, cycle progress) must survive that.

export type RunStatus =
  'preparing' | 'ready' | 'acting' | 'paused' | 'takeover' | 'failed' | 'done'

export interface Run {
  cycleId: string
  /** The live step: actions up to here have happened. */
  index: number
  /** The step being shown; below `index` while reviewing earlier steps. */
  viewIndex: number
  status: RunStatus
  /** Why the step stopped, when `status` is 'failed'. */
  failure?: { phase: 'prepare' | 'action' | 'until'; message: string }
}

export interface CheckResult {
  cycle: string
  step: string
  ok: boolean
  error?: string
}

export type PresenterTab = 'screen' | 'cycles' | 'map'

interface PresenterState {
  active: boolean
  panelOpen: boolean
  tab: PresenterTab
  /** Step mode is the default; auto-advance is opt-in. */
  auto: boolean
  run: Run | null
  /** Element highlighted for the current step. */
  target: Element | null
  /** Last synthetic click position, drawn as a brief ripple. */
  ripple: { x: number; y: number; at: number } | null
  checking: boolean
  results: CheckResult[] | null
}

const storageKey = `${appConfig.id}:presenter`
function readActive() {
  try {
    return localStorage.getItem(storageKey) === 'on'
  } catch {
    return false
  }
}

export const usePresenter = create<PresenterState>(() => ({
  active: readActive(),
  panelOpen: true,
  tab: 'screen',
  auto: false,
  run: null,
  target: null,
  ripple: null,
  checking: false,
  results: null,
}))

export function setActive(active: boolean) {
  try {
    if (active) localStorage.setItem(storageKey, 'on')
    else localStorage.removeItem(storageKey)
  } catch {
    /* Presenter mode still works for this page load. */
  }
  // Opening presenter mode shows the panel; repeating the request keeps its state.
  if (active === usePresenter.getState().active) return
  usePresenter.setState(active ? { active, panelOpen: true } : { active })
}

export function updateRun(patch: Partial<Run>) {
  const run = usePresenter.getState().run
  if (run) usePresenter.setState({ run: { ...run, ...patch } })
}
