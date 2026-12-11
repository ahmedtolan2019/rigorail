import type { DemoDomainFactory } from '../kit/domain'
import { createCaseFiles } from './case-files'
import { createCounter } from './counter'
import { procurementDomain } from './procurement'
import { createScheduleDomain } from './schedule'

/**
 * Demo backends of the deep reference modules (app/reference.ts). `app/runtime.ts`
 * adds them to the transport only when VITE_REFERENCE_SCREENS=true, so client demo
 * builds never contain them. Each file holds its handlers and deterministic seed.
 */
export const referenceDomains: readonly DemoDomainFactory[] = [
  createCaseFiles,
  createCounter,
  procurementDomain,
  createScheduleDomain,
]
