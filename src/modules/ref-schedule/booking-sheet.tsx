import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CircleAlert, Clock3 } from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { useServices } from '@/shared/api/services'
import { useOpenKey } from '@/shared/hooks/use-open-key'
import { money } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { DatePicker } from '@/shared/ui/date-picker'
import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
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
import { Spinner } from '@/shared/ui/spinner'
import { Textarea } from '@/shared/ui/textarea'
import { createBooking, dayOptions, scheduleKeys } from './queries'
import { slotBlock, slotsOn } from './rules'
import { bookingInput, type Booking, type Setup } from './schema'
import { ns } from './messages'
import { useLabel, useNow, useTime } from './hooks'

export interface SlotChoice {
  day: string
  start: number
  bayId: string
}

/**
 * New booking: opened from a free slot, so day, time and bay are already set.
 * The service list follows the bay, and the slot is re-checked as the person
 * changes anything, so Save only sends what the backend will accept.
 */
export function BookingSheet({
  slot,
  setup,
  onOpenChange,
  onSaved,
}: {
  slot: SlotChoice | null
  setup: Setup
  onOpenChange: (open: boolean) => void
  onSaved: (booking: Booking) => void
}) {
  const { t } = useTranslation(ns)
  const key = useOpenKey(slot !== null)
  return (
    <Modal open={slot !== null} onOpenChange={onOpenChange}>
      <ModalContent sectioned className="sm:max-w-lg">
        <ModalHeader>
          <ModalTitle>{t('newBooking')}</ModalTitle>
          <ModalDescription>{t('newBookingHint')}</ModalDescription>
        </ModalHeader>
        {slot && (
          <BookingForm key={key} slot={slot} setup={setup} onSaved={onSaved} />
        )}
      </ModalContent>
    </Modal>
  )
}

function BookingForm({
  slot,
  setup,
  onSaved,
}: {
  slot: SlotChoice
  setup: Setup
  onSaved: (booking: Booking) => void
}) {
  const { t } = useTranslation(ns)
  const { api, session } = useServices()
  const client = useQueryClient()
  const label = useLabel()
  const time = useTime()
  const now = useNow()
  const scope = session.workspace.id
  const servicesFor = (bayId: string) =>
    setup.services.filter((service) => service.bays.includes(bayId))
  // Start with the first service of the bay that fits the free time.
  const [values, setValues] = useState(() => {
    const known = client.getQueryData(dayOptions(api, scope, slot.day).queryKey)
    const options = servicesFor(slot.bayId)
    const fits = options.find(
      (service) =>
        !slotBlock(
          { ...slot, minutes: service.minutes, serviceId: service.id },
          { setup, bookings: known ?? [], now },
        ),
    )
    return {
      ...slot,
      serviceId: (fits ?? options[0])?.id ?? '',
      customer: '',
      phone: '',
      plate: '',
      note: '',
    }
  })
  const [submitted, setSubmitted] = useState(false)
  const day = useQuery(dayOptions(api, scope, values.day))
  const service = setup.services.find((item) => item.id === values.serviceId)
  const block =
    service &&
    day.data &&
    slotBlock(
      { ...values, minutes: service.minutes },
      { setup, bookings: day.data, now },
    )
  const parsed = bookingInput.safeParse(values)
  const issues = parsed.success
    ? {}
    : Object.fromEntries(
        parsed.error.issues.map((issue) => [String(issue.path[0]), true]),
      )
  const save = useMutation({
    mutationFn: () => createBooking(api, bookingInput.parse(values)),
    onSuccess: async (booking) => {
      toast.success(t('bookedToast', { reference: booking.reference }))
      await client.invalidateQueries({ queryKey: scheduleKeys.all(scope) })
      onSaved(booking)
    },
    onError: (error) => {
      // Someone took the slot meanwhile: show the fresh day so it is visible.
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({
          queryKey: scheduleKeys.day(scope, values.day),
        })
    },
  })
  const set = <K extends keyof typeof values>(
    name: K,
    value: (typeof values)[K],
  ) => setValues((current) => ({ ...current, [name]: value }))
  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (parsed.success && !block && service) save.mutate()
  }
  const times = slotsOn(values.day, setup)
  const show = (name: string) => submitted && issues[name]
  return (
    <form
      noValidate
      onSubmit={submit}
      data-guide="ref-schedule.booking-form"
      className="flex min-h-0 flex-1 flex-col"
    >
      <ModalBody className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="booking-day">{t('day')}</FieldLabel>
            <DatePicker
              id="booking-day"
              value={values.day}
              min={now.day}
              onChange={(value) => value && set('day', value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="booking-time">{t('time')}</FieldLabel>
            <Select
              value={String(values.start)}
              onValueChange={(value) => set('start', Number(value))}
            >
              <SelectTrigger id="booking-time" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {times.map((start) => (
                  <SelectItem key={start} value={String(start)}>
                    {time(start)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="booking-bay">{t('bay')}</FieldLabel>
            <Select
              value={values.bayId}
              onValueChange={(bayId) =>
                setValues((current) => ({
                  ...current,
                  bayId,
                  // Keep the service when the new bay offers it.
                  serviceId: servicesFor(bayId).some(
                    (item) => item.id === current.serviceId,
                  )
                    ? current.serviceId
                    : (servicesFor(bayId)[0]?.id ?? ''),
                }))
              }
            >
              <SelectTrigger id="booking-bay" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {setup.bays.map((bay) => (
                  <SelectItem key={bay.id} value={bay.id}>
                    {label(bay.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="booking-service">{t('service')}</FieldLabel>
            <Select
              value={values.serviceId}
              onValueChange={(value) => set('serviceId', value)}
            >
              <SelectTrigger
                id="booking-service"
                data-guide="ref-schedule.service"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {servicesFor(values.bayId).map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {label(item.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <SlotSummary
          text={
            service
              ? t('slotSummary', {
                  from: time(values.start),
                  to: time(values.start + service.minutes),
                  price: money(service.priceMinor),
                })
              : ''
          }
          block={block ? t(`block_${block}`) : undefined}
          checking={day.isPending}
        />
        <Field data-invalid={Boolean(show('customer'))}>
          <FieldLabel htmlFor="booking-customer">{t('customer')}</FieldLabel>
          <Input
            id="booking-customer"
            data-guide="ref-schedule.customer"
            dir="auto"
            autoComplete="off"
            value={values.customer}
            aria-invalid={Boolean(show('customer'))}
            aria-describedby={show('customer') ? 'customer-error' : undefined}
            onChange={(event) => set('customer', event.target.value)}
          />
          {show('customer') && (
            <FieldError id="customer-error">{t('customerRequired')}</FieldError>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(show('plate'))}>
            <FieldLabel htmlFor="booking-plate">{t('plate')}</FieldLabel>
            <Input
              id="booking-plate"
              data-guide="ref-schedule.plate"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="characters"
              className="font-mono uppercase"
              value={values.plate}
              aria-invalid={Boolean(show('plate'))}
              aria-describedby={show('plate') ? 'plate-error' : undefined}
              onChange={(event) => set('plate', event.target.value)}
            />
            {show('plate') && (
              <FieldError id="plate-error">{t('plateRequired')}</FieldError>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="booking-phone">{t('phone')}</FieldLabel>
            <Input
              id="booking-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="off"
              value={values.phone}
              onChange={(event) => set('phone', event.target.value)}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="booking-note">{t('note')}</FieldLabel>
          <Textarea
            id="booking-note"
            dir="auto"
            rows={2}
            value={values.note}
            placeholder={t('notePlaceholder')}
            onChange={(event) => set('note', event.target.value)}
          />
        </Field>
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
          <Button type="button" variant="outline">
            {t('common:cancel')}
          </Button>
        </ModalClose>
        <Button
          type="submit"
          data-guide="ref-schedule.save-booking"
          disabled={save.isPending || Boolean(block)}
        >
          {save.isPending && <Spinner data-icon="inline-start" />}
          {t('book')}
        </Button>
      </ModalFooter>
    </form>
  )
}

/** The slot in words, or why it cannot be booked. */
export function SlotSummary({
  text,
  block,
  checking,
}: {
  text: string
  block?: string
  checking: boolean
}) {
  return (
    <p
      role="status"
      className={
        block
          ? 'flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive'
          : 'flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2.5 text-sm'
      }
    >
      {block ? (
        <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      ) : (
        <Clock3
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        />
      )}
      <span>{block ?? (checking ? '…' : text)}</span>
    </p>
  )
}
