import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appConfig } from './config'
import { fillIdentity, primaryColor, webAppManifest } from './web-app'

// The app is named once, in appConfig: vite.config.ts fills index.html and builds
// the web manifest from it, with the brand's primary color as the theme color.
describe('installable app identity', () => {
  const css = readFileSync('src/index.css', 'utf8')
  const manifest = webAppManifest(appConfig, primaryColor(css))
  const html = fillIdentity(readFileSync('index.html', 'utf8'), appConfig)

  it('names the app like appConfig everywhere', () => {
    expect(manifest.name).toBe(appConfig.name)
    expect(manifest.short_name).toBe(appConfig.name)
    expect(manifest.description).toBe(appConfig.description)
    expect(html).toContain(
      `name="apple-mobile-web-app-title" content="${appConfig.name}"`,
    )
    expect(html).toContain(`<title>${appConfig.name}</title>`)
    expect(html).toContain(`data-app="${appConfig.id}"`)
    expect(html).not.toMatch(/%APP_[A-Z]+%/)
    // No hand-written copy of the name is left to drift.
    const source = readFileSync('index.html', 'utf8')
    expect(source).not.toContain(appConfig.name)
    expect(readFileSync('public/theme-init.js', 'utf8')).not.toContain(
      `'${appConfig.id}:`,
    )
  })

  it('escapes names for HTML', () => {
    expect(
      fillIdentity('<title>%APP_NAME%</title>', {
        id: 'a',
        name: 'Tom & "Co" <x>',
        description: '',
      }),
    ).toBe('<title>Tom &amp; &quot;Co&quot; &lt;x&gt;</title>')
  })

  it('uses the default brand primary as the theme color', () => {
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/)
    expect(css).toContain(`--primary: ${manifest.theme_color};`)
  })

  it('ships 192 and 512 icons under 60 KB', () => {
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual([
      '192x192',
      '512x512',
    ])
    for (const icon of manifest.icons)
      expect(readFileSync(`public/${icon.src}`).byteLength).toBeLessThan(
        60 * 1024,
      )
  })
})
