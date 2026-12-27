// The lists on the page, as data: build.mjs turns them into HTML and
// build.test.mjs compares them with the repository. Text here is HTML.

/**
 * What `npm run check` asks, in the order it asks. `wrote` is the mistake and
 * `said` the check's own output for it, from a run on a copy of the repository.
 */
export const asks = [
  {
    check: 'lint',
    question: 'Does the layout mirror in Arabic?',
    wrote: '&lt;p className="<b>ml-4 text-left</b>"&gt;',
    said: 'error Use logical Tailwind utilities (ms, me, ps, pe, start, end, border-s, rounded-e, text-start) so the layout mirrors in right-to-left languages',
  },
  {
    check: 'format:check',
    question: 'Is it formatted like the rest?',
    said: 'Code style issues found in the above file. Run Prettier with --write to fix.',
  },
  {
    check: 'check:architecture',
    question: 'Did it come in through the door?',
    note: 'The one you just followed. It also stops shared code from importing a module.',
  },
  {
    check: 'check:catalog',
    question: 'Will the next agent find the new component?',
    said: 'Error: src/modules/design-system/components.json is stale. Run npm run catalog.',
  },
  {
    check: 'check:api',
    question: 'Do the types follow the API contract?',
    wrote: '<b>amountCents</b>: { type: integer, minimum: 1 }',
    said: 'src/shared/api/openapi.gen.ts is stale. Run npm run api:types.',
  },
  {
    check: 'check:plan',
    question: 'Is the plan still short enough to read?',
    said: 'ai/plan.md is 23.1 KB; keep it under 16 KB. Rewrite it as current state and next steps; drop history (git log keeps it).',
  },
  {
    check: 'check:messages',
    question: 'Does every text exist in both languages?',
    wrote: "forecastHint: '<b>Based on the last 90 days</b>',",
    said: 'src/modules/reports/page.tsx:164 "reports:forecastHint" has no Arabic text',
  },
  {
    check: 'check:docs',
    question: 'Do the guides point at files that exist?',
    said: 'src/modules/requests/AGENTS.md names src/modules/requests/logic.ts, which does not exist: fix the path or remove the line',
  },
  {
    check: 'check:query-keys',
    question: 'Will this list refresh after a save?',
    wrote: "queryKey: [<b>'spend'</b>, scope, 'requests', query],",
    said: 'src/modules/reports/queries.ts:11 query key starts with "spend"; it must start with "reports" so the module\'s invalidation reaches it',
  },
  {
    check: 'check:presenter',
    question: 'Can someone present the new screen?',
    said: 'src/modules/orders/presenter.ts: /orders still says TODO',
  },
  {
    check: 'typecheck',
    question: 'Does the backend really send that field?',
    wrote: '<b>amount</b>: z.number().positive(),',
    said: "src/modules/requests/contract.check.ts(6,10): error TS2344: Type 'false' does not satisfy the constraint 'true'.",
  },
  {
    check: 'check:tooling',
    question: 'Do the checks themselves still work?',
    note: 'They have tests of their own, with mistakes they must catch.',
  },
  {
    check: 'test',
    question: 'Do the rules and permissions still hold?',
    wrote: "approve: '<b>requests.sign-off</b>',",
    said: 'src/app/demo/transport.ts names "requests.approve", which no module\'s permissions.ts defines',
  },
  {
    check: 'build:demo',
    question: 'Does it build?',
    note: 'The demo you can open from this page comes from this step.',
  },
  {
    check: 'check:bundle',
    question: 'Does the first screen still load fast?',
    wrote: "import * as charts from <b>'recharts'</b> // in src/main.tsx",
    said: 'Entry JavaScript exceeds the 207 KiB gzip budget; inspect eager dependencies.',
  },
  {
    check: 'check:production',
    question: 'Did sample data slip into the real app?',
    note: 'It builds the app without the demo, then searches it for sample data and presenter notes.',
  },
]

/** The Requests picture cut into the parts it is made of, in its own pixels. */
export const parts = [
  { name: 'Sidebar', box: [0, 0, 256, 900], from: [-26, 10, -5] },
  { name: 'Breadcrumb', box: [256, 0, 1184, 56], from: [10, -6, 2] },
  { name: 'PageHeader', box: [256, 56, 1184, 108], from: [26, 4, -3] },
  { name: 'Tabs', box: [256, 164, 1184, 50], from: [-14, 12, 4] },
  { name: 'SavedViews', box: [256, 214, 560, 60], from: [-30, 22, -7] },
  {
    name: 'DataTableViewOptions',
    box: [816, 214, 624, 60],
    from: [22, 10, 6],
  },
  { name: 'DataTable', box: [256, 274, 1184, 282], from: [22, 18, -3] },
  { name: '', box: [256, 556, 1184, 282], from: [-10, 30, 3] },
  {
    name: 'DataTablePagination',
    box: [256, 838, 1184, 62],
    from: [16, 30, -4],
  },
]

export const flows = [
  {
    name: 'Purchasing',
    link: 'demo/ref/procurement',
    picture: 'purchasing',
    alt: 'A purchase request at the quotes step: progress from draft to received, items, three supplier quotes and the approval chain.',
    stops: ['Request', 'Approve', 'Compare quotes', 'Order', 'Receive'],
    text: 'Requests above a limit also need finance. The supplier can deliver in parts, and the order prints.',
  },
  {
    name: 'Customer files',
    link: 'demo/ref/case-files',
    picture: 'customer-files',
    alt: 'A customer file with contact details, equipment, the latest visit and the history of visits.',
    stops: ['Find', 'Open the file', 'Record a visit', 'Follow up'],
    text: 'A wizard records the visit. Then the file updates its status, its history and the next date to call.',
  },
  {
    name: 'Counter',
    link: 'demo/ref/counter',
    picture: 'counter',
    alt: 'A point of sale screen with item search, categories, item tiles and the current sale.',
    stops: ['Scan', 'Pay', 'Print the receipt', 'Take a return'],
    text: 'The backend prices the sale again, checks the stock and limits the discount before it accepts the money.',
  },
]

/** Headings for the page of screens, where the catalog's own name says too little. */
export const groupTitles = { distinctive: 'Planning and decisions' }

/** The files `npm run module:create` writes, with what each is for. */
export const files = [
  ['AGENTS.md', 'What an agent reads first'],
  ['contract.md', 'What the module promises, and its endpoints'],
  ['public.ts', 'The only door for other modules'],
  ['schema.ts', 'The shape of the data'],
  ['queries.ts', 'Every call to the backend, with its cache keys'],
  ['rules.ts', 'Business decisions, without React'],
  ['permissions.ts', 'Who may do what'],
  ['messages.ts', 'Every text, in both languages'],
  ['pages/', 'The screens'],
  ['presenter.ts', 'How to explain it to a client'],
  ['public.test.ts', 'Its first test'],
]
