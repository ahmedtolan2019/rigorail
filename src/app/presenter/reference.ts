import type { ModulePresenter } from '@/shared/presenter/model'
import caseFilePresenter from '@/modules/ref-case-file/presenter'
import counterPresenter from '@/modules/ref-counter/presenter'
import procurementPresenter from '@/modules/ref-procurement/presenter'
import schedulePresenter from '@/modules/ref-schedule/presenter'

// Presenter notes of the deep reference modules (app/reference.ts), loaded by
// registry.ts only when VITE_REFERENCE_SCREENS=true.
export const referencePresenters: readonly ModulePresenter[] = [
  caseFilePresenter,
  counterPresenter,
  procurementPresenter,
  schedulePresenter,
]
