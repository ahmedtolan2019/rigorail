import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleAlert, Lightbulb, MousePointerClick } from 'lucide-react'
import { type ScreenNote, type Text, type Tier } from '@/shared/presenter/model'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Badge } from '@/shared/ui/badge'
import { glossary, notes, useLocalize } from './content'
import { ns } from './i18n'

// Note content shared by the panel and the notes window. Note text is authored
// data in either language, so it renders with dir="auto".

const tierTone: Record<Tier, string> = {
  hero: 'bg-primary/10 text-primary',
  safe: 'bg-success/10 text-success',
  sidebar: 'bg-warning/12 text-warning',
}

export function TierBadge({ tier }: { tier: Tier }) {
  const { t } = useTranslation(ns)
  return (
    <Badge
      variant="secondary"
      className={cn(
        'shrink-0 rounded-full border-0 font-medium',
        tierTone[tier],
      )}
    >
      {t(tier)}
    </Badge>
  )
}

function Section({
  title,
  large,
  children,
}: {
  title: string
  large?: boolean
  children: ReactNode
}) {
  return (
    <section className="grid gap-1.5">
      <h3
        className={cn(
          'font-medium text-muted-foreground',
          large ? 'text-sm' : 'text-xs',
        )}
      >
        {title}
      </h3>
      {children}
    </section>
  )
}

export function NoteView({
  note,
  large = false,
}: {
  note: ScreenNote
  large?: boolean
}) {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const terms = (note.terms ?? []).flatMap((id) => glossary.get(id) ?? [])
  const body = large ? 'text-lg leading-relaxed' : 'text-sm leading-relaxed'
  return (
    <article className={cn('grid', large ? 'gap-7' : 'gap-5')}>
      <header className="grid gap-2">
        <div className="flex items-start justify-between gap-3">
          <h2
            dir="auto"
            className={cn(
              'font-semibold tracking-tight',
              large ? 'text-3xl' : 'text-base',
            )}
          >
            {text(note.title)}
          </h2>
          <TierBadge tier={note.tier} />
        </div>
        {note.tier === 'sidebar' && (
          <Alert className="border-warning/30 bg-warning/8 text-warning">
            <CircleAlert aria-hidden="true" />
            <AlertDescription className="font-medium text-warning">
              {t('sidebarBanner')}
            </AlertDescription>
          </Alert>
        )}
      </header>
      <Section title={t('does')} large={large}>
        <p dir="auto" className={body}>
          {text(note.does)}
        </p>
      </Section>
      <Section title={t('value')} large={large}>
        <p dir="auto" className={cn(body, 'font-medium')}>
          {text(note.value)}
        </p>
      </Section>
      {note.show && note.show.length > 0 && (
        <Section title={t('show')} large={large}>
          <ol className="grid gap-1.5">
            {note.show.map((item, index) => (
              <li key={index} className={cn('flex gap-2.5', body)}>
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums"
                >
                  {index + 1}
                </span>
                <span dir="auto">{text(item)}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}
      {note.wow && (
        <div className="flex gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
          <Lightbulb
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary"
          />
          <div className="grid gap-0.5">
            <p className="text-xs font-medium text-primary">{t('wow')}</p>
            <p dir="auto" className={body}>
              {text(note.wow)}
            </p>
          </div>
        </div>
      )}
      {terms.length > 0 && (
        <Section title={t('terms')} large={large}>
          <dl className="grid gap-2.5">
            {terms.map((term) => (
              <div key={term.id} className="grid gap-0.5">
                <dt dir="auto" className={cn(body, 'font-medium')}>
                  {text(term.term)}
                </dt>
                <dd dir="auto" className={cn(body, 'text-muted-foreground')}>
                  {text(term.meaning)}{' '}
                  <span className="text-foreground/80">
                    {t('example')}: <bdi>{text(term.example)}</bdi>
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
      {note.questions && note.questions.length > 0 && (
        <Section title={t('questions')} large={large}>
          <ul className="grid gap-2.5">
            {note.questions.map((item, index) => (
              <li key={index} className="grid gap-0.5">
                <p dir="auto" className={cn(body, 'font-medium')}>
                  {text(item.q)}
                </p>
                <p dir="auto" className={cn(body, 'text-muted-foreground')}>
                  {text(item.a)}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {note.bets && note.bets.length > 0 && (
        <Section title={t('bets')} large={large}>
          <ul className="grid gap-2">
            {note.bets.map((bet, index) => (
              <BetItem key={index} claim={bet.claim} status={bet.status} />
            ))}
          </ul>
        </Section>
      )}
    </article>
  )
}

function BetItem({
  claim,
  status,
  screen,
}: {
  claim: Text
  status: 'unconfirmed' | 'confirmed'
  screen?: Text
}) {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  return (
    <li className="flex items-start justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2">
      <div className="grid gap-0.5">
        <p dir="auto" className="text-sm leading-relaxed">
          {text(claim)}
        </p>
        {screen && (
          <p dir="auto" className="text-xs text-muted-foreground">
            {text(screen)}
          </p>
        )}
      </div>
      <Badge
        variant="secondary"
        className={cn(
          'shrink-0 rounded-full border-0',
          status === 'confirmed'
            ? 'bg-success/10 text-success'
            : 'bg-warning/12 text-warning',
        )}
      >
        {t(status)}
      </Badge>
    </li>
  )
}

const tiers: Tier[] = ['hero', 'safe', 'sidebar']

/** Every screen grouped by tier, with open assumptions first. Prints cleanly. */
export function MapView({
  onOpen,
  large = false,
}: {
  onOpen?: (route: string) => void
  large?: boolean
}) {
  const { t } = useTranslation(ns)
  const text = useLocalize()
  const all = [...notes.values()]
  const bets = all.flatMap((note) =>
    (note.bets ?? [])
      .filter((bet) => bet.status === 'unconfirmed')
      .map((bet) => ({ ...bet, screen: note.title })),
  )
  return (
    <div className={cn('grid', large ? 'gap-8' : 'gap-6')}>
      <Section title={t('unconfirmedBets')} large={large}>
        {bets.length ? (
          <ul className="grid gap-2">
            {bets.map((bet, index) => (
              <BetItem key={index} {...bet} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noBets')}</p>
        )}
      </Section>
      {tiers.map((tier) => {
        const screens = all.filter((note) => note.tier === tier)
        if (!screens.length) return null
        return (
          <section key={tier} className="grid gap-2 break-inside-avoid">
            <div className="flex items-center gap-2">
              <TierBadge tier={tier} />
              <span className="text-xs text-muted-foreground tabular-nums">
                {screens.length}
              </span>
            </div>
            <ul className="grid gap-1.5">
              {screens.map((note) => {
                const openable = onOpen && !note.route.includes('$')
                const content = (
                  <>
                    <span className="grid min-w-0 gap-0.5 text-start">
                      <span dir="auto" className="truncate font-medium">
                        {text(note.title)}
                      </span>
                      <span
                        dir="auto"
                        className="line-clamp-2 text-xs text-muted-foreground"
                      >
                        {text(note.does)}
                      </span>
                    </span>
                    {onOpen && !openable && (
                      <span className="shrink-0 text-xs text-muted-foreground print:hidden">
                        {t('fromRecord')}
                      </span>
                    )}
                    {openable && (
                      <MousePointerClick
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground print:hidden"
                      />
                    )}
                  </>
                )
                return (
                  <li key={note.route}>
                    {openable ? (
                      <button
                        type="button"
                        onClick={() => onOpen(note.route)}
                        className="flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {content}
                      </button>
                    ) : (
                      <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
                        {content}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
