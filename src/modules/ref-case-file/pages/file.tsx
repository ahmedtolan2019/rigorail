import { useMemo, useState } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CalendarPlus,
  ClipboardCheck,
  FilePlus2,
  FolderOpen,
  Lock,
  MapPin,
  MessageSquareText,
  MoreHorizontal,
  Phone,
  ShieldCheck,
  StickyNote,
  Wrench,
} from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { ApiError } from '@/shared/api/client'
import { AccessBoundary } from '@/shared/auth/access'
import { useDocumentTitle } from '@/shared/hooks/use-document-title'
import { date, money, relativeDate } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import { useScreen } from '@/shared/routing/screen'
import { DataTable } from '@/shared/data-table/data-table'
import {
  ActionMenu,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuTrigger,
} from '@/shared/ui/action-menu'
import { Button } from '@/shared/ui/button'
import { DescriptionList } from '@/shared/ui/description-list'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'
import { Illustration } from '@/shared/ui/illustration'
import { Field, FieldLabel } from '@/shared/ui/field'
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalHeader,
  ModalTitle,
} from '@/shared/ui/modal'
import { DetailSkeleton, Section, backLinkClass } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { ScrollFade } from '@/shared/ui/scroll-fade'
import { Spinner } from '@/shared/ui/spinner'
import { StatusBadge } from '@/shared/ui/status-badge'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Textarea } from '@/shared/ui/textarea'
import { Timeline, type TimelineEvent } from '@/shared/ui/timeline'
import { FileUpload } from '@/shared/uploads/file-upload'
import type { Attachment } from '@/shared/uploads/model'
import { permissions } from '../permissions'
import {
  addNote,
  attachFile,
  caseFileKeys,
  fileOptions,
  removeFile,
} from '../queries'
import {
  canRecordVisit,
  fileHistory,
  isUnderWarranty,
  lifetimeCharged,
  type HistoryEvent,
} from '../rules'
import {
  fileSections,
  type CaseFile,
  type Equipment,
  type FileSection,
  type Visit,
} from '../schema'
import { ns } from '../messages'
import {
  CustomerAvatar,
  FileStatusBadge,
  FollowUpBadge,
  OutcomeBadge,
  PlanChip,
} from '../presentation'
import { equipmentIcons, shortDay, today, useBilingual } from '../display'

const route = getRouteApi('/ref/case-files/$fileId')

export default function CaseFilePage() {
  return (
    <AccessBoundary action={permissions.read}>
      <FileContent />
    </AccessBoundary>
  )
}

function FileContent() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const { fileId } = route.useParams()
  const { section, ...listSearch } = route.useSearch()
  const navigate = route.useNavigate()
  const query = useQuery(
    fileOptions(services.api, services.session.workspace.id, fileId),
  )
  const file = query.data
  useDocumentTitle(file?.customer, t('navigation'))
  const allowed = (action: string) =>
    services.access.decide(action).status === 'allowed'
  const canVisit =
    !!file && canRecordVisit(file) && allowed(permissions.recordVisit)
  const canAnnotate =
    !!file && canRecordVisit(file) && allowed(permissions.annotate)
  // Phone stack header: the file reference, and the secondary actions in one menu.
  useScreen({
    title: file?.reference,
    action: file && (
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
        <ActionMenuContent align="end" title={file.reference}>
          <ActionMenuItem asChild>
            <a href={`tel:${file.phone.replace(/\s/g, '')}`}>
              <Phone />
              {t('call')}
            </a>
          </ActionMenuItem>
          {canVisit && (
            <ActionMenuItem asChild>
              <Link
                to="/ref/case-files/$fileId/visits/new"
                params={{ fileId }}
                search={listSearch}
              >
                <CalendarPlus />
                {t('recordVisit')}
              </Link>
            </ActionMenuItem>
          )}
        </ActionMenuContent>
      </ActionMenu>
    ),
  })
  if (query.isPending) return <DetailSkeleton />
  if (query.isError)
    return (
      <Failure
        error={query.error}
        retry={() => void query.refetch()}
        layout="page"
      />
    )
  const open = (next: FileSection) =>
    void navigate({
      search: (current) => ({ ...current, section: next }),
      replace: true,
      resetScroll: false,
    })
  return (
    <>
      <Link className={backLinkClass} to="/ref/case-files" search={listSearch}>
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('back')}
      </Link>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Cover file={query.data} canVisit={canVisit} listSearch={listSearch} />
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <Tabs
            value={section}
            onValueChange={(value) => open(value as FileSection)}
          >
            <ScrollFade className="-mx-1">
              <TabsList
                className="w-max justify-start"
                aria-label={t('sections')}
                data-guide="ref-case-file.sections"
              >
                {fileSections.map((item) => (
                  <TabsTrigger
                    key={item}
                    value={item}
                    aria-controls="case-file-section"
                    className="gap-1.5 px-3"
                  >
                    {t(`section_${item}`)}
                    {item === 'visits' && (
                      <Count value={query.data.visits.length} />
                    )}
                    {item === 'attachments' && (
                      <Count value={query.data.attachments.length} />
                    )}
                    {item === 'notes' && (
                      <Count value={query.data.notes.length} />
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </ScrollFade>
          </Tabs>
          <div
            id="case-file-section"
            role="tabpanel"
            aria-label={t(`section_${section}`)}
            className="grid min-w-0 gap-6"
          >
            {section === 'overview' && (
              <Overview file={query.data} onOpen={open} />
            )}
            {section === 'visits' && <Visits file={query.data} />}
            {section === 'equipment' && <EquipmentList file={query.data} />}
            {section === 'attachments' && (
              <Attachments file={query.data} canEdit={canAnnotate} />
            )}
            {section === 'notes' && (
              <Notes file={query.data} canEdit={canAnnotate} />
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function Count({ value }: { value: number }) {
  return (
    <span className="rounded-full bg-muted px-1.5 text-xs leading-5 font-normal text-muted-foreground tabular-nums">
      {value}
    </span>
  )
}

/** The folder's cover: who, where, what they own and what is next. Always visible. */
function Cover({
  file,
  canVisit,
  listSearch,
}: {
  file: CaseFile
  canVisit: boolean
  listSearch: object
}) {
  const { t, i18n } = useTranslation(ns)
  const name = useBilingual()
  return (
    <aside
      aria-label={file.customer}
      data-guide="ref-case-file.cover"
      className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5 lg:sticky lg:top-[calc(var(--header-height,4rem)+1rem)]"
    >
      <div className="flex items-start gap-3">
        <CustomerAvatar
          name={file.customer}
          seed={file.reference}
          className="size-12 text-base"
        />
        <div className="grid min-w-0 flex-1 gap-1">
          <h1 dir="auto" className="text-xl leading-tight">
            {file.customer}
          </h1>
          <p className="grid text-sm text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">
              <bdi>{file.reference}</bdi>
            </span>
            <span>
              {t('since', { date: shortDay(file.since, i18n.language) })}
            </span>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FileStatusBadge status={file.status} />
        <PlanChip plan={file.plan} />
      </div>
      {file.status === 'closed' && (
        <p className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          <Lock aria-hidden="true" className="size-4 shrink-0" />
          {t('closedNotice')}
        </p>
      )}
      {canVisit && (
        <Button asChild className="h-11 w-full">
          <Link
            to="/ref/case-files/$fileId/visits/new"
            params={{ fileId: file.id }}
            search={listSearch}
            data-guide="ref-case-file.record-visit"
          >
            <CalendarPlus data-icon="inline-start" />
            {t('recordVisit')}
          </Link>
        </Button>
      )}
      {/* Phones keep the cover short: what the caller needs first. Equipment,
          plan and spend have their own sections and show from tablet width. */}
      <div className="grid gap-4 border-t pt-4">
        <DescriptionList
          columns={1}
          className="max-lg:sm:grid-cols-2"
          items={[
            {
              label: t('nextFollowUp'),
              value: (
                <span data-guide="ref-case-file.next-follow-up">
                  {file.nextFollowUp && file.status !== 'closed' ? (
                    <FollowUpBadge day={file.nextFollowUp} />
                  ) : (
                    <span className="text-muted-foreground">
                      {t('follow_none')}
                    </span>
                  )}
                </span>
              ),
            },
            {
              label: t('contact'),
              value: (
                <span className="grid gap-0.5">
                  <a
                    href={`tel:${file.phone.replace(/\s/g, '')}`}
                    className="inline-flex min-h-6 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    <Phone aria-hidden="true" className="size-3.5" />
                    <span dir="ltr" className="tabular-nums">
                      {file.phone}
                    </span>
                  </a>
                  {file.email && (
                    <span className="truncate text-sm text-muted-foreground">
                      <bdi>{file.email}</bdi>
                    </span>
                  )}
                </span>
              ),
            },
            {
              label: t('address'),
              value: (
                <span className="flex items-start gap-1.5">
                  <MapPin
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                  />
                  <span>
                    {name(file.area.name)}
                    {i18n.language === 'ar' ? '، ' : ', '}
                    {t('addressLine', file.address)}
                  </span>
                </span>
              ),
            },
          ]}
        />
        <DescriptionList
          columns={1}
          className="max-md:hidden max-lg:sm:grid-cols-2"
          items={[
            {
              label: t('equipment'),
              value: (
                <span className="flex flex-wrap gap-1.5">
                  {file.equipment.map((unit) => {
                    const Icon = equipmentIcons[unit.kind]
                    return (
                      <span
                        key={unit.id}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md bg-muted px-2 text-xs font-medium"
                      >
                        <Icon aria-hidden="true" className="size-3.5" />
                        {t(`kind_${unit.kind}`)}
                      </span>
                    )
                  })}
                </span>
              ),
            },
            {
              label: t('plan'),
              value: (
                <span className="grid gap-0.5">
                  <span>{t(`planCover_${file.plan}`)}</span>
                  {file.planUntil && (
                    <span className="text-sm text-muted-foreground">
                      {t('planUntil', {
                        date: shortDay(file.planUntil, i18n.language),
                      })}
                    </span>
                  )}
                </span>
              ),
            },
            {
              label: t('lifetime'),
              value: (
                <bdi className="font-semibold tabular-nums">
                  {money(lifetimeCharged(file))}
                </bdi>
              ),
            },
          ]}
        />
      </div>
      {file.flags.length > 0 && (
        <div className="grid gap-2 border-t pt-4">
          <h2 className="text-sm font-medium text-muted-foreground">
            {t('flags')}
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            {file.flags.map((flag) => (
              <li key={flag}>
                <StatusBadge tone={flag === 'priority' ? 'danger' : 'info'}>
                  {t(`flag_${flag}`)}
                </StatusBadge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  )
}

const historyIcons = {
  opened: FolderOpen,
  visit: Wrench,
  note: StickyNote,
  file: FilePlus2,
}
function Overview({
  file,
  onOpen,
}: {
  file: CaseFile
  onOpen: (section: FileSection) => void
}) {
  const { t } = useTranslation(ns)
  const latest = file.visits[0]
  const [visit, setVisit] = useState<Visit | null>(null)
  const title = (event: HistoryEvent) =>
    event.kind === 'visit'
      ? t('history_visit', {
          reference: event.reference,
          outcome: t(`outcome_${event.outcome}`),
        })
      : event.kind === 'file'
        ? t('history_file', { name: event.name })
        : t(`history_${event.kind}`)
  const events: TimelineEvent[] = fileHistory(file).map((event) => ({
    id: event.id,
    at: event.at,
    title: <bdi>{title(event)}</bdi>,
    actor: 'actor' in event ? event.actor : undefined,
    icon: historyIcons[event.kind],
    tone:
      event.kind === 'visit'
        ? event.outcome === 'resolved'
          ? 'success'
          : event.outcome === 'replace'
            ? 'danger'
            : 'warning'
        : event.kind === 'opened'
          ? 'muted'
          : 'default',
  }))
  return (
    <>
      <Section
        title={t('latestVisit')}
        action={
          file.visits.length > 1 && (
            <Button variant="ghost" size="sm" onClick={() => onOpen('visits')}>
              {t('visitsCount', { count: file.visits.length })}
            </Button>
          )
        }
      >
        {latest ? (
          <button
            type="button"
            data-guide="ref-case-file.latest-visit"
            onClick={() => setVisit(latest)}
            className="grid w-full gap-2 rounded-lg border p-3 text-start transition-colors outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-4"
          >
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {t(`reason_${latest.reason}`)}{' '}
                <span
                  dir="ltr"
                  className="text-sm font-normal text-muted-foreground tabular-nums"
                >
                  {latest.reference}
                </span>
              </span>
              <OutcomeBadge outcome={latest.outcome} />
            </span>
            <span
              dir="auto"
              className="line-clamp-2 text-sm text-muted-foreground"
            >
              {latest.work}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <bdi>{latest.technician}</bdi>
              <span aria-hidden="true">·</span>
              <time dateTime={latest.at}>{relativeDate(latest.at)}</time>
              <span aria-hidden="true">·</span>
              <bdi className="font-medium text-foreground tabular-nums">
                {money(latest.chargedMinor)}
              </bdi>
            </span>
          </button>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noVisitsHint')}</p>
        )}
      </Section>
      <Section title={t('history')} description={t('historyHint')}>
        <div data-guide="ref-case-file.history">
          <Timeline events={events} label={t('history')} />
        </div>
      </Section>
      <VisitSheet file={file} visit={visit} onClose={() => setVisit(null)} />
    </>
  )
}

function Visits({ file }: { file: CaseFile }) {
  const { t } = useTranslation(ns)
  const [visit, setVisit] = useState<Visit | null>(null)
  const units = new Map(file.equipment.map((unit) => [unit.id, unit]))
  const columns = useMemo<ColumnDef<Visit>[]>(
    () => [
      {
        id: 'date',
        header: t('date'),
        cell: ({ row }) => (
          <span className="grid">
            <time
              dateTime={row.original.at}
              className="whitespace-nowrap font-medium"
            >
              {date(row.original.at)}
            </time>
            <span
              dir="ltr"
              className="text-xs text-muted-foreground tabular-nums"
            >
              {row.original.reference}
            </span>
          </span>
        ),
      },
      {
        id: 'technician',
        header: t('technician'),
        cell: ({ row }) => (
          <bdi className="whitespace-nowrap">{row.original.technician}</bdi>
        ),
      },
      {
        id: 'reason',
        header: t('reason'),
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {t(`reason_${row.original.reason}`)}
          </span>
        ),
      },
      {
        id: 'outcome',
        header: t('outcome'),
        cell: ({ row }) => <OutcomeBadge outcome={row.original.outcome} />,
      },
      {
        id: 'charged',
        header: () => <span className="block text-end">{t('charged')}</span>,
        cell: ({ row }) => (
          <bdi className="block text-end font-medium tabular-nums">
            {money(row.original.chargedMinor)}
          </bdi>
        ),
      },
    ],
    [t],
  )
  const table = useReactTable({
    data: file.visits,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
  })
  return (
    <Section title={t('section_visits')} description={t('visitsHint')} flush>
      <div data-guide="ref-case-file.visits">
        <DataTable
          table={table}
          caption={t('section_visits')}
          onRowClick={(row) => setVisit(row.original)}
          mobileCard={(row) => {
            const item = row.original
            const unit = units.get(item.equipmentId)
            return (
              <button
                type="button"
                onClick={() => setVisit(item)}
                className="grid w-full gap-1.5 rounded-xl p-4 text-start outline-none"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">
                    {t(`reason_${item.reason}`)}
                  </span>
                  <bdi className="font-semibold tabular-nums">
                    {money(item.chargedMinor)}
                  </bdi>
                </span>
                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  <time dateTime={item.at}>{date(item.at)}</time>
                  <span aria-hidden="true">·</span>
                  <bdi>{item.technician}</bdi>
                  {unit && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t(`kind_${unit.kind}`)}</span>
                    </>
                  )}
                </span>
                <span>
                  <OutcomeBadge outcome={item.outcome} />
                </span>
              </button>
            )
          }}
          empty={
            <Empty className="border-0 py-12">
              <EmptyHeader>
                <EmptyMedia>
                  <Illustration name="empty" />
                </EmptyMedia>
                <EmptyTitle>{t('noVisits')}</EmptyTitle>
                <EmptyDescription>{t('noVisitsHint')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          }
        />
      </div>
      <VisitSheet file={file} visit={visit} onClose={() => setVisit(null)} />
    </Section>
  )
}

/** One visit in full: findings, work, parts and who paid what. */
function VisitSheet({
  file,
  visit,
  onClose,
}: {
  file: CaseFile
  visit: Visit | null
  onClose: () => void
}) {
  const { t, i18n } = useTranslation(ns)
  const name = useBilingual()
  const unit =
    visit && file.equipment.find((item) => item.id === visit.equipmentId)
  const partsMinor =
    visit?.parts.reduce(
      (sum, part) => sum + part.quantity * part.unitMinor,
      0,
    ) ?? 0
  return (
    <Modal open={visit !== null} onOpenChange={(open) => !open && onClose()}>
      {visit && (
        <ModalContent size="lg">
          <ModalHeader>
            <ModalTitle>
              {t('visitDetails', { reference: visit.reference })}
            </ModalTitle>
            <ModalDescription>
              {date(visit.at)} · <bdi>{visit.technician}</bdi>
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="grid gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="neutral">
                {t(`reason_${visit.reason}`)}
              </StatusBadge>
              <OutcomeBadge outcome={visit.outcome} />
              {unit && (
                <span className="text-sm text-muted-foreground">
                  {t(`kind_${unit.kind}`)} ·{' '}
                  <bdi>
                    {unit.brand} {unit.model}
                  </bdi>
                </span>
              )}
            </div>
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{t('findings')}</h3>
              {visit.findings.length ? (
                <ul className="flex flex-wrap gap-1.5">
                  {visit.findings.map((finding) => (
                    <li
                      key={finding}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md bg-muted px-2 text-xs font-medium"
                    >
                      <ClipboardCheck aria-hidden="true" className="size-3.5" />
                      {t(`finding_${finding}`)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('noFindings')}
                </p>
              )}
              {visit.findingsNote && (
                <p dir="auto" className="text-sm whitespace-pre-wrap">
                  {visit.findingsNote}
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{t('workDone')}</h3>
              <p dir="auto" className="text-sm whitespace-pre-wrap">
                {visit.work}
              </p>
            </div>
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{t('parts')}</h3>
              {visit.parts.length ? (
                <ul className="divide-y rounded-lg border">
                  {visit.parts.map((part) => (
                    <li
                      key={part.partId}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span>
                        {name(part.name)}{' '}
                        <span className="text-muted-foreground tabular-nums">
                          × {part.quantity}
                        </span>
                      </span>
                      <bdi className="tabular-nums">
                        {money(part.quantity * part.unitMinor)}
                      </bdi>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t('noParts')}</p>
              )}
            </div>
            <dl className="grid gap-1.5 rounded-lg bg-muted/60 p-3 text-sm">
              <Line label={t('partsTotal')} value={money(partsMinor)} />
              <Line label={t('labor')} value={money(visit.laborMinor)} />
              {visit.coveredMinor > 0 && (
                <Line
                  label={t('covered')}
                  value={`- ${money(visit.coveredMinor)}`}
                />
              )}
              <Line
                strong
                label={t('customerPays')}
                value={money(visit.chargedMinor)}
              />
            </dl>
            {visit.followUpOn && (
              <p className="flex items-center gap-2 text-sm">
                <CalendarPlus
                  aria-hidden="true"
                  className="size-4 text-warning"
                />
                {t('followUpOn', {
                  date: shortDay(visit.followUpOn, i18n.language),
                })}
              </p>
            )}
          </ModalBody>
        </ModalContent>
      )}
    </Modal>
  )
}

function Line({
  label,
  value,
  strong,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        strong && 'border-t pt-1.5 font-semibold',
      )}
    >
      <dt>{label}</dt>
      <dd>
        <bdi className="tabular-nums">{value}</bdi>
      </dd>
    </div>
  )
}

function EquipmentList({ file }: { file: CaseFile }) {
  const { t, i18n } = useTranslation(ns)
  const day = today()
  return (
    <Section title={t('section_equipment')} description={t('equipmentHint')}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {file.equipment.map((unit) => (
          <EquipmentCard
            key={unit.id}
            unit={unit}
            visits={
              file.visits.filter((visit) => visit.equipmentId === unit.id)
                .length
            }
            covered={isUnderWarranty(unit, day)}
            language={i18n.language}
          />
        ))}
      </ul>
    </Section>
  )
}

function EquipmentCard({
  unit,
  visits,
  covered,
  language,
}: {
  unit: Equipment
  visits: number
  covered: boolean
  language: string
}) {
  const { t } = useTranslation(ns)
  const Icon = equipmentIcons[unit.kind]
  return (
    <li className="grid gap-3 rounded-lg border p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h3 className="font-medium">{t(`kind_${unit.kind}`)}</h3>
          <p
            dir="ltr"
            className="truncate text-start text-sm text-muted-foreground rtl:text-end"
          >
            {unit.brand} {unit.model}
          </p>
        </div>
        <StatusBadge tone={covered ? 'success' : 'neutral'}>
          {covered && <ShieldCheck aria-hidden="true" className="size-3" />}
          {t(covered ? 'underWarranty' : 'outOfWarranty')}
        </StatusBadge>
      </div>
      <DescriptionList
        columns={2}
        className="gap-y-2 text-sm"
        items={[
          {
            label: t('serial'),
            value: (
              <span dir="ltr" className="font-mono text-xs">
                {unit.serial}
              </span>
            ),
          },
          {
            label: t('installed'),
            value: shortDay(unit.installedOn, language),
          },
          {
            label: t('warranty'),
            value: unit.warrantyUntil
              ? t(covered ? 'warrantyUntil' : 'warrantyEnded', {
                  date: shortDay(unit.warrantyUntil, language),
                })
              : '-',
          },
          {
            label: t('section_visits'),
            value: t('visitsOnUnit', { count: visits }),
          },
        ]}
      />
    </li>
  )
}

function useSettle(file: CaseFile) {
  const services = useServices()
  const client = useQueryClient()
  const scope = services.session.workspace.id
  return async (next: CaseFile) => {
    client.setQueryData(caseFileKeys.file(scope, file.id), next)
    await client.invalidateQueries({
      queryKey: caseFileKeys.all(scope),
      refetchType: 'none',
    })
  }
}

/** Files on the folder. Uploads go to storage first, then attach to the file. */
function Attachments({ file, canEdit }: { file: CaseFile; canEdit: boolean }) {
  const { t } = useTranslation(ns)
  const services = useServices()
  const settle = useSettle(file)
  const attach = (upload: Attachment) =>
    attachFile(services.api, file.id, upload).then(async (next) => {
      await settle(next)
      toast.success(t('attachmentAdded', { name: upload.name }))
    })
  const remove = useMutation({
    mutationFn: (upload: Attachment) =>
      removeFile(services.api, file.id, upload.id),
    onSuccess: async (next, upload) => {
      await settle(next)
      toast(t('attachmentRemoved', { name: upload.name }))
    },
    onError: () => toast.error(t('common:unavailable')),
  })
  return (
    <Section
      title={t('section_attachments')}
      description={t('attachmentsHint')}
      action={
        !canEdit && <StatusBadge tone="neutral">{t('readOnly')}</StatusBadge>
      }
    >
      <div data-guide="ref-case-file.attachments" className="grid gap-4">
        {file.attachments.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {file.attachments.map((item) => (
              <li
                key={item.id}
                className="grid gap-2 overflow-hidden rounded-lg border bg-card"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid aspect-[4/3] place-items-center',
                    item.type.startsWith('image/')
                      ? 'bg-gradient-to-br from-chart-2/25 to-chart-4/20'
                      : 'bg-muted',
                  )}
                >
                  <span className="rounded-md bg-card/90 px-2 py-1 text-xs font-semibold tracking-wide text-foreground uppercase shadow-xs">
                    {item.name.split('.').pop()}
                  </span>
                </span>
                <span className="grid gap-0.5 px-3 pb-3">
                  <span
                    dir="ltr"
                    className="truncate text-start text-sm font-medium"
                  >
                    {item.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    <bdi>{item.addedBy}</bdi> ·{' '}
                    <time dateTime={item.addedAt}>
                      {relativeDate(item.addedAt)}
                    </time>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {canEdit ? (
          <FileUpload
            label={t('section_attachments')}
            value={file.attachments}
            accept={['application/pdf', 'image/*']}
            acceptLabel={t('attachmentTypes')}
            onAdd={attach}
            onRemove={(item) => remove.mutate(item)}
          />
        ) : (
          file.attachments.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t('noAttachments')}
            </p>
          )
        )}
      </div>
    </Section>
  )
}

function Notes({ file, canEdit }: { file: CaseFile; canEdit: boolean }) {
  const { t } = useTranslation(ns)
  const services = useServices()
  const settle = useSettle(file)
  const [text, setText] = useState('')
  const mutation = useMutation({
    mutationFn: () => addNote(services.api, file.id, { text }),
    onSuccess: async (next) => {
      await settle(next)
      setText('')
      toast.success(t('noteAdded'))
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403)
        void services.refreshSession()
    },
  })
  return (
    <Section title={t('section_notes')} description={t('notesHint')}>
      <div className="grid gap-5">
        {canEdit && (
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (text.trim().length >= 2) mutation.mutate()
            }}
          >
            <Field>
              <FieldLabel htmlFor="case-file-note" className="sr-only">
                {t('addNote')}
              </FieldLabel>
              <Textarea
                id="case-file-note"
                dir="auto"
                rows={3}
                value={text}
                maxLength={2000}
                placeholder={t('notePlaceholder')}
                onChange={(event) => setText(event.target.value)}
              />
            </Field>
            {mutation.isError && <Failure error={mutation.error} />}
            <Button
              type="submit"
              className="h-10 justify-self-end max-sm:w-full"
              disabled={text.trim().length < 2 || mutation.isPending}
            >
              {mutation.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <MessageSquareText data-icon="inline-start" />
              )}
              {t('addNote')}
            </Button>
          </form>
        )}
        {file.notes.length ? (
          <ul className="grid gap-3">
            {file.notes.map((note) => (
              <li
                key={note.id}
                className="grid gap-1 rounded-lg bg-muted/50 p-3"
              >
                <p dir="auto" className="text-sm whitespace-pre-wrap">
                  {note.text}
                </p>
                <p className="text-xs text-muted-foreground">
                  <bdi>{note.author}</bdi> ·{' '}
                  <time dateTime={note.at}>{relativeDate(note.at)}</time>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noNotes')}</p>
        )}
      </div>
    </Section>
  )
}
