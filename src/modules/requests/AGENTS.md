# Requests module

Read `contract.md` before source. This is a removable reference workflow.
Pages use local schemas/queries, shared access/capability hooks and UI. Other
modules consume only `public.ts`. Business rules (next action, editability, save preconditions) live in
`rules.ts` with tests; pages only render them. Do not move them into shared UI.

For form changes, check failed-save draft retention, base record version, amount
normalization and unsaved navigation. For actions, check record permissions,
workflow status and backend rejection. Keep translation keys in sync across locales.
Focused tests: `npm test -- src/modules/requests src/app/demo/transport.test.ts`. Walk the
main flow once in the browser pane and check screenshots (root AGENTS.md).
