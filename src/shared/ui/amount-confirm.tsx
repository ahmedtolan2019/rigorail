import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { HandCoins } from 'lucide-react'
import { useOpenKey } from '@/shared/hooks/use-open-key'
import { money } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import { Button } from './button'
import { Checkbox } from './checkbox'
import {
  Modal,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from './modal'
import { Spinner } from './spinner'

/**
 * "Did you take the money?": the last check before recording cash that changes
 * hands (a sale, an installment, a refund). The amount is the largest thing on
 * the screen; `details` lists tendered, change and method; `acknowledge` adds a
 * required tick ("I counted the cash") for large amounts. A dialog on desktop, a
 * bottom sheet on phones. Keep it open while `pending`; close it on success.
 */
export function AmountConfirm({
  open,
  onOpenChange,
  title,
  description,
  amount,
  currency,
  details,
  acknowledge,
  confirmLabel,
  onConfirm,
  pending = false,
  tone = 'default',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  /** Minor units. */
  amount: number
  currency?: string
  details?: [label: string, value: ReactNode][]
  /** A statement the user must tick before confirming; for large amounts. */
  acknowledge?: string
  confirmLabel: string
  onConfirm: () => void
  pending?: boolean
  /** `refund` for money leaving the till. */
  tone?: 'default' | 'refund'
}) {
  const { t } = useTranslation()
  const key = useOpenKey(open)
  return (
    <Modal open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ModalContent sectioned className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <Body
          key={key}
          {...{
            title,
            description,
            amount,
            currency,
            details,
            acknowledge,
            confirmLabel,
            onConfirm,
            pending,
            tone,
          }}
          cancel={t('cancel')}
        />
      </ModalContent>
    </Modal>
  )
}

function Body({
  title,
  description,
  amount,
  currency,
  details,
  acknowledge,
  confirmLabel,
  onConfirm,
  pending,
  tone,
  cancel,
}: {
  title: string
  description?: ReactNode
  amount: number
  currency?: string
  details?: [string, ReactNode][]
  acknowledge?: string
  confirmLabel: string
  onConfirm: () => void
  pending: boolean
  tone: 'default' | 'refund'
  cancel: string
}) {
  const [ticked, setTicked] = useState(false)
  const id = useId()
  return (
    <>
      <div className="grid gap-4 p-6 max-md:px-4 max-md:pt-2 max-md:pb-4">
        <ModalHeader className="gap-1.5 p-0 text-start">
          <span
            aria-hidden="true"
            className={cn(
              'mb-1 grid size-10 place-items-center rounded-full',
              tone === 'refund'
                ? 'bg-warning/12 text-warning'
                : 'bg-success/12 text-success',
            )}
          >
            <HandCoins className="size-5" />
          </span>
          <ModalTitle className="text-base leading-snug">{title}</ModalTitle>
          {description && (
            <ModalDescription className="leading-relaxed">
              {description}
            </ModalDescription>
          )}
        </ModalHeader>
        <p
          data-guide="amount-confirm.amount"
          className={cn(
            'rounded-xl border py-4 text-center text-4xl font-semibold tracking-tight tabular-nums',
            tone === 'refund'
              ? 'border-warning/30 bg-warning/5'
              : 'border-success/30 bg-success/5',
          )}
        >
          <bdi>{money(amount, currency)}</bdi>
        </p>
        {details && details.length > 0 && (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-end font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {acknowledge && (
          <label
            htmlFor={id}
            className="flex cursor-pointer items-start gap-3 rounded-lg border bg-muted/40 p-3 text-sm has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
          >
            <Checkbox
              id={id}
              data-guide="amount-confirm.acknowledge"
              checked={ticked}
              onCheckedChange={(value) => setTicked(value === true)}
              className="mt-0.5 max-md:size-5"
            />
            <span className="leading-snug">{acknowledge}</span>
          </label>
        )}
      </div>
      <ModalFooter className="border-t bg-muted/40 px-6 py-3 max-md:px-4">
        <ModalClose asChild>
          <Button variant="outline" disabled={pending}>
            {cancel}
          </Button>
        </ModalClose>
        <Button
          data-guide="amount-confirm.confirm"
          disabled={pending || (Boolean(acknowledge) && !ticked)}
          onClick={onConfirm}
        >
          {pending && <Spinner data-icon="inline-start" />}
          {confirmLabel}
        </Button>
      </ModalFooter>
    </>
  )
}
