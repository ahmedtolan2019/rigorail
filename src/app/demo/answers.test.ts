// @vitest-environment node
import { expect, test } from 'vitest'
import type { z } from 'zod'
import {
  ownerSearchSchema,
  requestExportSchema,
  requestListSchema,
  requestPermissions,
  requestSchema,
} from '@/modules/requests/public'
import {
  defaultReportSearch,
  reportPermissions,
  requestReportSchema,
  resolveReportQuery,
} from '@/modules/reports/public'
import { createDemoTransport } from './transport'

// Every GET the screens read from the demo backend, with the schema the screen parses
// it with. The client only logs which field broke, in development; this test names the
// field in its failure, so a demo answer that no longer fits says where. Add a line when
// a screen starts reading a new GET.
const get = async (
  demo: ReturnType<typeof createDemoTransport>,
  path: string,
): Promise<unknown> => {
  const response = await demo.transport(
    new Request(new URL(path, 'https://demo.local')),
  )
  expect(response.ok, `${path} answered ${response.status}`).toBe(true)
  return response.json()
}

/** One line per endpoint: how many answers break, and the first field that does. */
const problemsOf = (path: string, schema: z.ZodType, value: unknown) => {
  const result = schema.safeParse(value)
  if (result.success) return []
  const [first, ...rest] = result.error.issues
  const where = first?.path.join('.') || '(answer)'
  return [
    `${path}: ${where}: ${first?.message}${rest.length ? ` (and ${rest.length} more)` : ''}`,
  ]
}

test('every GET answer of the demo fits the schema its screen reads', async () => {
  const demo = createDemoTransport([
    ...requestPermissions,
    ...reportPermissions,
  ])
  const problems: string[] = []

  const list = await get(demo, '/requests')
  problems.push(...problemsOf('/requests', requestListSchema, list))
  const first = requestListSchema.safeParse(list)
  const id = first.success ? first.data.items[0]?.id : undefined
  if (id)
    problems.push(
      ...problemsOf(
        `/requests/${id}`,
        requestSchema,
        await get(demo, `/requests/${id}`),
      ),
    )
  problems.push(
    ...problemsOf(
      '/requests/export',
      requestExportSchema,
      await get(demo, '/requests/export'),
    ),
  )
  problems.push(
    ...problemsOf(
      '/requests/owners?name=',
      ownerSearchSchema,
      await get(demo, '/requests/owners?name='),
    ),
  )
  // The same query string the reports screen sends for its default range.
  const query = resolveReportQuery(defaultReportSearch)
  const report = new URLSearchParams({
    from: query.from,
    to: query.to,
    compare: String(query.compare),
  })
  for (const value of query.category) report.append('category', value)
  for (const value of query.owner) report.append('owner', value)
  problems.push(
    ...problemsOf(
      `/reports/requests?${report}`,
      requestReportSchema,
      await get(demo, `/reports/requests?${report}`),
    ),
  )

  expect(
    problems,
    'A demo answer no longer fits the schema its screen reads: fix the demo handler, or the schema and the screen together',
  ).toEqual([])
})
