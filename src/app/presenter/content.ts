import { useTranslation } from 'react-i18next'
import {
  localize,
  normalizeRoute,
  type Text,
  type Cycle,
  type GlossaryTerm,
  type ScreenNote,
} from '@/shared/presenter/model'
import { exemptRoutes, presenters } from './registry'

/** Every note keyed by its normalized route. */
export const notes = new Map<string, ScreenNote>(
  presenters.flatMap((presenter) =>
    presenter.screens.map((screen) => [normalizeRoute(screen.route), screen]),
  ),
)
export const glossary = new Map<string, GlossaryTerm>(
  presenters.flatMap((presenter) =>
    (presenter.glossary ?? []).map((term) => [term.id, term]),
  ),
)
export const cycles: readonly Cycle[] = presenters.flatMap(
  (presenter) => presenter.cycles ?? [],
)
export const exemptions = new Map(
  exemptRoutes.map((item) => [normalizeRoute(item.route), item.reason]),
)

export function cycleById(id: string | undefined) {
  return cycles.find((cycle) => cycle.id === id)
}

/** Deepest route with a note (or exemption) among the matched route paths. */
export function screenFor(routes: readonly string[]) {
  for (const route of [...routes].reverse().map(normalizeRoute)) {
    const note = notes.get(route)
    if (note) return { route, note }
    const reason = exemptions.get(route)
    if (reason) return { route, reason }
  }
  return undefined
}

/** Localizes note text to the current app language. */
export function useLocalize() {
  const { i18n } = useTranslation()
  return (text: Text) => localize(text, i18n.language)
}
