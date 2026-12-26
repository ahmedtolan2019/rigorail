import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banknote, CreditCard, WalletCards } from 'lucide-react'
import { money } from '@/shared/lib/format'
import { moneyText, parseMoney } from '@/shared/lib/money'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import {
  Modal,
  ModalBody,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from '@/shared/ui/modal'
import { MoneyInput } from '@/shared/ui/money-input'
import { Failure } from '@/shared/ui/route-feedback'
import { Spinner } from '@/shared/ui/spinner'
import { ns } from './messages'
import {
  quickTenders,
  tender,
  type TenderDraft,
  type TenderMode,
} from './rules'
import type { Payment } from './schema'

export interface Tender {
  mode: TenderMode
  payments: Payment[]
  changeMinor: number
  /** Cash physically handed over (0 for card). */
  tenderedMinor: number
}

const modes = [
  { mode: 'cash', icon: Banknote },
  { mode: 'card', icon: CreditCard },
  { mode: 'split', icon: WalletCards },
] as const

/**
 * Take payment: cash with the amount received, quick note chips and the change
 * due; card; or split between the two. The total and the change are the largest
 * figures, because they are what the cashier reads aloud.
 */
export function PaymentModal({
  open,
  onOpenChange,
  totalMinor,
  draft,
  onDraft,
  onTake,
  pending,
  error,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  totalMinor: number
  draft: TenderDraft
  onDraft: (draft: TenderDraft) => void
  onTake: (tender: Tender) => void
  pending: boolean
  error: unknown
}) {
  const { t } = useTranslation(ns)
  const id = useId()
  const [touched, setTouched] = useState(false)
  const tenderedMinor = parseMoney(draft.tendered)
  const splitCashMinor = parseMoney(draft.splitCash)
  const result = tender({
    mode: draft.mode,
    totalMinor,
    tenderedMinor: draft.mode === 'split' ? splitCashMinor : tenderedMinor,
    splitCashMinor,
  })
  const blocked = 'block' in result
  const take = () => {
    setTouched(true)
    if ('block' in result) return
    onTake({
      mode: draft.mode,
      payments: result.payments,
      changeMinor: result.changeMinor,
      tenderedMinor: result.payments[0]?.tenderedMinor ?? 0,
    })
  }
  const shortBy =
    draft.mode === 'cash' && tenderedMinor !== undefined
      ? totalMinor - tenderedMinor
      : 0
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        onOpenChange(next)
        if (next) setTouched(false)
      }}
    >
      <ModalContent sectioned className="sm:max-w-lg">
        <ModalHeader>
          <ModalTitle>{t('takePayment')}</ModalTitle>
          <ModalDescription>{t('takePaymentHint')}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          <form
            id={`${id}-form`}
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault()
              take()
            }}
          >
            <div className="grid justify-items-center gap-0.5 rounded-xl bg-muted/60 px-4 py-4 text-center">
              <span className="text-sm text-muted-foreground">
                {t('total')}
              </span>
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                <bdi>{money(totalMinor)}</bdi>
              </span>
            </div>
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">
                {t('method')}
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {modes.map(({ mode, icon: Icon }) => (
                  <label
                    key={mode}
                    data-guide="ref-counter.method"
                    className={cn(
                      'flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
                      draft.mode === mode
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'hover:bg-accent',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-mode`}
                      value={mode}
                      checked={draft.mode === mode}
                      className="sr-only"
                      onChange={() => {
                        setTouched(false)
                        onDraft({ ...draft, mode })
                      }}
                    />
                    <Icon aria-hidden="true" className="size-4" />
                    {t(mode)}
                  </label>
                ))}
              </div>
            </fieldset>
            {draft.mode === 'cash' && (
              <div className="grid gap-3">
                <label
                  htmlFor={`${id}-tendered`}
                  className="text-sm font-medium"
                >
                  {t('cashReceived')}
                </label>
                <div data-guide="ref-counter.tendered">
                  <MoneyInput
                    id={`${id}-tendered`}
                    size="lg"
                    autoFocus
                    value={draft.tendered}
                    aria-invalid={touched && blocked}
                    aria-describedby={`${id}-change`}
                    onChange={(event) =>
                      onDraft({ ...draft, tendered: event.target.value })
                    }
                  />
                </div>
                <div
                  role="group"
                  aria-label={t('quickAmounts')}
                  className="flex flex-wrap gap-2"
                >
                  {quickTenders(totalMinor).map((amount, index) => (
                    <Button
                      key={amount}
                      type="button"
                      variant="outline"
                      className={cn(
                        'h-10 rounded-full px-4 tabular-nums max-md:h-11',
                        tenderedMinor === amount &&
                          'border-primary bg-primary/5 text-primary',
                      )}
                      onClick={() =>
                        onDraft({ ...draft, tendered: moneyText(amount) })
                      }
                    >
                      <bdi>{index === 0 ? t('exact') : money(amount)}</bdi>
                    </Button>
                  ))}
                </div>
                <div
                  id={`${id}-change`}
                  role="status"
                  data-guide="ref-counter.change"
                  className={cn(
                    'flex items-baseline justify-between gap-4 rounded-xl border px-4 py-3',
                    !blocked && 'border-success/30 bg-success/5',
                    blocked &&
                      touched &&
                      'border-destructive/40 bg-destructive/5',
                  )}
                >
                  <span className="text-sm font-medium">
                    {blocked && tenderedMinor !== undefined
                      ? t('shortBy', { amount: money(shortBy) })
                      : t('changeDue')}
                  </span>
                  <span
                    className={cn(
                      'text-2xl font-semibold tracking-tight tabular-nums',
                      !blocked && 'text-success',
                    )}
                  >
                    <bdi>{blocked ? '-' : money(result.changeMinor)}</bdi>
                  </span>
                </div>
              </div>
            )}
            {draft.mode === 'card' && (
              <p className="rounded-xl border bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                {t('cardHint', { amount: money(totalMinor) })}
              </p>
            )}
            {draft.mode === 'split' && (
              <div className="grid gap-3">
                <p className="text-sm text-muted-foreground">
                  {t('splitHint')}
                </p>
                <label htmlFor={`${id}-split`} className="text-sm font-medium">
                  {t('cashPart')}
                </label>
                <MoneyInput
                  id={`${id}-split`}
                  size="lg"
                  autoFocus
                  value={draft.splitCash}
                  aria-invalid={touched && blocked}
                  aria-describedby={`${id}-split-hint`}
                  onChange={(event) =>
                    onDraft({ ...draft, splitCash: event.target.value })
                  }
                />
                <div
                  id={`${id}-split-hint`}
                  role="status"
                  className="flex items-baseline justify-between gap-4 rounded-xl border px-4 py-3"
                >
                  <span className="text-sm font-medium">
                    {blocked && touched ? (
                      <span className="text-destructive">
                        {t('splitInvalid')}
                      </span>
                    ) : (
                      t('cardPart')
                    )}
                  </span>
                  <span className="text-xl font-semibold tabular-nums">
                    <bdi>
                      {blocked
                        ? '-'
                        : money(
                            result.payments.find(
                              (payment) => payment.method === 'card',
                            )?.amountMinor ?? 0,
                          )}
                    </bdi>
                  </span>
                </div>
              </div>
            )}
            {error ? <Failure error={error} /> : null}
          </form>
        </ModalBody>
        <ModalFooter>
          <ModalClose asChild>
            <Button variant="outline" disabled={pending}>
              {t('cancel')}
            </Button>
          </ModalClose>
          <Button
            type="submit"
            form={`${id}-form`}
            data-guide="ref-counter.take"
            disabled={pending}
            aria-disabled={blocked || undefined}
          >
            {pending && <Spinner data-icon="inline-start" />}
            {t('take', { amount: money(totalMinor) })}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
