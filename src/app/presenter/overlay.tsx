import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Hand,
  History,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  TriangleAlert,
} from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover'
import { Separator } from '@/shared/ui/separator'
import { Spinner } from '@/shared/ui/spinner'
import { cycleById, useLocalize } from './content'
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

// The cycle overlay: a spotlight around the step's control, a caption anchored to
// it and the player controls. It is portalled to <body> so the app's inert and
// hidden states during a persona switch never trap it, and it works while an app
// dialog is open (Radix disables pointer events outside the dialog, so every
// interactive piece opts back in with pointer-events-auto).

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

export function Overlay() {
  const run = usePresenter((state) => state.run)
  if (!run) return null
  return createPortal(<CycleOverlay run={run} />, document.body)
}

function CycleOverlay({ run }: { run: Run }) {
  const target = usePresenter((state) => state.target)
  const rect = useRect(target)
  const cycle = cycleById(run.cycleId)
  if (!cycle) return null
  const showStep = run.status !== 'takeover'
  return (
    <>
      {showStep && rect && (
        <Spotlight rect={rect} dim={run.status !== 'acting'} />
      )}
      <Ripple />
      {showStep && (
        <Caption
          run={run}
          target={rect ? target : null}
          total={cycle.steps.length}
        />
      )}
      <Toolbar run={run} total={cycle.steps.length} />
    </>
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

function Caption({
  run,
  target,
  total,
}: {
  run: Run
  target: Element | null
  total: number
}) {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const cycle = cycleById(run.cycleId)!
  const step = cycle.steps[run.viewIndex]!
  // A virtual anchor: the live target, or a point above the controls when the
  // step has nothing to point at. Radix handles collisions and RTL.
  const anchor = useMemo(
    () => ({
      current: {
        getBoundingClientRect: () =>
          target
            ? target.getBoundingClientRect()
            : new DOMRect(window.innerWidth / 2, window.innerHeight - 96, 0, 0),
      },
    }),
    [target],
  )
  const reviewing = run.viewIndex < run.index
  const busy = run.status === 'preparing' || run.status === 'acting'
  return (
    <Popover open>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        data-presenter-caption=""
        aria-label={text(cycle.title)}
        side={target ? 'bottom' : 'top'}
        sideOffset={target ? PAD + 12 : 8}
        collisionPadding={16}
        updatePositionStrategy="always"
        className="pointer-events-auto z-[65] w-[min(26rem,calc(100vw-2rem))] gap-0 p-0 shadow-xl"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onFocusOutside={(event) => event.preventDefault()}
      >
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
      </PopoverContent>
    </Popover>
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

function Toolbar({ run, total }: { run: Run; total: number }) {
  const { t } = useTranslation(ns)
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
      className="pointer-events-auto fixed inset-x-0 bottom-4 z-[70] mx-auto flex w-fit max-w-[calc(100vw-1rem)] items-center gap-1 rounded-full border bg-popover/95 p-1.5 text-popover-foreground shadow-xl backdrop-blur print:hidden"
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
        </>
      )}
      <Separator orientation="vertical" className="mx-0.5 h-5!" />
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
    </div>
  )
}
