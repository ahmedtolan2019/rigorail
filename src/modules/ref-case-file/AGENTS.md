# Customer files reference (`ref-case-file`)

Read `contract.md` before source. This is a deep reference flow, registered only
in `app/reference.ts` behind `VITE_REFERENCE_SCREENS`; never import it from a
product module. It shows the "record folder" pattern: an always-visible cover,
sections as tabs, and a multi-step wizard that writes into the folder.

Business decisions (follow-up urgency, outcome to status, warranty and plan cover,
step validation, history) live in `rules.ts` with tests; pages only render them.
`display.ts` holds web-only helpers (icons, today in the workspace zone, bilingual
catalog names); `presentation.tsx` holds the badges.

When changing the wizard, keep: per-step errors shown only after Next, focus on
the first invalid field, Stepper jumps back to reached steps, the review's Edit
links, the version sent with the visit and the 409 recovery, and the leave guard.
Keep `data-guide` ids literal; the presenter cycle drives them.
Focused checks: `npx vitest run src/modules/ref-case-file src/app/demo/reference
src/app/presenter` and `await window.__presenter.check()` in en and ar.
