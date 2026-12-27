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
import { asks, files, flows, groupTitles, parts } from './content.mjs'

export const siteUrl = 'https://ahmedtolan2019.github.io/rigorail/'
const sourceUrl = 'https://github.com/ahmedtolan2019/rigorail/blob/main/'
const rawUrl = 'https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/'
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

/** The composition catalog in order, with the English texts the demo shows. */
export async function catalog() {
  const { compositionGroups } = await import(
    pathToFileURL(path.join(repository, 'src/modules/compositions/views.ts'))
  )
  // messages.ts imports through the app's aliases, so read the texts from the
  // file itself. English comes first in it.
  const messages = readRepository('src/modules/compositions/messages.ts')
  const text = (key) => {
    const found = messages.match(
      new RegExp(`^ {4}(?:'${key}'|${key}):\\s+(['"])(.+)\\1,$`, 'm'),
    )?.[2]
    if (!found) throw new Error(`No English text for ${key}`)
    return found.replaceAll('–', '-')
  }
  return compositionGroups.map(({ id: key, views }) => {
    const id = key.replace('group', '').toLowerCase()
    return {
      id,
      title: groupTitles[id] ?? text(key),
      screens: views.map((view) => ({
        view,
        name: text(view),
        hint: text(`${view}Hint`),
        source: `src/modules/compositions/views/${view}.tsx`,
      })),
    }
  })
}

export const compositions = async () =>
  (await catalog()).flatMap(({ screens }) => screens)

/** The first view is the page's default and carries no search parameter. */
const demoLink = (view, index) =>
  `demo/compositions${index ? `?view=${view}` : ''}`

/** A picture with its dark twin, both `<name>-<theme>.webp` in public/img. */
const picture = (name, width, height, alt) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="img/${name}-dark.webp"><img src="img/${name}-light.webp" width="${width}" height="${height}" loading="lazy" alt="${alt}"></picture>`

async function names() {
  const all = (await compositions()).map(
    ({ view, name }, index) =>
      `<a href="${demoLink(view, index)}">${escapeHtml(name)}</a>`,
  )
  return `${all.slice(0, -1).join(', ')} and ${all.at(-1)}.`
}

const askItem = ({ check, question, wrote, said, note }) =>
  `<li><p class="check"><code>${check}</code></p><h3>${question}</h3><div>${[
    wrote && `<pre><code>${wrote}</code></pre>`,
    said && `<pre class="said"><samp>${escapeHtml(said)}</samp></pre>`,
    note && `<p>${note}</p>`,
  ]
    .filter(Boolean)
    .join('')}</div></li>`

/** One slice of the picture; the style sheet moves it by `x`, `y` and `turn`. */
const slice = ({ name, box: [left, top, width, height], from: [x, y, turn] }) =>
  `<i style="--l:${left / 1440};--t:${top / 900};--w:${width / 1440};--h:${height / 900};--x:${x};--y:${y};--turn:${turn}deg">${name && `<b>${name}</b>`}</i>`

const flow = ({ name, link, picture: file, alt, stops, text }, index) =>
  `<article class="flow" data-scene="flow" style="--i:${index}"><div><h3><a href="${link}">${name}</a></h3><p>${text}</p><ol style="--n:${stops.length}">${stops
    .map((stop, at) => `<li style="--at:${at}">${stop}</li>`)
    .join('')}</ol></div>${picture(`flow-${file}`, 1440, 900, alt)}</article>`

const phones = [
  ['requests', 'The list of requests on a phone, as cards above a tab bar.'],
  ['detail', 'One request on a phone.'],
  ['reports', 'The reports on a phone.'],
]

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

/**
 * The visit counter, which uses no cookies. The version and its hash are fixed, so
 * the browser refuses a script that has changed. See "Visits" in README.md.
 */
export const visitsUrl = 'https://rigorail.goatcounter.com/'
const withCounter = (html, settings = '') =>
  swap(
    html,
    '</body>',
    `<script data-goatcounter="${visitsUrl}count"${settings} async src="https://gc.zgo.at/count.v5.js" crossorigin="anonymous" integrity="sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ"></script>
  </body>`,
  )

const fill = (html, marks) =>
  Object.entries(marks).reduce(
    (text, [mark, value]) => swap(text, `<!-- ${mark} -->`, value),
    html,
  )

export async function landingPage() {
  const marks = {
    checks: asks.map(askItem).join('\n'),
    parts: `<div class="parts" aria-hidden="true">${parts.map(slice).join('')}</div>`,
    names: await names(),
    flows: flows.map(flow).join('\n'),
    phones: `<div class="phones">${phones
      .map(([name, alt]) => picture(`phone-${name}`, 390, 844, alt))
      .join('')}</div>`,
    files: files
      .map(
        ([name, use], index) =>
          `<div style="--i:${index}"><dt>${name}</dt><dd>${use}</dd></div>`,
      )
      .join('\n'),
  }
  return withCounter(withStyles(fill(read('index.html'), marks)))
}

/** Every composition with its picture. The demo itself is kept out of search. */
export async function screensPage() {
  const groups = await catalog()
  const order = groups.flatMap(({ screens }) => screens.map(({ view }) => view))
  const card = ({ view, name, hint, source }) =>
    `<li id="${view}">${picture(`screens/${view}`, 960, 600, `${escapeHtml(name)} screen`)}<h3>${escapeHtml(name)}</h3><p>${escapeHtml(hint)}</p><div class="links"><a class="live" href="${demoLink(view, order.indexOf(view))}" aria-label="Open live: ${escapeHtml(name)}">Open live</a><a href="${sourceUrl}${source}" aria-label="Source: ${escapeHtml(name)}">Source</a></div></li>`
  return withCounter(
    withStyles(
      fill(read('screens.html'), {
        jump: groups
          .map(
            ({ id, title, screens }) =>
              `<a href="#${id}">${title} <span>${screens.length}</span></a>`,
          )
          .join('\n'),
        groups: groups
          .map(
            ({ id, title, screens }) =>
              `<section class="gallery" id="${id}" aria-labelledby="${id}-title"><div class="wrap"><h2 id="${id}-title">${title}</h2><ul>${screens.map(card).join('\n')}</ul></div></section>`,
          )
          .join('\n'),
        footer: read('index.html').match(/<footer[^]*<\/footer>/)[0],
      }),
    ),
  )
}

/** What an agent reads about the project: see "AI agents" in README.md. */
export async function agentGuide() {
  const screens = (await compositions()).map(
    ({ name, hint, source }) => `- [${name}](${rawUrl}${source}): ${hint}`,
  )
  return fill(read('llms.txt'), { screens: screens.join('\n') })
}

/**
 * The demo's index.html with its own words for people and link previews. Search
 * engines get `noindex`: hundreds of screens of sample data would otherwise
 * compete with the landing page for the project's name. Whichever screen a visit
 * starts on, the counter calls it `demo`.
 */
export function demoPage(html) {
  const title = 'Rigorail live demo'
  const description =
    'Use the Rigorail template in your browser: requests, reports, access control and 42 screen compositions with local sample data. No account needed.'
  return withCounter(
    swap(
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
    ),
    ` data-goatcounter-settings='{"path":"demo"}'`,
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
  write('screens.html', await screensPage())
  write('llms.txt', await agentGuide())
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
