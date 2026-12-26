import { useServices } from '@/shared/api/services'
import { useCapabilities, useCapability } from '@/shared/capabilities/hooks'
import { evaluateCapability } from '@/shared/capabilities/model'
import type {
  NavigationEntry,
  NavigationSection,
} from '@/shared/routing/module'
import { modules, referenceScreens } from './modules'

/**
 * Builder reference screens: kept in the source and reachable by URL, but listed in
 * navigation only on the reference dev server (`npm run dev:reference`), so a
 * client demo never shows them. Removing one of these modules needs no edit here.
 * The deep reference modules (`app/reference.ts`) exist only on that server.
 */
const referenceModules = ['design-system', 'compositions']
export { referenceScreens }

// A module contributes one entry, or several when it owns sub-modules.
export const navigation: NavigationEntry[] = modules.flatMap((module) =>
  module.navigation === undefined ||
  (!referenceScreens && referenceModules.includes(module.id))
    ? []
    : Array.isArray(module.navigation)
      ? [...module.navigation]
      : [module.navigation as NavigationEntry],
)
export const navigationSections = [
  { id: 'main', labelKey: 'navMain' },
  { id: 'system', labelKey: 'navSystem' },
  { id: 'reference', labelKey: 'navReference' },
] as const satisfies readonly { id: NavigationSection; labelKey: string }[]

const matches = (to: string, pathname: string) =>
  pathname === to || pathname.startsWith(`${to}/`)
export function isActive(entry: NavigationEntry, pathname: string) {
  const to = entry.link.to ?? ''
  if (!matches(to, pathname)) return false
  // A deeper entry under the same path (/engineering/drawings) wins over its parent (/engineering).
  return !navigation.some(
    (other) =>
      (other.link.to ?? '').length > to.length &&
      matches(other.link.to ?? '', pathname),
  )
}

/**
 * Hides entries the user cannot use. Direct routes still check access themselves.
 * After a session change the previous capabilities stand in until the new ones
 * load, so navigation never blinks empty; the new grants apply at once.
 */
export function useVisible(entry: NavigationEntry) {
  const access = useCapability(entry.requires ?? {}, { keepPrevious: true })
  return !entry.requires || access.status === 'allowed'
}

/** `useVisible` for a list: the entries this person can use, in order. */
export function useVisibleEntries(entries: readonly NavigationEntry[]) {
  const { access } = useServices()
  const allowed = useCapabilities(
    (value) =>
      entries.map(
        (entry) =>
          !entry.requires ||
          evaluateCapability(value, entry.requires).status === 'allowed',
      ),
    { keepPrevious: true },
  ).data
  return entries.filter(
    (entry, index) =>
      allowed?.[index] === true &&
      (!entry.requires?.action ||
        access.decide(entry.requires.action).status === 'allowed'),
  )
}

/**
 * A navigation destination (a tab on phones): its screen shows a title and no back
 * control. Every deeper route (detail, form) is pushed on top of one.
 */
export function isRootScreen(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/'
  return path === '/' || navigation.some((entry) => entry.link.to === path)
}

/** Where Back goes without in-app history: the route one level up. */
export function parentPath(pathname: string) {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean)
  return `/${parts.slice(0, -1).join('/')}`
}
