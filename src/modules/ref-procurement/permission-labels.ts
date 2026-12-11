import { defineTranslations } from '@/shared/i18n/core'

// Permission labels, read only on the access screens; they load with them, not at startup.
defineTranslations(
  'ref-procurement',
  {
    permissionRead: 'View requisitions',
    permissionCreate: 'Raise requisitions',
    permissionEdit: 'Edit a draft requisition',
    permissionSubmit: 'Submit for approval',
    permissionApprove: 'Approve requisitions',
    permissionOrder: 'Choose suppliers and issue orders',
    permissionReceive: 'Receive goods',
  },
  {
    permissionRead: 'عرض طلبات الشراء',
    permissionCreate: 'رفع طلبات شراء',
    permissionEdit: 'تعديل مسودة طلب شراء',
    permissionSubmit: 'الإرسال للاعتماد',
    permissionApprove: 'اعتماد طلبات الشراء',
    permissionOrder: 'اختيار الموردين وإصدار أوامر الشراء',
    permissionReceive: 'استلام البضائع',
  },
)
