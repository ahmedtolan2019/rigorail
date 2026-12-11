# Purchasing reference contract

Outcome: raise a multi-line requisition, get it approved (department, plus
finance above 2,500.00), compare three supplier quotes, issue a purchase order,
receive it in one or more deliveries, and print the order.

Routes: `/ref/procurement` ("My work" queues, status tabs, search; the parent owns
`q`, `status`, `queue`, `page`, `size` so the document and form return to the
same list), `/ref/procurement/new`, `/ref/procurement/:id` (the document),
`/ref/procurement/:id/edit` (drafts only).

API (prefix `/ref/procurement`, demo backend in
`src/app/demo/reference/procurement.ts`): `GET requisitions` (list with
`statusCounts` and per-person `queueCounts`), `GET|PATCH requisitions/:id`,
`POST requisitions`, `POST requisitions/:id/{submit,approve,reject,choose,order,receipts}`
with the record `version` (stale screens get 409), `GET items?q=&limit=` and
`GET items/:code` for the catalog picker. Errors use the shared
`{ message, code, fields }` shape. There are no OpenAPI entries: the `requests`
module already demonstrates contract conformance.

Permissions: `read`, `create`, `edit`, `submit`, `approve`, `order`, `receive`.
Demo personas: editor raises, submits and receives; manager also approves,
chooses suppliers and orders; viewer reads. The backend enforces every rule;
`rules.ts` mirrors them so the screen offers only what will succeed.

Users see references (`PR-24220`, `PO-31220`, `GR-51000`) and catalog codes,
never internal ids.

## Lessons

- "My work" leads the list because every persona arrives asking "what waits on me?", not "show me everything".
- The document shows one next step with its owner, so nobody wonders whether a requisition is stuck or just not theirs.
- The approval chain is visible before it is needed: requesters see from the total whether finance will be involved.
- Quotes sit side by side with cheapest and fastest marked; choosing another asks for a reason, which is what auditors look for.
- Receiving defaults to what is still open and refuses more than that, so partial deliveries are routine instead of an exception.
- Line entry is a grid on desktop and cards with a picker sheet on phones: the same data, shaped for the hand that types it.
