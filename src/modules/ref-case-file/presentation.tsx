import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { StatusBadge, type StatusTone } from '@/shared/ui/status-badge'
import { followUpState, type FollowUpState } from './rules'
import type { FileStatus, Plan, VisitOutcome } from './schema'
import { ns } from './messages'
import { shortDay, today } from './display'

const statusTones: Record<FileStatus, StatusTone> = {
  active: 'success',
  'follow-up': 'warning',
  closed: 'neutral',
}
export function FileStatusBadge({ status }: { status: FileStatus }) {
  const { t } = useTranslation(ns)
  return (
    <StatusBadge tone={statusTones[status]} data-guide="ref-case-file.status">
      {t(`status_${status}`)}
    </StatusBadge>
  )
}

const followTones: Record<FollowUpState, StatusTone> = {
  none: 'neutral',
  scheduled: 'info',
  due: 'warning',
  overdue: 'danger',
}
/** The follow-up date with how urgent it is, in words and tone. */
export function FollowUpBadge({
  day,
  className,
}: {
  day: string | null
  className?: string
}) {
  const { t, i18n } = useTranslation(ns)
  const state = followUpState(day, today())
  if (!day) return <span className="text-muted-foreground">-</span>
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      <StatusBadge tone={followTones[state]}>
        {t(`follow_${state}`)}
      </StatusBadge>
      <span className="text-sm whitespace-nowrap text-muted-foreground">
        {shortDay(day, i18n.language)}
      </span>
    </span>
  )
}

const outcomeTones: Record<VisitOutcome, StatusTone> = {
  resolved: 'success',
  'follow-up': 'warning',
  'parts-ordered': 'info',
  replace: 'danger',
}
export function OutcomeBadge({ outcome }: { outcome: VisitOutcome }) {
  const { t } = useTranslation(ns)
  return (
    <StatusBadge tone={outcomeTones[outcome]}>
      {t(`outcome_${outcome}`)}
    </StatusBadge>
  )
}

const planStyles: Record<Plan, string> = {
  none: 'border-border text-muted-foreground',
  basic: 'border-border text-foreground',
  plus: 'border-primary/30 bg-primary/5 text-primary',
  premium: 'border-warning/30 bg-warning/8 text-warning',
}
export function PlanChip({ plan }: { plan: Plan }) {
  const { t } = useTranslation(ns)
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-md border px-2 text-xs font-medium whitespace-nowrap',
        planStyles[plan],
      )}
    >
      {t(`plan_${plan}`)}
    </span>
  )
}

// Color lives in the tint; initials stay dark so small text keeps AA contrast.
const hues = [
  'bg-chart-1/20',
  'bg-chart-2/20',
  'bg-chart-3/25',
  'bg-chart-4/20',
  'bg-chart-5/25',
]
/** Customer initials in a tinted circle, stable per file. */
export function CustomerAvatar({
  name,
  seed,
  className,
}: {
  name: string
  seed: string
  className?: string
}) {
  const hue =
    hues[
      [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % hues.length
    ]
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => [...part.replace(/^ال/, '')][0] ?? '')
    .join('')
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-foreground uppercase',
        hue,
        className,
      )}
    >
      {initials}
    </span>
  )
}
