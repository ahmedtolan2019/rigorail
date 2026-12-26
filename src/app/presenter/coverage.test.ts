import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'
import {
  isRouteCondition,
  normalizeRoute,
  targetOf,
  type Cycle,
  type ScreenNote,
  type Target,
} from '@/shared/presenter/model'
import { router } from '../router'
import { exemptRoutes, presenters } from './registry'

// `npm run check:presenter` (and `build:demo`) run this file. Each failure names
// the file to fix; see docs/presenter.md.

interface RouteNode {
  fullPath: string
  options: { component?: unknown }
  children?: unknown
}
const routes = Object.values(router.routesById as Record<string, RouteNode>)
const leaves = routes
  .filter(
    (route) =>
      route.options.component &&
      !(Array.isArray(route.children) && route.children.length) &&
      route.fullPath !== '/',
  )
  .map((route) => normalizeRoute(route.fullPath))
const known = new Set(routes.map((route) => normalizeRoute(route.fullPath)))
const notes = presenters.flatMap((presenter) =>
  presenter.screens.map((screen) => ({ module: presenter.module, screen })),
)
const noteFor = new Map<string, ScreenNote>(
  notes.map(({ screen }) => [normalizeRoute(screen.route), screen]),
)
const cycles = presenters.flatMap((presenter) =>
  (presenter.cycles ?? []).map((cycle) => ({
    module: presenter.module,
    cycle,
  })),
)
const where = (module: string) => `src/modules/${module}/presenter.ts`

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(file)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [file]
      : []
  })
}
// Guide ids must appear literally, so a search for the id finds its control.
const guides = new Set(
  sourceFiles(path.resolve(import.meta.dirname, '../..')).flatMap((file) =>
    [
      ...readFileSync(file, 'utf8').matchAll(
        /data-guide=(?:"([^"]+)"|\{\s*['"]([^'"]+)['"]\s*\})/g,
      ),
    ].map((match) => match[1] ?? match[2]!),
  ),
)

function targetsOf(cycle: Cycle) {
  return cycle.steps.flatMap((step) => {
    const list: Target[] = []
    if (step.target) list.push(step.target)
    if (step.until && !isRouteCondition(step.until)) list.push(step.until)
    return list.map((target) => ({
      step: step.id,
      guide: targetOf(target).guide,
    }))
  })
}
/** Routes a cycle shows: ensured routes, navigations and route conditions. */
function visited(cycle: Cycle) {
  return cycle.steps.flatMap((step) =>
    [
      step.route,
      step.action?.type === 'navigate' ? step.action.to : undefined,
      isRouteCondition(step.until) ? step.until.route : undefined,
    ]
      .filter((route): route is string => Boolean(route))
      .map((route) => ({ step: step.id, route: normalizeRoute(route) })),
  )
}

test('every routed screen has a presenter note or a documented exemption', () => {
  const exempt = new Set(exemptRoutes.map((item) => normalizeRoute(item.route)))
  const missing = leaves.filter(
    (route) => !noteFor.has(route) && !exempt.has(route),
  )
  expect(
    missing.map(
      (route) =>
        `${route}: add a ScreenNote to the owning module's presenter.ts or list it in exemptRoutes (src/app/presenter/registry.ts)`,
    ),
  ).toEqual([])
  expect(
    [...exempt]
      .filter((route) => !known.has(route))
      .map(
        (route) =>
          `${route}: exempt route does not exist; remove it from exemptRoutes`,
      ),
  ).toEqual([])
})

test('every note and cycle route exists', () => {
  const problems = [
    ...notes
      .filter(({ screen }) => !known.has(normalizeRoute(screen.route)))
      .map(
        ({ module, screen }) =>
          `${where(module)}: note route ${screen.route} is not a registered route`,
      ),
    ...cycles.flatMap(({ module, cycle }) =>
      visited(cycle)
        .filter(({ route }) => !known.has(route))
        .map(
          ({ step, route }) =>
            `${where(module)}: cycle ${cycle.id} step ${step} uses unknown route ${route}`,
        ),
    ),
  ]
  expect(problems).toEqual([])
})

test('no note still holds the text a new module is scaffolded with', () => {
  const left = notes
    .filter(({ screen }) => JSON.stringify(screen).includes('TODO'))
    .map(
      ({ module, screen }) =>
        `${where(module)}: ${screen.route} still says TODO`,
    )
  expect(left).toEqual([])
})

test('notes are unique per route and glossary terms are defined', () => {
  const defined = new Set(
    presenters.flatMap((presenter) =>
      (presenter.glossary ?? []).map((term) => term.id),
    ),
  )
  const seen = new Set<string>()
  const problems: string[] = []
  for (const { module, screen } of notes) {
    const route = normalizeRoute(screen.route)
    if (seen.has(route))
      problems.push(`${where(module)}: second note for ${screen.route}`)
    seen.add(route)
    if ((screen.show?.length ?? 0) > 3)
      problems.push(
        `${where(module)}: ${screen.route} lists more than 3 "show" items`,
      )
    for (const term of screen.terms ?? [])
      if (!defined.has(term))
        problems.push(
          `${where(module)}: ${screen.route} uses undefined glossary term "${term}"`,
        )
  }
  expect(problems).toEqual([])
})

test('every cycle target is a literal data-guide id in src', () => {
  const ids = new Set<string>()
  const problems: string[] = []
  for (const { module, cycle } of cycles) {
    if (ids.has(cycle.id))
      problems.push(`${where(module)}: duplicate cycle id ${cycle.id}`)
    ids.add(cycle.id)
    for (const { step, guide } of targetsOf(cycle))
      if (!guides.has(guide))
        problems.push(
          `${where(module)}: cycle ${cycle.id} step ${step} targets data-guide="${guide}", which no source file declares`,
        )
  }
  expect(problems).toEqual([])
})

test('hero screens are in a cycle and cycles never open sidebar screens', () => {
  const shown = new Set(
    cycles.flatMap(({ cycle }) => visited(cycle).map((item) => item.route)),
  )
  const problems = [
    ...notes
      .filter(
        ({ screen }) =>
          screen.tier === 'hero' && !shown.has(normalizeRoute(screen.route)),
      )
      .map(
        ({ module, screen }) =>
          `${where(module)}: hero screen ${screen.route} is in no cycle; add it to a cycle (route, navigate or until) or lower its tier`,
      ),
    ...cycles.flatMap(({ module, cycle }) =>
      visited(cycle)
        .filter(({ route }) => noteFor.get(route)?.tier === 'sidebar')
        .map(
          ({ step, route }) =>
            `${where(module)}: cycle ${cycle.id} step ${step} opens sidebar screen ${route}; sidebar screens are not opened live`,
        ),
    ),
  ]
  expect(problems).toEqual([])
})
