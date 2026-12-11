# Schedule reference contract

Reference outcome: see how full the month is, book a free slot, reschedule it,
then move today's cars across the arrival board until the keys are handed over.

Routes: `/ref/schedule` (month heat map; search `month`, `day`),
`/ref/schedule/day/$day` (bays as columns on desktop, one bay's agenda on phones;
search `bay`), `/ref/schedule/board` (today by lane; search `lane` picks the phone
lane), `/ref/schedule/bookings/$bookingId` (progress, details, history, reschedule,
cancel). Loaders only prefetch through a lazy `import('./queries')`.

`public.ts` exposes `scheduleModule` (two `reference` navigation entries,
permissions, `refreshOn: ['ref-schedule']`) and `scheduleRoutes`. Permissions:
`ref-schedule.read`, `.book` (create, reschedule, cancel), `.operate` (board moves).
Strings live in the `ref-schedule` namespace (`i18n.ts` eager, `messages.ts` lazy).

Demo endpoints (`app/demo/reference/schedule.ts`): `GET /ref/schedule/setup`,
`GET /ref/schedule/month?month=YYYY-MM`, `GET /ref/schedule/bookings?day=`,
`GET /ref/schedule/bookings/:id`, `POST /ref/schedule/bookings`,
`POST /ref/schedule/bookings/:id/{reschedule,cancel,advance}` with `version`.
The backend repeats every rule: 422 past/closed/bay, 409 conflict, stale or
locked, 403 without the permission. No OpenAPI entries: `requests` already
demonstrates generated-contract conformance; this module validates with Zod.

Users see `BK-` references, names, plates and bay names, never ids. Catalog labels
(bays, services) arrive in both languages from the backend.

## Lessons

- Fullness is bay minutes over open minutes, not booking counts: one detailing job
  outweighs six washes, and the heat map has to say so.
- The day grid offers only bookable cells; the sheet re-runs the same rule as the
  person edits, so the backend's 409 is a race, not a validation step.
- A free slot opens a sheet with day, time and bay filled and the first service
  that fits, so a phone booking is two fields and one tap.
- Reschedule suggests the earliest fitting slots before showing manual pickers:
  the caller is on the line, and scanning a grid is the slow path.
- The board moves optimistically and rolls back with a message: floor staff tap
  fast and must never wonder whether the tap took.
- Phones show one bay and one lane at a time with counts in the chips, because a
  five-column board at 375 px is unreadable.
- Status always pairs a word with its color, and late cars get their own word,
  so the board reads in grayscale and to screen readers.
