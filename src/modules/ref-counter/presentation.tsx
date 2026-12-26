import { useTranslation } from 'react-i18next'
import { Banknote, CreditCard, WalletCards } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { StatusBadge, type StatusTone } from '@/shared/ui/status-badge'
import { paidWith } from './rules'
import type { Payment, SaleStatus } from './schema'
import { ns } from './messages'

const statusTones: Record<SaleStatus, StatusTone> = {
  completed: 'success',
  'partly-returned': 'warning',
  returned: 'neutral',
}
export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  const { t } = useTranslation(ns)
  return <StatusBadge tone={statusTones[status]}>{t(status)}</StatusBadge>
}

const methodIcons = { cash: Banknote, card: CreditCard, split: WalletCards }
/** How a sale was paid: cash, card or split, with an icon and the word. */
export function PaidWith({
  payments,
  className,
}: {
  payments: readonly Pick<Payment, 'method'>[]
  className?: string
}) {
  const { t } = useTranslation(ns)
  const method = paidWith(payments)
  const Icon = methodIcons[method]
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
      {t(method)}
    </span>
  )
}
