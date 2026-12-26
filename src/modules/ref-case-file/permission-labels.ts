import { defineTranslations } from '@/shared/i18n/core'

// Permission labels, read only on the access screens; they load with them, not at startup.
defineTranslations(
  'ref-case-file',
  {
    permissionRead: 'View customer files',
    permissionRecordVisit: 'Record a visit',
    permissionAnnotate: 'Add notes and files',
  },
  {
    permissionRead: 'عرض ملفات العملاء',
    permissionRecordVisit: 'تسجيل زيارة',
    permissionAnnotate: 'إضافة ملاحظات وملفات',
  },
)
