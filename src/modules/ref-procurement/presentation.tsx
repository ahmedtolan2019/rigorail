import { useTranslation } from 'react-i18next'
import { AlarmClock, CalendarClock } from 'lucide-react'
import { date } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import { StatusBadge, type StatusTone } from '@/shared/ui/status-badge'
import { ns } from './messages'
import type { Status } from './schema'

const tones: Record<Status, StatusTone> = {
  draft: 'neutral',
  approval: 'warning',
  quoting: 'info',
  ordered: 'progress',
  partial: 'progress',
  received: 'success',
  rejected: 'danger',
}

/** A requisition's status: a dot plus its wording, never color alone. */
export function RequisitionStatus({
  status,
  className,
}: {
  status: Status
  className?: string
}) {
  const { t } = useTranslation(ns)
  return (
    <StatusBadge tone={tones[status]} className={className}>
      {t(`status_${status}`)}
    </StatusBadge>
  )
}

/** The needed-by date, flagged when it is close or already passed. */
export function NeededBy({
  day,
  urgency,
  className,
}: {
  day: string
  urgency?: 'late' | 'soon'
  className?: string
}) {
  const { t } = useTranslation(ns)
  const Icon = urgency === 'late' ? AlarmClock : CalendarClock
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        urgency === 'late' && 'font-medium text-destructive',
        urgency === 'soon' && 'font-medium text-warning',
        className,
      )}
    >
      {urgency && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      <time dateTime={day}>{date(`${day}T12:00:00Z`)}</time>
      {urgency && <span className="sr-only">({t(`urgency_${urgency}`)})</span>}
    </span>
  )
}
