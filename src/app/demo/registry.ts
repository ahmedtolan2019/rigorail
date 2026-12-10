import type { DemoDomainFactory } from './kit/domain'

// Demo backends of product domains, one line each: `src/app/demo/<domain>/handlers.ts`
// exports `createHandlers`. The transport asks them in order before its reference
// handlers. `npm run module:create` adds a line and `module:remove` deletes it.
export const demoDomains: readonly DemoDomainFactory[] = []
