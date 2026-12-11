import { useMemo } from 'react'
import { Link, getRouteApi, useRouterState } from '@tanstack/react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import { AlarmClock, CalendarClock, FolderOpen, Wrench } from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { relativeDate } from '@/shared/lib/format'
import { DataTable } from '@/shared/data-table/data-table'
import {
  ActiveFilters,
  DataTableFilters,
  type FilterDefinition,
} from '@/shared/data-table/filters'
import { DataTablePagination } from '@/shared/data-table/pagination'
import { DataTableSearch } from '@/shared/data-table/search-input'
import { Button } from '@/shared/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'
import { Failure } from '@/shared/ui/route-feedback'
import { Illustration } from '@/shared/ui/illustration'
import { PageHeader } from '@/shared/ui/page'
import { ScrollFade } from '@/shared/ui/scroll-fade'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { StatStrip } from '@/shared/ui/stat-strip'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { permissions } from '../permissions'
import { listOptions } from '../queries'
import {
  fileSorts,
  fileStatuses,
  PAGE_SIZES,
  plans,
  type FileSearch,
  type FileSummary,
} from '../schema'
import { ns } from '../messages'
import {
  CustomerAvatar,
  FileStatusBadge,
  FollowUpBadge,
  PlanChip,
} from '../presentation'
import { equipmentIcons, useBilingual } from '../display'

const route = getRouteApi('/ref/case-files/')
const cleared = {
  q: '',
  status: [],
  plan: [],
  area: [],
  follow: 'all',
} satisfies Partial<FileSearch>

export default function CaseFileList() {
  return (
    <AccessBoundary action={permissions.read}>
      <ListContent />
    </AccessBoundary>
  )
}

function ListContent() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const navigate = route.useNavigate()
  const search = route.useSearch()
  const name = useBilingual()
  const query = useQuery({
    ...listOptions(services.api, services.session.workspace.id, search),
    placeholderData: keepPreviousData,
  })
  const navigating = useRouterState({
    select: (state) => state.status === 'pending',
  })
  const items = useMemo(() => query.data?.items ?? [], [query.data])
  const total = query.data?.total ?? 0
  const facets = query.data?.facets
  const stats = query.data?.stats
  const update = (patch: Partial<FileSearch>) =>
    void navigate({
      search: (current) => ({ ...current, page: 1, ...patch }),
      resetScroll: false,
    })
  const filtered =
    search.q !== '' ||
    search.status.length > 0 ||
    search.plan.length > 0 ||
    search.area.length > 0 ||
    search.follow !== 'all'
  const filters: FilterDefinition[] = [
    {
      id: 'follow',
      label: t('followUp'),
      type: 'options',
      // One follow-up window at a time: the latest pick wins.
      value: search.follow === 'all' ? [] : [search.follow],
      onChange: (values) =>
        update({
          follow: (values.filter((value) => value !== search.follow).at(-1) ??
            (values.length ? search.follow : 'all')) as FileSearch['follow'],
        }),
      options: (['due', 'overdue'] as const).map((follow) => ({
        value: follow,
        label: t(`follow_${follow}`),
        count: follow === 'due' ? stats?.dueThisWeek : stats?.overdue,
      })),
    },
    {
      id: 'plan',
      label: t('plan'),
      type: 'options',
      value: search.plan,
      onChange: (plan) => update({ plan: plan as FileSearch['plan'] }),
      options: plans.map((plan) => ({
        value: plan,
        label: t(`plan_${plan}`),
        count: facets?.plan[plan],
      })),
    },
    {
      id: 'area',
      label: t('area'),
      type: 'options',
      value: search.area,
      onChange: (area) => update({ area }),
      options: (facets?.area ?? []).map((area) => ({
        value: area.id,
        label: name(area.name),
        count: area.count,
      })),
    },
  ]
  const columns = useMemo<ColumnDef<FileSummary>[]>(
    () => [
      {
        id: 'customer',
        header: t('customer'),
        cell: ({ row }) => <CustomerCell file={row.original} />,
      },
      {
        id: 'area',
        header: t('area'),
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {name(row.original.area.name)}
          </span>
        ),
      },
      {
        id: 'equipment',
        header: t('equipment'),
        cell: ({ row }) => <EquipmentIcons file={row.original} />,
      },
      {
        id: 'plan',
        header: t('plan'),
        cell: ({ row }) => <PlanChip plan={row.original.plan} />,
      },
      {
        id: 'lastVisit',
        header: t('lastVisit'),
        cell: ({ row }) =>
          row.original.lastVisitAt ? (
            <time
              dateTime={row.original.lastVisitAt}
              className="whitespace-nowrap text-muted-foreground"
            >
              {relativeDate(row.original.lastVisitAt)}
            </time>
          ) : (
            <span className="text-muted-foreground">{t('noVisitYet')}</span>
          ),
      },
      {
        id: 'followUp',
        header: t('nextFollowUp'),
        cell: ({ row }) => (
          <FollowUpBadge
            day={
              row.original.status === 'closed'
                ? null
                : row.original.nextFollowUp
            }
            className="flex-col items-start gap-0.5"
          />
        ),
      },
      {
        id: 'status',
        header: t('status'),
        cell: ({ row }) => <FileStatusBadge status={row.original.status} />,
      },
    ],
    [t, name],
  )
  const table = useReactTable({
    data: items,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    rowCount: total,
  })
  const statusTotal = facets
    ? fileStatuses.reduce((sum, status) => sum + facets.status[status], 0)
    : undefined
  return (
    <>
      <PageHeader title={t('navigation')} description={t('subtitle')} />
      <div data-guide="ref-case-file.stats" className="mb-5">
        <StatStrip
          label={t('statsLabel')}
          stats={[
            {
              label: t('statActive'),
              value: stats?.active ?? '-',
              icon: FolderOpen,
            },
            {
              label: t('statDue'),
              value: stats?.dueThisWeek ?? '-',
              hint: t('statDueHint'),
              icon: CalendarClock,
              tone: 'warning',
            },
            {
              label: t('statOverdue'),
              value: stats?.overdue ?? '-',
              hint: t('statOverdueHint'),
              icon: AlarmClock,
              tone: 'danger',
            },
            {
              label: t('statVisits'),
              value: stats?.visitsThisMonth ?? '-',
              icon: Wrench,
              tone: 'success',
            },
          ]}
        />
      </div>
      <Tabs
        value={search.status.length === 1 ? search.status[0]! : 'all'}
        onValueChange={(value) =>
          update({
            status: value === 'all' ? [] : [value as FileSummary['status']],
          })
        }
        className="mb-4"
      >
        <ScrollFade className="-mx-1">
          <TabsList className="w-max justify-start">
            {(['all', ...fileStatuses] as const).map((status) => (
              <TabsTrigger
                key={status}
                value={status}
                aria-controls="case-files-results"
                className="gap-1.5 px-3"
              >
                {t(status === 'all' ? 'viewAll' : `status_${status}`)}
                {facets && (
                  <span className="rounded-full bg-muted px-1.5 text-xs leading-5 font-normal text-muted-foreground tabular-nums">
                    {status === 'all' ? statusTotal : facets.status[status]}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </ScrollFade>
      </Tabs>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div
          data-guide="ref-case-file.search"
          className="min-w-0 flex-1 sm:max-w-80"
        >
          <DataTableSearch
            value={search.q}
            onChange={(q) => update({ q })}
            placeholder={t('searchFiles')}
          />
        </div>
        <DataTableFilters
          filters={filters}
          onClearAll={() => update(cleared)}
        />
        <Select
          value={search.sort}
          onValueChange={(sort) => update({ sort: sort as FileSearch['sort'] })}
        >
          <SelectTrigger
            aria-label={t('sortBy')}
            className="w-auto max-sm:order-last max-sm:w-full sm:ms-auto"
          >
            <span className="text-muted-foreground">{t('sortBy')}:</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {fileSorts.map((sort) => (
              <SelectItem key={sort} value={sort}>
                {t(`sort_${sort}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="mb-3 empty:hidden">
        <ActiveFilters
          filters={filters}
          onClearAll={() => update(cleared)}
          extra={[
            ...(search.q
              ? [
                  {
                    id: 'q',
                    label: (
                      <>
                        <span className="text-muted-foreground">
                          {t('common:search')}:
                        </span>{' '}
                        “<bdi>{search.q}</bdi>”
                      </>
                    ),
                    onRemove: () => update({ q: '' }),
                  },
                ]
              : []),
          ]}
        />
      </div>
      <div
        id="case-files-results"
        role="tabpanel"
        aria-label={t('navigation')}
        data-guide="ref-case-file.results"
      >
        {query.isError && !query.data ? (
          <Failure
            error={query.error}
            retry={() => void query.refetch()}
            layout="page"
          />
        ) : (
          <DataTable
            table={table}
            loading={query.isPending}
            fetching={query.isFetching || navigating}
            skeletonRows={Math.min(search.size, 10)}
            caption={t('navigation')}
            mobileCard={(row) => <FileCard file={row.original} />}
            onRowClick={(row) =>
              void navigate({
                to: '/ref/case-files/$fileId',
                params: { fileId: row.original.id },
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
                    {t(filtered ? 'noMatches' : 'emptyTitle')}
                  </EmptyTitle>
                  <EmptyDescription>
                    {t(filtered ? 'noMatchesHint' : 'emptyHint')}
                  </EmptyDescription>
                </EmptyHeader>
                {filtered && (
                  <EmptyContent>
                    <Button variant="outline" onClick={() => update(cleared)}>
                      {t('clearFilters')}
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            }
          />
        )}
      </div>
      <DataTablePagination
        page={search.page}
        pageSize={search.size}
        total={total}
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
      {services.mode === 'demo' && (
        <p className="mt-6 text-xs text-muted-foreground">{t('demoNote')}</p>
      )}
    </>
  )
}

function EquipmentIcons({ file }: { file: FileSummary }) {
  const { t } = useTranslation(ns)
  return (
    <span className="flex items-center gap-1">
      {file.equipmentKinds.map((kind) => {
        const Icon = equipmentIcons[kind]
        return (
          <span
            key={kind}
            title={t(`kind_${kind}`)}
            className="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground"
          >
            <Icon aria-hidden="true" className="size-4" />
            <span className="sr-only">{t(`kind_${kind}`)}</span>
          </span>
        )
      })}
    </span>
  )
}

/** Reads search itself so column definitions never depend on URL state. */
function CustomerCell({ file }: { file: FileSummary }) {
  const search = route.useSearch()
  return (
    <Link
      to="/ref/case-files/$fileId"
      params={{ fileId: file.id }}
      search={search}
      data-guide="ref-case-file.open"
      className="group/title flex min-w-[13rem] items-center gap-3 rounded-sm outline-none"
    >
      <CustomerAvatar
        name={file.customer}
        seed={file.reference}
        className="size-9"
      />
      <span className="grid min-w-0">
        <span className="truncate font-medium group-hover/title:underline group-focus-visible/title:underline">
          <bdi>{file.customer}</bdi>
        </span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <span dir="ltr" className="font-medium tabular-nums">
            {file.reference}
          </span>
          <span aria-hidden="true">·</span>
          <span dir="ltr" className="whitespace-nowrap tabular-nums">
            {file.phone}
          </span>
        </span>
      </span>
    </Link>
  )
}

/** Phone list row: the whole card opens the file. */
function FileCard({ file }: { file: FileSummary }) {
  const { t } = useTranslation(ns)
  const search = route.useSearch()
  const name = useBilingual()
  return (
    <Link
      to="/ref/case-files/$fileId"
      params={{ fileId: file.id }}
      search={search}
      data-guide="ref-case-file.open"
      className="grid gap-3 rounded-xl p-4 outline-none"
    >
      <span className="flex items-start gap-3">
        <CustomerAvatar name={file.customer} seed={file.reference} />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0 truncate font-medium">
              <bdi>{file.customer}</bdi>
            </span>
            <FileStatusBadge status={file.status} />
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span dir="ltr" className="shrink-0 font-medium tabular-nums">
              {file.reference}
            </span>
            <span aria-hidden="true">·</span>
            <span className="min-w-0 truncate">{name(file.area.name)}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">
              {t('visitsCount', { count: file.visitCount })}
            </span>
          </span>
        </span>
      </span>
      <span className="flex items-center justify-between gap-3">
        <EquipmentIcons file={file} />
        {file.status !== 'closed' && file.nextFollowUp ? (
          <FollowUpBadge day={file.nextFollowUp} className="justify-end" />
        ) : (
          <PlanChip plan={file.plan} />
        )}
      </span>
    </Link>
  )
}
