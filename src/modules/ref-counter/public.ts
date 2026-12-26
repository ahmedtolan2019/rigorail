import { linkOptions } from '@tanstack/react-router'
import { ScanBarcode } from 'lucide-react'
import type { ModuleDefinition } from '@/shared/routing/module'
import { ns } from './i18n'
import { counterPermissions, permissions } from './permissions'
export { counterRoutes } from './routes'

// A deep reference module (docs/pattern-coverage.md, "Deep references"):
// registered only in app/reference.ts, never imported by product modules.
export const counterModule = {
  id: ns,
  navigation: {
    link: linkOptions({ to: '/ref/counter' }),
    labelKey: 'ref-counter:navigation',
    icon: ScanBarcode,
    section: 'reference',
    requires: { action: permissions.read },
  },
  permissions: counterPermissions,
  permissionLabels: () => import('./permission-labels'),
  // Sales by other tills refresh this module's cached lists and records.
  refreshOn: ['ref-counter'],
} satisfies ModuleDefinition
