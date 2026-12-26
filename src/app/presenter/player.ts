import {
  isRouteCondition,
  localize,
  normalizeRoute,
  targetOf,
  type Cycle,
  type CycleStep,
  type Target,
} from '@/shared/presenter/model'
import { stripBase } from '@/shared/routing/base'
import { cycleById, cycles } from './content'
import {
  choose,
  click,
  DriveError,
  fill,
  isEnabled,
  isVisible,
  waitFor,
} from './drive'
import { environment, type PresenterEnvironment } from './env'
import { updateRun, usePresenter, type CheckResult, type Run } from './store'

// The cycle player. Every wait has a timeout and every control cancels the work in
// flight, so the player never hangs: on a timeout it pauses and offers take over,
// retry and skip. Steps change real demo data, so Back only re-shows an earlier
// explanation; Restart resets the data.

const TARGET_TIMEOUT = 5000
const UNTIL_TIMEOUT = 10_000
const SWITCH_TIMEOUT = 10_000

let controller = new AbortController()
let autoTimer: ReturnType<typeof setTimeout> | undefined
/** Next pressed while a step was still preparing: perform it once ready. */
let pendingNext = false
/** Self-check mode: zero dwell, instant typing. */
let instant = false

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** Cancels waits and timers in flight and returns a signal for the new work. */
function fresh() {
  controller.abort(new DOMException('Superseded', 'AbortError'))
  controller = new AbortController()
  clearTimeout(autoTimer)
  pendingNext = false
  return controller.signal
}

const cancelled = (error: unknown) =>
  error instanceof DOMException && error.name === 'AbortError'

function current() {
  const run = usePresenter.getState().run
  const cycle = cycleById(run?.cycleId)
  return run && cycle ? { run, cycle } : undefined
}

function env(): PresenterEnvironment {
  const value = environment()
  if (!value) throw new DriveError('The app is not ready')
  return value
}

function language() {
  return environment()?.language() ?? document.documentElement.lang ?? 'en'
}

/** Visible, non-inert element for a target, narrowed by text when given. */
export function findTarget(target: Target) {
  const { guide, text } = targetOf(target)
  const wanted = text ? localize(text, language()) : undefined
  return (
    [...document.querySelectorAll(`[data-guide="${CSS.escape(guide)}"]`)]
      .filter(isVisible)
      .find(
        (element) => !wanted || (element.textContent ?? '').includes(wanted),
      ) ?? null
  )
}

/** True when the deepest matched route, or the path itself, is `route`. */
function onRoute(route: string) {
  const { router } = env()
  if (router.state.status !== 'idle') return false
  const matches = router.state.matches
  const leaf = matches[matches.length - 1]
  const pattern = leaf
    ? normalizeRoute(
        (router.routesById as Record<string, { fullPath: string }>)[
          leaf.routeId
        ]?.fullPath ?? '',
      )
    : ''
  const wanted = normalizeRoute(route)
  return (
    pattern === wanted ||
    normalizeRoute(stripBase(router.state.location.pathname)) === wanted
  )
}

function untilMet(step: CycleStep) {
  if (!step.until) return false
  return isRouteCondition(step.until)
    ? onRoute(step.until.route)
    : Boolean(findTarget(step.until))
}

async function switchPersona(persona: string, signal: AbortSignal) {
  const demo = env().services.demo
  if (!demo) throw new DriveError('Persona switching needs the demo build')
  if (demo.persona === persona) return
  demo.setPersona(persona)
  await waitFor(() => environment()?.services.demo?.persona === persona, {
    timeout: SWITCH_TIMEOUT,
    signal,
    message: `Could not switch to the ${persona} persona`,
  })
}

async function ensureRoute(route: string, signal: AbortSignal) {
  if (onRoute(route)) return
  if (route.includes('$'))
    throw new DriveError(`Open a screen for ${route} first`)
  void env().router.navigate({ to: route } as never)
  await waitFor(() => environment() && onRoute(route), {
    timeout: SWITCH_TIMEOUT,
    signal,
    message: `Could not open ${route}`,
  })
}

function scrollTo(element: Element) {
  element.scrollIntoView({
    block: 'center',
    inline: 'nearest',
    behavior: instant || reducedMotion() ? 'instant' : 'smooth',
  })
}

function fail(phase: NonNullable<Run['failure']>['phase'], error: unknown) {
  updateRun({
    status: 'failed',
    failure: {
      phase,
      message: error instanceof Error ? error.message : String(error),
    },
  })
  usePresenter.setState({ target: null })
}

/** Applies persona and route, finds the target and shows the step. */
async function prepare(signal: AbortSignal): Promise<boolean> {
  const state = current()
  if (!state) return false
  const step = state.cycle.steps[state.run.index]!
  updateRun({ status: 'preparing', failure: undefined })
  usePresenter.setState({ target: null })
  try {
    if (step.persona) await switchPersona(step.persona, signal)
    if (step.route) await ensureRoute(step.route, signal)
    // A step whose explicit done condition already holds (for example after a
    // take over) is complete; move on instead of repeating it.
    if (step.action && untilMet(step)) return advance(signal)
    if (step.target) {
      const needsEnabled = Boolean(
        step.action && step.action.type !== 'navigate',
      )
      const target = await waitFor(
        () => {
          const element = findTarget(step.target!)
          return element && (!needsEnabled || isEnabled(element))
            ? element
            : null
        },
        {
          timeout: TARGET_TIMEOUT,
          signal,
          message: `Could not find "${targetOf(step.target).guide}"`,
        },
      )
      scrollTo(target)
      usePresenter.setState({ target })
    }
    updateRun({ status: 'ready' })
    if (pendingNext && !instant) {
      pendingNext = false
      return perform(signal)
    }
    scheduleAuto()
    return true
  } catch (error) {
    if (cancelled(error)) return false
    fail('prepare', error)
    return false
  }
}

function ripple(element: Element) {
  const rect = element.getBoundingClientRect()
  usePresenter.setState({
    ripple: {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      at: Date.now(),
    },
  })
}

async function act(step: CycleStep, signal: AbortSignal) {
  const action = step.action
  if (!action) return
  if (action.type === 'navigate') {
    void env().router.navigate({ to: action.to } as never)
    return
  }
  const element = step.target ? findTarget(step.target) : null
  if (!element) throw new DriveError('The step target is no longer on screen')
  ripple(element)
  if (!instant && !reducedMotion()) await new Promise((r) => setTimeout(r, 180))
  const options = { instant: instant || reducedMotion(), signal }
  if (action.type === 'click') click(element)
  else if (action.type === 'fill')
    await fill(element, localize(action.value, language()), options)
  else await choose(element, localize(action.option, language()), options)
}

/** Waits for the step's done condition: `until`, else the next step's target. */
async function settle(
  step: CycleStep,
  next: CycleStep | undefined,
  signal: AbortSignal,
) {
  const until: CycleStep['until'] =
    step.until ??
    (next?.target && !next.persona && !next.route ? next.target : undefined)
  if (!until) {
    await waitFor(() => env().router.state.status === 'idle', {
      timeout: UNTIL_TIMEOUT,
      signal,
    })
    return
  }
  await waitFor(
    () =>
      isRouteCondition(until)
        ? environment() && onRoute(until.route)
        : findTarget(until),
    {
      timeout: UNTIL_TIMEOUT,
      signal,
      message: isRouteCondition(until)
        ? `The app did not reach ${until.route}`
        : `"${targetOf(until).guide}" did not appear`,
    },
  )
}

async function advance(signal: AbortSignal): Promise<boolean> {
  const state = current()
  if (!state) return false
  const index = state.run.index + 1
  if (index >= state.cycle.steps.length) {
    updateRun({
      status: 'done',
      index: state.run.index,
      viewIndex: state.run.index,
    })
    usePresenter.setState({ target: null })
    return true
  }
  updateRun({ index, viewIndex: index })
  return prepare(signal)
}

/** Performs the current step's action and moves to the next step. */
async function perform(signal: AbortSignal): Promise<boolean> {
  const state = current()
  if (!state) return false
  const { run, cycle } = state
  const step = cycle.steps[run.index]!
  updateRun({ status: 'acting' })
  try {
    await act(step, signal)
  } catch (error) {
    if (cancelled(error)) return false
    fail('action', error)
    return false
  }
  return awaitSettle(signal)
}

async function awaitSettle(signal: AbortSignal) {
  const state = current()
  if (!state) return false
  const step = state.cycle.steps[state.run.index]!
  try {
    if (step.action)
      await settle(step, state.cycle.steps[state.run.index + 1], signal)
  } catch (error) {
    if (cancelled(error)) return false
    fail('until', error)
    return false
  }
  return advance(signal)
}

function typing() {
  const element = document.activeElement
  return (
    element instanceof HTMLElement &&
    (element.isContentEditable ||
      element.matches('input, textarea, select, [role="combobox"]'))
  )
}

function scheduleAuto() {
  clearTimeout(autoTimer)
  const { auto, run } = usePresenter.getState()
  const state = current()
  if (!auto || instant || !run || run.status !== 'ready' || !state) return
  const step = state.cycle.steps[run.index]!
  const words =
    localize(step.caption, language()).split(/\s+/).length +
    (step.why ? localize(step.why, language()).split(/\s+/).length : 0)
  const dwell = Math.max(3500, words * 380)
  autoTimer = setTimeout(function tick() {
    const latest = usePresenter.getState()
    if (!latest.auto || latest.run?.status !== 'ready') return
    // Never advance while someone is typing; try again shortly.
    if (typing() || latest.run.viewIndex !== latest.run.index) {
      autoTimer = setTimeout(tick, 1500)
      return
    }
    next()
  }, dwell)
}

// Public controls. Each one cancels the work in flight before starting its own.

export function start(cycleId: string) {
  if (!cycleById(cycleId)) return
  const signal = fresh()
  usePresenter.setState({
    run: { cycleId, index: 0, viewIndex: 0, status: 'preparing' },
    panelOpen: false,
    target: null,
  })
  environment()?.services.demo?.setSimulation(false)
  void prepare(signal)
}

export function next() {
  const run = usePresenter.getState().run
  if (!run) return
  if (run.viewIndex < run.index) {
    updateRun({ viewIndex: run.viewIndex + 1 })
    if (run.viewIndex + 1 === run.index) void reshow()
    return
  }
  if (run.status === 'ready') void perform(fresh())
  else if (run.status === 'preparing') pendingNext = true
  else if (run.status === 'failed') skip()
  else if (run.status === 'paused' || run.status === 'takeover') resume()
}

/** Re-highlights the current step after reviewing earlier ones. */
async function reshow() {
  const state = current()
  const step = state?.cycle.steps[state.run.index]
  usePresenter.setState({
    target: step?.target ? findTarget(step.target) : null,
  })
  scheduleAuto()
}

export function back() {
  const run = usePresenter.getState().run
  if (!run || run.viewIndex === 0 || run.status === 'acting') return
  clearTimeout(autoTimer)
  const viewIndex = run.viewIndex - 1
  updateRun({ viewIndex })
  const step = cycleById(run.cycleId)?.steps[viewIndex]
  const target = step?.target ? findTarget(step.target) : null
  usePresenter.setState({ target })
}

export function pause() {
  const run = usePresenter.getState().run
  if (!run || run.status === 'done') return
  fresh()
  updateRun({ status: 'paused' })
}

export function takeOver() {
  const run = usePresenter.getState().run
  if (!run) return
  fresh()
  updateRun({ status: 'takeover' })
  usePresenter.setState({ target: null })
}

/** Re-evaluates the current step from scratch: persona, route, target. */
export function resume() {
  const run = usePresenter.getState().run
  if (!run) return
  updateRun({ viewIndex: run.index })
  void prepare(fresh())
}

export function retry() {
  const run = usePresenter.getState().run
  if (!run) return
  const signal = fresh()
  if (run.failure?.phase === 'until') {
    updateRun({ status: 'acting', failure: undefined })
    void awaitSettle(signal)
  } else void prepare(signal)
}

export function skip() {
  const run = usePresenter.getState().run
  if (!run) return
  updateRun({ failure: undefined })
  void advance(fresh())
}

export function setAuto(auto: boolean) {
  usePresenter.setState({ auto })
  if (auto) scheduleAuto()
  else clearTimeout(autoTimer)
}

/** Resets the demo data and waits for the remounted app. */
async function resetData(signal: AbortSignal) {
  const before = environment()
  const demo = before?.services.demo
  if (!demo) return
  demo.reset()
  await waitFor(
    () => {
      const now = environment()
      return now && now !== before && now.router.state.status === 'idle'
    },
    { timeout: SWITCH_TIMEOUT, signal, message: 'The demo did not reset' },
  )
  environment()?.services.demo?.setSimulation(false)
}

export async function restart() {
  const run = usePresenter.getState().run
  if (!run) return
  const signal = fresh()
  updateRun({ index: 0, viewIndex: 0, status: 'preparing', failure: undefined })
  usePresenter.setState({ target: null })
  try {
    await resetData(signal)
  } catch (error) {
    if (!cancelled(error)) fail('prepare', error)
    return
  }
  await prepare(signal)
}

export function stop() {
  fresh()
  usePresenter.setState({ run: null, target: null, ripple: null })
  environment()?.services.demo?.setSimulation(true)
}

async function checkCycle(cycle: Cycle, results: CheckResult[]) {
  const signal = fresh()
  usePresenter.setState({
    run: { cycleId: cycle.id, index: 0, viewIndex: 0, status: 'preparing' },
    target: null,
  })
  await resetData(signal)
  let ok = await prepare(signal)
  for (const step of cycle.steps) {
    const run = usePresenter.getState().run
    if (!ok || !run || run.status === 'failed') {
      results.push({
        cycle: cycle.id,
        step: step.id,
        ok: false,
        error: run?.failure
          ? `${run.failure.phase}: ${run.failure.message}`
          : 'Not reached',
      })
      ok = false
      continue
    }
    if (cycle.steps[run.index]?.id !== step.id) {
      // Already complete (its done condition held when it was prepared).
      results.push({ cycle: cycle.id, step: step.id, ok: true })
      continue
    }
    if (run.status === 'done') {
      results.push({ cycle: cycle.id, step: step.id, ok: true })
      continue
    }
    ok = await perform(signal)
    const after = usePresenter.getState().run
    results.push(
      ok && after?.status !== 'failed'
        ? { cycle: cycle.id, step: step.id, ok: true }
        : {
            cycle: cycle.id,
            step: step.id,
            ok: false,
            error: after?.failure
              ? `${after.failure.phase}: ${after.failure.message}`
              : 'Stopped',
          },
    )
  }
}

/**
 * Plays every cycle at zero dwell on freshly reset data and reports each step.
 * Building agents run it as `await window.__presenter.check()` in demo builds.
 */
export async function check(): Promise<CheckResult[]> {
  const results: CheckResult[] = []
  usePresenter.setState({ checking: true, results: null, auto: false })
  instant = true
  try {
    for (const cycle of cycles) await checkCycle(cycle, results)
  } catch (error) {
    results.push({
      cycle: usePresenter.getState().run?.cycleId ?? '',
      step: '',
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    })
  } finally {
    instant = false
    stop()
    usePresenter.setState({ checking: false, results })
  }
  return results
}
