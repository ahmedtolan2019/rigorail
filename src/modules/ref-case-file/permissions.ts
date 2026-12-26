import type { PermissionDefinition } from '@/shared/auth/model'

export const permissions = {
  read: 'ref-case-file.read',
  recordVisit: 'ref-case-file.record-visit',
  annotate: 'ref-case-file.annotate',
} as const
export const caseFilePermissions: readonly PermissionDefinition[] = [
  { action: permissions.read, labelKey: 'ref-case-file:permissionRead' },
  {
    action: permissions.recordVisit,
    labelKey: 'ref-case-file:permissionRecordVisit',
  },
  {
    action: permissions.annotate,
    labelKey: 'ref-case-file:permissionAnnotate',
  },
]
