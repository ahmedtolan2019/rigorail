import type { PermissionDefinition } from '@/shared/auth/model'

export const permissions = {
  read: 'ref-procurement.read',
  create: 'ref-procurement.create',
  edit: 'ref-procurement.edit',
  submit: 'ref-procurement.submit',
  approve: 'ref-procurement.approve',
  order: 'ref-procurement.order',
  receive: 'ref-procurement.receive',
} as const
export const procurementPermissions: readonly PermissionDefinition[] = [
  { action: permissions.read, labelKey: 'ref-procurement:permissionRead' },
  { action: permissions.create, labelKey: 'ref-procurement:permissionCreate' },
  {
    action: permissions.edit,
    labelKey: 'ref-procurement:permissionEdit',
    resource: true,
  },
  {
    action: permissions.submit,
    labelKey: 'ref-procurement:permissionSubmit',
    resource: true,
  },
  {
    action: permissions.approve,
    labelKey: 'ref-procurement:permissionApprove',
    resource: true,
  },
  {
    action: permissions.order,
    labelKey: 'ref-procurement:permissionOrder',
    resource: true,
  },
  {
    action: permissions.receive,
    labelKey: 'ref-procurement:permissionReceive',
    resource: true,
  },
]
