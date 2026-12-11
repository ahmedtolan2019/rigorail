import { defineTranslations } from '@/shared/i18n/core'

// Eager strings: navigation only. Page strings live in messages.ts.
export const ns = defineTranslations(
  'ref-counter',
  { navigation: 'Counter' },
  { navigation: 'نقطة البيع' },
)
