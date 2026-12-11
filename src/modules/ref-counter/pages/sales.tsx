import { useMemo } from 'react'
import { Link, getRouteApi, useNavigate } from '@tanstack/react-router'
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronRight, ScanBarcode } from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { DataTable } from '@/shared/data-table/data-table'
import { DataTablePagination } from '@/shared/data-table/pagination'
import { DataTableSearch } from '@/shared/data-table/search-input'
import { calendarDay } from '@/shared/lib/day'
import { dateTime, money, relativeDate } from '@/shared/lib/format'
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
import { PaidWith, SaleStatusBadge } from '../presentation'
import { salesOptions } from '../queries'
import { periodFrom } from '../rules'
import {
  SALE_PAGE_SIZES,
  defaultSaleSearch,
  methodFilters,
  periods,
  type Sale,
  type SaleSearch,
} from '../schema'

const route = getRouteApi('/ref/counter/sales/')

export default function SalesPage() {
  return (
    <AccessBoundary action={permissions.read}>
      <Sales />
    </AccessBoundary>
  )
}

const periodKeys = { today: 'today', week: 'week', all: 'allTime' } as const
const units = (sale: Sale) =>
  sale.lines.reduce((sum, line) => sum + line.quantity, 0)

function Sales() {
  const { t } = useTranslation(ns)
  const services = useServices()
  const search = route.useSearch()
  const navigate = useNavigate()
  const timeZone = services.session.workspace.timeZone
  const query = useQuery({
    ...salesOptions(services.api, services.session.workspace.id, search, {
      from: periodFrom(search.period, calendarDay(Date.now(), timeZone)),
      timeZone,
    }),
    placeholderData: keepPreviousData,
  })
  const update = (patch: Partial<SaleSearch>) =>
    void navigate({
      to: '/ref/counter/sales',
      search: (current) => ({ ...current, ...patch, page: 1 }),
      resetScroll: false,
    })
  const columns = useMemo<ColumnDef<Sale>[]>(
    () => [
      {
        id: 'reference',
        header: t('reference'),
        cell: ({ row }) => (
          <Link
            to="/ref/counter/sales/$saleId"
            params={{ saleId: row.original.id }}
            search={search}
            data-guide="ref-counter.sale"
            className="font-medium tabular-nums outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            dir="ltr"
            onClick={(event) => event.stopPropagation()}
          >
            {row.original.reference}
          </Link>
        ),
      },
      {
        id: 'time',
        header: t('time'),
        cell: ({ row }) => (
          <time
            dateTime={row.original.createdAt}
            title={dateTime(row.original.createdAt)}
            className="whitespace-nowrap text-muted-foreground"
          >
            {dateTime(row.original.createdAt)}
          </time>
        ),
      },
      {
        id: 'cashier',
        header: t('cashier'),
        cell: ({ row }) => <bdi>{row.original.cashierName}</bdi>,
      },
      {
        id: 'items',
        header: t('items'),
        cell: ({ row }) => (
          <span className="tabular-nums">{units(row.original)}</span>
        ),
      },
      {
        id: 'method',
        header: t('paidWith'),
        cell: ({ row }) => <PaidWith payments={row.original.payments} />,
      },
      {
        id: 'status',
        header: t('status'),
        cell: ({ row }) => <SaleStatusBadge status={row.original.status} />,
      },
      {
        id: 'total',
        header: () => <span className="block text-end">{t('total')}</span>,
        cell: ({ row }) => (
          <span className="block text-end font-semibold tabular-nums">
            <bdi>{money(row.original.totalMinor)}</bdi>
          </span>
        ),
      },
    ],
    [t, search],
  )
  const table = useReactTable({
    data: query.data?.items ?? [],
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    rowCount: query.data?.total ?? 0,
  })
  const summary = query.data?.summary
  const filtered =
    !!search.q ||
    search.method !== defaultSaleSearch.method ||
    search.period !== 'all'
  return (
    <>
      <PageHeader
        title={t('salesTitle')}
        description={t('salesHint')}
        actions={
          <Button asChild>
            <Link to="/ref/counter" data-guide="ref-counter.to-counter">
              <ScanBarcode data-icon="inline-start" />
              {t('newSale')}
            </Link>
          </Button>
        }
      />
      <StatStrip
        label={t('atAGlance')}
        className="mb-6"
        stats={[
          {
            label: t('statSales'),
            value: summary ? <Amount minor={summary.salesMinor} /> : '-',
            hint: t(periodKeys[search.period]),
          },
          {
            label: t('statReceipts'),
            value: summary?.receipts ?? '-',
          },
          {
            label: t('statAverage'),
            value:
              summary && summary.receipts ? (
                <Amount
                  minor={Math.round(summary.salesMinor / summary.receipts)}
                />
              ) : (
                '-'
              ),
          },
          {
            label: t('statRefunds'),
            tone: summary?.returns ? 'warning' : 'default',
            value: summary ? <Amount minor={summary.refundsMinor} /> : '-',
            hint: summary && t('statReturns', { count: summary.returns }),
          },
        ]}
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={search.period}
          onValueChange={(value) =>
            update({ period: value as SaleSearch['period'] })
          }
        >
          <TabsList aria-label={t('period')} className="max-sm:w-full">
            {periods.map((period) => (
              <TabsTrigger
                key={period}
                value={period}
                data-guide="ref-counter.period"
                aria-controls="ref-counter-sales"
                className="max-sm:flex-1"
              >
                {t(periodKeys[period])}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <ScrollFade
            role="group"
            aria-label={t('paidWith')}
            className="-mx-(--page-space) flex gap-2 overflow-x-auto px-(--page-space) [scrollbar-width:none] sm:mx-0 sm:px-0"
          >
            {methodFilters.map((method) => (
              <Button
                key={method}
                type="button"
                variant="outline"
                aria-pressed={search.method === method}
                data-guide="ref-counter.method-filter"
                className={cn(
                  'h-9 shrink-0 rounded-full px-3.5 max-md:h-11',
                  search.method === method &&
                    'border-primary bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary',
                )}
                onClick={() => update({ method })}
              >
                {t(method === 'all' ? 'allMethods' : method)}
              </Button>
            ))}
          </ScrollFade>
          <DataTableSearch
            value={search.q}
            onChange={(q) => update({ q })}
            placeholder={t('searchSales')}
            className="sm:w-72"
          />
        </div>
      </div>
      <div id="ref-counter-sales" role="tabpanel" aria-label={t('salesTitle')}>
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
            fetching={query.isFetching}
            skeletonRows={10}
            caption={t('salesTitle')}
            onRowClick={(row) =>
              void navigate({
                to: '/ref/counter/sales/$saleId',
                params: { saleId: row.original.id },
                search,
              })
            }
            mobileCard={(row) => (
              <SaleCard sale={row.original} search={search} />
            )}
            empty={
              <Empty className="border-0 py-16">
                <EmptyHeader>
                  <EmptyMedia>
                    <Illustration name={filtered ? 'no-results' : 'empty'} />
                  </EmptyMedia>
                  <EmptyTitle>{t('noSales')}</EmptyTitle>
                  <EmptyDescription>{t('noSalesHint')}</EmptyDescription>
                </EmptyHeader>
                {filtered && (
                  <EmptyContent>
                    <Button
                      variant="outline"
                      onClick={() =>
                        update({ q: '', method: 'all', period: 'all' })
                      }
                    >
                      {t('showAll')}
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
        total={query.data?.total ?? 0}
        pageSizes={SALE_PAGE_SIZES}
        disabled={query.isFetching}
        onPageChange={(page) =>
          void navigate({
            to: '/ref/counter/sales',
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

// Figures stay on one line: a wrapped currency reads as two numbers.
const Amount = ({ minor }: { minor: number }) => (
  <bdi className="whitespace-nowrap">{money(minor)}</bdi>
)

function SaleCard({ sale, search }: { sale: Sale; search: SaleSearch }) {
  const { t } = useTranslation(ns)
  return (
    <Link
      to="/ref/counter/sales/$saleId"
      params={{ saleId: sale.id }}
      search={search}
      data-guide="ref-counter.sale"
      className="flex items-center gap-3 rounded-xl p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex items-center justify-between gap-3">
          <span dir="ltr" className="font-medium tabular-nums">
            {sale.reference}
          </span>
          <span className="font-semibold tabular-nums">
            <bdi>{money(sale.totalMinor)}</bdi>
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="truncate">
            <time dateTime={sale.createdAt}>
              {relativeDate(sale.createdAt)}
            </time>
            <span aria-hidden="true"> · </span>
            <bdi>{sale.cashierName}</bdi>
          </span>
          <PaidWith payments={sale.payments} className="shrink-0" />
        </div>
        {sale.status !== 'completed' && (
          <div>
            <SaleStatusBadge status={sale.status} />
          </div>
        )}
        <span className="sr-only">{t('units', { count: units(sale) })}</span>
      </div>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
      />
    </Link>
  )
}
