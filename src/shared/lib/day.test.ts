import { expect, test } from 'vitest'
import { z } from 'zod'
import { addDays, calendarDay, daysBetween } from './day'
import { searchText } from './search'

test('calendar days follow the given time zone', () => {
  const instant = Date.UTC(2026, 2, 31, 22, 30)
  expect(calendarDay(instant, 'UTC')).toBe('2026-03-31')
  expect(calendarDay(instant, 'Africa/Cairo')).toBe('2026-04-01')
  expect(calendarDay(new Date(instant), 'America/New_York')).toBe('2026-03-31')
})

test('day math crosses months, leap days and daylight saving unchanged', () => {
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
  expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31)
  expect(daysBetween('2026-04-01', '2026-03-01')).toBe(-31)
})

test('search text keeps numbers the router parsed from the URL', () => {
  const schema = z.object({ q: searchText })
  expect(schema.parse({ q: 1042 }).q).toBe('1042')
  expect(schema.parse({ q: '  REQ-1042 ' }).q).toBe('REQ-1042')
  expect(schema.parse({}).q).toBe('')
  expect(schema.parse({ q: { bad: true } }).q).toBe('')
  expect(schema.parse({ q: 'x'.repeat(200) }).q).toBe('')
})
