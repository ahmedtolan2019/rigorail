import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CircleAlert } from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { useOpenKey } from '@/shared/hooks/use-open-key'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { DatePicker } from '@/shared/ui/date-picker'
import { Field, FieldLabel } from '@/shared/ui/field'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { Skeleton } from '@/shared/ui/skeleton'
import { Spinner } from '@/shared/ui/spinner'
import { dayOptions, rescheduleBooking, scheduleKeys } from './queries'
import { slotBlock, slotsOn, suggestions } from './rules'
import type { Booking, Setup } from './schema'
import { SlotSummary } from './booking-sheet'
import { ns } from './messages'
import { bayName, useDayText, useLabel, useNow, useTime } from './hooks'

/**
 * Move a booking: pick a day, then one of the earliest slots that fit the
 * service (one tap), or set bay and time by hand. Conflicts are checked as the
 * choice changes and again by the backend.
 */
export function RescheduleSheet({
  booking,
  setup,
  open,
  onOpenChange,
}: {
  booking: Booking
  setup: Setup
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation(ns)
  const key = useOpenKey(open)
  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent sectioned className="sm:max-w-lg">
        <ModalHeader>
          <ModalTitle>{t('reschedule')}</ModalTitle>
          <ModalDescription>
            {t('rescheduleHint', { reference: booking.reference })}
          </ModalDescription>
        </ModalHeader>
        <Form
          key={key}
          booking={booking}
          setup={setup}
          onDone={() => onOpenChange(false)}
        />
      </ModalContent>
    </Modal>
  )
}

function Form({
  booking,
  setup,
  onDone,
}: {
  booking: Booking
  setup: Setup
  onDone: () => void
}) {
  const { t } = useTranslation(ns)
  const { api, session } = useServices()
  const client = useQueryClient()
  const scope = session.workspace.id
  const now = useNow()
  const time = useTime()
  const label = useLabel()
  const dayText = useDayText()
  const [day, setDay] = useState(booking.day < now.day ? now.day : booking.day)
  const [slot, setSlot] = useState<{ start: number; bayId: string } | null>(
    null,
  )
  const bookings = useQuery(dayOptions(api, scope, day))
  const service = setup.services.find((item) => item.id === booking.serviceId)
  const context = bookings.data && {
    setup,
    bookings: bookings.data,
    now,
  }
  // The booking's own slot is never a suggestion: moving there changes nothing.
  const options = context
    ? suggestions(booking, day, context, 7)
        .filter(
          (option) =>
            day !== booking.day ||
            option.start !== booking.start ||
            option.bayId !== booking.bayId,
        )
        .slice(0, 6)
    : []
  const choice = slot ?? options[0] ?? null
  const block =
    choice && context
      ? slotBlock(
          { ...booking, ...choice, day },
          { ...context, except: booking.id },
        )
      : undefined
  const unchanged =
    choice &&
    day === booking.day &&
    choice.start === booking.start &&
    choice.bayId === booking.bayId
  const save = useMutation({
    mutationFn: () =>
      rescheduleBooking(api, booking.id, {
        day,
        start: choice!.start,
        bayId: choice!.bayId,
        version: booking.version,
      }),
    onSuccess: async (saved) => {
      client.setQueryData(scheduleKeys.booking(scope, booking.id), saved)
      toast.success(
        t('rescheduledToast', {
          reference: saved.reference,
          when: `${dayText(saved.day, 'short')} ${time(saved.start)}`,
        }),
      )
      await client.invalidateQueries({ queryKey: scheduleKeys.all(scope) })
      onDone()
    },
    onError: () =>
      void client.invalidateQueries({ queryKey: scheduleKeys.day(scope, day) }),
  })
  return (
    <>
      <ModalBody className="grid gap-4">
        <Field>
          <FieldLabel htmlFor="reschedule-day">{t('day')}</FieldLabel>
          <DatePicker
            id="reschedule-day"
            value={day}
            min={now.day}
            onChange={(value) => {
              if (!value) return
              setDay(value)
              setSlot(null)
            }}
          />
        </Field>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">
            {t('earliestSlots')}
          </legend>
          {bookings.isPending ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : options.length === 0 ? (
            <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
              {t('noSlots')}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {options.map((option) => {
                const active =
                  choice?.start === option.start &&
                  choice.bayId === option.bayId
                return (
                  <button
                    key={`${option.bayId}-${option.start}`}
                    type="button"
                    data-guide="ref-schedule.suggestion"
                    aria-pressed={active}
                    onClick={() => setSlot(option)}
                    className={cn(
                      'grid min-h-14 content-center gap-0.5 rounded-lg border px-3 py-2 text-start outline-none transition-colors hover:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      active &&
                        'border-primary bg-primary/5 ring-1 ring-primary',
                    )}
                  >
                    <span className="text-sm font-semibold tabular-nums">
                      {time(option.start)}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {label(bayName(setup, option.bayId))}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="reschedule-bay">{t('bay')}</FieldLabel>
            <Select
              value={choice?.bayId ?? ''}
              onValueChange={(bayId) =>
                setSlot({
                  start: choice?.start ?? slotsOn(day, setup)[0] ?? 0,
                  bayId,
                })
              }
            >
              <SelectTrigger id="reschedule-bay" className="w-full">
                <SelectValue placeholder={t('pickBay')} />
              </SelectTrigger>
              <SelectContent>
                {setup.bays
                  .filter((bay) => service?.bays.includes(bay.id))
                  .map((bay) => (
                    <SelectItem key={bay.id} value={bay.id}>
                      {label(bay.name)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="reschedule-time">{t('time')}</FieldLabel>
            <Select
              value={choice ? String(choice.start) : ''}
              onValueChange={(value) =>
                setSlot({
                  start: Number(value),
                  bayId: choice?.bayId ?? service?.bays[0] ?? '',
                })
              }
            >
              <SelectTrigger id="reschedule-time" className="w-full">
                <SelectValue placeholder={t('pickTime')} />
              </SelectTrigger>
              <SelectContent>
                {slotsOn(day, setup).map((start) => (
                  <SelectItem key={start} value={String(start)}>
                    {time(start)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        {choice && service && (
          <SlotSummary
            text={t('moveSummary', {
              day: dayText(day, 'short'),
              from: time(choice.start),
              to: time(choice.start + service.minutes),
              bay: label(bayName(setup, choice.bayId)),
            })}
            block={
              block
                ? t(`block_${block}`)
                : unchanged
                  ? t('sameSlot')
                  : undefined
            }
            checking={bookings.isPending}
          />
        )}
        {save.isError && (
          <p
            role="alert"
            className="flex items-start gap-2 text-sm text-destructive"
          >
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            {save.error instanceof ApiError && save.error.status === 409
              ? t('slotTaken')
              : t('saveFailed')}
          </p>
        )}
      </ModalBody>
      <ModalFooter>
        <ModalClose asChild>
          <Button variant="outline">{t('common:cancel')}</Button>
        </ModalClose>
        <Button
          data-guide="ref-schedule.confirm-reschedule"
          disabled={
            !choice || Boolean(block) || Boolean(unchanged) || save.isPending
          }
          onClick={() => save.mutate()}
        >
          {save.isPending && <Spinner data-icon="inline-start" />}
          {t('moveBooking')}
        </Button>
      </ModalFooter>
    </>
  )
}
