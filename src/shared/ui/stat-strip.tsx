import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export interface Stat {
  label: string
  value: ReactNode
  /** Short context under the value ("3 overdue", "+12% vs last week"). */
  hint?: ReactNode
  icon?: LucideIcon
  /** Draws attention to a figure that needs action. */
  tone?: 'default' | 'warning' | 'danger' | 'success'
  /** Makes the stat a filter or link; render a Link or button here. */
  action?: (content: ReactNode, className: string) => ReactNode
}

const accents = {
  default: 'text-primary bg-primary/10',
  warning: 'text-warning bg-warning/12',
  danger: 'text-destructive bg-destructive/10',
  success: 'text-success bg-success/12',
}

/**
 * A row of headline figures above a list or board: two columns on phones, one
 * row from `lg`. Each stat may be a link or filter toggle through `action`.
 */
export function StatStrip({
  stats,
  label,
  className,
}: {
  stats: Stat[]
  /** Accessible name of the group, for example "Today at a glance". */
  label: string
  className?: string
}) {
  return (
    // A group of stats: each plain stat is its own <dl>; a stat that is a link or
    // button holds spans, since a <dl> may only contain dt/dd groups.
    <div
      role="group"
      aria-label={label}
      data-slot="stat-strip"
      className={cn(
        'grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] sm:gap-3',
        className,
      )}
    >
      {stats.map((stat) => {
        const Icon = stat.icon
        const tone = stat.tone ?? 'default'
        const List = stat.action ? 'span' : 'dl'
        const Term = stat.action ? 'span' : 'dt'
        const Detail = stat.action ? 'span' : 'dd'
        const box =
          'flex min-w-0 items-start gap-3 rounded-xl border bg-card p-3 text-start sm:p-4'
        const content = (
          <>
            {Icon && (
              <span
                aria-hidden="true"
                className={cn(
                  'hidden size-9 shrink-0 place-items-center rounded-lg sm:grid',
                  accents[tone],
                )}
              >
                <Icon className="size-[1.125rem]" />
              </span>
            )}
            <List className="grid min-w-0 gap-0.5">
              <Term className="truncate text-xs font-medium text-muted-foreground">
                {stat.label}
              </Term>
              <Detail
                className={cn(
                  // Wraps at the currency's space instead of hiding digits.
                  'text-lg leading-tight font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-2xl',
                  tone === 'danger' && 'text-destructive',
                  tone === 'warning' && 'text-warning',
                )}
              >
                {stat.value}
              </Detail>
              {stat.hint && (
                <Detail className="truncate text-xs text-muted-foreground">
                  {stat.hint}
                </Detail>
              )}
            </List>
          </>
        )
        return (
          <div key={stat.label} className="contents">
            {stat.action ? (
              stat.action(
                content,
                cn(
                  box,
                  'outline-none transition-colors hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary/5',
                ),
              )
            ) : (
              <div className={box}>{content}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}
