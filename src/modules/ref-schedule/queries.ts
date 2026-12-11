import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '@/shared/api/client'
import {
  bookingListSchema,
  bookingSchema,
  monthSchema,
  setupSchema,
  type BookingInput,
  type RescheduleInput,
} from './schema'

const base = '/ref/schedule'
export const scheduleKeys = {
  all: (scope: string) => ['ref-schedule', scope] as const,
  setup: (scope: string) => ['ref-schedule', scope, 'setup'] as const,
  month: (scope: string, month: string) =>
    ['ref-schedule', scope, 'month', month] as const,
  day: (scope: string, day: string) =>
    ['ref-schedule', scope, 'day', day] as const,
  booking: (scope: string, id: string) =>
    ['ref-schedule', scope, 'booking', id] as const,
}

/** Bays, services and opening hours; they change rarely. */
export const setupOptions = (api: ApiClient, scope: string) =>
  queryOptions({
    queryKey: scheduleKeys.setup(scope),
    queryFn: ({ signal }) =>
      api.request(`${base}/setup`, setupSchema, { signal }),
    staleTime: 10 * 60_000,
  })
/** Bookings per day of a month (YYYY-MM), for the calendar's heat map. */
export const monthOptions = (api: ApiClient, scope: string, month: string) =>
  queryOptions({
    queryKey: scheduleKeys.month(scope, month),
    queryFn: ({ signal }) =>
      api.request(`${base}/month?month=${month}`, monthSchema, { signal }),
  })
/** Every booking of one day (YYYY-MM-DD), cancelled ones included. */
export const dayOptions = (api: ApiClient, scope: string, day: string) =>
  queryOptions({
    queryKey: scheduleKeys.day(scope, day),
    queryFn: ({ signal }) =>
      api
        .request(`${base}/bookings?day=${day}`, bookingListSchema, {
          signal,
        })
        .then((list) => list.items),
  })
export const bookingOptions = (api: ApiClient, scope: string, id: string) =>
  queryOptions({
    queryKey: scheduleKeys.booking(scope, id),
    queryFn: ({ signal }) =>
      api.request(`${base}/bookings/${encodeURIComponent(id)}`, bookingSchema, {
        signal,
      }),
  })

export const createBooking = (api: ApiClient, input: BookingInput) =>
  api.request(`${base}/bookings`, bookingSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  })
export const rescheduleBooking = (
  api: ApiClient,
  id: string,
  input: RescheduleInput,
) =>
  api.request(
    `${base}/bookings/${encodeURIComponent(id)}/reschedule`,
    bookingSchema,
    { method: 'POST', body: JSON.stringify(input) },
  )
/** `advance` moves a car to the next lane; `cancel` frees its slot. */
export const runBookingCommand = (
  api: ApiClient,
  id: string,
  command: 'advance' | 'cancel',
  version: number,
) =>
  api.request(
    `${base}/bookings/${encodeURIComponent(id)}/${command}`,
    bookingSchema,
    { method: 'POST', body: JSON.stringify({ version }) },
  )
