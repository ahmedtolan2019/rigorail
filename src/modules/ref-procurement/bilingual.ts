// Web-only: a React hook reading the i18next language.
import { useTranslation } from 'react-i18next'
import type { Bilingual } from './schema'

/** Catalog text in the reader's language. */
export function useBilingual() {
  const { i18n } = useTranslation()
  return (text: Bilingual) => (i18n.language === 'ar' ? text.ar : text.en)
}
