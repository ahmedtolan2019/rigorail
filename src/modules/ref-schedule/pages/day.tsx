import { useState, type CSSProperties } from 'react'
import { Link, getRouteApi, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useCapability } from '@/shared/capabilities/hooks'
import { addDays } from '@/shared/lib/day'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Illustration } from '@/shared/ui/illustration'
import { PageHeader, PageSkeleton } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { ScrollFade } from '@/shared/ui/scroll-fade'
import { Skeleton } from '@/shared/ui/skeleton'
import { BookingSheet, type SlotChoice } from '../booking-sheet'
import { permissions } from '../permissions'
import { dayOptions } from '../queries'
import {
  freeGaps,
  hoursOn,
  holdsBay,
  isLate,
  slotsOn,
  type Now,
} from '../rules'
import type { Booking, Setup } from '../schema'
import { ns } from '../messages'
import { BookingStatusBadge } from '../presentation'
import {
  serviceOf,
  useDayText,
  useLabel,
  useNow,
  useSetup,
  useTime,
} from '../hooks'

const route = getRouteApi('/ref/schedule/day/$day')
/** Height of one 30-minute row of the desktop grid, in rem. */
const ROW = 3.25

export default function DayPage() {
  return (
    <AccessBoundary action={permissions.read}>
      <Day />
    </AccessBoundary>
  )
}

function Day() {
  const { t, i18n } = useTranslation(ns)
  const { api, session } = useServices()
  const { day } = route.useParams()
  const search = route.useSearch()
  const navigate = useNavigate({ from: '/ref/schedule/day/$day' })
  const setup = useSetup()
  const now = useNow()
  const dayText = useDayText()
  const time = useTime()
  const canBook = useCapability({ action: permissions.book })
  const bookings = useQuery(dayOptions(api, session.workspace.id, day))
  const [slot, setSlot] = useState<SlotChoice | null>(null)
  if (setup.isPending) return <PageSkeleton />
  if (setup.isError)
    return (
      <Failure
        error={setup.error}
        retry={() => void setup.refetch()}
        layout="page"
      />
    )
  const hours = hoursOn(day, setup.data)
  const held = bookings.data?.filter(holdsBay) ?? []
  const bay =
    setup.data.bays.find((item) => item.id === search.bay) ??
    setup.data.bays[0]!
  const book = canBook.status === 'allowed' ? setSlot : undefined
  const Previous = i18n.dir() === 'rtl' ? ChevronRight : ChevronLeft
  const Next = i18n.dir() === 'rtl' ? ChevronLeft : ChevronRight
  const step = (delta: number) =>
    void navigate({
      params: { day: addDays(day, delta) },
      search: (current) => current,
      resetScroll: false,
    })
  return (
    <>
      <PageHeader
        title={dayText(day)}
        screenTitle={dayText(day, 'short')}
        description={
          hours
            ? `${t('openHours', { from: time(hours.open), to: time(hours.close) })} · ${t('bookingCount', { n: held.length })}`
            : t('closedDay')
        }
        actions={
          <>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                aria-label={t('previousDay')}
                onClick={() => step(-1)}
              >
                <Previous />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label={t('nextDay')}
                onClick={() => step(1)}
              >
                <Next />
              </Button>
            </div>
            <Button variant="outline" asChild>
              <Link to="/ref/schedule" search={{ month: day.slice(0, 7), day }}>
                <CalendarDays data-icon="inline-start" />
                {t('backToMonth')}
              </Link>
            </Button>
          </>
        }
      />
      {bookings.isError ? (
        <Failure
          error={bookings.error}
          retry={() => void bookings.refetch()}
          layout="page"
        />
      ) : !hours ? (
        <div className="grid justify-items-center gap-2 rounded-xl border bg-card px-4 py-12 text-center">
          <Illustration name="schedule" />
          <p className="font-medium">{t('closedDay')}</p>
          <p className="text-sm text-muted-foreground">{t('closedDayHint')}</p>
        </div>
      ) : (
        <>
          {day < now.day && (
            <p className="mb-4 rounded-lg border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
              {t('pastDay')}
            </p>
          )}
          <div className="max-md:hidden">
            <BayGrid
              day={day}
              setup={setup.data}
              bookings={bookings.isPending ? undefined : held}
              now={now}
              onBook={book}
            />
          </div>
          <div className="md:hidden">
            <ScrollFade
              role="tablist"
              aria-label={t('bay')}
              className="-mx-(--page-space) mb-3 flex gap-2 overflow-x-auto px-(--page-space) pb-1"
            >
              {setup.data.bays.map((item) => {
                const active = item.id === bay.id
                const count = held.filter((b) => b.bayId === item.id).length
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() =>
                      void navigate({
                        search: { bay: item.id },
                        replace: true,
                        resetScroll: false,
                      })
                    }
                    className={cn(
                      'inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-card',
                    )}
                  >
                    <BayLabel setup={setup.data} id={item.id} />
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-xs tabular-nums',
                        active
                          ? 'bg-primary-foreground text-primary'
                          : 'bg-muted',
                      )}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </ScrollFade>
            <BayAgenda
              day={day}
              bayId={bay.id}
              setup={setup.data}
              bookings={bookings.isPending ? undefined : held}
              now={now}
              onBook={book}
            />
          </div>
        </>
      )}
      <BookingSheet
        slot={slot}
        setup={setup.data}
        onOpenChange={(open) => !open && setSlot(null)}
        onSaved={() => setSlot(null)}
      />
    </>
  )
}

function BayLabel({ setup, id }: { setup: Setup; id: string }) {
  const label = useLabel()
  return <>{label(setup.bays.find((bay) => bay.id === id)?.name)}</>
}

/** Desktop: time rows by bay columns; bookings span their rows, free cells book. */
function BayGrid({
  day,
  setup,
  bookings,
  now,
  onBook,
}: {
  day: string
  setup: Setup
  bookings: Booking[] | undefined
  now: Now
  onBook?: (slot: SlotChoice) => void
}) {
  const { t } = useTranslation(ns)
  const time = useTime()
  const label = useLabel()
  const hours = hoursOn(day, setup)!
  const slots = slotsOn(day, setup)
  const step = setup.slotMinutes
  const row = (minutes: number) => Math.floor((minutes - hours.open) / step) + 1
  const columns: CSSProperties = {
    gridTemplateColumns: `4.5rem repeat(${setup.bays.length}, minmax(9rem, 1fr))`,
  }
  const nowTop =
    day === now.day && now.minutes >= hours.open && now.minutes < hours.close
      ? ((now.minutes - hours.open) / step) * ROW
      : undefined
  return (
    <div
      data-guide="ref-schedule.day"
      className="overflow-x-auto rounded-xl border bg-card shadow-xs"
    >
      <div className="min-w-fit">
        <div
          className="sticky top-0 z-10 grid border-b bg-card/95 backdrop-blur"
          style={columns}
        >
          <div>
            <span className="sr-only">{t('time')}</span>
          </div>
          {setup.bays.map((bay) => (
            <div key={bay.id} className="grid gap-0.5 border-s px-3 py-2.5">
              <span className="truncate text-sm font-semibold">
                {label(bay.name)}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {setup.services
                  .filter((service) => service.bays.includes(bay.id))
                  .map((service) => label(service.name))
                  .join(' · ')}
              </span>
            </div>
          ))}
        </div>
        <div
          className="relative grid"
          style={{ ...columns, gridAutoRows: `${ROW}rem` }}
        >
          {slots.map((start, index) => (
            <span
              key={start}
              className={cn(
                'pe-2 pt-1 text-end text-xs text-muted-foreground tabular-nums',
                index > 0 && 'border-t border-dashed',
                start % 60 === 0 &&
                  'border-solid font-medium text-foreground/80',
              )}
              style={{ gridColumn: 1, gridRow: index + 1 }}
            >
              {start % 60 === 0 ? time(start) : ''}
            </span>
          ))}
          {setup.bays.map((bay, column) => {
            const own = bookings?.filter((item) => item.bayId === bay.id) ?? []
            return slots.map((start, index) => {
              const covered = own.some(
                (item) =>
                  item.start <= start && start < item.start + item.minutes,
              )
              if (covered) return null
              const past =
                day < now.day ||
                (day === now.day && start + step <= now.minutes)
              const style = { gridColumn: column + 2, gridRow: index + 1 }
              const edge = cn(
                'border-s',
                index > 0 && 'border-t border-dashed',
                start % 60 === 0 && 'border-solid',
              )
              if (!bookings)
                return (
                  <span
                    key={`${bay.id}-${start}`}
                    className={edge}
                    style={style}
                  >
                    <Skeleton className="m-1 h-[calc(100%-0.5rem)] opacity-40" />
                  </span>
                )
              if (past || !onBook)
                return (
                  <span
                    key={`${bay.id}-${start}`}
                    className={cn(edge, past && 'bg-muted/40')}
                    style={style}
                  />
                )
              return (
                <span
                  key={`${bay.id}-${start}`}
                  className={cn(edge, 'p-0.5')}
                  style={style}
                >
                  <button
                    type="button"
                    data-guide="ref-schedule.free-slot"
                    onClick={() => onBook({ day, start, bayId: bay.id })}
                    aria-label={t('bookAt', {
                      time: time(start),
                      bay: label(bay.name),
                    })}
                    className="group flex size-full items-center justify-center rounded-md text-xs font-medium text-primary outline-none transition-colors hover:bg-primary/8 focus-visible:bg-primary/8 focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="inline-flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Plus aria-hidden="true" className="size-3.5" />
                      {time(start)}
                    </span>
                  </button>
                </span>
              )
            })
          })}
          {bookings?.map((booking) => {
            const column = setup.bays.findIndex(
              (bay) => bay.id === booking.bayId,
            )
            if (column < 0) return null
            return (
              <div
                key={booking.id}
                className="z-[1] border-s p-0.5"
                style={{
                  gridColumn: column + 2,
                  gridRow: `${row(booking.start)} / span ${Math.max(1, Math.round(booking.minutes / step))}`,
                }}
              >
                <BookingBlock booking={booking} setup={setup} now={now} />
              </div>
            )
          })}
          {nowTop !== undefined && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-[2] flex items-center"
              style={{ top: `${nowTop}rem` }}
            >
              <span className="ms-[3.75rem] size-2 rounded-full bg-destructive" />
              <span className="h-px flex-1 bg-destructive/70" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const blockTones: Record<Booking['status'], string> = {
  booked: 'border-info/40 bg-info/8',
  arrived: 'border-warning/50 bg-warning/10',
  in_service: 'border-primary/50 bg-primary/10',
  ready: 'border-success/50 bg-success/10',
  collected: 'border-border bg-muted/60 text-muted-foreground',
  cancelled: 'border-border bg-muted',
}

function BookingBlock({
  booking,
  setup,
  now,
}: {
  booking: Booking
  setup: Setup
  now: Now
}) {
  const time = useTime()
  const label = useLabel()
  const late = isLate(booking, now, setup.graceMinutes)
  const short = booking.minutes <= setup.slotMinutes
  return (
    <Link
      to="/ref/schedule/bookings/$bookingId"
      params={{ bookingId: booking.id }}
      data-guide="ref-schedule.booking"
      className={cn(
        'flex size-full min-w-0 flex-col gap-0.5 overflow-hidden rounded-md border border-s-[3px] px-2 py-1 text-start outline-none transition-shadow hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/50',
        blockTones[booking.status],
        late && 'border-destructive/60 bg-destructive/8',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-xs">
        <span className="font-semibold tabular-nums">
          {time(booking.start)}
        </span>
        <span className="truncate font-medium">
          <bdi>{booking.customer}</bdi>
        </span>
      </span>
      {!short && (
        <>
          <span className="truncate text-xs text-muted-foreground">
            {label(serviceOf(setup, booking.serviceId)?.name)}
          </span>
          <span className="mt-auto flex items-center justify-between gap-1">
            <span
              dir="ltr"
              className="truncate font-mono text-[0.6875rem] text-muted-foreground"
            >
              {booking.plate}
            </span>
            {(late || booking.status !== 'booked') && (
              <BookingStatusBadge
                status={booking.status}
                late={late}
                className="h-5 px-1.5 text-[0.6875rem]"
              />
            )}
          </span>
        </>
      )}
    </Link>
  )
}

/** Phones: one bay's day as a list, bookings and free gaps in time order. */
function BayAgenda({
  day,
  bayId,
  setup,
  bookings,
  now,
  onBook,
}: {
  day: string
  bayId: string
  setup: Setup
  bookings: Booking[] | undefined
  now: Now
  onBook?: (slot: SlotChoice) => void
}) {
  const { t } = useTranslation(ns)
  const time = useTime()
  const label = useLabel()
  if (!bookings)
    return (
      <div className="grid gap-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-16 rounded-xl" />
        ))}
      </div>
    )
  const own = bookings.filter((item) => item.bayId === bayId)
  const gaps = onBook ? freeGaps(day, bayId, { setup, bookings, now }) : []
  const entries = [
    ...own.map((booking) => ({ at: booking.start, booking })),
    ...gaps.map((gap) => ({ at: gap.start, gap })),
  ].sort((a, b) => a.at - b.at)
  if (!entries.length)
    return (
      <div className="grid justify-items-center gap-2 rounded-xl border bg-card px-4 py-10 text-center">
        <Illustration name="schedule" className="size-24" />
        <p className="text-sm text-muted-foreground">{t('noBookings')}</p>
      </div>
    )
  return (
    <ol className="grid gap-2" aria-label={t('agenda')}>
      {entries.map((entry) =>
        'booking' in entry && entry.booking ? (
          <li key={entry.booking.id}>
            <Link
              to="/ref/schedule/bookings/$bookingId"
              params={{ bookingId: entry.booking.id }}
              data-guide="ref-schedule.booking"
              className="flex items-center gap-3 rounded-xl border bg-card p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="grid w-14 shrink-0 gap-0.5 text-center">
                <span className="text-sm font-semibold tabular-nums">
                  {time(entry.booking.start)}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {time(entry.booking.start + entry.booking.minutes)}
                </span>
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate text-sm font-medium">
                  <bdi>{entry.booking.customer}</bdi>
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {label(serviceOf(setup, entry.booking.serviceId)?.name)}
                </span>
              </span>
              {(entry.booking.status !== 'booked' ||
                isLate(entry.booking, now, setup.graceMinutes)) && (
                <BookingStatusBadge
                  status={entry.booking.status}
                  late={isLate(entry.booking, now, setup.graceMinutes)}
                />
              )}
            </Link>
          </li>
        ) : 'gap' in entry && entry.gap ? (
          <li key={`gap-${entry.gap.start}`}>
            <button
              type="button"
              data-guide="ref-schedule.free-slot"
              onClick={() => onBook?.({ day, start: entry.gap.start, bayId })}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-dashed border-primary/40 bg-primary/[0.03] px-3 text-start text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="w-14 shrink-0 text-center font-semibold text-primary tabular-nums">
                {time(entry.gap.start)}
              </span>
              <span className="flex-1 text-muted-foreground">
                {t('freeUntil', { time: time(entry.gap.end) })}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                <Plus aria-hidden="true" className="size-4" />
                {t('book')}
              </span>
            </button>
          </li>
        ) : null,
      )}
    </ol>
  )
}
