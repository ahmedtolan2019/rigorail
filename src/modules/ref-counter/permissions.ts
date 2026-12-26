import type { PermissionDefinition } from '@/shared/auth/model'

export const permissions = {
  read: 'ref-counter.read',
  sell: 'ref-counter.sell',
  refund: 'ref-counter.refund',
} as const
export const counterPermissions: readonly PermissionDefinition[] = [
  { action: permissions.read, labelKey: 'ref-counter:permissionRead' },
  { action: permissions.sell, labelKey: 'ref-counter:permissionSell' },
  { action: permissions.refund, labelKey: 'ref-counter:permissionRefund' },
]
