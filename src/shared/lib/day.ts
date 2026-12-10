// Calendar days as ISO strings (YYYY-MM-DD): due dates, shifts, daily totals. A day
// is not an instant, so day math runs on the date alone, never on local midnight,
// and daylight saving changes cannot move it.

const DAY = 86_400_000
const formatters = new Map<string, Intl.DateTimeFormat>()

/**
 * The calendar day of an instant in a time zone (the workspace's, from
 * `session.workspace.timeZone`); the runtime's zone when none is given.
 */
export function calendarDay(
  instant: Date | number | string = Date.now(),
  timeZone?: string,
) {
  const key = timeZone ?? ''
  let format = formatters.get(key)
  if (!format) {
    // en-CA formats as YYYY-MM-DD; one formatter per zone, they are slow to build.
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    formatters.set(key, format)
  }
  return format.format(new Date(instant))
}

const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** The day `days` after (or before, when negative) `day`. */
export const addDays = (day: string, days: number) =>
  new Date(toTime(day) + days * DAY).toISOString().slice(0, 10)

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export const daysBetween = (from: string, to: string) =>
  Math.round((toTime(to) - toTime(from)) / DAY)
