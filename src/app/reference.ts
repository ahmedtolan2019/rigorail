import type { ModuleDefinition } from '@/shared/routing/module'
import { caseFileModule, caseFileRoutes } from '@/modules/ref-case-file/public'
import { counterModule, counterRoutes } from '@/modules/ref-counter/public'
import {
  procurementModule,
  procurementRoutes,
} from '@/modules/ref-procurement/public'
import { scheduleModule, scheduleRoutes } from '@/modules/ref-schedule/public'

/**
 * Deep reference modules (`src/modules/ref-*`): complete business flows kept as
 * examples for agents and designers, never part of a client product. Only
 * `modules.ts` loads this file, and only when VITE_REFERENCE_SCREENS=true
 * (`npm run dev:reference`), so other builds, client demos included, drop them.
 * Their presenter notes load from `presenter/reference.ts` and their demo backends
 * from `demo/reference/index.ts` behind the same flag. Nothing else may import
 * a `ref-*` module (check:architecture).
 */
export const referenceModules: readonly ModuleDefinition[] = [
  caseFileModule,
  counterModule,
  procurementModule,
  scheduleModule,
]
export const referenceRoutes = [
  ...caseFileRoutes,
  ...counterRoutes,
  ...procurementRoutes,
  ...scheduleRoutes,
] as const
