import { readFileSync } from 'node:fs'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import { parseEnvironment } from './src/shared/config/env.ts'
import { appConfig } from './src/app/config.ts'
import {
  fillIdentity,
  primaryColor,
  webAppManifest,
} from './src/app/web-app.ts'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * The app's name, description and storage id live only in src/app/config.ts:
 * this fills them into index.html and serves (dev) or emits (build) the web
 * manifest, with the theme color read from the brand's --primary token.
 */
function appIdentity(): Plugin {
  let base = '/'
  const manifest = () =>
    JSON.stringify(
      webAppManifest(
        appConfig,
        primaryColor(readFileSync('src/index.css', 'utf8')),
      ),
      null,
      2,
    )
  return {
    name: 'app-identity',
    configResolved(config) {
      base = config.base
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== `${base}manifest.webmanifest`)
          return next()
        response.setHeader('Content-Type', 'application/manifest+json')
        response.end(manifest())
      })
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => ({
        html: fillIdentity(html, appConfig),
        tags: [
          {
            tag: 'link',
            attrs: { rel: 'manifest', href: `${base}manifest.webmanifest` },
            injectTo: 'head',
          },
        ],
      }),
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.webmanifest',
        source: manifest(),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    appIdentity(),
    {
      name: 'validate-public-environment',
      configResolved(config) {
        if (config.command === 'build')
          parseEnvironment({
            ...loadEnv(config.mode, config.envDir),
            ...process.env,
          })
      },
    },
  ],
  // Deploy under a subpath with VITE_BASE_PATH=/repo-name/ (GitHub Pages).
  base: process.env.VITE_BASE_PATH || '/',
  build: {
    manifest: true,
    // zod builders (z.object, z.enum, …) only build schema objects, so a schema module whose
    // exports nothing at startup uses is dropped from the startup bundle.
    rolldownOptions: { treeshake: { manualPureFunctions: ['z'] } },
  },
  // Scan every module, including lazy routes, so the dev server pre-bundles all
  // dependencies at startup instead of re-optimizing and reloading the page the
  // first time a lazy chunk (charts, grids, exports) needs a new package.
  optimizeDeps: {
    entries: ['index.html', 'src/**/*.{ts,tsx}', '!src/**/*.test.{ts,tsx}'],
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
