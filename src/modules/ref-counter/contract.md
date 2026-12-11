# Counter contract

Point-of-sale reference for a neighbourhood electronics and home goods store.
It has no OpenAPI entries: the requests module already demonstrates contract
conformance. The demo backend serves these endpoints.

## Routes

- `/ref/counter`: the sale screen (search or scan, tiles, cart, payment, receipt).
- `/ref/counter/sales`: sales history with figures; search `q`, `method`,
  `period`, `page`, `size`.
- `/ref/counter/sales/$saleId`: one sale, reprint and returns.

## API

- `GET /counter/items?q&category&limit`: catalog search by name (either
  language) or code; an exact code comes first. Returns `{ items, total }`.
- `GET /counter/sales?q&method&page&size&from&tz`: newest first; `from` is a
  calendar day read in `tz`. Returns `{ items, total, summary }`.
- `GET /counter/sales/:id`: one sale.
- `POST /counter/sales` (`saleInput`): the server prices the lines again,
  checks stock (409 `out_of_stock`), the discount cap (422) and that payments
  cover the total (422), then takes stock. Returns the sale (201).
- `POST /counter/sales/:id/returns` (`returnInput`): checks the version (409),
  remaining units and the refund method (422), restocks, returns the sale.

## Permissions

`ref-counter.read` (view), `ref-counter.sell` (take payment),
`ref-counter.refund` (returns). Demo grants: editor all three, viewer read.

## Lessons

- Scan and search share one field: scanners type a code and press Enter, so
  Enter adds an exact code match and typing still searches by name.
- The cart is local page state guarded against leaving; it is not saved until paid.
- Change due and the total are the biggest figures, because the cashier reads them aloud.
- Large handed cash needs a ticked "did you take the money?" before recording;
  refunds use the same check in the refund tone.
- Removing a line is instant with Undo; clearing the whole sale asks first.
- Refunds split a discounted line on the running count, so several partial
  returns never refund more or less than was paid.
- On phones the cart is a sheet opened from a sale bar over the tab bar, so items
  keep the whole screen.
