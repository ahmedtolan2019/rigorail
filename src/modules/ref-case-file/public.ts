import { linkOptions } from '@tanstack/react-router'
import { FolderOpen } from 'lucide-react'
import type { ModuleDefinition } from '@/shared/routing/module'
import { ns } from './i18n'
import { caseFilePermissions, permissions } from './permissions'
export { caseFileRoutes } from './routes'

// Deep reference module: registered only in app/reference.ts (reference server).
export const caseFileModule = {
  id: ns,
  navigation: {
    link: linkOptions({ to: '/ref/case-files', search: {} }),
    labelKey: 'ref-case-file:navigation',
    icon: FolderOpen,
    section: 'reference',
    requires: { action: permissions.read },
  },
  permissions: caseFilePermissions,
  permissionLabels: () => import('./permission-labels'),
  refreshOn: ['ref-case-file'],
} satisfies ModuleDefinition
