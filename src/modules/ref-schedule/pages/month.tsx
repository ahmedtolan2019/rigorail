import { useMemo } from 'react'
import { Link, getRouteApi, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  CalendarDays,
  CarFront,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { addDays } from '@/shared/lib/day'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Illustration } from '@/shared/ui/illustration'
import { PageHeader, PageSkeleton, Section } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { Skeleton } from '@/shared/ui/skeleton'
import { permissions } from '../permissions'
import { dayOptions, monthOptions } from '../queries'
import { hoursOn, isLate, load, monthGrid, shiftMonth } from '../rules'
import type { Booking, DaySummary, Setup } from '../schema'
import { ns } from '../messages'
import { BookingStatusBadge } from '../presentation'
import {
  bayName,
  serviceOf,
  useDayText,
  useLabel,
  useNow,
  useSetup,
  useTime,
} from '../hooks'

const route = getRouteApi('/ref/schedule/')

export default function MonthPage() {
  return (
    <AccessBoundary action={permissions.read}>
      <Month />
    </AccessBoundary>
  )
}

// Heat map steps: the tint deepens as a day fills up; the count says it in words.
const heat = [
  'bg-card',
  'bg-primary/[0.06]',
  'bg-primary/[0.12]',
  'bg-primary/20',
  'bg-primary/30',
]

function Month() {
  const { t, i18n } = useTranslation(ns)
  const { api, session } = useServices()
  const scope = session.workspace.id
  const search = route.useSearch()
  const navigate = useNavigate({ from: '/ref/schedule/' })
  const now = useNow()
  const dayText = useDayText()
  const setup = useSetup()
  const month = search.month ?? now.day.slice(0, 7)
  const selected =
    search.day ?? (now.day.startsWith(month) ? now.day : `${month}-01`)
  const summary = useQuery(monthOptions(api, scope, month))
  const byDay = useMemo(
    () => new Map(summary.data?.days.map((day) => [day.day, day])),
    [summary.data],
  )
  const tomorrow = addDays(now.day, 1)
  const select = (day: string) =>
    void navigate({
      search: { month: day.slice(0, 7), day },
      replace: true,
      resetScroll: false,
    })
  const go = (delta: number) =>
    void navigate({
      search: { month: shiftMonth(month, delta) },
      replace: true,
      resetScroll: false,
    })
  if (setup.isPending) return <PageSkeleton />
  if (setup.isError)
    return (
      <Failure
        error={setup.error}
        retry={() => void setup.refetch()}
        layout="page"
      />
    )
  const grid = monthGrid(month, setup.data.weekStart)
  const weekdays = grid.slice(0, 7).map((day) =>
    new Intl.DateTimeFormat(i18n.language, {
      weekday: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`)),
  )
  const totals = summary.data?.days.reduce(
    (sum, day) => ({
      count: sum.count + day.count,
      booked: sum.booked + day.bookedMinutes,
      capacity: sum.capacity + day.capacityMinutes,
    }),
    { count: 0, booked: 0, capacity: 0 },
  )
  const Previous = i18n.dir() === 'rtl' ? ChevronRight : ChevronLeft
  const Next = i18n.dir() === 'rtl' ? ChevronLeft : ChevronRight
  return (
    <>
      <PageHeader
        title={t('navigation')}
        description={t('monthSubtitle')}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/ref/schedule/board" search={{}}>
                <CarFront data-icon="inline-start" />
                {t('navigationBoard')}
              </Link>
            </Button>
            <Button asChild>
              <Link
                to="/ref/schedule/day/$day"
                params={{ day: selected }}
                search={{}}
              >
                <CalendarDays data-icon="inline-start" />
                {t('openDay')}
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-labelledby="month-title"
          data-guide="ref-schedule.month"
          className="min-w-0 rounded-xl border bg-card p-3 shadow-xs sm:p-5"
        >
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 id="month-title" className="me-auto text-lg font-semibold">
              {dayText(`${month}-01`, 'month')}
            </h2>
            {totals && (
              <p className="text-sm text-muted-foreground max-sm:order-last max-sm:w-full">
                {t('monthTotals', {
                  total: totals.count,
                  share: totals.capacity
                    ? Math.round((totals.booked / totals.capacity) * 100)
                    : 0,
                })}
              </p>
            )}
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                aria-label={t('previousMonth')}
                onClick={() => go(-1)}
              >
                <Previous />
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  void navigate({
                    search: {},
                    replace: true,
                    resetScroll: false,
                  })
                }
              >
                {t('today')}
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label={t('nextMonth')}
                onClick={() => go(1)}
              >
                <Next />
              </Button>
            </div>
          </div>
          {summary.isError ? (
            <Failure
              error={summary.error}
              retry={() => void summary.refetch()}
            />
          ) : (
            <div
              role="grid"
              aria-labelledby="month-title"
              className="grid gap-1"
            >
              <div role="row" className="grid grid-cols-7 gap-1">
                {weekdays.map((name) => (
                  <span
                    key={name}
                    role="columnheader"
                    className="pb-1 text-center text-xs font-medium text-muted-foreground"
                  >
                    {name}
                  </span>
                ))}
              </div>
              {Array.from({ length: 6 }, (_, week) => (
                <div role="row" key={week} className="grid grid-cols-7 gap-1">
                  {grid.slice(week * 7, week * 7 + 7).map((day) => (
                    <DayCell
                      key={day}
                      day={day}
                      setup={setup.data}
                      summary={byDay.get(day)}
                      loading={summary.isPending}
                      outside={!day.startsWith(month)}
                      today={day === now.day}
                      tomorrow={day === tomorrow}
                      selected={day === selected}
                      onSelect={() => select(day)}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
          <Legend />
        </section>
        <Agenda day={selected} setup={setup.data} />
      </div>
    </>
  )
}

function DayCell({
  day,
  setup,
  summary,
  loading,
  outside,
  today,
  tomorrow,
  selected,
  onSelect,
}: {
  day: string
  setup: Setup
  summary: DaySummary | undefined
  loading: boolean
  outside: boolean
  today: boolean
  tomorrow: boolean
  selected: boolean
  onSelect: () => void
}) {
  const { t } = useTranslation(ns)
  const dayText = useDayText()
  const open = Boolean(hoursOn(day, setup))
  const level = summary
    ? load(summary.bookedMinutes, summary.capacityMinutes)
    : 0
  const count = summary?.count ?? 0
  const levelText = t(`load${level}`)
  return (
    <div role="gridcell" aria-selected={selected} className="min-w-0">
      <button
        type="button"
        onClick={onSelect}
        aria-current={today ? 'date' : undefined}
        aria-label={[
          dayText(day),
          summary ? t('bookingCount', { n: count }) : undefined,
          open && summary ? levelText : undefined,
          open ? undefined : t('closed'),
        ]
          .filter(Boolean)
          .join(', ')}
        className={cn(
          'relative flex aspect-square w-full flex-col items-center justify-between gap-0.5 rounded-lg border p-1 text-start outline-none transition-[background-color,box-shadow] hover:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:aspect-auto sm:h-24 sm:items-stretch sm:p-2',
          heat[level],
          outside && 'text-muted-foreground',
          selected
            ? 'border-primary ring-2 ring-primary/30'
            : 'border-transparent sm:border-border/60',
          !open &&
            'bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--color-muted)_6px_8px)]',
        )}
      >
        {/* The cycle's "book for tomorrow" step targets this overlay. */}
        {tomorrow && !selected && (
          <span
            data-guide="ref-schedule.tomorrow"
            aria-hidden="true"
            className="absolute inset-0 rounded-lg"
          />
        )}
        {/* Once picked, the cycle waits for this before opening the day. */}
        {tomorrow && selected && (
          <span
            data-guide="ref-schedule.tomorrow-picked"
            aria-hidden="true"
            className="absolute inset-0 rounded-lg"
          />
        )}
        <span className="flex w-full items-center justify-center sm:justify-between">
          <span
            className={cn(
              'grid size-7 place-items-center rounded-full text-sm font-medium tabular-nums',
              today && 'bg-primary font-semibold text-primary-foreground',
            )}
          >
            {Number(day.slice(8))}
          </span>
          {count > 0 && (
            <span className="hidden rounded-full bg-background/80 px-1.5 text-xs font-medium tabular-nums ring-1 ring-border sm:inline">
              {count}
            </span>
          )}
        </span>
        {loading ? (
          <Skeleton className="h-1.5 w-full max-sm:w-4" />
        ) : (
          <span
            aria-hidden="true"
            className="flex w-full justify-center gap-0.5 sm:justify-start"
          >
            {[1, 2, 3, 4].map((step) => (
              <i
                key={step}
                className={cn(
                  'h-1.5 w-1.5 rounded-full sm:w-full',
                  step <= level ? 'bg-primary' : 'bg-border',
                  // Phones show only the filled dots.
                  step > level && 'max-sm:hidden',
                )}
              />
            ))}
          </span>
        )}
      </button>
    </div>
  )
}

function Legend() {
  const { t } = useTranslation(ns)
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
      <span>{t('legend')}</span>
      {[1, 2, 3, 4].map((level) => (
        <span key={level} className="inline-flex items-center gap-1.5">
          <i
            aria-hidden="true"
            className={cn('size-3 rounded-sm ring-1 ring-border', heat[level])}
          />
          {t(`load${level}`)}
        </span>
      ))}
    </div>
  )
}

/** The picked day's bookings: under the month on phones, beside it from `lg`. */
function Agenda({ day, setup }: { day: string; setup: Setup }) {
  const { t } = useTranslation(ns)
  const { api, session } = useServices()
  const dayText = useDayText()
  const time = useTime()
  const label = useLabel()
  const now = useNow()
  const query = useQuery(dayOptions(api, session.workspace.id, day))
  const hours = hoursOn(day, setup)
  const active = query.data?.filter((item) => item.status !== 'cancelled')
  return (
    <Section
      title={dayText(day)}
      description={
        hours
          ? t('openHours', { from: time(hours.open), to: time(hours.close) })
          : t('closed')
      }
      action={
        <Button
          size="sm"
          variant="outline"
          asChild
          data-guide="ref-schedule.open-day"
        >
          <Link to="/ref/schedule/day/$day" params={{ day }} search={{}}>
            {t('openDay')}
            <ArrowRight data-icon="inline-end" className="rtl:rotate-180" />
          </Link>
        </Button>
      }
      flush
      className="lg:sticky lg:top-[calc(var(--app-header-height)+1rem)]"
      aria-live="polite"
    >
      {query.isPending ? (
        <div className="grid gap-2 px-4 pb-4 sm:px-5">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-14 rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="px-4 pb-4 sm:px-5">
          <Failure error={query.error} retry={() => void query.refetch()} />
        </div>
      ) : !active?.length ? (
        <div className="grid justify-items-center gap-2 px-4 pt-2 pb-6 text-center">
          <Illustration name="schedule" className="size-24 sm:size-28" />
          <p className="text-sm font-medium">{t('noBookings')}</p>
          <p className="text-sm text-muted-foreground">{t('noBookingsHint')}</p>
        </div>
      ) : (
        <ul className="max-h-[28rem] divide-y overflow-y-auto border-t lg:max-h-[calc(100dvh-16rem)]">
          {active.map((booking) => (
            <AgendaRow
              key={booking.id}
              booking={booking}
              setup={setup}
              timeText={time(booking.start)}
              serviceText={label(serviceOf(setup, booking.serviceId)?.name)}
              bayText={label(bayName(setup, booking.bayId))}
              late={isLate(booking, now, setup.graceMinutes)}
            />
          ))}
        </ul>
      )}
    </Section>
  )
}

function AgendaRow({
  booking,
  timeText,
  serviceText,
  bayText,
  late,
}: {
  booking: Booking
  setup: Setup
  timeText: string
  serviceText: string
  bayText: string
  late: boolean
}) {
  return (
    <li>
      <Link
        to="/ref/schedule/bookings/$bookingId"
        params={{ bookingId: booking.id }}
        className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-accent/60 focus-visible:bg-accent sm:px-5"
      >
        <span className="w-[4.5rem] shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums">
          {timeText}
        </span>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="truncate text-sm font-medium">{serviceText}</span>
          <span className="truncate text-xs text-muted-foreground">
            <bdi>{booking.customer}</bdi> · {bayText}
          </span>
        </span>
        {(late || booking.status !== 'booked') && (
          <BookingStatusBadge status={booking.status} late={late} />
        )}
      </Link>
    </li>
  )
}
