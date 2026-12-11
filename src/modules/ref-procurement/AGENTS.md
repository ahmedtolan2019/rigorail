# Purchasing reference module (`ref-procurement`)

Read `contract.md` before source. A deep reference (reference dev server only):
a multi-line document that crosses personas - requester drafts and submits,
manager approves at one or two levels, compares supplier quotes and issues the
purchase order, the site receives against it.

Decisions live in `rules.ts` (totals, approval levels, next action, quote choice,
receivable quantities, status after a receipt) with tests in `rules.test.ts`;
pages only render them. The demo backend (`src/app/demo/reference/procurement.ts`)
enforces the same rules and owns the catalog, seed and quote generation.

When changing the workflow, update rules, the demo handlers and their tests
together, then replay the presenter cycle. Keep `messages.ts` keys in both
languages. Catalog text is bilingual (`{ en, ar }`) and read with `useBilingual`;
people and supplier names are single strings rendered in `<bdi>`.
Focused tests: `npx vitest run src/modules/ref-procurement src/app/demo/reference`.
