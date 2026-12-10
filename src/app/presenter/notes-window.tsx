import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft,
  ChevronRight,
  Map as MapIcon,
  MonitorPlay,
  Pause,
  Play,
  Printer,
  Square,
} from 'lucide-react'
import { usePreferences } from '@/shared/preferences/store'
import { useDocumentTitle } from '@/shared/hooks/use-document-title'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { appConfig } from '../config'
import {
  openChannel,
  type ChannelMessage,
  type Command,
  type PresenterSnapshot,
} from './channel'
import { cycleById, screenFor, useLocalize } from './content'
import { ns } from './i18n'
import { MapView, NoteView } from './views'

// The second-screen notes window (?presenter=notes), rendered by Bootstrap instead
// of the app. It mirrors the app window over a BroadcastChannel and can send it
// next, back, pause, play and stop. Desktop only; the Map view prints cleanly.

export default function NotesWindow() {
  const { t, i18n } = useTranslation(ns)
  const [state, setState] = useState<PresenterSnapshot | null>(null)
  const channel = useRef<ReturnType<typeof openChannel> | null>(null)
  const view = new URLSearchParams(window.location.search).get('view')
  const [tab, setTab] = useState(
    view === 'map' || view === 'print' ? 'map' : 'now',
  )
  useDocumentTitle(t('notesWindow'))
  useEffect(() => {
    const preferences = usePreferences.getState()
    preferences.configure(appConfig.id, appConfig.defaults)
    const { brand, density } = usePreferences.getState().value
    document.documentElement.dataset.brand = brand
    document.documentElement.dataset.density = density
  }, [])
  useEffect(() => {
    const current = openChannel((message: ChannelMessage) => {
      if (message.type === 'state') setState(message.state)
    })
    channel.current = current
    current.post({ type: 'hello' })
    return () => current.close()
  }, [])
  useEffect(() => {
    if (state && state.language !== i18n.language)
      void i18n.changeLanguage(state.language)
  }, [state, i18n])
  useEffect(() => {
    if (view !== 'print') return
    const timer = setTimeout(() => window.print(), 400)
    return () => clearTimeout(timer)
  }, [view])
  const send = (command: Command) =>
    channel.current?.post({ type: 'command', command })
  return (
    <Tabs
      value={tab}
      onValueChange={setTab}
      className="min-h-svh gap-0 bg-background text-foreground"
    >
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background/95 px-6 backdrop-blur print:hidden">
        <MonitorPlay aria-hidden="true" className="size-5 text-primary" />
        <h1 className="truncate text-base font-semibold">
          {appConfig.name} · {t('notesWindow')}
        </h1>
        <TabsList className="ms-auto">
          <TabsTrigger value="now">{t('now')}</TabsTrigger>
          <TabsTrigger value="map">
            <MapIcon aria-hidden="true" />
            {t('tabMap')}
          </TabsTrigger>
        </TabsList>
      </header>
      <main className="mx-auto w-full max-w-5xl p-6 lg:p-10 print:max-w-none print:p-0">
        <TabsContent value="now" className="grid gap-8">
          {!state ? (
            <p
              role="status"
              className="rounded-xl border border-dashed p-8 text-lg text-muted-foreground"
            >
              {t('waiting')}
            </p>
          ) : (
            <>
              <NowCard state={state} send={send} />
              <ScreenCard state={state} />
            </>
          )}
        </TabsContent>
        <TabsContent value="map" className="grid gap-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">
              <span className="hidden print:inline">{appConfig.name} · </span>
              {t('tabMap')}
            </h2>
            <Button
              variant="outline"
              onClick={() => window.print()}
              className="print:hidden"
            >
              <Printer data-icon="inline-start" />
              {t('printMap')}
            </Button>
          </div>
          <MapView large />
        </TabsContent>
      </main>
    </Tabs>
  )
}

function NowCard({
  state,
  send,
}: {
  state: PresenterSnapshot
  send: (command: Command) => void
}) {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const run = state.run
  const cycle = cycleById(run?.cycleId)
  const step = run && cycle?.steps[run.viewIndex]
  if (!run || !cycle || !step)
    return (
      <p className="rounded-xl border border-dashed p-6 text-lg text-muted-foreground">
        {t('nothingPlaying')}
      </p>
    )
  const held = run.status === 'paused' || run.status === 'takeover'
  return (
    <section
      aria-label={t('now')}
      className="grid gap-5 rounded-2xl border bg-card p-6 shadow-sm lg:p-8"
    >
      <p className="text-sm font-medium text-muted-foreground">
        <span dir="auto">{text(cycle.title)}</span> ·{' '}
        <span className="text-primary">
          {t('stepOf', { step: run.viewIndex + 1, total: cycle.steps.length })}
        </span>
      </p>
      {step.say && (
        <p
          dir="auto"
          className="text-3xl leading-snug font-semibold text-primary lg:text-4xl"
        >
          {text(step.say)}
        </p>
      )}
      <p
        dir="auto"
        className={cn(
          'leading-snug',
          step.say
            ? 'text-xl text-foreground'
            : 'text-3xl font-semibold lg:text-4xl',
        )}
      >
        {text(step.caption)}
      </p>
      {step.why && (
        <p dir="auto" className="text-lg text-muted-foreground">
          {text(step.why)}
        </p>
      )}
      {run.status === 'failed' && (
        <p className="rounded-lg bg-destructive/10 px-4 py-3 text-base text-destructive">
          {t('notFound')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <Button size="lg" variant="outline" onClick={() => send('back')}>
          <ChevronLeft data-icon="inline-start" className="rtl:rotate-180" />
          {t('back')}
        </Button>
        <Button size="lg" onClick={() => send('next')}>
          {t('next')}
          <ChevronRight data-icon="inline-end" className="rtl:rotate-180" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={() => send(held ? 'play' : 'pause')}
        >
          {held ? (
            <Play data-icon="inline-start" className="rtl:rotate-180" />
          ) : (
            <Pause data-icon="inline-start" />
          )}
          {t(held ? 'resume' : 'pause')}
        </Button>
        <Button size="lg" variant="ghost" onClick={() => send('stop')}>
          <Square data-icon="inline-start" />
          {t('stop')}
        </Button>
      </div>
    </section>
  )
}

function ScreenCard({ state }: { state: PresenterSnapshot }) {
  const { t } = useTranslation(ns)
  const screen = screenFor(state.routes)
  if (screen?.note) return <NoteView note={screen.note} large />
  return (
    <p className="text-lg text-muted-foreground">
      {screen?.reason ? t('exempt', { reason: screen.reason }) : t('noNote')}
    </p>
  )
}
