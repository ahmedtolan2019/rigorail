import { composePermissionCatalog } from '@/shared/auth/model'
import type { ModuleDefinition } from '@/shared/routing/module'
import { requestsModule, requestRoutes } from '@/modules/requests/public'
import { reportsModule, reportRoutes } from '@/modules/reports/public'
import { appearanceModule, appearanceRoutes } from '@/modules/appearance/public'
import { accessModule, accessRoutes } from '@/modules/access/public'
import { accountModule, accountRoutes } from '@/modules/account/public'
import {
  compositionsModule,
  compositionRoutes,
} from '@/modules/compositions/public'
import {
  designSystemModule,
  designSystemRoutes,
} from '@/modules/design-system/public'
import type { referenceRoutes } from './reference'

/**
 * Builder reference screens are listed only on the reference dev server
 * (`npm run dev:reference`, VITE_REFERENCE_SCREENS=true). The deep reference
 * modules (`modules/ref-*`) are registered only then: other builds, client demos
 * included, never contain them.
 */
export const referenceScreens =
  import.meta.env.VITE_REFERENCE_SCREENS === 'true'
// Loaded on demand so builds where the flag is constant false drop the reference
// modules, their strings and their pages entirely.
const reference = referenceScreens ? await import('./reference') : undefined

// The single place where modules are enabled. Add a module here in both lists:
// definitions drive navigation and permissions, routes keep the router fully typed.
// router.test.ts checks that every navigation entry resolves to a registered route.
export const modules: readonly ModuleDefinition[] = [
  requestsModule,
  reportsModule,
  appearanceModule,
  accessModule,
  accountModule,
  designSystemModule,
  compositionsModule,
  ...(reference?.referenceModules ?? []),
]
export const moduleRoutes = [
  ...requestRoutes,
  ...reportRoutes,
  ...appearanceRoutes,
  ...accessRoutes,
  ...accountRoutes,
  ...designSystemRoutes,
  ...compositionRoutes,
  // Typed as always present so the reference modules' own typed links compile;
  // at runtime they exist only with VITE_REFERENCE_SCREENS=true.
  ...((reference?.referenceRoutes ?? []) as typeof referenceRoutes),
] as const
export const permissionCatalog = composePermissionCatalog(modules)
