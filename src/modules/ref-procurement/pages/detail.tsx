import { useState } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Check,
  CircleDashed,
  Clock,
  FilePen,
  PackageCheck,
  Printer,
  Send,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  X,
  Zap,
  BadgeDollarSign,
  type LucideIcon,
} from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useDocumentTitle } from '@/shared/hooks/use-document-title'
import { date, dateTime, money } from '@/shared/lib/format'
import { calendarDay } from '@/shared/lib/day'
import { cn } from '@/shared/lib/utils'
import {
  PrintDocument,
  PrintFields,
  PrintSection,
  PrintSignatures,
} from '@/shared/print/print-document'
import { PrintPreview } from '@/shared/print/print-preview'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ConfirmAction } from '@/shared/ui/confirm-action'
import { DescriptionList } from '@/shared/ui/description-list'
import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from '@/shared/ui/modal'
import {
  DetailSkeleton,
  PageHeader,
  Section,
  backLinkClass,
} from '@/shared/ui/page'
import { Progress } from '@/shared/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Failure } from '@/shared/ui/route-feedback'
import { Spinner } from '@/shared/ui/spinner'
import { Stepper } from '@/shared/ui/stepper'
import { Textarea } from '@/shared/ui/textarea'
import { Timeline, type TimelineEvent } from '@/shared/ui/timeline'
import { ns } from '../messages'
import { permissions } from '../permissions'
import { useBilingual } from '../bilingual'
import { NeededBy, RequisitionStatus } from '../presentation'
import {
  detailOptions,
  procurementKeys,
  runCommand,
  type Command,
} from '../queries'
import {
  REASON_MIN_LENGTH,
  bestQuotes,
  choiceProblem,
  estimateTotal,
  isEditable,
  nextAction,
  quoteTotal,
  receiptProblems,
  receivedShare,
  remaining,
  resourceOf,
  stageStates,
  statusAfterReceipt,
  urgency,
} from '../rules'
import type { HistoryEvent, Quote, Requisition } from '../schema'

const route = getRouteApi('/ref/procurement/$requisitionId')
export default function RequisitionDetail() {
  return (
    <AccessBoundary action={permissions.read}>
      <Detail />
    </AccessBoundary>
  )
}

function Detail() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const { requisitionId } = route.useParams()
  const query = useQuery(
    detailOptions(services.api, services.session.workspace.id, requisitionId),
  )
  useDocumentTitle(query.data?.title, t('title'))
  if (query.isPending) return <DetailSkeleton />
  if (query.isError && !query.data)
    return (
      <Failure
        error={query.error}
        retry={() => void query.refetch()}
        layout="page"
      />
    )
  return <Document record={query.data} />
}

const eventIcons: Record<HistoryEvent['type'], LucideIcon> = {
  created: FilePen,
  submitted: Send,
  approved: ThumbsUp,
  rejected: ThumbsDown,
  quotes: BadgeDollarSign,
  chosen: Check,
  ordered: ShoppingBag,
  received: PackageCheck,
}
const eventTones: Partial<Record<HistoryEvent['type'], TimelineEvent['tone']>> =
  {
    approved: 'success',
    rejected: 'danger',
    received: 'success',
    created: 'muted',
  }

function Document({ record }: { record: Requisition }) {
  const { t } = useTranslation(ns)
  const services = useServices()
  const client = useQueryClient()
  const search = route.useSearch()
  const workspace = services.session.workspace
  const today = calendarDay(Date.now(), workspace.timeZone)
  const resource = resourceOf(record, workspace.id)
  const can = (action: string) =>
    services.access.decide(action, resource).status === 'allowed'
  const [printing, setPrinting] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const key = procurementKeys.detail(workspace.id, record.id)
  const mutation = useMutation({
    mutationFn: (command: Command) =>
      runCommand(services.api, record.id, record.version, command),
    onSuccess: async (next, command) => {
      client.setQueryData(key, next)
      toast.success(
        t(`done_${command.action}`, {
          reference: next.order?.reference ?? next.reference,
        }),
      )
      await client.invalidateQueries({
        queryKey: procurementKeys.all(workspace.id),
        refetchType: 'none',
      })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403)
        void services.refreshSession()
    },
  })
  const run = (command: Command) => mutation.mutate(command)
  const next = nextAction(record)
  const estimate = estimateTotal(record.lines)
  const steps = stageStates(record.status).map(({ stage, state }) => ({
    label: t(`stage_${stage}`),
    state,
    meta:
      stage === 'approval' && record.approvals.length
        ? t('approvalsDone', {
            done: record.approvals.filter((step) => step.state === 'approved')
              .length,
            count: record.approvals.length,
          })
        : stage === 'ordered' && record.order
          ? record.order.reference
          : stage === 'received' && record.receipts.length
            ? t('receiptCount', { count: record.receipts.length })
            : undefined,
  }))
  const editable = isEditable(record) && can(permissions.edit)
  const risk = urgency(record, today)

  const printButton = record.order && (
    <Button
      variant="outline"
      onClick={() => setPrinting(true)}
      data-guide="ref-procurement.print"
    >
      <Printer data-icon="inline-start" />
      {t('printOrder')}
    </Button>
  )
  const editButton = editable && (
    <Button variant="outline" asChild>
      <Link
        to="/ref/procurement/$requisitionId/edit"
        params={{ requisitionId: record.id }}
        search={search}
      >
        <FilePen data-icon="inline-start" />
        {t('edit')}
      </Link>
    </Button>
  )
  return (
    <>
      <Link className={backLinkClass} to="/ref/procurement" search={search}>
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToList')}
      </Link>
      <PageHeader
        title={record.title}
        titleDir="auto"
        screenTitle={record.reference}
        screenAction={
          record.order ? (
            <Button
              variant="ghost"
              size="icon"
              className="-me-2 size-11 text-primary"
              aria-label={t('printOrder')}
              onClick={() => setPrinting(true)}
              data-guide="ref-procurement.print"
            >
              <Printer className="size-5" />
            </Button>
          ) : editable ? (
            <Button
              variant="ghost"
              size="icon"
              className="-me-2 size-11 text-primary"
              aria-label={t('edit')}
              asChild
            >
              <Link
                to="/ref/procurement/$requisitionId/edit"
                params={{ requisitionId: record.id }}
                search={search}
              >
                <FilePen className="size-5" />
              </Link>
            </Button>
          ) : undefined
        }
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <bdi className="font-medium text-foreground tabular-nums">
              {record.reference}
            </bdi>
            <span aria-hidden="true">·</span>
            <span>{t(`site_${record.site}`)}</span>
            <span aria-hidden="true">·</span>
            <span>{t(`department_${record.department}`)}</span>
            <span data-guide="ref-procurement.status">
              <RequisitionStatus status={record.status} className="ms-1" />
            </span>
          </span>
        }
        actions={
          (printButton || editButton) && (
            <div className="flex gap-2 max-md:hidden">
              {editButton}
              {printButton}
            </div>
          )
        }
      />
      {mutation.isError && (
        <div className="mb-6">
          <Failure
            error={mutation.error}
            retry={
              mutation.error instanceof ApiError &&
              mutation.error.status === 409
                ? () => window.location.reload()
                : undefined
            }
          />
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <section
            aria-label={t('lifecycle')}
            data-guide="ref-procurement.lifecycle"
            className="rounded-xl border bg-card px-4 py-5 shadow-xs sm:px-6 max-md:-mx-(--page-space) max-md:rounded-none max-md:border-x-0"
          >
            <Stepper steps={steps} label={t('lifecycle')} />
          </section>
          <NextStep
            record={record}
            next={next}
            allowed={next ? can(next.permission) : false}
            pending={mutation.isPending}
            estimate={estimate}
            onRun={run}
            onReject={() => setRejecting(true)}
          />
          <Lines record={record} />
          {/* Once ordered, receiving is the work; the quotes become background. */}
          {(record.status === 'ordered' || record.status === 'partial') &&
            can(permissions.receive) && (
              <Receive
                key={record.version}
                record={record}
                pending={mutation.isPending}
                onReceive={(lines) => run({ action: 'receive', lines })}
              />
            )}
          {record.quotes.length > 0 && (
            <Quotes
              record={record}
              canChoose={
                record.status === 'quoting' &&
                !record.choice &&
                can(permissions.order)
              }
              pending={mutation.isPending}
              onChoose={(quoteId, reason) =>
                run({ action: 'choose', quoteId, reason: reason || undefined })
              }
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title={t('facts')}>
            <div>
              <DescriptionList
                columns={1}
                items={[
                  {
                    label: t('requester'),
                    value: <bdi>{record.requesterName}</bdi>,
                  },
                  {
                    label: t('neededBy'),
                    value: <NeededBy day={record.neededBy} urgency={risk} />,
                  },
                  {
                    label: t('estimatedTotal'),
                    value: (
                      <bdi className="tabular-nums">{money(estimate)}</bdi>
                    ),
                  },
                  ...(record.order
                    ? [
                        {
                          label: t('purchaseOrder'),
                          value: (
                            <span className="grid gap-0.5">
                              <bdi className="font-medium tabular-nums">
                                {record.order.reference} ·{' '}
                                {money(record.order.totalMinor)}
                              </bdi>
                              <span className="text-muted-foreground">
                                <bdi>{record.order.supplier}</bdi>
                              </span>
                            </span>
                          ),
                        },
                        {
                          label: t('expectedOn'),
                          value: date(`${record.order.expectedOn}T12:00:00Z`),
                        },
                      ]
                    : []),
                  ...(record.justification
                    ? [
                        {
                          label: t('justification'),
                          value: <p dir="auto">{record.justification}</p>,
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          </Section>
          <Approvals record={record} />
          <Section title={t('history')}>
            <div>
              <Timeline
                label={t('history')}
                events={record.history.map((event) => ({
                  id: event.id,
                  title: t(`event_${event.type}`, {
                    subject:
                      event.type === 'approved' || event.type === 'rejected'
                        ? t(`level_${event.subject ?? 'department'}`)
                        : event.subject,
                  }),
                  actor: event.actor,
                  at: event.at,
                  icon: eventIcons[event.type],
                  tone: eventTones[event.type] ?? 'default',
                  body: event.note && event.type !== 'quotes' && (
                    <p dir="auto">{event.note}</p>
                  ),
                }))}
              />
            </div>
          </Section>
        </div>
      </div>
      <Reject
        open={rejecting}
        onOpenChange={setRejecting}
        pending={mutation.isPending}
        onReject={(note) => {
          run({ action: 'reject', note })
          setRejecting(false)
        }}
      />
      {printing && record.order && (
        <PrintPreview
          open
          onOpenChange={setPrinting}
          title={record.order.reference}
        >
          <OrderDocument record={record} />
        </PrintPreview>
      )}
    </>
  )
}

/** The one thing that happens next, who does it, and its button when it is yours. */
function NextStep({
  record,
  next,
  allowed,
  pending,
  estimate,
  onRun,
  onReject,
}: {
  record: Requisition
  next: ReturnType<typeof nextAction>
  allowed: boolean
  pending: boolean
  estimate: number
  onRun: (command: Command) => void
  onReject: () => void
}) {
  const { t } = useTranslation(ns)
  if (!next) {
    const finished = record.status === 'received'
    return (
      <div
        role="status"
        className={cn(
          'flex items-start gap-3 rounded-xl border px-4 py-4 sm:px-5',
          finished
            ? 'border-success/30 bg-success/8'
            : 'border-destructive/30 bg-destructive/6',
        )}
      >
        {finished ? (
          <PackageCheck
            aria-hidden="true"
            className="mt-0.5 size-5 text-success"
          />
        ) : (
          <X aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
        )}
        <div className="grid gap-0.5">
          <p className="font-medium">
            {t(finished ? 'finishedTitle' : 'rejectedTitle')}
          </p>
          <p className="text-sm text-muted-foreground">
            {finished
              ? t('finishedHint', { count: record.receipts.length })
              : t('rejectedHint')}
          </p>
        </div>
      </div>
    )
  }
  const level = next.action === 'approve' ? next.level : undefined
  const title = t(`next_${next.action}`, {
    level: level && t(`level_${level}`),
  })
  const hint = allowed
    ? t(`nextHint_${next.action}`, { level: level && t(`level_${level}`) })
    : t(`waitingOn_${next.action}`, { level: level && t(`level_${level}`) })
  const chosen = record.quotes.find(
    (quote) => quote.id === record.choice?.quoteId,
  )
  let button: React.ReactNode = null
  if (allowed && next.action === 'submit')
    button = (
      <Button
        disabled={pending}
        onClick={() => onRun({ action: 'submit' })}
        data-guide="ref-procurement.submit"
      >
        {pending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <Send data-icon="inline-start" />
        )}
        {t('submit')}
      </Button>
    )
  if (allowed && next.action === 'approve')
    button = (
      <>
        <Button variant="outline" disabled={pending} onClick={onReject}>
          <ThumbsDown data-icon="inline-start" />
          {t('reject')}
        </Button>
        <ConfirmAction
          title={t('confirmApproveTitle', { level: t(`level_${level}`) })}
          description={t('confirmApprove', { reference: record.reference })}
          confirmLabel={t('approveLevel', { level: t(`level_${level}`) })}
          tone="default"
          icon={ThumbsUp}
          details={[
            [t('estimatedTotal'), money(estimate)],
            [t('requester'), record.requesterName],
            [t('lineCountLabel'), String(record.lines.length)],
          ]}
          onConfirm={() => onRun({ action: 'approve' })}
        >
          <Button disabled={pending} data-guide="ref-procurement.approve">
            {pending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <ThumbsUp data-icon="inline-start" />
            )}
            {t('approve')}
          </Button>
        </ConfirmAction>
      </>
    )
  if (allowed && next.action === 'order' && chosen)
    button = (
      <ConfirmAction
        title={t('confirmOrderTitle')}
        description={t('confirmOrder', { supplier: chosen.supplier })}
        confirmLabel={t('issueOrder')}
        tone="default"
        icon={ShoppingBag}
        irreversible
        details={[
          [t('supplier'), chosen.supplier],
          [t('orderTotal'), money(quoteTotal(chosen, record.lines))],
          [t('delivery'), t('leadDays', { count: chosen.leadDays })],
        ]}
        onConfirm={() => onRun({ action: 'order' })}
      >
        <Button disabled={pending} data-guide="ref-procurement.issue">
          {pending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <ShoppingBag data-icon="inline-start" />
          )}
          {t('issueOrder')}
        </Button>
      </ConfirmAction>
    )
  return (
    <section
      aria-labelledby="next-step"
      data-guide="ref-procurement.next"
      className="flex flex-col gap-4 rounded-xl border border-primary/25 bg-primary/5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
          {allowed ? (
            <Zap aria-hidden="true" className="size-4" />
          ) : (
            <Clock aria-hidden="true" className="size-4" />
          )}
        </span>
        <div className="grid min-w-0 gap-0.5">
          <h2 id="next-step" className="text-base font-semibold">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
      {button && (
        <div className="flex shrink-0 flex-wrap gap-2 max-sm:[&>*]:flex-1">
          {button}
        </div>
      )}
    </section>
  )
}

/** What is being bought: estimate before the order, received progress after. */
function Lines({ record }: { record: Requisition }) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const ordered = Boolean(record.order)
  const chosen = record.quotes.find(
    (quote) => quote.id === record.choice?.quoteId,
  )
  const share = receivedShare(record.lines)
  return (
    <Section
      title={t('lines')}
      description={
        ordered
          ? t('receivedProgress', { percent: Math.round(share * 100) })
          : t('lineCount', { count: record.lines.length })
      }
      action={
        ordered && (
          <Progress
            value={share * 100}
            aria-label={t('receivedLabel')}
            className="w-24 sm:w-32"
          />
        )
      }
      flush
    >
      <ul className="divide-y border-t">
        {record.lines.map((line) => {
          const unitMinor =
            (chosen && ordered && chosen.prices[line.id]) || line.estimateMinor
          return (
            <li
              key={line.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3 sm:px-5"
            >
              <span dir="auto" className="min-w-0 font-medium">
                {name(line.name)}
              </span>
              <bdi className="text-end font-medium tabular-nums">
                {money(unitMinor * line.quantity)}
              </bdi>
              <span className="text-xs text-muted-foreground">
                <bdi>{line.code}</bdi> ·{' '}
                <bdi className="tabular-nums">
                  {t('quantityTimes', {
                    quantity: line.quantity,
                    unit: t(`unit_${line.unit}`),
                    price: money(unitMinor),
                  })}
                </bdi>
              </span>
              {ordered ? (
                <span
                  className={cn(
                    'text-end text-xs tabular-nums',
                    line.received >= line.quantity
                      ? 'text-success'
                      : 'text-muted-foreground',
                  )}
                >
                  {t('receivedOf', {
                    received: line.received,
                    quantity: line.quantity,
                  })}
                </span>
              ) : (
                <span className="text-end text-xs text-muted-foreground">
                  {t('estimate')}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

/** Three supplier quotes side by side; picking one other than the cheapest needs a reason. */
function Quotes({
  record,
  canChoose,
  pending,
  onChoose,
}: {
  record: Requisition
  canChoose: boolean
  pending: boolean
  onChoose: (quoteId: string, reason: string) => void
}) {
  const { t } = useTranslation(ns)
  const best = bestQuotes(record.quotes, record.lines)
  const [picked, setPicked] = useState<string | undefined>(
    record.choice?.quoteId,
  )
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const problem = choiceProblem({
    quotes: record.quotes,
    lines: record.lines,
    quoteId: picked,
    reason,
  })
  const cheapestTotal = record.quotes.length
    ? quoteTotal(
        record.quotes.find((quote) => quote.id === best.cheapest)!,
        record.lines,
      )
    : 0
  const needsReason = canChoose && picked && picked !== best.cheapest
  const cards = (
    <div className="grid gap-3 px-4 pb-4 md:grid-cols-3 sm:px-5">
      {record.quotes.map((quote) => (
        <QuoteCard
          key={quote.id}
          quote={quote}
          record={record}
          cheapest={quote.id === best.cheapest}
          fastest={quote.id === best.fastest}
          chosen={record.choice?.quoteId === quote.id}
          selectable={canChoose}
          selected={picked === quote.id}
          difference={quoteTotal(quote, record.lines) - cheapestTotal}
        />
      ))}
    </div>
  )
  return (
    <Section
      title={t('quotes')}
      description={t(canChoose ? 'quotesChooseHint' : 'quotesHint')}
      data-guide="ref-procurement.quotes"
      flush
    >
      {canChoose ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (!problem && picked) onChoose(picked, reason.trim())
          }}
        >
          <RadioGroup
            value={picked ?? ''}
            onValueChange={setPicked}
            aria-label={t('quotes')}
            className="block"
          >
            {cards}
          </RadioGroup>
          <div className="grid gap-3 border-t px-4 py-4 sm:px-5">
            {needsReason && (
              <Field data-invalid={tried && problem === 'reason'}>
                <FieldLabel htmlFor="choice-reason">
                  {t('choiceReason')}
                </FieldLabel>
                <Textarea
                  id="choice-reason"
                  data-guide="ref-procurement.choice-reason"
                  dir="auto"
                  rows={2}
                  value={reason}
                  placeholder={t('choiceReasonPlaceholder')}
                  aria-invalid={tried && problem === 'reason'}
                  onChange={(event) => setReason(event.target.value)}
                />
                {tried && problem === 'reason' && (
                  <FieldError>
                    {t('choiceReasonError', { count: REASON_MIN_LENGTH })}
                  </FieldError>
                )}
              </Field>
            )}
            {tried && problem === 'missing' && (
              <FieldError>{t('choiceMissing')}</FieldError>
            )}
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={pending}
                className="max-sm:w-full"
                data-guide="ref-procurement.choose"
              >
                {pending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <Check data-icon="inline-start" />
                )}
                {t('chooseSupplier')}
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <>
          {cards}
          {record.choice?.reason && (
            <p
              dir="auto"
              className="mx-4 mb-4 rounded-lg bg-muted/60 px-3 py-2 text-sm sm:mx-5"
            >
              <span className="font-medium">{t('choiceReasonLabel')}: </span>
              {record.choice.reason}
            </p>
          )}
        </>
      )}
    </Section>
  )
}

function QuoteCard({
  quote,
  record,
  cheapest,
  fastest,
  chosen,
  selectable,
  selected,
  difference,
}: {
  quote: Quote
  record: Requisition
  cheapest: boolean
  fastest: boolean
  chosen: boolean
  selectable: boolean
  selected: boolean
  difference: number
}) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const id = `quote-${quote.id}`
  const total = quoteTotal(quote, record.lines)
  const className = cn(
    'relative flex flex-col gap-3 rounded-xl border bg-background p-4 transition-colors',
    selectable &&
      'cursor-pointer hover:border-primary/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
    (selected || chosen) && 'border-primary bg-primary/5 ring-1 ring-primary',
    !selectable && record.choice && !chosen && 'bg-muted/30',
  )
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <bdi className="min-w-0 leading-snug font-semibold">
          {quote.supplier}
        </bdi>
        {selectable ? (
          <RadioGroupItem value={quote.id} id={id} className="mt-0.5" />
        ) : (
          chosen && (
            <Badge className="shrink-0">
              <Check data-icon="inline-start" />
              {t('chosen')}
            </Badge>
          )
        )}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {cheapest && (
          <Badge variant="secondary" className="bg-success/12 text-success">
            <BadgeDollarSign data-icon="inline-start" />
            {t('cheapest')}
          </Badge>
        )}
        {fastest && (
          <Badge variant="secondary" className="bg-info/12 text-info">
            <Zap data-icon="inline-start" />
            {t('fastest')}
          </Badge>
        )}
      </span>
      <span className="grid gap-0.5">
        <bdi className="text-2xl font-semibold tabular-nums">
          {money(total)}
        </bdi>
        <span className="text-xs text-muted-foreground tabular-nums">
          {difference > 0
            ? t('moreThanCheapest', { amount: money(difference) })
            : t('lowestTotal')}
        </span>
      </span>
      <span className="grid gap-1 border-t pt-3 text-sm whitespace-nowrap">
        <span className="flex justify-between gap-2">
          <span className="text-muted-foreground">{t('delivery')}</span>
          <span className="font-medium">
            {t('leadDays', { count: quote.leadDays })}
          </span>
        </span>
        <span className="flex justify-between gap-2">
          <span className="text-muted-foreground">{t('validUntil')}</span>
          <span>{date(`${quote.validUntil}T12:00:00Z`)}</span>
        </span>
      </span>
      <span className="grid min-w-0 gap-1 border-t pt-3 text-xs">
        {record.lines.map((line) => (
          <span key={line.id} className="flex min-w-0 justify-between gap-2">
            <span dir="auto" className="min-w-0 truncate text-muted-foreground">
              {name(line.name)}
            </span>
            <bdi className="shrink-0 tabular-nums">
              {money(quote.prices[line.id] ?? 0)}
            </bdi>
          </span>
        ))}
      </span>
      {quote.note && (
        <span className="text-xs text-muted-foreground">
          {name(quote.note)}
        </span>
      )}
    </>
  )
  if (!selectable) return <div className={className}>{body}</div>
  // Literal guide ids, so presenter cycles can point at the fastest quote.
  return fastest ? (
    <label
      htmlFor={id}
      className={className}
      data-guide="ref-procurement.quote-fastest"
    >
      {body}
    </label>
  ) : (
    <label
      htmlFor={id}
      className={className}
      data-guide="ref-procurement.quote"
    >
      {body}
    </label>
  )
}

/** Goods receipt against the order: what arrived per line, never more than is open. */
function Receive({
  record,
  pending,
  onReceive,
}: {
  record: Requisition
  pending: boolean
  onReceive: (lines: { lineId: string; quantity: number }[]) => void
}) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const open = record.lines.filter((line) => remaining(line) > 0)
  const [entries, setEntries] = useState<Record<string, string>>(() =>
    Object.fromEntries(open.map((line) => [line.id, String(remaining(line))])),
  )
  const [tried, setTried] = useState(false)
  const numbers = Object.fromEntries(
    Object.entries(entries).map(([id, value]) => [
      id,
      /^\d+$/.test(value) ? Number(value) : 0,
    ]),
  )
  const problems = receiptProblems(record.lines, numbers)
  const after = statusAfterReceipt(record.lines, numbers)
  return (
    <Section
      title={t('receiveTitle', { reference: record.order?.reference })}
      description={t('receiveHint')}
      data-guide="ref-procurement.receiving"
      flush
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setTried(true)
          if (problems.ok)
            onReceive(
              open
                .map((line) => ({
                  lineId: line.id,
                  quantity: numbers[line.id] ?? 0,
                }))
                .filter((line) => line.quantity > 0),
            )
        }}
      >
        <ul className="divide-y border-t">
          {open.map((line, index) => {
            const over = problems.over.includes(line.id)
            const inputId = `receive-${line.id}`
            const input = {
              id: inputId,
              inputMode: 'numeric' as const,
              dir: 'ltr' as const,
              className: 'h-11 w-24 text-end tabular-nums',
              value: entries[line.id] ?? '',
              'aria-invalid': over,
              'aria-describedby': `${inputId}-open`,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                setEntries((current) => ({
                  ...current,
                  [line.id]: event.target.value.replace(/\D/g, ''),
                })),
            }
            return (
              <li
                key={line.id}
                className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5"
              >
                <div className="grid min-w-0 gap-0.5">
                  <label htmlFor={inputId} dir="auto" className="font-medium">
                    {name(line.name)}
                  </label>
                  <span
                    id={`${inputId}-open`}
                    className={cn(
                      'text-xs tabular-nums',
                      over ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {t(over ? 'receiveOver' : 'receiveOpen', {
                      count: remaining(line),
                      unit: t(`unit_${line.unit}`),
                    })}
                  </span>
                </div>
                {index === 0 ? (
                  <Input {...input} data-guide="ref-procurement.receive-qty" />
                ) : (
                  <Input {...input} />
                )}
              </li>
            )
          })}
        </ul>
        <div className="flex flex-col gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p role="status" className="text-sm text-muted-foreground">
            {tried && problems.empty
              ? t('receiveEmpty')
              : problems.ok
                ? t(
                    after === 'received'
                      ? 'receiveCompletes'
                      : 'receivePartial',
                  )
                : ''}
          </p>
          <Button
            type="submit"
            disabled={pending}
            className="max-sm:w-full"
            data-guide="ref-procurement.receive"
          >
            {pending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <PackageCheck data-icon="inline-start" />
            )}
            {t('recordReceipt')}
          </Button>
        </div>
      </form>
    </Section>
  )
}

/** The approval chain: department always, finance above the threshold. */
function Approvals({ record }: { record: Requisition }) {
  const { t } = useTranslation(ns)
  if (!record.approvals.length) return null
  const icons = {
    waiting: CircleDashed,
    pending: Clock,
    approved: Check,
    rejected: X,
  }
  return (
    <Section title={t('approvalChain')} data-guide="ref-procurement.approvals">
      <ol className="grid gap-4">
        {record.approvals.map((step) => {
          const Icon = icons[step.state]
          return (
            <li key={step.level} className="flex items-start gap-3">
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full',
                  step.state === 'approved' && 'bg-success/12 text-success',
                  step.state === 'rejected' &&
                    'bg-destructive/10 text-destructive',
                  step.state === 'pending' && 'bg-warning/12 text-warning',
                  step.state === 'waiting' && 'bg-muted text-muted-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <div className="grid min-w-0 gap-0.5 text-sm">
                <p className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-medium">
                    {t(`level_${step.level}`)}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-medium',
                      step.state === 'approved' && 'text-success',
                      step.state === 'rejected' && 'text-destructive',
                      step.state === 'pending' && 'text-warning',
                      step.state === 'waiting' && 'text-muted-foreground',
                    )}
                  >
                    {t(`approval_${step.state}`)}
                  </span>
                </p>
                {step.by && step.at ? (
                  <p className="text-xs text-muted-foreground">
                    <bdi>{step.by}</bdi> · {dateTime(step.at)}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t(`levelWho_${step.level}`)}
                  </p>
                )}
                {step.note && (
                  <p dir="auto" className="text-xs">
                    {step.note}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}

function Reject({
  open,
  onOpenChange,
  pending,
  onReject,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pending: boolean
  onReject: (note: string) => void
}) {
  const { t } = useTranslation(ns)
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const valid = note.trim().length >= 3
  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{t('rejectTitle')}</ModalTitle>
          <ModalDescription>{t('rejectHint')}</ModalDescription>
        </ModalHeader>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (valid) onReject(note.trim())
          }}
        >
          <Field data-invalid={tried && !valid}>
            <FieldLabel htmlFor="reject-note">{t('rejectReason')}</FieldLabel>
            <Textarea
              id="reject-note"
              dir="auto"
              rows={3}
              value={note}
              aria-invalid={tried && !valid}
              onChange={(event) => setNote(event.target.value)}
            />
            {tried && !valid && <FieldError>{t('rejectError')}</FieldError>}
          </Field>
          <ModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              <ThumbsDown data-icon="inline-start" />
              {t('reject')}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  )
}

/** The printable purchase order sent to the supplier. */
function OrderDocument({ record }: { record: Requisition }) {
  const { t } = useTranslation(ns)
  const name = useBilingual()
  const order = record.order!
  const quote = record.quotes.find((item) => item.id === record.choice?.quoteId)
  return (
    <div data-guide="ref-procurement.po">
      <PrintDocument
        title={t('purchaseOrder')}
        subtitle={order.supplier}
        reference={order.reference}
        status={t(`status_${record.status}`)}
      >
        <PrintFields
          columns={4}
          fields={[
            [t('supplier'), order.supplier],
            [t('issuedOn'), date(order.issuedAt)],
            [t('expectedOn'), date(`${order.expectedOn}T12:00:00Z`)],
            [t('requisition'), record.reference],
            [t('deliverTo'), t(`site_${record.site}`)],
            [t('department'), t(`department_${record.department}`)],
            [t('requester'), record.requesterName],
            [t('neededBy'), date(`${record.neededBy}T12:00:00Z`)],
          ]}
        />
        <PrintSection title={t('lines')}>
          <table className="w-full border-collapse text-[9pt] tabular-nums">
            <thead>
              <tr className="border-y-2 border-foreground">
                <th
                  scope="col"
                  className="px-2 py-1.5 text-start font-semibold"
                >
                  {t('item')}
                </th>
                <th
                  scope="col"
                  className="px-2 py-1.5 text-start font-semibold"
                >
                  {t('code')}
                </th>
                <th scope="col" className="px-2 py-1.5 text-end font-semibold">
                  {t('quantity')}
                </th>
                <th scope="col" className="px-2 py-1.5 text-end font-semibold">
                  {t('unitPrice')}
                </th>
                <th scope="col" className="px-2 py-1.5 text-end font-semibold">
                  {t('lineTotal')}
                </th>
              </tr>
            </thead>
            <tbody>
              {record.lines.map((line) => {
                const unit = quote?.prices[line.id] ?? line.estimateMinor
                return (
                  <tr key={line.id} className="border-b">
                    <td className="px-2 py-1.5">{name(line.name)}</td>
                    <td className="px-2 py-1.5">
                      <bdi>{line.code}</bdi>
                    </td>
                    <td className="px-2 py-1.5 text-end">
                      {line.quantity} {t(`unit_${line.unit}`)}
                    </td>
                    <td className="px-2 py-1.5 text-end">{money(unit)}</td>
                    <td className="px-2 py-1.5 text-end">
                      {money(unit * line.quantity)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-foreground font-semibold">
                <td colSpan={4} className="px-2 py-1.5 text-end">
                  {t('orderTotal')}
                </td>
                <td className="px-2 py-1.5 text-end">
                  {money(order.totalMinor)}
                </td>
              </tr>
            </tfoot>
          </table>
        </PrintSection>
        <PrintSection title={t('terms')}>
          <p className="text-[9pt]">
            {t('termsText', { reference: order.reference })}
          </p>
        </PrintSection>
        <PrintSignatures
          roles={[t('signBuyer'), t('signFinance'), t('signSupplier')]}
        />
      </PrintDocument>
    </div>
  )
}
