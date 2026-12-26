#!/usr/bin/env node
// Assembles the site GitHub Pages serves at /rigorail/: this landing page at the
// root and a finished demo build under demo/. See README.md in this folder.
import {
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { layerMaps, tangleMaps } from './maps.mjs'

export const siteUrl = 'https://ahmedtolan2019.github.io/rigorail/'
export const basePath = new URL(siteUrl).pathname

const here = fileURLToPath(new URL('./', import.meta.url))
const repository = path.join(here, '../..')
export const output = path.join(here, 'dist')
const read = (file) => readFileSync(path.join(here, file), 'utf8')
const readRepository = (file) =>
  readFileSync(path.join(repository, file), 'utf8')

/** Like `replace`, but a mark that is missing stops the build. */
function swap(html, mark, text) {
  if (!html.includes(mark)) throw new Error(`Nothing to replace: ${mark}`)
  return html.replace(mark, () => text)
}

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`)

/** Every composition in catalog order, with the English name the demo shows. */
export async function compositions() {
  const { compositionViews } = await import(
    pathToFileURL(path.join(repository, 'src/modules/compositions/views.ts'))
  )
  // messages.ts imports through the app's aliases, so read the names as text.
  // English comes first in the file.
  const messages = readRepository('src/modules/compositions/messages.ts')
  return compositionViews.map((view) => {
    const name = messages.match(
      new RegExp(`^ {4}(?:'${view}'|${view}):\\s+(['"])(.+)\\1,$`, 'm'),
    )?.[2]
    if (!name) throw new Error(`No English name for composition ${view}`)
    return { view, name: name.replaceAll('–', '-') }
  })
}

// Shown large; the others follow as links with their names.
const shown = [
  'approval-chain',
  'reconciliation',
  'report-builder',
  'kanban',
  'permission-matrix',
  'quote-builder',
]

const picture = (view) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="img/screens/${view}-dark.webp"><img src="img/screens/${view}-light.webp" width="912" height="570" loading="lazy" alt=""></picture>`

async function screens() {
  const all = (await compositions()).map(({ view, name }, index) => ({
    view,
    name: escapeHtml(name),
    // The first view is the page's default and carries no search parameter.
    link: `demo/compositions${index ? `?view=${view}` : ''}`,
  }))
  const tiles = shown.map((view) => {
    const screen = all.find((item) => item.view === view)
    if (!screen) throw new Error(`No composition ${view}`)
    return `<li><a href="${screen.link}">${picture(view)}<span>${screen.name}</span></a></li>`
  })
  const names = all
    .filter(({ view }) => !shown.includes(view))
    .map(({ link, name }) => `<a href="${link}">${name}</a>`)
  return { tiles: tiles.join('\n'), names: `${names.join(', ')}.` }
}

/** The steps of `npm run check` in order; a script that only chains is replaced. */
export function checks() {
  const { scripts } = JSON.parse(readRepository('package.json'))
  const expand = (name) => {
    const parts = scripts[name].split(' && ')
    return parts.every((part) => /^npm (run )?[\w:-]+$/.test(part))
      ? parts.flatMap((part) => expand(part.replace(/^npm (run )?/, '')))
      : [name]
  }
  return expand('check')
}

const withStyles = (html) =>
  swap(
    html,
    '<link rel="stylesheet" href="styles.css" />',
    `<style>\n${read('styles.css')}</style>`,
  )

export async function landingPage() {
  const { tiles, names } = await screens()
  const parts = {
    tangle: tangleMaps(),
    layers: layerMaps(),
    line: checks()
      .map((name) => `<li><code>${name}</code></li>`)
      .join('\n'),
    tiles,
    names,
  }
  return withStyles(
    Object.entries(parts).reduce(
      (html, [mark, text]) => swap(html, `<!-- ${mark} -->`, text),
      read('index.html'),
    ),
  )
}

/**
 * The demo's index.html with its own words for people and link previews. Search
 * engines get `noindex`: hundreds of screens of sample data would otherwise
 * compete with the landing page for the project's name.
 */
export function demoPage(html) {
  const title = 'Rigorail live demo'
  const description =
    'Use the Rigorail template in your browser: requests, reports, access control and 42 screen compositions with local sample data. No account needed.'
  return swap(
    swap(html, '<title>Rigorail</title>', `<title>${title}</title>`),
    '<meta name="description" content="Rigorail: vibe coding with engineered React frontends." />',
    `<meta name="description" content="${description}" />
    <meta name="robots" content="noindex, follow" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Rigorail" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${siteUrl}og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />`,
  )
}

export function fallbackPage(demo) {
  return swap(
    demo,
    '<meta charset="UTF-8" />',
    `<meta charset="UTF-8" />\n    <script>\n${read('redirect.js')}</script>`,
  )
}

/** Demo addresses without parameters, from each module's navigation entry. */
export const demoRoutes = () =>
  globSync('src/modules/*/public.ts', { cwd: repository }).flatMap((file) =>
    [...readRepository(file).matchAll(/\blink: .*\bto: '\/([^'$]+)'/g)].map(
      (match) => match[1],
    ),
  )

async function build(demoBuild) {
  const demoIndex = path.join(demoBuild, 'index.html')
  if (!existsSync(demoIndex))
    throw new Error(`No demo build in ${demoBuild}. See packages/landing.`)
  const builtDemo = readFileSync(demoIndex, 'utf8')
  if (!builtDemo.includes(`"${basePath}demo/assets/`))
    throw new Error(`Build the demo with VITE_BASE_PATH=${basePath}demo/`)

  rmSync(output, { recursive: true, force: true })
  mkdirSync(output, { recursive: true })
  const write = (file, text) => {
    mkdirSync(path.dirname(path.join(output, file)), { recursive: true })
    writeFileSync(path.join(output, file), text)
  }

  cpSync(path.join(here, 'public'), output, { recursive: true })
  for (const icon of ['favicon.svg', 'apple-touch-icon.png'])
    cpSync(path.join(repository, 'public', icon), path.join(output, icon))
  write('index.html', await landingPage())
  write('not-found.html', withStyles(read('not-found.html')))

  const demo = demoPage(builtDemo)
  cpSync(demoBuild, path.join(output, 'demo'), { recursive: true })
  write('demo/index.html', demo)
  // Pages answers /demo/requests from demo/requests.html, so the addresses this
  // page links to are real pages and not 404 responses that happen to work.
  for (const route of demoRoutes()) write(`demo/${route}.html`, demo)
  write('404.html', fallbackPage(demo))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build(path.resolve(process.argv[2] ?? path.join(repository, 'dist')))
  console.log(`Site written to ${path.relative(process.cwd(), output)}`)
}
