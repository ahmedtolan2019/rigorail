import { linkOptions } from '@tanstack/react-router'
import { ShoppingCart } from 'lucide-react'
import type { ModuleDefinition } from '@/shared/routing/module'
import { ns } from './i18n'
import { permissions, procurementPermissions } from './permissions'
export { procurementRoutes } from './routes'

// A deep reference module (docs/pattern-coverage.md, "Deep references"). Only
// src/app/reference.ts registers it, on the reference dev server.
export const procurementModule = {
  id: ns,
  navigation: {
    link: linkOptions({ to: '/ref/procurement', search: {} }),
    labelKey: 'ref-procurement:navigation',
    icon: ShoppingCart,
    section: 'reference',
    requires: { action: permissions.read },
  },
  permissions: procurementPermissions,
  permissionLabels: () => import('./permission-labels'),
  refreshOn: ['ref-procurement'],
} satisfies ModuleDefinition
