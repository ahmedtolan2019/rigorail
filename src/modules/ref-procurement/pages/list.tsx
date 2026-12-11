import { useMemo } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import {
  CheckCheck,
  FilePen,
  PackageCheck,
  Plus,
  ShoppingBag,
  type LucideIcon,
} from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { DataTable } from '@/shared/data-table/data-table'
import { DataTablePagination } from '@/shared/data-table/pagination'
import { DataTableSearch } from '@/shared/data-table/search-input'
import { calendarDay } from '@/shared/lib/day'
import { money, relativeDate } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'
import { Illustration } from '@/shared/ui/illustration'
import { PageHeader } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { ScrollFade } from '@/shared/ui/scroll-fade'
import { StatStrip } from '@/shared/ui/stat-strip'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { ns } from '../messages'
import { permissions } from '../permissions'
import { NeededBy, RequisitionStatus } from '../presentation'
import { listOptions } from '../queries'
import { estimateTotal, urgency } from '../rules'
import {
  PAGE_SIZES,
  queues,
  statuses,
  type ListSearch,
  type Queue,
  type Requisition,
} from '../schema'

const route = getRouteApi('/ref/procurement')
export default function ProcurementList() {
  return (
    <AccessBoundary action={permissions.read}>
      <List />
    </AccessBoundary>
  )
}

const queueIcons: Record<Queue, LucideIcon> = {
  approve: CheckCheck,
  order: ShoppingBag,
  receive: PackageCheck,
  drafts: FilePen,
}
/** What an order is worth: the ordered total once issued, the estimate before. */
const totalOf = (record: Requisition) =>
  record.order?.totalMinor ?? estimateTotal(record.lines)

function List() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const query = useQuery({
    ...listOptions(services.api, services.session.workspace.id, search),
    placeholderData: keepPreviousData,
  })
  const update = (patch: Partial<ListSearch>) =>
    void navigate({
      search: (current) => ({ ...current, page: 1, ...patch }),
      resetScroll: false,
    })
  const today = calendarDay(Date.now(), services.session.workspace.timeZone)
  const canCreate =
    services.access.decide(permissions.create).status === 'allowed'
  const columns = useMemo<ColumnDef<Requisition>[]>(
    () => [
      {
        id: 'reference',
        header: t('reference'),
        meta: { label: t('reference') },
        cell: ({ row }) => (
          <bdi className="font-medium tabular-nums">
            {row.original.reference}
          </bdi>
        ),
      },
      {
        id: 'title',
        header: t('requisition'),
        meta: { label: t('requisition'), className: 'w-full max-w-0' },
        cell: ({ row }) => (
          <span className="grid min-w-0 gap-0.5">
            <Link
              to="/ref/procurement/$requisitionId"
              params={{ requisitionId: row.original.id }}
              search={search}
              className="truncate font-medium outline-none hover:underline focus-visible:underline"
              onClick={(event) => event.stopPropagation()}
            >
              <bdi>{row.original.title}</bdi>
            </Link>
            <span className="truncate text-xs text-muted-foreground">
              {t(`site_${row.original.site}`)} ·{' '}
              <bdi>{row.original.requesterName}</bdi>
            </span>
          </span>
        ),
      },
      {
        id: 'total',
        header: t('total'),
        meta: { label: t('total'), className: 'text-end' },
        cell: ({ row }) => (
          <span className="grid justify-items-end gap-0.5">
            <bdi className="font-medium tabular-nums">
              {money(totalOf(row.original))}
            </bdi>
            <span className="text-xs text-muted-foreground">
              {t('lineCount', { count: row.original.lines.length })}
            </span>
          </span>
        ),
      },
      {
        id: 'neededBy',
        header: t('neededBy'),
        meta: { label: t('neededBy') },
        cell: ({ row }) => (
          <NeededBy
            day={row.original.neededBy}
            urgency={urgency(row.original, today)}
          />
        ),
      },
      {
        id: 'status',
        header: t('status'),
        meta: { label: t('status') },
        cell: ({ row }) => <RequisitionStatus status={row.original.status} />,
      },
      {
        id: 'updated',
        header: t('updated'),
        meta: { label: t('updated'), className: 'text-muted-foreground' },
        cell: ({ row }) => (
          <time dateTime={row.original.updatedAt}>
            {relativeDate(row.original.updatedAt)}
          </time>
        ),
      },
    ],
    [t, today, search],
  )
  const data = query.data
  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    rowCount: data?.total ?? 0,
  })
  const counts = data?.statusCounts
  const allCount = counts
    ? Object.values(counts).reduce((sum, value) => sum + value, 0)
    : undefined
  const filtered = Boolean(search.q || search.status || search.queue)
  const cleared = { q: '', status: undefined, queue: undefined }
  const newButton = (
    <Button asChild>
      <Link
        to="/ref/procurement/new"
        search={search}
        data-guide="ref-procurement.new"
      >
        <Plus data-icon="inline-start" />
        {t('newRequisition')}
      </Link>
    </Button>
  )
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={canCreate && newButton}
      />
      <section aria-labelledby="my-work" className="mb-6">
        <h2 id="my-work" className="mb-3 text-base font-semibold">
          {t('myWork')}
        </h2>
        <div data-guide="ref-procurement.queues">
          <StatStrip
            label={t('myWork')}
            stats={queues.map((queue) => {
              const value = data?.queueCounts[queue]
              return {
                label: t(`queue_${queue}`),
                value: value ?? '–',
                icon: queueIcons[queue],
                hint: t(`queueHint_${queue}`),
                tone:
                  value && queue === 'approve'
                    ? 'warning'
                    : value && queue === 'receive'
                      ? 'success'
                      : 'default',
                action: (content, className) => (
                  <button
                    type="button"
                    aria-pressed={search.queue === queue}
                    onClick={() =>
                      update({
                        queue: search.queue === queue ? undefined : queue,
                        status: undefined,
                      })
                    }
                    className={className}
                  >
                    {content}
                  </button>
                ),
              }
            })}
          />
        </div>
      </section>
      <Tabs
        value={search.status ?? 'all'}
        onValueChange={(value) =>
          update({
            status:
              value === 'all' ? undefined : (value as Requisition['status']),
          })
        }
        className="mb-3"
      >
        <ScrollFade className="-mx-1">
          <TabsList className="w-max justify-start">
            {(['all', ...statuses] as const).map((value) => (
              <TabsTrigger
                key={value}
                value={value}
                aria-controls="procurement-results"
                className="gap-1.5 px-3"
              >
                {t(value === 'all' ? 'all' : `status_${value}`)}
                {counts && (
                  <span className="rounded-full bg-muted px-1.5 text-xs leading-5 font-normal text-muted-foreground tabular-nums">
                    {value === 'all' ? allCount : counts[value]}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </ScrollFade>
      </Tabs>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DataTableSearch
          value={search.q}
          onChange={(q) => update({ q })}
          placeholder={t('searchPlaceholder')}
          className="min-w-0 flex-1 sm:max-w-80"
        />
        {search.queue && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9"
            onClick={() => update({ queue: undefined })}
          >
            {t('showEveryone')}
          </Button>
        )}
      </div>
      <div
        id="procurement-results"
        role="tabpanel"
        aria-label={t('title')}
        data-guide="ref-procurement.results"
      >
        {query.isError && !data ? (
          <Failure
            error={query.error}
            retry={() => void query.refetch()}
            layout="page"
          />
        ) : (
          <DataTable
            table={table}
            loading={query.isPending}
            fetching={query.isFetching}
            skeletonRows={Math.min(search.size, 10)}
            caption={t('title')}
            mobileCard={(row) => (
              <RequisitionCard
                record={row.original}
                today={today}
                search={search}
              />
            )}
            onRowClick={(row) =>
              void navigate({
                to: '/ref/procurement/$requisitionId',
                params: { requisitionId: row.original.id },
                search,
              })
            }
            empty={
              <Empty className="border-0 py-16">
                <EmptyHeader>
                  <EmptyMedia>
                    <Illustration name={filtered ? 'no-results' : 'empty'} />
                  </EmptyMedia>
                  <EmptyTitle>
                    {t(
                      search.queue && !search.q
                        ? 'queueEmpty'
                        : filtered
                          ? 'noMatches'
                          : 'emptyTitle',
                    )}
                  </EmptyTitle>
                  <EmptyDescription>
                    {t(
                      search.queue && !search.q
                        ? 'queueEmptyHint'
                        : filtered
                          ? 'noMatchesHint'
                          : 'emptyHint',
                    )}
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  {filtered ? (
                    <Button variant="outline" onClick={() => update(cleared)}>
                      {t('clearFilters')}
                    </Button>
                  ) : (
                    canCreate && newButton
                  )}
                </EmptyContent>
              </Empty>
            }
          />
        )}
      </div>
      <DataTablePagination
        page={search.page}
        pageSize={search.size}
        total={data?.total ?? 0}
        pageSizes={PAGE_SIZES}
        disabled={query.isFetching}
        onPageChange={(page) =>
          void navigate({
            search: (current) => ({ ...current, page }),
            resetScroll: false,
          })
        }
        onPageSizeChange={(size) => update({ size })}
      />
    </>
  )
}

function RequisitionCard({
  record,
  today,
  search,
}: {
  record: Requisition
  today: string
  search: ListSearch
}) {
  const { t } = useTranslation(ns)
  const risk = urgency(record, today)
  return (
    <Link
      to="/ref/procurement/$requisitionId"
      params={{ requisitionId: record.id }}
      search={search}
      data-guide="ref-procurement.card"
      className="grid gap-2 rounded-xl p-4 outline-none"
    >
      <span className="flex items-start justify-between gap-3">
        <bdi className="min-w-0 leading-snug font-medium">{record.title}</bdi>
        <bdi className="shrink-0 font-semibold tabular-nums">
          {money(totalOf(record))}
        </bdi>
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <bdi className="shrink-0 font-medium tabular-nums">
          {record.reference}
        </bdi>
        <span aria-hidden="true">·</span>
        <bdi className="min-w-0 truncate">{record.requesterName}</bdi>
        <span aria-hidden="true">·</span>
        <span className="shrink-0">
          {t('lineCount', { count: record.lines.length })}
        </span>
      </span>
      <span className="flex items-center justify-between gap-3 text-xs">
        <span className={cn('min-w-0 truncate text-muted-foreground')}>
          {t(`site_${record.site}`)}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {risk && <NeededBy day={record.neededBy} urgency={risk} />}
          <RequisitionStatus status={record.status} />
        </span>
      </span>
    </Link>
  )
}
