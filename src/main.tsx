import { AppErrorBoundary } from './shared/ui/error-boundary'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { configureLocale } from './shared/i18n/web'
import { configureDocumentTitle } from './shared/hooks/use-document-title'
import { appConfig } from './app/config'
import { configureBrand } from './shared/brand/brand'
import { Bootstrap } from './app/bootstrap'
import { reportError, reportGlobalErrors } from './shared/observability/report'
import { recoverFromStaleDeploys } from './shared/observability/stale-deploy'
import { reportWebVitals } from './shared/observability/analytics'
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import notoArabic from '@fontsource-variable/noto-sans-arabic/files/noto-sans-arabic-arabic-wght-normal.woff2?url'
// Install production services here: configureErrorReporting(sink) for errors and
// configureAnalytics(sink) for product events and Web Vitals (after consent).
reportGlobalErrors()
reportWebVitals()
recoverFromStaleDeploys()
configureLocale(appConfig.id)
// Fetch the first paint's fonts with the scripts instead of after CSS layout:
// Latin always, Arabic only when the page starts in Arabic.
for (const href of document.documentElement.lang === 'ar'
  ? [interLatin, notoArabic]
  : [interLatin]) {
  const link = document.createElement('link')
  Object.assign(link, {
    rel: 'preload',
    as: 'font',
    type: 'font/woff2',
    href,
    crossOrigin: 'anonymous',
  })
  document.head.append(link)
}
configureDocumentTitle(appConfig.name)
// Before the first render, so the splash already shows a custom logo.
configureBrand({ ...appConfig.brand, name: appConfig.name })
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary
      onError={(error) => reportError(error, { source: 'render' })}
    >
      <Bootstrap />
    </AppErrorBoundary>
  </StrictMode>,
)
