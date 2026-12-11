import { defineTranslations } from '@/shared/i18n/core'

// Eager strings: navigation only. Page strings live in messages.ts.
export const ns = defineTranslations(
  'ref-case-file',
  { navigation: 'Customer files' },
  { navigation: 'ملفات العملاء' },
)
