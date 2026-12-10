import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appConfig } from './config'

// The web manifest and the phone meta tags are static files; keep them naming the
// app as appConfig does, and the theme color on the brand's primary color.
describe('installable app identity', () => {
  const manifest = JSON.parse(
    readFileSync('public/manifest.webmanifest', 'utf8'),
  ) as Record<string, unknown>
  const html = readFileSync('index.html', 'utf8')
  const css = readFileSync('src/index.css', 'utf8')

  it('names the app like appConfig', () => {
    expect(manifest.name).toBe(appConfig.name)
    expect(manifest.short_name).toBe(appConfig.name)
    expect(html).toContain(
      `name="apple-mobile-web-app-title" content="${appConfig.name}"`,
    )
    expect(html).toContain(`<title>${appConfig.name}</title>`)
  })

  it('uses the default brand primary as the theme color', () => {
    const primary = /:root \{[^}]*?--primary: (#[0-9a-f]{6});/s.exec(css)?.[1]
    expect(primary).toBeDefined()
    expect(manifest.theme_color).toBe(primary)
  })

  it('ships 192 and 512 icons under 60 KB', () => {
    const icons = manifest.icons as { src: string; sizes: string }[]
    expect(icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512'])
    for (const icon of icons)
      expect(readFileSync(`public/${icon.src}`).byteLength).toBeLessThan(
        60 * 1024,
      )
  })
})
