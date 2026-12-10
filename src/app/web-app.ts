// Build-time identity of the installable web app, read by vite.config.ts: the page
// title and meta tags in index.html and the web manifest all come from appConfig
// and the brand's primary color token, so the name lives in one place.
// No imports: Vite loads this file while reading its own config.

/** The fields of `appConfig` that name the app. */
interface Identity {
  id: string
  name: string
  description: string
}

/** The default brand's `--primary` in `src/index.css` (the phone's theme color). */
export function primaryColor(css: string) {
  const primary = /:root \{[^}]*?--primary: (#[0-9a-f]{6});/s.exec(css)?.[1]
  if (!primary) throw new Error('src/index.css has no :root --primary color')
  return primary
}

const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

/** Fills `%APP_ID%`, `%APP_NAME%` and `%APP_DESCRIPTION%` in index.html. */
export function fillIdentity(html: string, app: Identity) {
  return html
    .replaceAll('%APP_ID%', escape(app.id))
    .replaceAll('%APP_NAME%', escape(app.name))
    .replaceAll('%APP_DESCRIPTION%', escape(app.description))
}

/** `manifest.webmanifest`: installable, no service worker. */
export function webAppManifest(app: Identity, themeColor: string) {
  return {
    name: app.name,
    short_name: app.name,
    description: app.description,
    id: './',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: themeColor,
    icons: [192, 512].map((size) => ({
      src: `icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose: 'any maskable',
    })),
  }
}
