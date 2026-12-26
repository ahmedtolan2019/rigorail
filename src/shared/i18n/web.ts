import { initReactI18next } from 'react-i18next'
import i18n from './core'

// The browser binding of the shared i18n instance: React hooks, <html lang/dir>
// and the saved language. Imported once by main.tsx (and the test setup).
initReactI18next.init(i18n)

let storageKey = 'rigorail:language'

function applyLanguage(value: string) {
  document.documentElement.lang = value
  document.documentElement.dir = i18n.dir(value)
  try {
    localStorage.setItem(storageKey, value)
  } catch {
    /* Session language still works. */
  }
}
i18n.on('languageChanged', applyLanguage)

export function configureLocale(appId: string) {
  storageKey = `${appId}:language`
  let saved: string | null = null
  try {
    saved = localStorage.getItem(storageKey)
  } catch {
    /* Storage is optional. */
  }
  const language =
    saved === 'en' || saved === 'ar'
      ? saved
      : navigator.language.startsWith('ar')
        ? 'ar'
        : 'en'
  void i18n.changeLanguage(language)
}
