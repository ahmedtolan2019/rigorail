# Client demo playbook

How an agent builds a client demo on this template: a demo build (`npm run dev` or
`npm run build:demo`, no backend) that the owner presents with
[presenter mode](presenter.md). The goal is a client who recognizes their own
business in the first minute and wants to see more.

## 1. Write `ai/domain.md` first

Before any screen, write `ai/domain.md` from the client's material (emails, forms,
spreadsheets, screenshots, meeting notes). Keep it to one page:

- **The business in one picture**: who does what, in what order, and where money
  or approvals change hands. A short list or a small diagram.
- **About ten terms** in the client's own words, each with a seeded example
  (`Purchase order: PO-2025-0142, 18 laptops, EGP 612,000`).
- **Personas**: the two or three people who will appear in the demo, by role.
- **Open questions**: what you guessed. Each becomes a presenter `bet` with status
  `unconfirmed` on the screen it affects.

`ai/domain.md` informs the demo; it does not constrain it. Only its vocabulary is
binding: screens, seed data, notes and captions use the same terms.

## 2. Build

- Be creative and feature-rich. A demo that shows a little more than asked lands
  better than a careful minimum. Reuse the template's controls before writing new
  ones (`AGENTS.md`, "Controls to reuse").
- Mirror the client's artifacts: if they sent a form, the screen looks like that
  form; if they say "batch" instead of "lot", so does the UI.
- Seed demo data in the client's language and currency, with realistic names,
  amounts and dates. Never show internal ids; show business references.
- Serve the client's data from the demo backend, not from fixtures in pages.
  `npm run module:create` adds `src/app/demo/<module>/handlers.ts` and its line in
  `src/app/demo/registry.ts`; grow it with the endpoints you agree in
  `contracts/openapi.yaml`. The kit in `src/app/demo/kit/` gives each domain:
  `persisted` (data kept in the browser between visits under a versioned key;
  raise the version when the seed changes), `seededRandom` and `pick` for stable
  seeds, `createClock` (seed anchored to the current hour, pinned in tests), and
  `json`, `fail`, `readBody` that follow the API error contract. Check
  permissions with `allowed(action, record)` and call `notify` so open screens
  refresh. Keep it plain TypeScript (no `window`, `localStorage` or React): the
  backend is portable and the audit enforces it. Leave `transport.ts` as the
  reference; do not grow it with a new domain.
- A feature is not done until its screen has a presenter note with the right tier
  (`check:presenter` enforces it). Hero screens belong to a cycle.

## 3. End every round the same way

A round is one batch of client feedback or one planned slice. Finish it with:

1. Cycles updated for what changed, so the story still plays end to end.
2. The self-check green: "Check all cycles" in the panel, or
   `await window.__presenter.check()`, plus `npm run check:fast`.
3. At most three new bets, each an assumption the owner should confirm.
4. A five-line plain summary for the owner, led by the cycle changes ("The
   approval cycle now ends on the invoice"), then what is new, then the open bets.
5. A commit (Conventional Commits).

## 4. One UX pass on the hero screens

Once per demo, review only the hero screens: at most five findings, fixed once,
with no second review. Polish beyond that goes to the next round's scope.

## 5. Redesign requests

When the client asks for a different look or flow for the second time on the same
screen, do not iterate a third version alone: build two directions side by side
(for example two variants behind a toggle on that screen) and let the owner pick
with the client.

## Before presenting

- Open the target screen with `?presenter=1`, check the Map tab: unconfirmed bets
  are listed first, so the owner knows what to ask.
- Restart resets the demo data. Play the main cycle once; take over at any step to
  answer questions live, then resume.
- For a projector, open the notes window on the laptop screen and keep the app on
  the projector; a clicker's PageDown and PageUp drive the cycle.
