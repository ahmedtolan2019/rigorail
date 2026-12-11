import type { ModulePresenter } from '@/shared/presenter/model'

// Presenter notes of the deep reference modules (app/reference.ts), loaded by
// registry.ts only when VITE_REFERENCE_SCREENS=true.
export const referencePresenters: readonly ModulePresenter[] = []
