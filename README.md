<a href="https://ahmedtolan2019.github.io/rigorail/">
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-still.webp" />
  <img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-opening.webp" alt="Your 1,000th prompt should be as easy as the first. A thousand screens fly apart and the heading breaks, then npm run check passes over them and puts everything back on its rails." width="100%" />
</picture>
</a>

<h1><img src="docs/assets/readme/logo.svg" alt="" width="36" align="top" />&nbsp;Rigorail</h1>

**Rigorail is the React template made for AI coding agents.** They can add a screen
or change a rule, and one command tells them what it broke and how to fix it.

```sh
npm create rigorail@latest my-app
```

**[Open the live demo](https://ahmedtolan2019.github.io/rigorail/demo/)** ·
[Website](https://ahmedtolan2019.github.io/rigorail/) ·
[Quick start](#quick-start) ·
[Prompts for your agent](#prompts-for-your-agent) ·
[Architecture](#architecture) ·
[Docs](#documentation)

[![CI](https://github.com/ahmedtolan2019/rigorail/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmedtolan2019/rigorail/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/create-rigorail?label=create-rigorail&color=0a6f69)](https://www.npmjs.com/package/create-rigorail)
[![License: MIT](https://img.shields.io/badge/license-MIT-0a6f69.svg)](LICENSE)

Works with Claude Code, Codex, Gemini, Copilot and any agent that reads `AGENTS.md`.
Built with React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query and Router,
and React Hook Form with Zod. It is the frontend only: your backend stays a separate
service and agrees with it on `contracts/openapi.yaml`.

## Follow one change

<img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-follow.svg" alt="Two modules, reports and requests. A direct import from page.tsx to the private file categories.ts stops at the wall of requests, and the check prints: violates module ownership, import from the public file instead. A second import goes through public.ts and arrives." width="400" align="right" />

Vibe coding makes the first screen easy. A few hundred prompts later there is a second
date picker, the same request written twice, and a change in one place breaks another.
Rigorail starts your agent in a project that has walls with doors in them, and a check
that says when it went through a wall.

Say you ask for something small: _show the icon of each category in the reports._

**The agent takes the shortest way.** The icons live in another module, in a private
file. It imports that file. The screen looks right, and the next change in Requests can
break Reports.

**The check stops it at the wall.** `check:architecture` fails, and its message names
the way in.

**The agent goes through the door.** `public.ts` is the one file other modules may use.
The check passes, and Requests stays free to change everything behind it.

<br clear="right" />

## That was one question. There are 16.

`npm run check` asks them in this order and ends at the first failure, so the agent
repairs its own mistake before you see it.

| Check                | What it asks                                |
| -------------------- | ------------------------------------------- |
| `lint`               | Does the layout mirror in Arabic?           |
| `format:check`       | Is it formatted like the rest?              |
| `check:architecture` | Did it come in through the door?            |
| `check:catalog`      | Will the next agent find the new component? |
| `check:api`          | Do the types follow the API contract?       |
| `check:plan`         | Is the plan still short enough to read?     |
| `check:messages`     | Does every text exist in both languages?    |
| `check:docs`         | Do the guides point at files that exist?    |
| `check:query-keys`   | Will this list refresh after a save?        |
| `check:presenter`    | Can someone present the new screen?         |
| `typecheck`          | Does the backend really send that field?    |
| `check:tooling`      | Do the checks themselves still work?        |
| `test`               | Do the rules and permissions still hold?    |
| `build:demo`         | Does it build?                              |
| `check:bundle`       | Does the first screen still load fast?      |
| `check:production`   | Did sample data slip into the real app?     |

CI asks them again on every pull request. It also runs browser tests in Chromium,
Firefox and WebKit, and audits representative screens against WCAG 2.2 AA in light and
dark, on desktop and mobile.

They catch many kinds of break, not every one. A wrong idea, built correctly, still
needs you. On the website you can see
[each mistake and what the check printed](https://ahmedtolan2019.github.io/rigorail/#checks).

## Screens are put together from parts that work

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-parts-dark.webp" />
  <img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-parts-light.webp" alt="The Requests screen taken apart into the components it is made of: Sidebar, Breadcrumb, PageHeader, Tabs, SavedViews, DataTableViewOptions, DataTable and DataTablePagination." width="100%" />
</picture>

Ask for a list, and the agent has no reason to invent a table. It takes `DataTable` and
`SavedViews` from the [catalog of 61 components](docs/component-catalog.md) and starts
from the closest finished screen. There are
[42 finished screens](https://ahmedtolan2019.github.io/rigorail/demo/compositions):
record pages, approval routes, bank reconciliation, import mapping, a kanban board, a
calendar, an audit log and more.

### Three whole jobs to learn from

A single screen is rarely the hard part. These reference flows run from the first click
to the last, with permissions, errors and conflicting edits. Your agent reads their
source.

<table>
<tr>
<td width="33%" valign="top">
<a href="https://ahmedtolan2019.github.io/rigorail/demo/ref/procurement"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/flow-purchasing-dark.webp" />
  <img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/flow-purchasing-light.webp" alt="A purchase request at the quotes step: progress from draft to received, items, three supplier quotes and the approval chain." />
</picture></a>
<br /><b><a href="https://ahmedtolan2019.github.io/rigorail/demo/ref/procurement">Purchasing</a></b><br />
<sub>Request → Approve → Compare quotes → Order → Receive</sub><br /><br />
Requests above a limit also need finance. The supplier can deliver in parts, and the order prints.
</td>
<td width="33%" valign="top">
<a href="https://ahmedtolan2019.github.io/rigorail/demo/ref/case-files"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/flow-customer-files-dark.webp" />
  <img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/flow-customer-files-light.webp" alt="A customer file with contact details, equipment, the latest visit and the history of visits." />
</picture></a>
<br /><b><a href="https://ahmedtolan2019.github.io/rigorail/demo/ref/case-files">Customer files</a></b><br />
<sub>Find → Open the file → Record a visit → Follow up</sub><br /><br />
A wizard records the visit. Then the file updates its status, its history and the next date to call.
</td>
<td width="33%" valign="top">
<a href="https://ahmedtolan2019.github.io/rigorail/demo/ref/counter"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/flow-counter-dark.webp" />
  <img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/flow-counter-light.webp" alt="A point of sale screen with item search, categories, item tiles and the current sale." />
</picture></a>
<br /><b><a href="https://ahmedtolan2019.github.io/rigorail/demo/ref/counter">Counter</a></b><br />
<sub>Scan → Pay → Print the receipt → Take a return</sub><br /><br />
The backend prices the sale again, checks the stock and limits the discount before it accepts the money.
</td>
</tr>
</table>

## Then someone asks for Arabic

<img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-mirror.webp" alt="One Reports screen in two halves: English and light on the left, Arabic, mirrored and dark on the right." width="100%" />

It is already there, and so are dark mode and phones.

- **Right to left.** Every screen ships in English and Arabic. The layout mirrors, and
  dates, numbers and currency follow the locale.
- **Light and dark.** Design tokens carry both themes and two densities, down to the
  charts.
- **Phones.** Sections move to a bottom tab bar, tables become cards, and dialogs open
  as sheets.

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-phones-dark.webp" />
  <img src="https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-phones-light.webp" alt="Three phones: the list of requests as cards above a tab bar, one request, and the reports." width="640" />
</picture>
</p>

## A new module arrives whole

`npm run module:create -- orders` writes the folder, registers its routes and gives it
sample data, so it runs before the backend exists. Every business area has the same
files, and an agent that knows one knows them all.

```text
orders/
  AGENTS.md       What an agent reads first
  contract.md     What the module promises, and its endpoints
  public.ts       The only door for other modules
  schema.ts       The shape of the data
  queries.ts      Every call to the backend, with its cache keys
  rules.ts        Business decisions, without React
  permissions.ts  Who may do what
  messages.ts     Every text, in both languages
  pages/          The screens
  presenter.ts    How to explain it to a client
  public.test.ts  Its first test
```

When the agent returns months later, `AGENTS.md` sends it to
`npm run context -- orders`. That prints this module's contract, files and checks, and
leaves the rest of the project unread. `npm run module:remove -- orders` takes the module
out again and lists every line that still mentions it.

## What is inside

| Area                  | Included                                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shell**             | Sidebar or top navigation, ⌘K command palette, `?` shortcut help, breadcrumbs, toasts, route progress, light, dark and system themes, two densities  |
| **Data**              | TanStack Query and Router, server data table, saved views, export, reports, live updates (Server-Sent Events)                                        |
| **Forms and records** | React Hook Form + Zod, field components, confirmations, uploads, print mode, concurrency and leave guards                                            |
| **Account**           | Sign-in with two-step verification, password recovery, SSO entry, account page, session expiry and cross-tab sign-out                                |
| **Access**            | Permission vocabulary per module, record-level checks, feature flags, plans and quotas                                                               |
| **Localization**      | i18n with typed keys and plural forms, RTL support, organization time zones                                                                          |
| **Platform**          | OpenAPI contract with generated types, error reporting, analytics and Web Vitals hooks, stale-deploy recovery, CSRF and request-ID headers           |
| **Client demos**      | Presenter mode with notes for each screen and guided stories through the real interface; the last check keeps it out of your product                 |
| **Agents**            | `AGENTS.md`, focused `npm run context`, screen recipes, composition authoring guide, module scaffolding                                              |
| **Quality**           | Architecture audit, contract conformance, catalog check, bundle budget, Vitest, Playwright on Chromium, Firefox and WebKit, axe accessibility audits |

## Quick start

```sh
npm create rigorail@latest my-app
cd my-app
npm install
npm run dev
```

Open http://localhost:5173. The app runs on local sample data, so it needs no backend,
API key or account. You need Node 24 (see `.nvmrc`) and npm 11. Prefer GitHub? Press
**Use this template** on the repository page, then run `npm ci && npm run dev`.

> [!TIP]
> Or let your agent do it. Paste the [setup prompt](#1-set-up-the-project) and it
> installs, checks and explains the project for you.

## Prompts for your agent

Copy a prompt into Claude Code, Codex, Cursor, Copilot or any coding agent. Each one
points the agent at the right files, and most end with the check.

### 1. Set up the project

```text
Set up a new frontend project from the Rigorail template.

1. Run `npm create rigorail@latest <app-name>` and open the new folder.
   If that is not available, clone https://github.com/ahmedtolan2019/rigorail.
2. Use the Node version in .nvmrc, then run `npm ci`. Browsers are installed
   only in CI; agents never run Playwright.
3. Run `npm run check` and report the results honestly.
4. Start `npm run dev`, open http://localhost:5173 and confirm the demo loads.
5. Read AGENTS.md, then summarize the architecture, the commands I will use daily,
   and which docs you will follow for new screens. Do not change code yet.
```

### 2. Make it yours

<details>
<summary>Show the prompt</summary>

```text
Turn this Rigorail project into <product name>.
Read AGENTS.md and docs/customization-and-ux.md first.
- Set the name, description, default currency, locales and brand colors
  (src/app/config.ts and the src/index.css tokens; the page title, install
  manifest and storage keys follow config.ts).
- Run `npm run module:remove -- compositions --dry-run` and the same for the other
  reference modules, then tell me what removing each would affect. Remove only the
  ones I approve.
Finish with `npm run check` and a screenshot review of the shell in light and dark.
```

</details>

### 3. Connect your backend

<details>
<summary>Show the prompt</summary>

```text
Connect this app to our API. The OpenAPI spec is at <path or URL>.
Follow docs/backend-contract.md.
1. Replace contracts/openapi.yaml with our spec and run `npm run api:types`.
2. Update module schemas so contract.check.ts files pass, without weakening them.
3. Configure VITE_APP_MODE=api and VITE_API_BASE_URL in .env.local (no secrets).
4. Agree session, CSRF and CORS settings in src/app/config.ts with me first.
Run `npm run check` and list every endpoint the frontend now depends on.
```

</details>

### 4. Build a new domain module

<details>
<summary>Show the prompt</summary>

```text
Build a <domain> module (for example "purchase-orders") for <users and goal>.
Read docs/screen-recipes.md, then:
1. Run `npm run module:create -- <domain>`.
2. Add the API to contracts/openapi.yaml, run `npm run api:types`, and write the
   schemas, queries and contract.check.ts.
3. Build the list, detail and create/edit screens with the screen recipes,
   copying from the Requests reference.
4. Cover loading, empty, error and permission states, localization with RTL
   support, and dark mode.
5. Walk the main flow once in the browser pane and review screenshots.
Run `npm run check` before you finish. Agents never run Playwright locally.
```

</details>

### 5. Build a screen from a composition

<details>
<summary>Show the prompt</summary>

```text
I need a screen where <who> can <decision or task>.
Read docs/pattern-coverage.md and pick the closest compositions, then
`npm run context -- compositions <view>` for each. Explain your choice first.
Adapt it into the owning module (never import from compositions), wire it to
queries in queries.ts, and meet the quality bar in docs/composition-authoring.md.
Review screenshots at 375, 1000 and 1280px, in RTL and dark mode, then run checks.
```

</details>

### 6. Review before merging

<details>
<summary>Show the prompt</summary>

```text
Review the current changes like a senior frontend engineer.
Check module boundaries, API calls only in queries.ts, permission and failure
states, no internal ids on screen, localization with RTL support, keyboard access,
and tests. Run `npm run check`; report findings
by severity with file and line, then fix the ones I approve.
```

</details>

### 7. Prepare for production

<details>
<summary>Show the prompt</summary>

```text
Prepare this app for production using docs/deployment.md.
Verify the build with the production environment variables, list the security
headers and CSP our host needs (including our API and upload storage hosts), wire
our error and analytics services in src/main.tsx, and walk me through the release
checklist. Do not deploy.
```

</details>

More task prompts: [ai/example-prompts.md](ai/example-prompts.md).

## Architecture

Rigorail is a single-page app with three layers and one rule: dependencies point
down, and modules talk only through public contracts. The architecture audit
enforces it on every check.

- **`src/app`** composes the shell, routes, session and module registry.
- **`src/modules/<domain>`** owns a business area: routes, screens, schemas,
  queries, permissions and strings. Other code imports only its `public.ts`.
- **`src/shared`** holds domain-neutral UI, kits and services.

```mermaid
flowchart TB
  subgraph Browser["Rigorail frontend"]
    App["src/app<br/>shell · routing · session · module registry"]
    subgraph Modules["src/modules (one folder per domain)"]
      M1["requests"]
      M2["reports"]
      M3["account"]
      M4["your-domain"]
    end
    Shared["src/shared<br/>UI kits · data table · i18n · auth · API client"]
    App --> Modules
    App --> Shared
    Modules --> Shared
  end
  Contract[["contracts/openapi.yaml<br/>agreed API contract"]]
  Backend[("Your backend<br/>separate service")]
  Shared -- "typed requests" --> Backend
  Contract -. "generated types + conformance checks" .-> Shared
```

Read more in [architecture](docs/architecture.md) and the
[backend contract](docs/backend-contract.md).

## Project structure

```text
contracts/openapi.yaml     Agreed API contract (source of generated types)
docs/                      Architecture, recipes, contracts, deployment, catalog
src/app/                   Shell, routing, session, module registry, demo backend
src/modules/<domain>/      Business modules with AGENTS.md, contract.md, public.ts
src/shared/                UI, data table, export, uploads, i18n, auth, API client
tests/e2e/                 Playwright flows and accessibility audits
scripts/                   Architecture audit, catalog, scaffolding, API types
```

The `npm create rigorail` initializer is in the template repository only:
https://github.com/ahmedtolan2019/rigorail/tree/main/packages/create-rigorail

## Scripts

| Command                         | Purpose                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run dev`                   | Start the app with demo data at http://localhost:5173                               |
| `npm run check:fast`            | Lint, architecture, catalog, API types and typecheck while editing                  |
| `npm run check`                 | Full gate: everything above plus unit tests, builds and bundle budget               |
| `npm run test:e2e`              | Owner or CI only: browser flows and accessibility audits (never run by agents)      |
| `npm run check:perf`            | Owner only: LCP, CLS and interaction budgets on the demo build (launches a browser) |
| `npm run context -- <module>`   | Print one module's contract, source map and focused checks                          |
| `npm run module:create -- <id>` | Scaffold a checked domain module with its contract, screens and demo backend        |
| `npm run module:remove -- <id>` | Remove a module and report remaining references                                     |
| `npm run api:types`             | Regenerate types from `contracts/openapi.yaml`                                      |
| `npm run build`                 | Production build for your API (`VITE_APP_MODE=api`)                                 |

## Demo accounts

The demo starts signed in. To try the sign-in screens, sign out from the account
menu and use any email with password `demo-password-1`. Add `+mfa` to the email for
the two-step code `123456`. These exist only in the local demo backend.

## Documentation

| Topic                                                       | Read                                                                                                 |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Start here for agents                                       | [AGENTS.md](AGENTS.md)                                                                               |
| Building list, detail, form, dashboard and settings screens | [Screen recipes](docs/screen-recipes.md)                                                             |
| Composing and creating screens, quality bar                 | [Composition authoring](docs/composition-authoring.md), [pattern coverage](docs/pattern-coverage.md) |
| Layers, state ownership, decisions                          | [Architecture](docs/architecture.md)                                                                 |
| API, session, uploads, live updates                         | [Backend contract](docs/backend-contract.md)                                                         |
| Branding, layout and localization                           | [Customization and UX](docs/customization-and-ux.md)                                                 |
| Permissions                                                 | [Access control](docs/access-control.md)                                                             |
| Loading and failures                                        | [Error handling](docs/error-handling.md)                                                             |
| Components and kits                                         | [Component catalog](docs/component-catalog.md)                                                       |
| Hosting and release                                         | [Deployment](docs/deployment.md)                                                                     |

## Support Rigorail

Rigorail is free and MIT licensed. If it saves you or your agents time, you can
help it grow: star the repository, share what you built with it, report issues, or
sponsor ongoing work with the **Sponsor** button at the top of the repository.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[code of conduct](CODE_OF_CONDUCT.md); report vulnerabilities privately as described
in [SECURITY.md](SECURITY.md).

## License and credits

Rigorail is designed and engineered by **Ahmed Tolan** and released under the
[MIT License](LICENSE). The project grew from the idea of
[kston83/react-ai-template](https://github.com/kston83/react-ai-template);
[third-party notices](THIRD_PARTY_NOTICES.md) credit it and the bundled agent
skills.
