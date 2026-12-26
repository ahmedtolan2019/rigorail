import { defineTranslations } from '@/shared/i18n/core'

// Permission labels, read only on the access screens; they load with them, not at startup.
defineTranslations(
  'ref-counter',
  {
    permissionRead: 'View sales',
    permissionSell: 'Sell at the counter',
    permissionRefund: 'Take returns and refund',
  },
  {
    permissionRead: 'عرض المبيعات',
    permissionSell: 'البيع في نقطة البيع',
    permissionRefund: 'استلام المرتجعات ورد المبالغ',
  },
)
