/**
 * Presenter metadata: per-screen notes, glossary and guided cycles that explain a
 * client demo. Pure data, no React and no runtime state, so it can be read by the
 * presenter panel, its coverage test and, later, a native app's in-app tour.
 * Only `modules/<id>/presenter.ts` and `app/presenter/**` may import this file.
 * See docs/presenter.md.
 */

/** Marks presenter code; `check:production` asserts API builds never contain it. */
export const PRESENTER_SENTINEL = 'rigorail-presenter'

/** Plain text, or the same text in both app languages. */
export type Text = string | { ar: string; en: string }

/**
 * - `hero`: part of a cycle; the story of the demo.
 * - `safe`: fine to open live when the client asks.
 * - `sidebar`: shows scope only; do not open it live.
 */
export type Tier = 'hero' | 'safe' | 'sidebar'

export interface ScreenNote {
  /** Full route path as registered, for example '/requests/$requestId'. */
  route: string
  title: Text
  /** What the screen does, in client language, one or two sentences. */
  does: Text
  /** The client problem it solves. */
  value: Text
  tier: Tier
  /** At most three things to click or point at. */
  show?: Text[]
  wow?: Text
  /** Glossary term ids. */
  terms?: string[]
  questions?: { q: Text; a: Text }[]
  /** Assumptions phrased as client facts, until the client confirms them. */
  bets?: { claim: Text; status: 'unconfirmed' | 'confirmed' }[]
}

export interface GlossaryTerm {
  id: string
  term: Text
  meaning: Text
  example: Text
}

/** A `data-guide` id; `text` narrows among several matches by visible text. */
export type Target = string | { guide: string; text?: Text }

export type StepAction =
  | { type: 'click' }
  | { type: 'fill'; value: Text }
  /** Open the target picker and pick the option with this visible text. */
  | { type: 'choose'; option: Text }
  | { type: 'navigate'; to: string }

export interface CycleStep {
  id: string
  /** What is happening, safe for the client to read. */
  caption: Text
  /** Why it matters to the client, safe for the client to read. */
  why?: Text
  /** Presenter-only line, shown in the panel and notes window. */
  say?: Text
  /** Ensure this route before the step: a path, or a route pattern already on screen. */
  route?: string
  /** Switch the demo persona before the step. */
  persona?: string
  target?: Target
  /** Omitted: an explain-only step. */
  action?: StepAction
  /** Done condition after the action; default: the next step's target appears. */
  until?: Target | { route: string }
}

export interface Cycle {
  id: string
  title: Text
  summary: Text
  steps: CycleStep[]
}

export interface ModulePresenter {
  module: string
  screens: ScreenNote[]
  glossary?: GlossaryTerm[]
  cycles?: Cycle[]
}

/** Identity helper that keeps literal types while checking the shape. */
export function definePresenter<const T extends ModulePresenter>(
  presenter: T,
): T {
  return presenter
}

/** Picks the text for a language; plain strings are shared by both. */
export function localize(text: Text, language: string): string {
  return typeof text === 'string' ? text : language === 'ar' ? text.ar : text.en
}

/** Normalizes a target to its guide id and optional narrowing text. */
export function targetOf(target: Target): { guide: string; text?: Text } {
  return typeof target === 'string' ? { guide: target } : target
}

/** Route paths compare without a trailing slash ('/requests/' is '/requests'). */
export function normalizeRoute(route: string) {
  return route.length > 1 ? route.replace(/\/+$/, '') : route
}

/** True when a step's done condition is a route rather than a target. */
export function isRouteCondition(
  until: CycleStep['until'],
): until is { route: string } {
  return typeof until === 'object' && 'route' in until
}
