import type { PermissionDefinition } from '@/shared/auth/model'

export const permissions = {
  read: 'ref-schedule.read',
  /** Book, reschedule and cancel. */
  book: 'ref-schedule.book',
  /** Move cars along the arrival board. */
  operate: 'ref-schedule.operate',
} as const
export const schedulePermissions: readonly PermissionDefinition[] = [
  { action: permissions.read, labelKey: 'ref-schedule:permissionRead' },
  { action: permissions.book, labelKey: 'ref-schedule:permissionBook' },
  { action: permissions.operate, labelKey: 'ref-schedule:permissionOperate' },
]
