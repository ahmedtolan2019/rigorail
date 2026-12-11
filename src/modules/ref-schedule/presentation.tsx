import { useTranslation } from 'react-i18next'
import { StatusBadge, type StatusTone } from '@/shared/ui/status-badge'
import type { BookingStatus } from './schema'
import { ns } from './messages'

const tones: Record<BookingStatus, StatusTone> = {
  booked: 'info',
  arrived: 'warning',
  in_service: 'progress',
  ready: 'success',
  collected: 'neutral',
  cancelled: 'danger',
}
export function BookingStatusBadge({
  status,
  late = false,
  className,
}: {
  status: BookingStatus
  late?: boolean
  className?: string
}) {
  const { t } = useTranslation(ns)
  if (late)
    return (
      <StatusBadge tone="danger" className={className}>
        {t('late')}
      </StatusBadge>
    )
  return (
    <StatusBadge
      tone={tones[status]}
      live={status === 'in_service'}
      className={className}
    >
      {t(`status_${status}`)}
    </StatusBadge>
  )
}
