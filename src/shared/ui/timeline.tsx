import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { dateTime, relativeDate } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'

export interface TimelineEvent {
  /** Stable key (an event id; never shown). */
  id: string
  /** What happened: "Approved", "Visit recorded". */
  title: ReactNode
  /** Who did it; a name, never an id. */
  actor?: string
  /** ISO timestamp: shown relative, exact on hover and to screen readers. */
  at: string
  body?: ReactNode
  icon?: LucideIcon
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'muted'
}

const tones = {
  default: 'bg-primary/10 text-primary',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  danger: 'bg-destructive/10 text-destructive',
  muted: 'bg-muted text-muted-foreground',
}

/**
 * A record's history, newest first: who did what, when. Each entry shows the
 * actor and a relative time with the exact time in a `<time>` element. Use it for
 * approvals, visits and status changes; comments belong in a thread.
 */
export function Timeline({
  events,
  label,
  className,
}: {
  events: TimelineEvent[]
  label: string
  className?: string
}) {
  return (
    <ol
      aria-label={label}
      data-slot="timeline"
      className={cn('grid', className)}
    >
      {events.map((event, index) => {
        const Icon = event.icon
        return (
          <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
            {index < events.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute start-[calc(1rem-0.5px)] top-9 bottom-0 w-px bg-border"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'relative grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-background',
                tones[event.tone ?? 'default'],
              )}
            >
              {Icon ? (
                <Icon className="size-4" />
              ) : (
                <i className="size-2 rounded-full bg-current" />
              )}
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5 pt-1">
              <p className="text-sm font-medium">{event.title}</p>
              <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                {event.actor && <bdi>{event.actor}</bdi>}
                {event.actor && <span aria-hidden="true">·</span>}
                <time dateTime={event.at} title={dateTime(event.at)}>
                  {relativeDate(event.at)}
                </time>
              </p>
              {event.body && (
                <div className="mt-1 text-sm text-muted-foreground">
                  {event.body}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
