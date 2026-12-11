import { defineTranslations } from '@/shared/i18n/core'

// Permission labels, read only on the access screens; they load with them, not at startup.
defineTranslations(
  'ref-schedule',
  {
    permissionRead: 'View bookings',
    permissionBook: 'Book, reschedule and cancel',
    permissionOperate: 'Move cars on the arrival board',
  },
  {
    permissionRead: 'عرض الحجوزات',
    permissionBook: 'الحجز وإعادة الجدولة والإلغاء',
    permissionOperate: 'تحريك السيارات على لوحة الوصول',
  },
)
