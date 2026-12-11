import { useState } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  CalendarClock,
  CalendarX2,
  CarFront,
  CircleCheckBig,
  KeyRound,
  Plus,
  Sparkles,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { AccessBoundary } from '@/shared/auth/access'
import { useCapability } from '@/shared/capabilities/hooks'
import { money } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { ConfirmAction } from '@/shared/ui/confirm-action'
import { DescriptionList } from '@/shared/ui/description-list'
import { DetailSkeleton, PageHeader, Section } from '@/shared/ui/page'
import { Failure } from '@/shared/ui/route-feedback'
import { Stepper, type StepState } from '@/shared/ui/stepper'
import { Timeline } from '@/shared/ui/timeline'
import { permissions } from '../permissions'
import { bookingOptions, runBookingCommand, scheduleKeys } from '../queries'
import { RescheduleSheet } from '../reschedule-sheet'
import { canChange, isLate } from '../rules'
import {
  laneStatuses,
  type Booking,
  type HistoryEntry,
  type Setup,
} from '../schema'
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

const route = getRouteApi('/ref/schedule/bookings/$bookingId')

export default function BookingPage() {
  return (
    <AccessBoundary action={permissions.read}>
      <BookingDetail />
    </AccessBoundary>
  )
}

function BookingDetail() {
  const { bookingId } = route.useParams()
  const { api, session } = useServices()
  const setup = useSetup()
  const query = useQuery(bookingOptions(api, session.workspace.id, bookingId))
  if (setup.isPending || query.isPending) return <DetailSkeleton />
  if (setup.isError || query.isError)
    return (
      <Failure
        error={setup.error ?? query.error}
        retry={() => {
          void setup.refetch()
          void query.refetch()
        }}
        layout="page"
      />
    )
  return <Detail booking={query.data} setup={setup.data} />
}

const historyIcons: Record<HistoryEntry['kind'], LucideIcon> = {
  created: Plus,
  rescheduled: CalendarClock,
  arrived: CarFront,
  in_service: Wrench,
  ready: Sparkles,
  collected: KeyRound,
  cancelled: CalendarX2,
}

function Detail({ booking, setup }: { booking: Booking; setup: Setup }) {
  const { t, i18n } = useTranslation(ns)
  const { api, session } = useServices()
  const client = useQueryClient()
  const scope = session.workspace.id
  const now = useNow()
  const time = useTime()
  const label = useLabel()
  const dayText = useDayText()
  const canBook = useCapability({ action: permissions.book })
  const [moving, setMoving] = useState(false)
  const service = serviceOf(setup, booking.serviceId)
  const late = isLate(booking, now, setup.graceMinutes)
  const changeable = canChange(booking, now) && canBook.status === 'allowed'
  const cancel = useMutation({
    mutationFn: () =>
      runBookingCommand(api, booking.id, 'cancel', booking.version),
    onSuccess: async (saved) => {
      client.setQueryData(scheduleKeys.booking(scope, saved.id), saved)
      toast.success(t('cancelledToast', { reference: saved.reference }))
      await client.invalidateQueries({ queryKey: scheduleKeys.all(scope) })
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError && error.status === 409
          ? t('changedMeanwhile')
          : t('saveFailed'),
      ),
  })
  const reached = laneStatuses.indexOf(
    booking.status === 'cancelled' ? 'booked' : booking.status,
  )
  const when = (kind: HistoryEntry['kind']) =>
    booking.history.find((entry) => entry.kind === kind)
  const steps = laneStatuses.map((status, index) => {
    const entry = when(status === 'booked' ? 'created' : status)
    const state: StepState =
      booking.status === 'cancelled'
        ? index === 0
          ? 'blocked'
          : 'skipped'
        : index < reached || booking.status === 'collected'
          ? 'done'
          : index === reached
            ? 'current'
            : 'upcoming'
    return {
      label: t(`status_${status}`),
      state,
      // The booked step's entry is when the booking was made, not the visit.
      meta:
        entry && status !== 'booked'
          ? new Intl.DateTimeFormat(i18n.language, {
              hour: 'numeric',
              minute: '2-digit',
            }).format(new Date(entry.at))
          : undefined,
    }
  })
  const historyTitle = (entry: HistoryEntry) =>
    entry.kind === 'rescheduled' && entry.from
      ? t('history_rescheduled_from', {
          when: `${dayText(entry.from.day, 'short')} ${time(entry.from.start)}`,
          bay: label(bayName(setup, entry.from.bayId)),
        })
      : t(`history_${entry.kind}`)
  return (
    <>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <bdi>{booking.customer}</bdi>
            <BookingStatusBadge status={booking.status} late={late} />
          </span>
        }
        screenTitle={booking.customer}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* The phone stack header shows only the name; keep the status visible. */}
            <BookingStatusBadge
              status={booking.status}
              late={late}
              className="md:hidden"
            />
            {t('bookingSubtitle', {
              reference: booking.reference,
              service: label(service?.name),
            })}
          </span>
        }
        actions={
          changeable ? (
            <>
              <ConfirmAction
                title={t('cancelTitle', { reference: booking.reference })}
                description={t('cancelDescription')}
                confirmLabel={t('cancelBooking')}
                cancelLabel={t('keepBooking')}
                tone="destructive"
                details={[
                  [
                    t('when'),
                    `${dayText(booking.day, 'short')} ${time(booking.start)}`,
                  ],
                  [t('customer'), booking.customer],
                ]}
                onConfirm={() => cancel.mutate()}
              >
                <Button variant="outline" disabled={cancel.isPending}>
                  <CalendarX2 data-icon="inline-start" />
                  {t('cancelBooking')}
                </Button>
              </ConfirmAction>
              <Button
                data-guide="ref-schedule.reschedule"
                onClick={() => setMoving(true)}
              >
                <CalendarClock data-icon="inline-start" />
                {t('reschedule')}
              </Button>
            </>
          ) : undefined
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 gap-6">
          <Section title={t('progress')}>
            <Stepper steps={steps} label={t('progress')} />
            {booking.status === 'cancelled' && (
              <p className="mt-4 text-sm text-muted-foreground">
                {t('cancelledNote')}
              </p>
            )}
          </Section>
          <Section
            title={t('details')}
            action={
              <Button variant="ghost" size="sm" asChild>
                <Link
                  to="/ref/schedule/day/$day"
                  params={{ day: booking.day }}
                  search={{ bay: booking.bayId }}
                >
                  {t('openDay')}
                </Link>
              </Button>
            }
          >
            <DescriptionList
              items={[
                { label: t('reference'), value: booking.reference },
                {
                  label: t('when'),
                  value: `${dayText(booking.day)} · ${time(booking.start)} - ${time(booking.start + booking.minutes)}`,
                },
                { label: t('service'), value: label(service?.name) },
                {
                  label: t('bay'),
                  value: label(bayName(setup, booking.bayId)),
                },
                {
                  label: t('plate'),
                  value: (
                    <span dir="ltr" className="font-mono">
                      {booking.plate}
                    </span>
                  ),
                },
                {
                  label: t('phone'),
                  value: booking.phone ? (
                    <a
                      href={`tel:${booking.phone.replace(/\s/g, '')}`}
                      dir="ltr"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {booking.phone}
                    </a>
                  ) : undefined,
                },
                { label: t('price'), value: money(booking.priceMinor) },
                {
                  label: t('duration'),
                  value: t('minutes', { n: booking.minutes }),
                },
                ...(booking.note
                  ? [
                      {
                        label: t('note'),
                        value: <span dir="auto">{booking.note}</span>,
                        wide: true,
                      },
                    ]
                  : []),
              ]}
            />
          </Section>
        </div>
        <Section title={t('history')} data-guide="ref-schedule.history">
          <Timeline
            label={t('history')}
            events={booking.history.map((entry) => ({
              id: entry.id,
              title: historyTitle(entry),
              actor: entry.actor,
              at: entry.at,
              icon: historyIcons[entry.kind],
              tone:
                entry.kind === 'cancelled'
                  ? 'danger'
                  : entry.kind === 'collected' || entry.kind === 'ready'
                    ? 'success'
                    : entry.kind === 'rescheduled'
                      ? 'warning'
                      : 'default',
            }))}
          />
          {booking.status === 'collected' && (
            <p className="mt-4 inline-flex items-center gap-2 text-sm text-success">
              <CircleCheckBig aria-hidden="true" className="size-4" />
              {t('collectedNote')}
            </p>
          )}
        </Section>
      </div>
      {changeable && (
        <RescheduleSheet
          booking={booking}
          setup={setup}
          open={moving}
          onOpenChange={setMoving}
        />
      )}
    </>
  )
}
