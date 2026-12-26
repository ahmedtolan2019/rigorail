import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Hand,
  History,
  Pause,
  Play,
  Presentation,
  RotateCcw,
  SkipForward,
  Square,
  TriangleAlert,
} from 'lucide-react'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Separator } from '@/shared/ui/separator'
import { Spinner } from '@/shared/ui/spinner'
import { cycleById, useLocalize } from './content'
import { PanelPill } from './panel'
import { ns } from './i18n'
import {
  back,
  next,
  pause,
  restart,
  resume,
  retry,
  skip,
  stop,
  takeOver,
} from './player'
import { usePresenter, type Run } from './store'

// The cycle overlay: a spotlight around the step's control, a caption next to it
// and the player controls docked at the bottom. It lives in the presenter's own
// <body> root (ui.tsx) so the app's inert and hidden states during a persona
// switch never trap it, and it works while an app dialog is open (Radix disables
// pointer events outside the dialog, so every interactive piece opts back in with
// pointer-events-auto). Nothing here is a Radix layer: Escape and outside clicks
// stay with the app's own dialogs and sheets.

const PAD = 6

/** Live viewport rectangle of an element: scroll, resize and size changes. */
function useRect(element: Element | null) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  useEffect(() => {
    if (!element) {
      setRect(null)
      return
    }
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = element.getBoundingClientRect()
        setRect((previous) =>
          previous &&
          previous.top === next.top &&
          previous.left === next.left &&
          previous.width === next.width &&
          previous.height === next.height
            ? previous
            : next,
        )
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(document.documentElement)
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    // Layout can also move without a resize (content loading above the target).
    const interval = setInterval(measure, 300)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
      clearInterval(interval)
    }
  }, [element])
  return rect
}

/**
 * The cycle overlay plus the bottom dock: the player controls during a cycle and
 * the pill that reopens the collapsed panel.
 */
export function Overlay() {
  const run = usePresenter((state) => state.run)
  const panelOpen = usePresenter((state) => state.panelOpen)
  const phone = useIsMobile()
  const pill = !panelOpen && !(phone && run) && (
    <PanelPill
      // Wide screens: at the inline end, clear of the centered controls.
      className={run ? 'md:absolute md:end-2' : 'ms-auto'}
    />
  )
  if (run) return <CycleOverlay run={run} pill={pill} />
  if (!pill) return null
  return <Dock>{pill}</Dock>
}

/**
 * Reserves the dock's height as --presenter-bar-height, so the page, pinned
 * pagination, selection and save bars all sit above the presenter controls.
 */
function useReservedDock() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const root = document.documentElement
    const reserve = () =>
      // The dock floats 0.75rem above the bottom bars; keep the same gap above it.
      root.style.setProperty(
        '--presenter-bar-height',
        `calc(${node.offsetHeight}px + 1.5rem)`,
      )
    reserve()
    // Next frame: changing layout inside the observer callback loops it.
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(reserve)
    })
    observer.observe(node)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      root.style.removeProperty('--presenter-bar-height')
    }
  }, [])
  return ref
}

/** Fixed above the bottom bars; its bottom row centers the controls. */
function Dock({ above, children }: { above?: ReactNode; children: ReactNode }) {
  const dock = useReservedDock()
  return (
    <div
      ref={dock}
      data-presenter-dock=""
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+0.75rem)] z-[70] flex flex-col items-center gap-2 px-2 print:hidden"
    >
      {above}
      <div className="relative flex w-full items-center justify-center gap-2">
        {children}
      </div>
    </div>
  )
}

function CycleOverlay({ run, pill }: { run: Run; pill: ReactNode }) {
  const target = usePresenter((state) => state.target)
  const rect = useRect(target)
  const phone = useIsMobile()
  const text = useLocalize()
  const cycle = cycleById(run.cycleId)
  if (!cycle) return null
  const showStep = run.status !== 'takeover'
  const caption = showStep && <Caption run={run} total={cycle.steps.length} />
  return (
    <>
      {showStep && rect && (
        <Spotlight rect={rect} dim={run.status !== 'acting'} />
      )}
      <Ripple />
      {caption && !phone && (
        <FloatingCaption rect={rect} label={text(cycle.title)}>
          {caption}
        </FloatingCaption>
      )}
      <Dock
        above={
          caption &&
          phone && (
            // Phones: the caption docks above the controls instead of covering
            // the small screen next to the spotlight.
            <section
              data-presenter-caption=""
              aria-label={text(cycle.title)}
              className="pointer-events-auto max-h-[40dvh] w-full max-w-[26rem] animate-in overflow-y-auto overscroll-contain rounded-2xl border bg-popover text-popover-foreground shadow-xl duration-200 fade-in-0 motion-reduce:animate-none"
            >
              {caption}
            </section>
          )
        }
      >
        <Toolbar run={run} total={cycle.steps.length} compact={phone} />
        {pill}
      </Dock>
    </>
  )
}

/**
 * Places the caption under the step's control (above it when there is no room,
 * above the dock when the step points at nothing), clamped to the viewport. Plain
 * positioning, not a popover layer, so it never takes Escape from app dialogs.
 */
function FloatingCaption({
  rect,
  label,
  children,
}: {
  rect: DOMRect | null
  label: string
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const [position, setPosition] = useState<{ top: number; left: number }>()
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const dock = document.querySelector('[data-presenter-dock]')
    const place = () => {
      const margin = 16
      const gap = PAD + 12
      const width = node.offsetWidth
      const height = node.offsetHeight
      const viewport = document.documentElement.clientWidth
      const floor =
        (dock?.getBoundingClientRect().top ?? window.innerHeight) - 8
      let top = floor - height
      let center = viewport / 2
      if (rect) {
        center = rect.left + rect.width / 2
        if (rect.bottom + gap + height <= floor) top = rect.bottom + gap
        else if (rect.top - gap - height >= margin)
          top = rect.top - gap - height
        // A control taller than the screen: rest under the app header, clear
        // of the pinned bars at the bottom.
        else
          top =
            (document
              .querySelector('[data-slot=app-header]')
              ?.getBoundingClientRect().bottom ?? 0) + margin
      }
      const left = Math.min(
        Math.max(margin, center - width / 2),
        viewport - margin - width,
      )
      setPosition((previous) =>
        previous?.top === top && previous.left === left
          ? previous
          : { top, left },
      )
    }
    place()
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(place)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(node)
    if (dock) observer.observe(dock)
    window.addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [rect])
  return (
    <section
      ref={ref}
      data-presenter-caption=""
      aria-label={label}
      className={cn(
        'pointer-events-auto fixed z-[65] w-[min(26rem,calc(100vw-2rem))] animate-in rounded-md border bg-popover text-popover-foreground shadow-xl duration-150 fade-in-0 zoom-in-95 motion-reduce:animate-none print:hidden',
        !position && 'invisible',
      )}
      style={position}
    >
      {children}
    </section>
  )
}

/**
 * Dims everything but the step's control. The dim lifts while the step acts, so
 * pickers and dialogs the action opens are seen in full.
 */
function Spotlight({ rect, dim }: { rect: DOMRect; dim: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-presenter-spotlight=""
      className={cn(
        'pointer-events-none fixed z-[60] rounded-lg ring-2 ring-primary ring-offset-2 ring-offset-background transition-[top,left,width,height,box-shadow] duration-300 ease-out motion-reduce:transition-none',
        dim
          ? 'shadow-[0_0_0_9999px_rgb(8_12_18/0.5)] dark:shadow-[0_0_0_9999px_rgb(0_0_0/0.62)]'
          : 'shadow-[0_0_0_9999px_rgb(8_12_18/0)]',
      )}
      style={{
        top: rect.top - PAD,
        left: rect.left - PAD,
        width: rect.width + PAD * 2,
        height: rect.height + PAD * 2,
      }}
    />
  )
}

/** A brief pulse where the player clicked, so the audience sees the action. */
function Ripple() {
  const ripple = usePresenter((state) => state.ripple)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!ripple) return
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), 700)
    return () => clearTimeout(timer)
  }, [ripple])
  if (!ripple || !visible) return null
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none fixed z-[61] size-10 -translate-1/2 rounded-full border-2 border-primary bg-primary/25 motion-safe:animate-ping"
      style={{ top: ripple.y, left: ripple.x }}
    />
  )
}

/** The step's explanation and, when a step fails, the recovery actions. */
function Caption({ run, total }: { run: Run; total: number }) {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const cycle = cycleById(run.cycleId)!
  const step = cycle.steps[run.viewIndex]!
  const reviewing = run.viewIndex < run.index
  const busy = run.status === 'preparing' || run.status === 'acting'
  return (
    <>
      <div className="grid gap-2 p-4">
        <p className="flex items-center gap-2 text-xs font-medium text-primary">
          {busy && <Spinner className="size-3" />}
          {t('stepOf', { step: run.viewIndex + 1, total })}
        </p>
        <p dir="auto" className="text-base leading-snug font-semibold">
          {text(step.caption)}
        </p>
        {step.why && (
          <p
            dir="auto"
            className="text-sm leading-relaxed text-muted-foreground"
          >
            {text(step.why)}
          </p>
        )}
        {reviewing && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
            <History aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            {t('reviewing')}
          </p>
        )}
        {run.status === 'done' && !reviewing && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t('done')} {t('restartHint')}
          </p>
        )}
      </div>
      {run.status === 'failed' && !reviewing && (
        <div className="grid gap-3 border-t bg-destructive/5 p-4">
          <p className="flex items-start gap-2 text-sm text-destructive">
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            {t('notFound')}
          </p>
          {run.failure && (
            <p
              dir="ltr"
              className="font-mono text-[11px] break-words text-muted-foreground"
            >
              {run.failure.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={retry}>
              <RotateCcw data-icon="inline-start" />
              {t('retry')}
            </Button>
            <Button size="sm" variant="outline" onClick={skip}>
              <SkipForward
                data-icon="inline-start"
                className="rtl:rotate-180"
              />
              {t('skip')}
            </Button>
            <Button size="sm" variant="ghost" onClick={takeOver}>
              <Hand data-icon="inline-start" />
              {t('takeOver')}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

/** Arrow keys move between toolbar buttons (reversed in right-to-left layouts). */
function onToolbarKeyDown(event: KeyboardEvent<HTMLDivElement>) {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
  if (!keys.includes(event.key)) return
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
      'button:not(:disabled)',
    ),
  ]
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
  const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
  const forward = (event.key === 'ArrowRight') !== rtl
  const nextIndex =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? buttons.length - 1
        : (index + (forward ? 1 : -1) + buttons.length) % buttons.length
  event.preventDefault()
  buttons[nextIndex]?.focus()
}

function Toolbar({
  run,
  total,
  compact,
}: {
  run: Run
  total: number
  /** Phones: the main controls, with the rest one tap away. */
  compact: boolean
}) {
  const { t } = useTranslation(ns)
  const [expanded, setExpanded] = useState(false)
  const panelOpen = usePresenter((state) => state.panelOpen)
  const extra = !compact || expanded
  const text = useLocalize()
  const cycle = cycleById(run.cycleId)!
  const step = cycle.steps[run.viewIndex]!
  const busy = run.status === 'preparing' || run.status === 'acting'
  const held = run.status === 'paused' || run.status === 'takeover'
  const reviewing = run.viewIndex < run.index
  const working = busy && !reviewing
  const finished = run.status === 'done' && !reviewing
  const announcement = `${t('stepOf', { step: run.viewIndex + 1, total })}. ${text(step.caption)}`
  return (
    <div
      role="toolbar"
      aria-label={t('controls')}
      aria-orientation="horizontal"
      data-presenter-toolbar=""
      onKeyDown={onToolbarKeyDown}
      className={cn(
        'pointer-events-auto flex w-fit max-w-full items-center gap-1 rounded-full border bg-popover/95 p-1.5 text-popover-foreground shadow-xl backdrop-blur',
        compact && expanded && 'flex-wrap justify-center rounded-3xl',
      )}
    >
      <p aria-live="polite" className="sr-only">
        {run.status === 'takeover' ? t('takenOver') : announcement}
      </p>
      <span
        aria-hidden="true"
        className="hidden px-2 text-xs font-medium text-muted-foreground tabular-nums sm:inline"
      >
        {run.viewIndex + 1}/{total}
      </span>
      {run.status === 'takeover' ? (
        <>
          <span className="px-2 text-sm">{t('takenOver')}</span>
          <Button size="sm" className="rounded-full" onClick={resume}>
            <Play data-icon="inline-start" className="rtl:rotate-180" />
            {t('resume')}
          </Button>
        </>
      ) : (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full"
            disabled={run.viewIndex === 0 || run.status === 'acting'}
            onClick={back}
            aria-keyshortcuts="PageUp"
          >
            <ChevronLeft data-icon="inline-start" className="rtl:rotate-180" />
            <span className="sr-only sm:not-sr-only">{t('back')}</span>
          </Button>
          {finished ? (
            <Button
              size="sm"
              className="min-w-24 rounded-full"
              onClick={stop}
              aria-keyshortcuts="PageDown"
            >
              <Check data-icon="inline-start" />
              {t('finish')}
            </Button>
          ) : (
            <Button
              size="sm"
              className="min-w-24 rounded-full"
              disabled={run.status === 'acting' && !reviewing}
              onClick={next}
              aria-keyshortcuts="PageDown"
            >
              {working && <Spinner data-icon="inline-start" />}
              {working ? t('working') : t('next')}
              {!working && (
                <ChevronRight
                  data-icon="inline-end"
                  className="rtl:rotate-180"
                />
              )}
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="size-8 rounded-full"
            aria-label={t(held ? 'resume' : 'pause')}
            title={t(held ? 'resume' : 'pause')}
            disabled={run.status === 'done'}
            onClick={held ? resume : pause}
          >
            {held ? <Play className="rtl:rotate-180" /> : <Pause />}
          </Button>
          {extra && (
            <Button
              size="sm"
              variant="ghost"
              className="rounded-full"
              onClick={takeOver}
              aria-label={t('takeOver')}
              title={t('takeOver')}
            >
              <Hand data-icon="inline-start" />
              <span className="sr-only md:not-sr-only">{t('takeOver')}</span>
            </Button>
          )}
        </>
      )}
      {compact && (
        <Button
          size="icon"
          variant="ghost"
          className="size-8 rounded-full"
          aria-label={t('moreControls')}
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? <ChevronDown /> : <Ellipsis />}
        </Button>
      )}
      {extra && (
        <div className="flex items-center gap-1 max-md:basis-full max-md:justify-center max-md:border-t max-md:pt-1.5 md:contents">
          {!compact && (
            <Separator orientation="vertical" className="mx-0.5 h-5!" />
          )}
          <Button
            size="icon"
            variant="ghost"
            className="size-8 rounded-full"
            aria-label={t('restart')}
            title={`${t('restart')}. ${t('restartHint')}`}
            onClick={() => void restart()}
          >
            <RotateCcw />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 rounded-full"
            aria-label={t('stop')}
            title={t('stop')}
            onClick={stop}
          >
            <Square />
          </Button>
          {compact && !panelOpen && (
            <Button
              size="icon"
              variant="ghost"
              className="size-8 rounded-full"
              aria-label={t('open')}
              title={t('open')}
              onClick={() => usePresenter.setState({ panelOpen: true })}
            >
              <Presentation />
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
