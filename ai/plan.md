# Work plan and handoff

This file is the current state and next steps, not a log: rewrite entries instead
of appending, and keep it under 16 KB (`npm run check:fast` fails above). Updated
2026-12-11. Backend stays external. The template is ready to start a real
product: define its first domain, agree the API, then build with the tools below.

## Delivered foundation

- Modules: Requests, Reports, Account, Access, Appearance, Design system,
  Compositions. Each owns routes, navigation, permissions and strings
  (`i18n.ts` eager, `messages.ts` lazy); `src/app/modules.ts` registers them.
  `npm run module:create -- <id>` scaffolds a checked module with a browser test;
  `npm run module:remove -- <id>` deletes one and lists leftover references.
- Shell: sidebar or top navigation, lazy ⌘K palette, `?` shortcut help, toasts,
  route progress, tab titles, Inter + Noto Sans Arabic, splash, no theme flash.
- Shared kits: data table (filters, chips, pinning, grouping, tree, resizing,
  virtualization, cross-page selection, saved views), XLSX/CSV export, uploads
  (`FileUpload`), date-range picker, combobox, confirmations, 24 neutral
  illustrations (`docs/illustrations.md`), print mode.
- Account: lazy signed-out screens (sign-in, two-step code, recovery, SSO), account
  page, sign-out, 401 return-to-page and cross-tab session sync.
- Platform: OpenAPI contract with generated types and compile-time Zod conformance
  (`npm run api:types`, `check:api`); SSE live updates via module `refreshOn`;
  workspace time zone for dates; error, analytics and Web Vitals hooks with release
  identity; stale-deploy reload; opt-in CSRF and request-ID headers.
- Compositions: 42 screens (`docs/pattern-coverage.md`), quality bar and authoring
  rules in `docs/composition-authoring.md`. An earlier 60-pattern expansion was
  rejected; do not restore it.
- Quality: architecture audit, catalog check, Arabic plural forms, axe WCAG 2.2 AA
  audits (light, dark, mobile, Arabic), Chromium desktop/mobile suite, Firefox and
  WebKit core flows in CI, bundle budget, Dependabot and a PR checklist.
- Business references (REQ-1042) are shown instead of internal ids (AGENTS.md).

## Client demos and presenter mode

Branch `feat/presenter-mode`: upgrade phases 0-11 done (Run A: 0-5, Run B: 6-8,
Run C: 9-11); phase 12 (Run D, deep reference modules) partly done, see below.

- Presenter mode in demo builds (`docs/presenter.md`): `Alt+Shift+P` or
  `?presenter=1`; panel with screen notes, cycles and a map; cycle player with
  spotlight, caption, toolbar, clicker keys, take over and restart; notes window
  over `BroadcastChannel`; self-check (`window.__presenter.check()`). On phones
  the panel is a bottom sheet and the toolbar a compact dock above the tab bar.
- Notes and the `requests.approval` cycle in `src/modules/requests/presenter.ts`;
  reports notes; other routes exempt in `src/app/presenter/registry.ts`.
- Checks: `check:presenter`, presenter import rules, `check:bundle` and
  `check:production` prove API builds ship no presenter code.
- Demo services: `services.demo.reset()` and `setSimulation(on)`. Playbook:
  `docs/demo-playbook.md`.
- Phones (phase 6): tab bar and More sheet, stack header (`useScreen`), `Modal`,
  `ActionMenu` and `ResponsivePopover` become sheets, `DataTable` `mobileCard`
  lists, `FormActions` save bar above the keyboard, PWA manifest.
  `tests/e2e/mobile.spec.ts` covers them at 375px.
- Gates (phase 7): `check:bundle` budgets (entry 207 KiB JS / 40 KiB CSS gzip,
  lazy chunks 150 KiB); `npm run check:perf` (LCP, CLS, warm route, tab
  interaction at 4x throttle; separate from `check` because timings vary by
  machine); axe in Arabic and at 375px and for the presenter; token contrast unit
  test; keyboard-only spec; lint bans physical left/right utilities.
- Portable core (phase 8): `check:architecture` enforces plain-TS portable files
  (`node scripts/architecture.mjs --portable`); `shared/i18n/{core,web}.ts`;
  `modules/*/rules.ts` holds business decisions; `docs/porting-to-expo.md`.

- Demo backend (phase 9): `src/app/demo/kit/` (persisted store over an injected
  `KeyValueStore`, seeded random, pinnable clock, API-contract responses) and
  `src/app/demo/registry.ts`; `module:create` scaffolds `app/demo/<id>/handlers.ts`.
  The demo backend is portable and may import module `schema.ts`. Module `.ts`
  files must be classified (portable name or `// Web-only:`).
- Promotions (phase 10): `UnsavedChangesGuard`; back closes the open sheet on
  phones; `useOpenKey`, `searchText` (fixes `?q=1042`), `shared/lib/day`; header
  role switch from `demoPersonas`; the shell shows the real workspace name; app
  name only in `appConfig` (Vite fills `index.html` and the manifest); reference
  screens listed only on `npm run dev:reference`.
- Navigation keeps the previous capabilities while a persona, plan or flag switch
  reloads them, so the tab bar and sidebar never blink empty (Run D fix).
- UX defaults (phase 11): Arabic base text 15px; `check:perf` judges the median
  of five samples.

API-mode bundle growth from phases 1-4 is under 1 KiB JS (189.60 -> 189.69 KiB
gzip entry). Gaps: the tokens export is not built; the notes window is desktop
only; back pressed twice while the leave question is open leaves the screen
(fixed in Run D: the guard refuses at once and replays on Discard).

## Run D: deep reference modules (phase 12)

Brief: deep, client-wow reference flows for agents, never mandatory. Infra:
`src/app/reference.ts` (modules), `app/presenter/reference.ts` (notes),
`app/demo/reference/index.ts` (demo backends), all behind
`VITE_REFERENCE_SCREENS` (`npm run dev:reference`); ref modules sit in a
`reference` navigation section. `check:architecture` lets only those files reach
`modules/ref-*`; `check:production` and `check:bundle` assert API and client demo
builds exclude them (keep the flag condition inline, never imported). Demo domains
grant persona actions (`grants` in `kit/domain.ts`). Vitest runs with the flag on;
Playwright starts a second, reference server on 4174 (`tests/e2e/reference.ts`).
Shared flow kit: `Stepper`, `Timeline`, `StatusBadge`, `StatStrip`,
`DescriptionList`, `MoneyInput`, `AmountConfirm`, `Section` (page.tsx),
`shared/lib/money`, `ReceiptDocument` and an 80 mm receipt paper in `PrintPreview`.

Done and merged (notes, one cycle each, axe en/ar at 1280 and 375, rules tests,
200+ seeded records): `ref-case-file` (`/ref/case-files`: list, file with an
always-open cover and sections, five-step visit wizard), `ref-counter`
(`/ref/counter`: sale, payment with the cash check, receipt, sales history, sale
with returns), `ref-procurement` (`/ref/procurement`: my work, multi-line
requisition, document with approval chain across personas, quotes, order, print,
receipts). `tests/e2e/reference-modules.spec.ts` audits them and runs every cycle.

### Run D: next steps

1. `ref-schedule` is complete on branch `worktree-agent-a842e19aab29a4cbc`
   (commit c675dc0, unmerged): month, day by bay, arrival board, booking detail.
   It was reverted because the month grid fails axe `label-content-name-mismatch`
   (day buttons' aria-label must start with the visible day number). Fix that,
   cherry-pick it (registration lines in the three reference files conflict; keep
   `stat-strip.tsx` from main, the branch has an older fix), add `/ref/schedule`
   to `reference-modules.spec.ts`.
2. Build `ref-receivables` (payment plan, collect installment with
   `AmountConfirm` and a receipt, overdue, statement).
3. Tooling and docs not done yet: `scripts/context.mjs` for ref-* (contract,
   Lessons, copy-from-here map; references listed separately in help);
   `catalog.mjs --check` that every ref-* is in `docs/pattern-coverage.md` and
   back; a "Deep references" table at the top of "Find a pattern by need" linking
   each shallow composition to its reference; one AGENTS.md paragraph
   (references optional, read at most one per task, adapt, never import);
   `docs/composition-authoring.md`; `module:remove` for modules registered in
   `app/reference.ts`; fix the PRD wording: the 60 compositions were rejected for
   low quality, not quantity; new additions must meet the visual bar and review.
4. Breadth pass after depth: upgrade thin compositions and add new ones at
   reference quality (do not restore the old 60).

Known issues: counter "Today" figures and the schedule board depend on the hour
(seeds run up to the current hour); case-file previews are type tiles, not
thumbnails; the case-file demo computes "today" in the browser zone; StatStrip
tiles with `action` render spans, not a `dl`.

## Verified

On 2026-12-11, after Run D: `npm run check` and the full Chromium desktop and
mobile browser suite (`npm run test:e2e`, both servers: 374 passed, 28 skipped). Run C's `check:perf`
(medians of five samples) was not rerun. WebKit passed the core flows
locally earlier. Firefox could not launch on the macOS development machine
(Playwright profile error), so it is verified only in CI on Linux.

## Agent-readiness pass

- `check:fast` now also fails on: a translation key with no text in one language
  (`check:messages`), a markdown path that does not exist (`check:docs`), a query key
  outside its module (`check:query-keys`) and a presenter note that is missing or
  still TODO (`check:presenter`). Demo permission names are checked against the
  module catalogs by a test in `npm test`.
- Agents never run Playwright. Screens are checked with pictures and a browser-pane
  walk (AGENTS.md); CI keeps the browser suite.
- Left for the owner: demo handlers in two layouts (`transport.ts` answers requests,
  new modules use `src/app/demo/<id>/handlers.ts`); a demo seed change without a
  version bump keeps old saved data silently; `transport.ts` and several screens are
  over 1,000 lines; shared controls take optional props that async callers must pass.

## Next action

Fill in `ai/prd.md` for the first product. Agree its API in `contracts/openapi.yaml`,
scaffold the module with `npm run module:create`, and build screens from the nearest
composition. Remove reference modules with `npm run module:remove` when unused.

## Limits and workspace

Real backend, identity provider, error/analytics services and ERP-scale data are
not connected or load-tested. Export beyond 5,000 rows and import jobs are backend
work. Public repository: https://github.com/ahmedtolan2019/rigorail. `origin` points
there; `upstream` preserves the original author's repository. Work happens on feature
branches and reaches `main` through a pull request whose checks pass. A push to `main`
deploys https://ahmedtolan2019.github.io/rigorail/ (landing page, live demo under
`demo/`); a `create-rigorail@<version>` tag on `main` publishes the npm
initializer, which downloads the template from `main`.
