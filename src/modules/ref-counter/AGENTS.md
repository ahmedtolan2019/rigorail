# Counter reference module

Read `contract.md` before source. This is a deep reference (point of sale),
registered only in `src/app/reference.ts` behind the reference flag. Product
modules never import it; copy its patterns instead.

Money decisions live in `rules.ts` with tests: totals, the 20% line discount
cap, tender and change, split payments, the large-cash threshold, returnable
units and refund shares. Pages only render them; the demo backend in
`src/app/demo/reference/counter.ts` enforces the same rules again.

When changing the sale flow, check the phone layout (sale bar, cart sheet,
payment sheet), the cash confirmation, the receipt and the unsaved-sale guard.
For returns, check the remaining units, the refund method and stale versions.
Keep `messages.ts` keys in sync across both locales and every `data-guide`
used by `presenter.ts`.
Focused tests: `npx vitest run src/modules/ref-counter src/app/demo/reference`.
