import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  CircleCheck,
  CircleX,
  ExternalLink,
  ListChecks,
  PanelRightClose,
  Play,
  Presentation,
  Printer,
  Square,
  X,
} from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { Spinner } from '@/shared/ui/spinner'
import { Switch } from '@/shared/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { openNotesWindow } from './channel'
import { cycleById, cycles, screenFor, useLocalize } from './content'
import { useMatchedRoutes } from './hooks'
import { ns } from './i18n'
import { check, setAuto, start, stop } from './player'
import { setActive, usePresenter, type PresenterTab } from './store'
import { MapView, NoteView } from './views'

/** Fixed at the inline end; overlays the app instead of resizing the shell. */
export function Panel() {
  const { t } = useTranslation(ns)
  const open = usePresenter((state) => state.panelOpen)
  const tab = usePresenter((state) => state.tab)
  if (!open)
    return (
      <Button
        data-presenter-pill=""
        className="fixed end-4 bottom-4 z-40 h-10 rounded-full px-4 shadow-lg print:hidden"
        onClick={() => usePresenter.setState({ panelOpen: true })}
        aria-label={t('open')}
      >
        <Presentation data-icon="inline-start" />
        {t('presenter')}
      </Button>
    )
  return (
    <aside
      aria-label={t('presenter')}
      data-presenter-panel=""
      className="fixed top-[calc(var(--app-header-height)+0.5rem)] end-2 bottom-2 z-40 flex w-[min(360px,calc(100vw-1rem))] animate-in flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-2xl duration-200 fade-in-0 slide-in-from-end-4 motion-reduce:animate-none print:hidden"
    >
      <header className="flex h-14 shrink-0 items-center gap-2 border-b ps-4 pe-2">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"
        >
          <Presentation className="size-4" />
        </span>
        <div className="grid min-w-0 flex-1 leading-tight">
          <h2 className="truncate text-sm font-semibold">{t('presenter')}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {t('demoOnly')}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-8 md:inline-flex"
          aria-label={t('openNotesWindow')}
          title={t('openNotesWindow')}
          onClick={() => openNotesWindow()}
        >
          <ExternalLink />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('collapse')}
          title={t('collapse')}
          onClick={() => usePresenter.setState({ panelOpen: false })}
        >
          <PanelRightClose className="rtl:rotate-180" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('exit')}
          title={t('exit')}
          onClick={() => {
            stop()
            setActive(false)
          }}
        >
          <X />
        </Button>
      </header>
      <NowPlaying />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          usePresenter.setState({ tab: value as PresenterTab })
        }
        className="min-h-0 flex-1 gap-0"
      >
        <div className="border-b px-3 py-2">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="screen">{t('tabScreen')}</TabsTrigger>
            <TabsTrigger value="cycles">{t('tabCycles')}</TabsTrigger>
            <TabsTrigger value="map">{t('tabMap')}</TabsTrigger>
          </TabsList>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <TabsContent value="screen" className="p-4">
            <ScreenTab />
          </TabsContent>
          <TabsContent value="cycles" className="p-4">
            <CyclesTab />
          </TabsContent>
          <TabsContent value="map" className="p-4">
            <MapTab />
          </TabsContent>
        </div>
      </Tabs>
    </aside>
  )
}

/** Presenter-only line for the step on screen. Never shown to the client. */
function NowPlaying() {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const run = usePresenter((state) => state.run)
  const cycle = cycleById(run?.cycleId)
  const step = run && cycle?.steps[run.viewIndex]
  if (!run || !cycle || !step) return null
  return (
    <div className="grid gap-1 border-b bg-muted/40 px-4 py-3">
      <p className="text-xs text-muted-foreground">
        <span dir="auto">{text(cycle.title)}</span> ·{' '}
        {t('stepOf', { step: run.viewIndex + 1, total: cycle.steps.length })}
      </p>
      {step.say ? (
        <p dir="auto" className="text-sm font-medium">
          <span className="text-primary">{t('sayLine')}:</span> {text(step.say)}
        </p>
      ) : (
        <p dir="auto" className="text-sm">
          {text(step.caption)}
        </p>
      )}
    </div>
  )
}

function ScreenTab() {
  const { t } = useTranslation(ns)
  const screen = screenFor(useMatchedRoutes())
  if (screen?.note) return <NoteView note={screen.note} />
  return (
    <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      {screen?.reason ? t('exempt', { reason: screen.reason }) : t('noNote')}
    </p>
  )
}

function CyclesTab() {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const run = usePresenter((state) => state.run)
  const auto = usePresenter((state) => state.auto)
  const checking = usePresenter((state) => state.checking)
  const results = usePresenter((state) => state.results)
  const failed = results?.filter((result) => !result.ok) ?? []
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3">
        {cycles.map((cycle) => {
          const playing = run?.cycleId === cycle.id
          return (
            <li
              key={cycle.id}
              className={cn(
                'grid gap-3 rounded-lg border p-3',
                playing && 'border-primary/40 bg-primary/5',
              )}
            >
              <div className="grid gap-1">
                <h3 dir="auto" className="text-sm font-semibold">
                  {text(cycle.title)}
                </h3>
                <p
                  dir="auto"
                  className="text-sm leading-relaxed text-muted-foreground"
                >
                  {text(cycle.summary)}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {playing
                    ? t('stepOf', {
                        step: run.viewIndex + 1,
                        total: cycle.steps.length,
                      })
                    : t('steps', { count: cycle.steps.length })}
                </span>
                {playing ? (
                  <Button size="sm" variant="outline" onClick={stop}>
                    <Square data-icon="inline-start" />
                    {t('stop')}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={checking}
                    onClick={() => start(cycle.id)}
                  >
                    <Play data-icon="inline-start" className="rtl:rotate-180" />
                    {t('play')}
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
        <div className="grid gap-0.5">
          <Label htmlFor="presenter-auto" className="text-sm">
            {t('autoAdvance')}
          </Label>
          <p className="text-xs text-muted-foreground">
            {t('autoAdvanceHint')}
          </p>
        </div>
        <Switch id="presenter-auto" checked={auto} onCheckedChange={setAuto} />
      </div>
      <div className="grid gap-2">
        <Button
          variant="outline"
          disabled={checking || cycles.length === 0}
          onClick={() => void check()}
        >
          {checking ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <ListChecks data-icon="inline-start" />
          )}
          {t(checking ? 'checking' : 'checkAll')}
        </Button>
        {results && (
          <div role="status" className="grid gap-2">
            <p
              className={cn(
                'flex items-center gap-1.5 text-sm font-medium',
                failed.length ? 'text-destructive' : 'text-success',
              )}
            >
              {failed.length ? (
                <CircleX aria-hidden="true" className="size-4" />
              ) : (
                <CircleCheck aria-hidden="true" className="size-4" />
              )}
              {failed.length
                ? t('checkFailed', { count: failed.length })
                : t('checkPassed', { count: results.length })}
            </p>
            {failed.length > 0 && (
              <ul className="grid gap-1.5">
                {failed.map((result) => (
                  <li
                    key={`${result.cycle}:${result.step}`}
                    className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs"
                  >
                    <Badge variant="outline" className="me-1.5 font-mono">
                      {result.cycle} · {result.step}
                    </Badge>
                    <span dir="auto">{result.error}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MapTab() {
  const { t } = useTranslation(ns)
  const router = useRouter()
  return (
    <div className="grid gap-4">
      <Button
        variant="outline"
        size="sm"
        className="hidden w-fit md:inline-flex"
        onClick={() => openNotesWindow('print')}
      >
        <Printer data-icon="inline-start" />
        {t('printMap')}
      </Button>
      <MapView
        onOpen={(route) => void router.navigate({ to: route } as never)}
      />
    </div>
  )
}
