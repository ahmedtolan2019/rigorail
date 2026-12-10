import type { ModulePresenter } from '@/shared/presenter/model'
import requests from '@/modules/requests/presenter'
import reports from '@/modules/reports/presenter'

// Every module presenter, in the same order as app/modules.ts. Only presenter code
// imports this file, and only demo builds load presenter code (docs/presenter.md).
export const presenters: readonly ModulePresenter[] = [requests, reports]

/** Routed screens deliberately without a note; the coverage test accepts these. */
export const exemptRoutes: readonly { route: string; reason: string }[] = [
  {
    route: '/appearance',
    reason: 'Template preference screen, not part of a client story.',
  },
  {
    route: '/access',
    reason:
      'Permission reference screen for builders, not part of a client story.',
  },
  {
    route: '/account',
    reason: 'Standard account settings; explain only when asked.',
  },
  {
    route: '/design-system',
    reason:
      'Builder reference for tokens and components; never shown to clients.',
  },
  {
    route: '/compositions',
    reason:
      'Builder reference screens with sample data; never shown to clients.',
  },
]
