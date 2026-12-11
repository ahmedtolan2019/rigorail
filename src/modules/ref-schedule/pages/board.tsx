import { useState, type ComponentProps, type ReactNode } from 'react'
import { Link, getRouteApi, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  AlarmClock,
  CalendarDays,
  CarFront,
  CircleCheckBig,
  KeyRound,
  Play,
  Sparkles,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useCapability } from '@/shared/capabilities/hooks'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { PageHeader, PageSkeleton } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { ScrollFade } from '@/shared/ui/scroll-fade'
import { Skeleton } from '@/shared/ui/skeleton'
import { StatStrip } from '@/shared/ui/stat-strip'
import { permissions } from '../permissions'
import { dayOptions, runBookingCommand, scheduleKeys } from '../queries'
import { advance, isLate, type Now } from '../rules'
import {
  laneStatuses,
  type Booking,
  type LaneStatus,
  type Setup,
} from '../schema'
import { ns } from '../messages'
import {
  bayName,
  serviceOf,
  useDayText,
  useLabel,
  useNow,
  useSetup,
  useTime,
} from '../hooks'

const route = getRouteApi('/ref/schedule/board')

export default function BoardPage() {
  return (
    <AccessBoundary action={permissions.read}>
      <Board />
    </AccessBoundary>
  )
}

const lanes: Record<
  LaneStatus,
  { icon: LucideIcon; accent: string; move?: { icon: LucideIcon } }
> = {
  booked: {
    icon: CalendarDays,
    accent: 'bg-info',
    move: { icon: CarFront },
  },
  arrived: {
    icon: CarFront,
    accent: 'bg-warning',
    move: { icon: Play },
  },
  in_service: {
    icon: Wrench,
    accent: 'bg-primary',
    move: { icon: Sparkles },
  },
  ready: {
    icon: Sparkles,
    accent: 'bg-success',
    move: { icon: KeyRound },
  },
  collected: { icon: CircleCheckBig, accent: 'bg-muted-foreground/50' },
}

function Board() {
  const { t } = useTranslation(ns)
  const { api, session } = useServices()
  const scope = session.workspace.id
  const client = useQueryClient()
  const search = route.useSearch()
  const navigate = useNavigate({ from: '/ref/schedule/board' })
  const now = useNow()
  const dayText = useDayText()
  const setup = useSetup()
  const operate = useCapability({ action: permissions.operate })
  const key = scheduleKeys.day(scope, now.day)
  const query = useQuery(dayOptions(api, scope, now.day))
  // Cars with a move in flight: their button waits, so a second tap never
  // sends a stale version.
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const track = (id: string, on: boolean) =>
    setPending((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const move = useMutation({
    mutationFn: (booking: Booking) =>
      runBookingCommand(api, booking.id, 'advance', booking.version),
    // Optimistic: the card moves at once; a failure puts it back.
    onMutate: async (booking) => {
      track(booking.id, true)
      await client.cancelQueries({ queryKey: key })
      const to = advance(booking, now)?.to
      if (to)
        client.setQueryData<Booking[]>(key, (items) =>
          items?.map((item) =>
            item.id === booking.id ? { ...item, status: to } : item,
          ),
        )
    },
    onSuccess: (saved) => {
      client.setQueryData<Booking[]>(key, (items) =>
        items?.map((item) => (item.id === saved.id ? saved : item)),
      )
      client.setQueryData(scheduleKeys.booking(scope, saved.id), saved)
      toast.success(
        t('movedToast', {
          plate: saved.plate,
          status: t(`status_${saved.status}`),
        }),
      )
    },
    onError: (_error, booking) => {
      // Put back only this car; other moves in flight keep theirs.
      client.setQueryData<Booking[]>(key, (items) =>
        items?.map((item) => (item.id === booking.id ? booking : item)),
      )
      toast.error(t('moveFailed'))
    },
    onSettled: (_saved, _error, booking) => {
      track(booking.id, false)
      // Refresh once the last move lands, so no optimistic card jumps back.
      if (client.isMutating() <= 1)
        void client.invalidateQueries({ queryKey: scheduleKeys.all(scope) })
    },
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
  const items = query.data?.filter((item) => item.status !== 'cancelled') ?? []
  const of = (status: LaneStatus) =>
    items
      .filter((item) => item.status === status)
      .sort((a, b) => a.start - b.start)
  const late = items.filter((item) =>
    isLate(item, now, setup.data.graceMinutes),
  )
  const active = search.lane ?? 'booked'
  // Moves wait while the list refreshes, so a tap never sends a stale version.
  const canMove = operate.status === 'allowed'
  const fresh = !query.isFetching || pending.size > 0
  const select = (lane: LaneStatus) =>
    void navigate({ search: { lane }, replace: true, resetScroll: false })
  return (
    <>
      <PageHeader
        title={t('navigationBoard')}
        description={t('boardSubtitle', { day: dayText(now.day) })}
        actions={
          <Button variant="outline" asChild>
            <Link
              to="/ref/schedule/day/$day"
              params={{ day: now.day }}
              search={{}}
            >
              <CalendarDays data-icon="inline-start" />
              {t('todaySchedule')}
            </Link>
          </Button>
        }
      />
      {query.isError ? (
        <Failure
          error={query.error}
          retry={() => void query.refetch()}
          layout="page"
        />
      ) : (
        <>
          <div data-guide="ref-schedule.stats" className="mb-5">
            {query.isPending ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : (
              <StatStrip
                label={t('atAGlance')}
                stats={[
                  {
                    label: t('statToArrive'),
                    value: of('booked').length,
                    hint: t('statToArriveHint', { n: items.length }),
                    icon: CalendarDays,
                  },
                  {
                    label: t('statLate'),
                    value: late.length,
                    hint: t('statLateHint', { n: setup.data.graceMinutes }),
                    icon: AlarmClock,
                    tone: late.length ? 'danger' : 'default',
                  },
                  {
                    label: t('statInBays'),
                    value: of('arrived').length + of('in_service').length,
                    hint: t('statInBaysHint', { n: of('in_service').length }),
                    icon: Wrench,
                  },
                  {
                    label: t('statReady'),
                    value: of('ready').length,
                    hint: t('statReadyHint', { n: of('collected').length }),
                    icon: KeyRound,
                    tone: of('ready').length ? 'success' : 'default',
                  },
                ]}
              />
            )}
          </div>
          <ScrollFade
            role="tablist"
            aria-label={t('lanes')}
            className="-mx-(--page-space) mb-3 flex gap-1.5 overflow-x-auto px-(--page-space) pb-1 md:hidden"
          >
            {laneStatuses.map((lane) => (
              <button
                key={lane}
                type="button"
                role="tab"
                id={`lane-tab-${lane}`}
                aria-selected={lane === active}
                aria-controls="lane-panel"
                data-guide="ref-schedule.lane"
                onClick={() => select(lane)}
                className={cn(
                  'inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  lane === active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card',
                )}
              >
                {t(`status_${lane}`)}
                <span
                  className={cn(
                    'rounded-full px-1.5 text-xs tabular-nums',
                    lane === active
                      ? 'bg-primary-foreground text-primary'
                      : 'bg-muted',
                  )}
                >
                  {query.isPending ? '…' : of(lane).length}
                </span>
              </button>
            ))}
          </ScrollFade>
          <div className="grid items-start gap-3 md:grid-cols-5">
            {laneStatuses.map((lane) => (
              <Lane
                key={lane}
                lane={lane}
                hidden={lane !== active}
                items={query.isPending ? undefined : of(lane)}
                setup={setup.data}
                now={now}
                canMove={canMove}
                pending={pending}
                refreshing={!fresh}
                onMove={(booking) => move.mutate(booking)}
                onFocusLane={() => select(lane)}
                focused={search.lane === lane}
              />
            ))}
          </div>
        </>
      )}
    </>
  )
}

function Lane({
  lane,
  hidden,
  items,
  setup,
  now,
  canMove,
  pending,
  refreshing,
  onMove,
  onFocusLane,
  focused,
}: {
  lane: LaneStatus
  /** Hidden on phones only, where one lane shows at a time. */
  hidden: boolean
  items: Booking[] | undefined
  setup: Setup
  now: Now
  canMove: boolean
  pending: ReadonlySet<string>
  /** The list is reloading; moves wait for current versions. */
  refreshing: boolean
  onMove: (booking: Booking) => void
  onFocusLane: () => void
  focused: boolean
}) {
  const { t } = useTranslation(ns)
  const Icon = lanes[lane].icon
  return (
    <section
      aria-labelledby={`lane-${lane}`}
      id={hidden ? undefined : 'lane-panel'}
      className={cn(
        'min-w-0 md:flex md:rounded-xl md:border md:bg-muted/40 md:max-h-[calc(100dvh-17rem)] md:min-h-64 md:flex-col',
        hidden && 'max-md:hidden',
        focused && 'md:ring-2 md:ring-primary/30',
      )}
    >
      <h2 id={`lane-${lane}`} className="max-md:sr-only">
        <button
          type="button"
          data-guide="ref-schedule.lane"
          onClick={onFocusLane}
          className="flex w-full items-center gap-2 rounded-t-xl px-3 py-2.5 text-start text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <i
            aria-hidden="true"
            className={cn('size-2 rounded-full', lanes[lane].accent)}
          />
          <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className="flex-1 truncate">{t(`status_${lane}`)}</span>
          <span className="rounded-full bg-background px-2 text-xs tabular-nums ring-1 ring-border">
            {items?.length ?? '…'}
          </span>
        </button>
      </h2>
      <ol className="grid gap-2 p-0 md:min-h-0 md:flex-1 md:overflow-y-auto md:p-2 md:pt-0">
        {!items ? (
          Array.from({ length: 3 }, (_, index) => (
            <li key={index}>
              <Skeleton className="h-28 rounded-lg" />
            </li>
          ))
        ) : items.length === 0 ? (
          <li className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground max-md:bg-card">
            {t(`emptyLane_${lane}`)}
          </li>
        ) : (
          items.map((booking) => (
            <li key={booking.id}>
              <CarCard
                booking={booking}
                setup={setup}
                now={now}
                canMove={canMove}
                busy={refreshing || pending.has(booking.id)}
                onMove={() => onMove(booking)}
              />
            </li>
          ))
        )}
      </ol>
    </section>
  )
}

function CarCard({
  booking,
  setup,
  now,
  canMove,
  busy,
  onMove,
}: {
  booking: Booking
  setup: Setup
  now: Now
  canMove: boolean
  busy: boolean
  onMove: () => void
}) {
  const { t } = useTranslation(ns)
  const time = useTime()
  const label = useLabel()
  const late = isLate(booking, now, setup.graceMinutes)
  const next = advance(booking, now)
  const move = lanes[booking.status as LaneStatus]?.move
  const MoveIcon = move?.icon
  return (
    <article
      className={cn(
        'grid gap-2 rounded-lg border bg-card p-3 shadow-xs',
        late && 'border-destructive/50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to="/ref/schedule/bookings/$bookingId"
          params={{ bookingId: booking.id }}
          className="grid min-w-0 gap-0.5 rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span
            dir="ltr"
            className="truncate text-start font-mono text-sm font-semibold"
          >
            {booking.plate}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            <bdi>{booking.customer}</bdi>
          </span>
        </Link>
        <span className="shrink-0 text-sm font-semibold tabular-nums">
          {time(booking.start)}
        </span>
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {label(serviceOf(setup, booking.serviceId)?.name)} ·{' '}
        {label(bayName(setup, booking.bayId))}
      </p>
      {late && (
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlarmClock aria-hidden="true" className="size-3.5" />
          {t('lateBy', { n: now.minutes - booking.start })}
        </p>
      )}
      {canMove && next && move && MoveIcon && (
        // Literal guide ids, one per move, so the presenter cycle can find each.
        <>
          {booking.status === 'booked' && (
            <MoveButton
              data-guide="ref-schedule.arrive"
              icon={MoveIcon}
              disabled={busy}
              onClick={onMove}
            >
              {t('move_booked')}
            </MoveButton>
          )}
          {booking.status === 'arrived' && (
            <MoveButton
              data-guide="ref-schedule.start"
              icon={MoveIcon}
              disabled={busy}
              onClick={onMove}
            >
              {t('move_arrived')}
            </MoveButton>
          )}
          {booking.status === 'in_service' && (
            <MoveButton
              data-guide="ref-schedule.finish"
              icon={MoveIcon}
              disabled={busy}
              onClick={onMove}
            >
              {t('move_in_service')}
            </MoveButton>
          )}
          {booking.status === 'ready' && (
            <MoveButton
              data-guide="ref-schedule.collect"
              icon={MoveIcon}
              primary
              disabled={busy}
              onClick={onMove}
            >
              {t('move_ready')}
            </MoveButton>
          )}
        </>
      )}
    </article>
  )
}

function MoveButton({
  icon: Icon,
  primary = false,
  children,
  ...props
}: {
  icon: LucideIcon
  primary?: boolean
  children: ReactNode
} & ComponentProps<typeof Button>) {
  return (
    <Button
      size="sm"
      variant={primary ? 'default' : 'outline'}
      className="w-full max-md:h-11"
      {...props}
    >
      <Icon data-icon="inline-start" />
      {children}
    </Button>
  )
}
