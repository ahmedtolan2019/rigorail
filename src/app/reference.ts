import type { ModuleDefinition } from '@/shared/routing/module'

/**
 * Deep reference modules (`src/modules/ref-*`): complete business flows kept as
 * examples for agents and designers, never part of a client product. Only
 * `modules.ts` loads this file, and only when VITE_REFERENCE_SCREENS=true
 * (`npm run dev:reference`), so other builds, client demos included, drop them.
 * Their presenter notes load from `presenter/reference.ts` and their demo backends
 * from `demo/reference/index.ts` behind the same flag. Nothing else may import
 * a `ref-*` module (check:architecture).
 */
export const referenceModules: readonly ModuleDefinition[] = []
export const referenceRoutes = [] as const
