# Schedule reference module

Read `contract.md` before source. This is a deep reference (bookings and arrivals
for a car care center), registered only behind `VITE_REFERENCE_SCREENS` through
`app/reference.ts`. Other code reaches it only through `public.ts`, the presenter
registry and the demo backend (which reads `schema.ts` alone).

Scheduling decisions live in `rules.ts` (portable, tested): opening hours, slot
generation, per-bay conflicts, free gaps, reschedule suggestions, lane moves and
lateness. Pages and sheets render them; never re-derive them in JSX. Times are
minutes from midnight on a calendar day, so no time zone math touches a booking.
`hooks.ts` holds the web-only hooks (labels, clock, setup); `presentation.tsx` the
status badge.

Keep `data-guide` ids literal (the presenter coverage reads them) and Arabic lane
names distinct (none may contain another). Focused tests:
`npx vitest run src/modules/ref-schedule src/app/demo/reference`.
