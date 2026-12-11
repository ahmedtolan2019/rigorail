import { useState } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Minus,
  MoreHorizontal,
  Plus,
  Printer,
  Receipt,
  Undo2,
} from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useCapability } from '@/shared/capabilities/hooks'
import { useDocumentTitle } from '@/shared/hooks/use-document-title'
import { dateTime, money } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import { useScreen } from '@/shared/routing/screen'
import {
  ActionMenu,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuTrigger,
} from '@/shared/ui/action-menu'
import { AmountConfirm } from '@/shared/ui/amount-confirm'
import { Button } from '@/shared/ui/button'
import { DescriptionList } from '@/shared/ui/description-list'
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
import { DetailSkeleton, Section, backLinkClass } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { Timeline } from '@/shared/ui/timeline'
import { ns } from '../messages'
import { permissions } from '../permissions'
import { useLabel } from '../display'
import { SaleStatusBadge } from '../presentation'
import { counterKeys, recordReturn, saleOptions } from '../queries'
import { SaleReceipt } from '../receipt'
import {
  lineRefund,
  lineTotal,
  refundMethods,
  refundTotal,
  returnBlock,
  returnable,
} from '../rules'
import type { PaymentMethod, Sale, SaleReturn } from '../schema'

const route = getRouteApi('/ref/counter/sales/$saleId')

export default function SaleDetailPage() {
  return (
    <AccessBoundary action={permissions.read}>
      <Detail />
    </AccessBoundary>
  )
}

function Detail() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const { saleId } = route.useParams()
  const search = route.useSearch()
  const query = useQuery(
    saleOptions(services.api, services.session.workspace.id, saleId),
  )
  const canRefund =
    useCapability({ action: permissions.refund }).status === 'allowed'
  const [printing, setPrinting] = useState<SaleReturn | 'sale'>()
  const [returning, setReturning] = useState(false)
  useDocumentTitle(query.data?.reference, t('salesTitle'))
  const sale = query.data
  const canReturn =
    !!sale && canRefund && sale.lines.some((line) => returnable(line) > 0)
  useScreen({
    title: sale?.reference,
    action: sale && (
      <ActionMenu>
        <ActionMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="-me-2 size-10 text-primary"
            aria-label={t('actions')}
          >
            <MoreHorizontal className="size-5" />
          </Button>
        </ActionMenuTrigger>
        <ActionMenuContent align="end" title={sale.reference}>
          <ActionMenuItem onSelect={() => setPrinting('sale')}>
            <Printer />
            {t('reprint')}
          </ActionMenuItem>
        </ActionMenuContent>
      </ActionMenu>
    ),
  })
  if (query.isPending) return <DetailSkeleton />
  if (query.isError || !sale)
    return (
      <Failure
        error={query.error}
        retry={() => void query.refetch()}
        layout="page"
      />
    )
  const returnedUnits = sale.lines.reduce(
    (sum, line) => sum + line.returnedQuantity,
    0,
  )
  const refunded = sale.returns.reduce((sum, item) => sum + item.refundMinor, 0)
  return (
    <>
      <Link className={backLinkClass} to="/ref/counter/sales" search={search}>
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('back')}
      </Link>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 dir="ltr" className="tabular-nums">
              {sale.reference}
            </h1>
            <SaleStatusBadge status={sale.status} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <time dateTime={sale.createdAt}>{dateTime(sale.createdAt)}</time>
            <span aria-hidden="true">·</span>
            <span>
              {t('cashier')}: <bdi>{sale.cashierName}</bdi>
            </span>
          </p>
        </div>
        <div
          role="group"
          aria-label={t('actions')}
          className="flex shrink-0 flex-wrap items-center gap-2 max-md:w-full"
        >
          <Button
            variant="outline"
            className="max-md:hidden"
            onClick={() => setPrinting('sale')}
          >
            <Printer data-icon="inline-start" />
            {t('reprint')}
          </Button>
          {canRefund && (
            <Button
              data-guide="ref-counter.return"
              className="max-md:h-11 max-md:w-full"
              disabled={!canReturn}
              onClick={() => setReturning(true)}
            >
              <Undo2 data-icon="inline-start" />
              {t('returnItems')}
            </Button>
          )}
        </div>
      </div>
      {canRefund && !canReturn && (
        <p className="-mt-3 mb-6 text-sm text-muted-foreground lg:text-end">
          {t('returnNone')}
        </p>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Section title={t('lines')} description={t('linesHint')} flush>
            <SaleLines sale={sale} />
          </Section>
          <Section title={t('timeline')}>
            <div data-guide="ref-counter.timeline">
              <Timeline
                label={t('timeline')}
                events={[
                  ...[...sale.returns].reverse().map((item) => ({
                    id: item.id,
                    title: (
                      <button
                        type="button"
                        className="text-start underline-offset-4 hover:underline"
                        onClick={() => setPrinting(item)}
                      >
                        {t('returnEvent', {
                          reference: item.reference,
                          amount: money(item.refundMinor),
                        })}
                      </button>
                    ),
                    actor: item.cashierName,
                    at: item.createdAt,
                    icon: Undo2,
                    tone: 'warning' as const,
                  })),
                  {
                    id: 'sale',
                    title: t('saleEvent'),
                    actor: sale.cashierName,
                    at: sale.createdAt,
                    icon: Receipt,
                    tone: 'success' as const,
                  },
                ]}
              />
            </div>
          </Section>
        </div>
        <Section
          title={t('payment')}
          className="h-fit max-lg:order-first"
          data-guide="ref-counter.payment"
        >
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            <bdi>{money(sale.totalMinor)}</bdi>
          </p>
          <p className="mb-5 text-sm text-muted-foreground">{t('total')}</p>
          <DescriptionList
            columns={1}
            // Two short figures per row; the payment rows name the method.
            className="grid-cols-2 border-t pt-5"
            items={[
              ...sale.payments.flatMap((payment) => {
                const rows = [
                  {
                    label: t(
                      payment.method === 'cash' ? 'paidCash' : 'paidCard',
                    ),
                    value: (
                      <bdi className="tabular-nums">
                        {money(payment.amountMinor)}
                      </bdi>
                    ),
                  },
                ]
                if (
                  payment.method === 'cash' &&
                  payment.tenderedMinor !== undefined &&
                  payment.tenderedMinor > payment.amountMinor
                )
                  rows.push(
                    {
                      label: t('tendered'),
                      value: (
                        <bdi className="tabular-nums">
                          {money(payment.tenderedMinor)}
                        </bdi>
                      ),
                    },
                    {
                      label: t('change'),
                      value: (
                        <bdi className="tabular-nums">
                          {money(payment.tenderedMinor - payment.amountMinor)}
                        </bdi>
                      ),
                    },
                  )
                return rows
              }),
              ...(sale.discountMinor
                ? [
                    {
                      label: t('discount'),
                      value: (
                        <bdi className="text-success tabular-nums">
                          -{money(sale.discountMinor)}
                        </bdi>
                      ),
                    },
                  ]
                : []),
              ...(returnedUnits
                ? [
                    {
                      label: t('statRefunds'),
                      value: (
                        <span className="text-warning tabular-nums">
                          <bdi>{money(refunded)}</bdi>{' '}
                          <span className="text-xs font-normal text-muted-foreground">
                            ({t('returnedCount', { count: returnedUnits })})
                          </span>
                        </span>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </Section>
      </div>
      {printing && (
        <SaleReceipt
          sale={sale}
          saleReturn={printing === 'sale' ? undefined : printing}
          open
          onOpenChange={(open) => !open && setPrinting(undefined)}
        />
      )}
      {canReturn && (
        <ReturnFlow
          sale={sale}
          open={returning}
          onOpenChange={setReturning}
          onDone={(item) => {
            setReturning(false)
            setPrinting(item)
          }}
        />
      )}
    </>
  )
}

function SaleLines({ sale }: { sale: Sale }) {
  const { t } = useTranslation(ns)
  const label = useLabel()
  return (
    <ul className="divide-y border-t">
      {sale.lines.map((line) => (
        <li key={line.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 size-2.5 shrink-0 rounded-full',
              line.returnedQuantity === line.quantity
                ? 'bg-muted-foreground/40'
                : 'bg-primary',
            )}
          />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <p className="text-sm leading-snug font-medium">
              {label(line.name)}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span dir="ltr" className="tabular-nums">
                {line.code}
              </span>
              <span aria-hidden="true">·</span>
              <bdi className="tabular-nums">
                {t('each', {
                  quantity: line.quantity,
                  price: money(line.unitMinor),
                })}
              </bdi>
              {line.discountMinor > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-success">
                    {t('discount')} <bdi>-{money(line.discountMinor)}</bdi>
                  </span>
                </>
              )}
            </p>
            {line.returnedQuantity > 0 && (
              <p className="text-xs font-medium text-warning">
                {t('returnedCount', { count: line.returnedQuantity })}
              </p>
            )}
          </div>
          <p className="text-sm font-semibold tabular-nums">
            <bdi>{money(lineTotal(line))}</bdi>
          </p>
        </li>
      ))}
      <li className="flex items-center justify-between gap-3 bg-muted/40 px-4 py-3 text-sm font-semibold sm:px-5 md:rounded-b-xl">
        <span>{t('total')}</span>
        <bdi className="tabular-nums">{money(sale.totalMinor)}</bdi>
      </li>
    </ul>
  )
}

/**
 * Return: pick units per line (never more than is left), a refund method (card
 * only when a card paid), then "Did you give back the money?" before recording.
 */
function ReturnFlow({
  sale,
  open,
  onOpenChange,
  onDone,
}: {
  sale: Sale
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (item: SaleReturn) => void
}) {
  const { t } = useTranslation(ns)
  const label = useLabel()
  const services = useServices()
  const client = useQueryClient()
  const scope = services.session.workspace.id
  const [picks, setPicks] = useState<Record<string, number>>({})
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [confirming, setConfirming] = useState(false)
  const [touched, setTouched] = useState(false)
  const methods = refundMethods(sale)
  const block = returnBlock(sale, picks)
  const refund = refundTotal(sale, picks)
  const reset = () => {
    setPicks({})
    setMethod('cash')
    setTouched(false)
  }
  const mutation = useMutation({
    mutationFn: () =>
      recordReturn(services.api, sale.id, {
        lines: Object.entries(picks)
          .filter(([, quantity]) => quantity > 0)
          .map(([lineId, quantity]) => ({ lineId, quantity })),
        method,
        version: sale.version,
      }),
    onSuccess: (updated) => {
      client.setQueryData(counterKeys.sale(scope, sale.id), updated)
      void client.invalidateQueries({ queryKey: counterKeys.all(scope) })
      const created = updated.returns[updated.returns.length - 1]!
      toast.success(t('returnRecorded', { reference: created.reference }))
      setConfirming(false)
      reset()
      onDone(created)
    },
    onError: (error) => {
      setConfirming(false)
      onOpenChange(true)
      if (error instanceof ApiError && error.status === 409) {
        toast.error(t('conflict'))
        void client.invalidateQueries({
          queryKey: counterKeys.sale(scope, sale.id),
        })
      }
    },
  })
  return (
    <>
      <Modal
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next)
          if (!next) mutation.reset()
        }}
      >
        <ModalContent sectioned className="sm:max-w-lg">
          <ModalHeader>
            <ModalTitle>{t('returnItems')}</ModalTitle>
            <ModalDescription>{t('returnHint')}</ModalDescription>
          </ModalHeader>
          <ModalBody>
            <form
              id="ref-counter-return"
              noValidate
              className="grid gap-5"
              onSubmit={(event) => {
                event.preventDefault()
                setTouched(true)
                if (block) return
                onOpenChange(false)
                setConfirming(true)
              }}
            >
              <ul className="-mx-1 grid gap-2">
                {sale.lines.map((line) => {
                  const left = returnable(line)
                  const picked = picks[line.id] ?? 0
                  const name = label(line.name)
                  return (
                    <li
                      key={line.id}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-3',
                        picked > 0 && 'border-primary/50 bg-primary/5',
                        left === 0 && 'opacity-60',
                      )}
                    >
                      <div className="grid min-w-0 flex-1 gap-0.5">
                        <p className="text-sm leading-snug font-medium">
                          {name}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {t('returnLeft', {
                            sold: line.quantity,
                            left,
                          })}
                        </p>
                        {picked > 0 && (
                          <p className="text-xs font-medium text-primary tabular-nums">
                            <bdi>{money(lineRefund(line, picked))}</bdi>
                          </p>
                        )}
                      </div>
                      <div
                        role="group"
                        aria-label={t('quantity', { name })}
                        className="flex shrink-0 items-center rounded-lg border bg-background"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-10 rounded-e-none max-md:size-11"
                          aria-label={t('decrease', { name })}
                          disabled={picked === 0}
                          onClick={() =>
                            setPicks((current) => ({
                              ...current,
                              [line.id]: picked - 1,
                            }))
                          }
                        >
                          <Minus />
                        </Button>
                        <output
                          aria-live="polite"
                          className="min-w-8 text-center text-sm font-semibold tabular-nums"
                        >
                          {picked}
                        </output>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          data-guide="ref-counter.return-increase"
                          className="size-10 rounded-s-none max-md:size-11"
                          aria-label={t('increase', { name })}
                          disabled={picked >= left}
                          onClick={() =>
                            setPicks((current) => ({
                              ...current,
                              [line.id]: picked + 1,
                            }))
                          }
                        >
                          <Plus />
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">
                  {t('refundMethod')}
                </legend>
                <div
                  className={cn(
                    'grid gap-2',
                    methods.length > 1 && 'grid-cols-2',
                  )}
                >
                  {methods.map((value) => (
                    <label
                      key={value}
                      className={cn(
                        'flex h-12 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
                        method === value
                          ? 'border-primary bg-primary/5 text-primary'
                          : 'hover:bg-accent',
                      )}
                    >
                      <input
                        type="radio"
                        name="ref-counter-refund-method"
                        value={value}
                        checked={method === value}
                        className="sr-only"
                        onChange={() => setMethod(value)}
                      />
                      {t(value)}
                    </label>
                  ))}
                </div>
                {method === 'card' && (
                  <p className="text-xs text-muted-foreground">
                    {t('refundCardHint')}
                  </p>
                )}
              </fieldset>
              <div
                role="status"
                className={cn(
                  'flex items-baseline justify-between gap-4 rounded-xl border px-4 py-3',
                  touched && block && 'border-destructive/40 bg-destructive/5',
                )}
              >
                <span className="text-sm font-medium">
                  {touched && block ? (
                    <span className="text-destructive">
                      {t('pickSomething')}
                    </span>
                  ) : (
                    t('refundTotal')
                  )}
                </span>
                <span className="text-2xl font-semibold tracking-tight tabular-nums">
                  <bdi>{money(refund)}</bdi>
                </span>
              </div>
              {mutation.isError && <Failure error={mutation.error} />}
            </form>
          </ModalBody>
          <ModalFooter>
            <ModalClose asChild>
              <Button variant="outline">{t('cancel')}</Button>
            </ModalClose>
            <Button
              type="submit"
              form="ref-counter-return"
              data-guide="ref-counter.refund"
              aria-disabled={!!block || undefined}
            >
              {t('refund', { amount: money(refund) })}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      <AmountConfirm
        open={confirming}
        onOpenChange={(next) => {
          setConfirming(next)
          if (!next) onOpenChange(true)
        }}
        tone="refund"
        title={t('giveBack')}
        description={t(method === 'card' ? 'giveBackCard' : 'giveBackHint')}
        amount={refund}
        details={[
          [t('reference'), <bdi key="reference">{sale.reference}</bdi>],
          [t('refundMethod'), t(method)],
        ]}
        acknowledge={
          method === 'cash'
            ? t('handed', { amount: money(refund) })
            : t('refundedCard', { amount: money(refund) })
        }
        confirmLabel={t('recordReturn')}
        pending={mutation.isPending}
        onConfirm={() => mutation.mutate()}
      />
    </>
  )
}
