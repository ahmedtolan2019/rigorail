# Presenter mode

Presenter mode helps the owner present a client demo built on this template without
reading docs or clicking around first. It has two parts:

- **Notes**: for every screen, what it does, why the client cares, what to point
  at, a wow moment, terms, likely questions and assumptions to confirm.
- **Cycles**: a business story (for example "request to approval") played through
  the real UI with a spotlight and a caption, one step per Next.

It exists only in demo builds. API builds (the shipped product) contain none of it,
and `npm run check` proves that on every run.

## Using it

| Action         | How                                                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Turn on or off | `Alt+Shift+P`, or open any app route with `?presenter=1` (`?presenter=0` turns it off). It persists per app id. Use a real route such as `/requests?presenter=1`: `/` redirects and drops the flag                                                                  |
| Panel          | Fixed at the inline end, collapses to a pill. Tabs: This screen, Cycles, Map                                                                                                                                                                                        |
| Play a cycle   | Cycles tab, Play. The panel collapses so the client sees the app                                                                                                                                                                                                    |
| Next and back  | Toolbar buttons, or `PageDown`/`PageUp` (presentation clickers), even while an app dialog is open                                                                                                                                                                   |
| Take over      | Hides the spotlight; the app is fully usable. Resume re-checks the current step                                                                                                                                                                                     |
| Restart        | Resets the demo data (`services.demo.reset()`) and starts from step 1                                                                                                                                                                                               |
| Notes window   | Panel header button (desktop). Opens `?presenter=notes`: the current step's presenter line and the screen notes in large type, with next, back, pause, play and stop. It mirrors the app window over a `BroadcastChannel`; the app window stays the source of truth |
| Print the map  | Map tab, Print map (opens the notes window's map and prints it)                                                                                                                                                                                                     |

Step mode is the default: the caption shows and the presenter talks, then presses
Next. Auto-advance (Cycles tab) is opt-in, always pausable, and never advances while
someone is typing. Back only re-shows an earlier explanation: steps change real demo
data and cannot be undone, and the caption says so. While a cycle runs, simulated
activity by other users (the "teammate approves" interval) is paused.

The controls sit in a dock above the bottom bars and reserve their height
(`--presenter-bar-height`), so pinned pagination, selection and save bars move
above them instead of being covered. The caption is plain positioned content, not
a popover layer: Escape and outside clicks keep working for the app's dialogs, and
presenter clicks never dismiss them (`data-outside-ignore`). Step announcements
stay audible while a modal app dialog is open. On phones the panel is a bottom
sheet, the caption docks above the controls and the less used controls (take
over, restart, stop, panel) sit behind a More toggle.

When a step cannot find its control within 5 seconds, or its result does not appear
within 10, the player pauses and offers Retry, Skip and Take over. It never hangs.

## Authoring contract

Each module that has screens owns `src/modules/<id>/presenter.ts`, which default-exports
`definePresenter({...})` from `@/shared/presenter/model`. It may import only
`shared/**`; cycles refer to other modules' routes and guide ids as strings.
`src/app/presenter/registry.ts` lists every module presenter (in `app/modules.ts`
order) and `exemptRoutes`, the routed screens that deliberately have no note, each
with a reason. `npm run module:create` scaffolds and registers a presenter with one
`safe` note; `npm run module:remove` unregisters it.

Text is a plain string or `{ en, ar }`. Notes do not need key parity with i18n
dictionaries. Write in the client's words, not the template's.

```ts
export default definePresenter({
  module: 'invoices',
  screens: [
    {
      route: '/invoices/$invoiceId', // full route path as registered
      tier: 'hero',
      title: { en: 'Invoice', ar: 'الفاتورة' },
      does: { en: '…', ar: '…' }, // what it does, one or two sentences
      value: { en: '…', ar: '…' }, // the client problem it solves
      show: [{ en: 'The three-way match badge', ar: '…' }], // at most 3
      wow: { en: '…', ar: '…' },
      terms: ['three-way-match'], // glossary ids
      questions: [{ q: { en: '…', ar: '…' }, a: { en: '…', ar: '…' } }],
      bets: [{ claim: { en: '…', ar: '…' }, status: 'unconfirmed' }],
    },
  ],
  glossary: [{ id: 'three-way-match', term: …, meaning: …, example: … }],
  cycles: [/* see below */],
})
```

### Tiers

| Tier      | Meaning                             | Rule                                                                     |
| --------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `hero`    | Part of the demo story              | Must be visited by at least one cycle                                    |
| `safe`    | Fine to open live when asked        | None                                                                     |
| `sidebar` | Shows scope; not ready to open live | A cycle must never visit it; the panel shows a "do not open live" banner |

### Guide ids

Cycle steps point at controls through `data-guide` attributes, written as literals
(`data-guide="requests.save"`) so a search for the id finds the control. Name them
`<module>.<name>`. Shared controls carry their own: `ConfirmAction`'s confirm button is
`confirm-action.confirm`. Put the id on the element that should be spotlighted: a
`fill` target may be a wrapper (a whole field with its hint); the player types into
the first input or textarea inside it. Guide ids double as future native `testID`s.

### Cycles

```ts
{
  id: 'requests.approval',
  title: …, summary: …,
  steps: [
    { id: 'list', persona: 'editor', route: '/requests', target: 'requests.results',
      caption: …, why: …, say: … },
    { id: 'new', target: 'requests.new', action: { type: 'click' },
      until: { route: '/requests/new' }, caption: … },
    { id: 'category', target: 'requests.category',
      action: { type: 'choose', option: { en: 'Software', ar: 'برمجيات' } }, caption: … },
    { id: 'submit', target: 'requests.next-action', action: { type: 'click' },
      until: { guide: 'requests.status', text: { en: 'Pending', ar: 'قيد المراجعة' } },
      caption: … },
  ],
}
```

Each step: apply `persona`, ensure `route` (a path, or a route pattern already on
screen), wait for `target`, scroll it to the center, spotlight it and show the
caption. On Next it performs `action` (`click`, `fill`, `choose`, `navigate`) and
waits for `until`: a target, a target narrowed by visible text, or `{ route }`
(matched as a pattern such as `/requests/$requestId`). Without `until` it waits for
the next step's target. Steps without an action only explain. `caption` and `why`
are shown to the client; `say` is the presenter's line, shown only in the panel and
the notes window. A step whose explicit `until` already holds is treated as done.

The reference cycle is `requests.approval` in `src/modules/requests/presenter.ts`.

## Checks

- `npm run check:presenter` (also run by `npm run build:demo` and `npm test`, never
  by `npm run build`) fails with the file to fix when a routed screen has no note
  and is not exempt, a note or cycle route does not exist, a term is undefined, a
  guide id is not a literal `data-guide` in `src/`, a hero screen is in no cycle, or
  a cycle visits a sidebar screen.
- Self-check: the Cycles tab's "Check all cycles", or `await window.__presenter.check()`
  in a demo build. It resets the data, plays every cycle at zero dwell and returns
  `{ cycle, step, ok, error }[]`. Building agents use it instead of writing a
  Playwright test per cycle. `tests/e2e/presenter.spec.ts` runs it in CI; agents never run it locally.
- `check:architecture`: `modules/*/presenter.ts` is imported only by
  `app/presenter/**`; `shared/presenter/**` only by presenter code; `app/presenter/**`
  only through two guarded dynamic imports (the shell loads `./presenter/host`,
  bootstrap loads `./presenter/notes-window`).
- `check:bundle`: no presenter module in the static entry graph.
  `check:production`: the API build has no `/presenter` module and no emitted JS
  contains the `rigorail-presenter` sentinel.

## Build flags

The guard is inline so Vite replaces it statically:
`import.meta.env.VITE_APP_MODE === 'demo' && import.meta.env.VITE_PRESENTER !== 'off'`.

| Build                                   | Presenter                                |
| --------------------------------------- | ---------------------------------------- |
| `npm run dev`, `npm run build:demo`     | Included                                 |
| `VITE_PRESENTER=off npm run build:demo` | Excluded: a hand-over demo without notes |
| API mode (`npm run build`)              | Always excluded                          |

Presenter Tailwind classes are still scanned into the shared stylesheet (about
0.7 KiB gzip of CSS); no presenter JavaScript ships in API builds.
