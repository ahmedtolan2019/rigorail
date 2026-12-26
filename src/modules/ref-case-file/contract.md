# Customer files public contract

Reference outcome: find a customer's file, read its cover, record a visit through
the wizard, and see the visit, the new status and follow-up and the history update.
Domain: customer files of a home-services company (cooling, water heaters, washers).

Routes: `/ref/case-files` (parent owns list search), `/ref/case-files/:fileId`
(`?section=overview|visits|equipment|attachments|notes`),
`/ref/case-files/:fileId/visits/new` (wizard; the step is local state).
List search: q (name, file reference, area, 3+ phone digits), status[], plan[],
area[], follow (`all|due|overdue`), sort, page, size; parsed by `fileSearch`,
defaults stripped and kept when returning from a file. Loaders only prefetch.

API (demo backend `app/demo/reference/case-files.ts`, no OpenAPI entries; the
`requests` module already demonstrates contract conformance):
`GET /ref/case-files` (items, total, facets per filter, workspace stats),
`GET /ref/case-files/:id`, `GET /ref/case-files/catalog` (technicians, bilingual
parts price list), `POST …/:id/visits` (with `version`; 409 when stale),
`POST …/:id/notes`, `POST …/:id/attachments` (a finished upload) and
`DELETE …/:id/attachments/:attachmentId`. Writes return the whole file and emit
the `ref-case-file` realtime topic. Closed files reject writes (409).

`public.ts` exposes the module definition and routes only. Permissions:
`ref-case-file.read`, `.record-visit`, `.annotate` (demo editor: all three;
viewer: read). Users see `CF-1001`, `VS-20418` and serial numbers, never ids.

Acceptance: list filters, facets, stats and phone cards; file cover and sections
at 375px with no overflow; visit sheet; uploads and notes with read-only state;
wizard validation per step, review edits, save, 409 reload, leave guard; Arabic
RTL and digits in amounts; axe clean in en and ar at 1280 and 375.

## Lessons

- A folder needs a cover that never scrolls away: callers ask "who, which unit,
  when next" before anything else, so the cover answers that on every section.
- On phones the cover keeps only follow-up, contact and address; equipment, plan
  and spend have sections of their own, so the tabs stay within one thumb scroll.
- A visit is a wizard because technicians fill it at the door: one decision per
  screen, big tiles instead of small radios, and errors only after Next.
- The review repeats every step with an Edit link, so fixing a typo never means
  walking the wizard backwards.
- Charges are worked out by rules (warranty pays parts, plan pays labor) and
  shown while typing, so nobody negotiates a price at the door.
- The follow-up date is proposed from the outcome; a promise to return is the
  piece of data offices lose most often.
