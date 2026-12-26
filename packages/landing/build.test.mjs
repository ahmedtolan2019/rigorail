// Keeps the page honest: every number, check name, message and link on it is
// compared with the repository it describes.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import {
  basePath,
  compositions,
  demoRoutes,
  landingPage,
  siteUrl,
} from './build.mjs'

const here = fileURLToPath(new URL('./', import.meta.url))
const repository = path.join(here, '../..')
const read = (file) => readFileSync(path.join(repository, file), 'utf8')
const html = await landingPage()
const all = (pattern, text = html) => [...text.matchAll(pattern)]
const decode = (text) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')
const words = (text) => decode(text.replace(/<[^>]+>/g, '')).split(/\s+/)
const plain = (text) => words(text).join(' ').trim()
const meta = (name) =>
  html.match(
    new RegExp(`<meta\\s+(?:name|property)="${name}"\\s+content="([^"]*)"`),
  )?.[1]

test('search engines and link previews get complete, matching details', () => {
  const title = html.match(/<title>(.*)<\/title>/)[1]
  assert.ok(title.length <= 60, `title has ${title.length} characters`)
  const description = meta('description')
  assert.ok(
    description.length >= 110 && description.length <= 160,
    `description has ${description.length} characters`,
  )
  assert.equal(all(/<h1[ >]/g).length, 1)
  assert.ok(html.includes(`<link rel="canonical" href="${siteUrl}" />`))
  assert.equal(meta('robots'), undefined)
  assert.equal(meta('og:url'), siteUrl)
  assert.equal(meta('og:title'), title)
  assert.equal(meta('twitter:title'), title)
  assert.equal(meta('twitter:card'), 'summary_large_image')
  assert.equal(meta('og:image'), `${siteUrl}og.png`)
  assert.equal(meta('twitter:image'), `${siteUrl}og.png`)

  const png = readFileSync(path.join(here, 'public/og.png'))
  assert.equal(png.readUInt32BE(16), Number(meta('og:image:width')))
  assert.equal(png.readUInt32BE(20), Number(meta('og:image:height')))

  const data = JSON.parse(
    html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1],
  )
  assert.equal(data['@type'], 'SoftwareSourceCode')
  assert.equal(data.url, siteUrl)
  assert.match(read('package.json'), new RegExp(data.codeRepository))

  const sitemap = readFileSync(path.join(here, 'public/sitemap.xml'), 'utf8')
  assert.deepEqual(
    all(/<loc>(.*)<\/loc>/g, sitemap).map((match) => match[1]),
    [siteUrl],
  )
})

test('every picture exists, keeps its space and has a text alternative', () => {
  const images = all(/<img\b[^>]*>/g).map((match) => match[0])
  assert.ok(images.length > 40)
  for (const image of images)
    for (const attribute of ['alt', 'width', 'height'])
      assert.match(image, new RegExp(`\\s${attribute}="`), image)
  const files = all(
    /(?:src|srcset|href)="([^"]*\.(?:webp|png|svg|woff2)[^"]*)"/g,
  )
    .flatMap((match) => match[1].split(','))
    .map((file) => file.trim().split(' ')[0])
    .filter((file) => file && !file.startsWith('http'))
  for (const file of new Set(files))
    assert.ok(
      existsSync(path.join(here, 'public', file)) ||
        existsSync(path.join(repository, 'public', file)),
      `${file} is missing`,
    )
})

test('every link leads somewhere', async () => {
  const views = (await compositions()).map(({ view }) => view)
  const github = 'https://github.com/ahmedtolan2019/rigorail'
  for (const [, link] of all(/<a\b[^>]*\shref="([^"]+)"/g)) {
    if (link.startsWith('#')) assert.ok(html.includes(`id="${link.slice(1)}"`))
    else if (link.startsWith('demo/')) {
      const [route, view] = link.slice(5).split('?view=')
      assert.ok(!route || demoRoutes().includes(route), link)
      assert.ok(!view || views.includes(view), link)
    } else if (link.startsWith(`${github}/blob/main/`))
      assert.ok(
        existsSync(path.join(repository, link.slice(github.length + 11))),
      )
    else assert.match(link, /^(\.\/|https:\/\/(github|www\.npmjs)\.com\/)/)
  }
})

test('the line of checks is the real `npm run check`, in order', () => {
  const { scripts } = JSON.parse(read('package.json'))
  // A script that only chains other scripts (check:fast) is replaced by them.
  const expand = (name) => {
    const parts = scripts[name].split(' && ')
    return parts.every((part) => /^npm (run )?[\w:-]+$/.test(part))
      ? parts.flatMap((part) => expand(part.replace(/^npm (run )?/, '')))
      : [name]
  }
  const steps = expand('check')
  const line = html.match(/<ol class="line">([^]*?)<\/ol>/)[1]
  assert.deepEqual(
    all(/<li[^>]*>\s*<p>\s*<code>([^<]+)<\/code>/g, line).map((m) => m[1]),
    steps,
  )
  assert.ok(plain(html).includes(`One command, ${steps.length} stops`))
})

test('the quoted messages are what the checks print today', () => {
  const quoted = all(/<samp>([^]*?)<\/samp>/g).map((match) => decode(match[1]))
  // The fixed part of each message, next to the file that prints it.
  const sources = [
    ['Use logical Tailwind utilities (ms, me, ps, pe,', 'eslint.config.js'],
    ['violates module ownership', 'scripts/architecture-audit.mjs'],
    ['has no Arabic text', null],
    ["so the module's invalidation reaches it", 'scripts/check-query-keys.mjs'],
    ["error TS2344: Type 'false' does not satisfy", null],
    ['inspect eager dependencies.', 'scripts/check-bundle.mjs'],
  ]
  assert.equal(quoted.length, sources.length)
  sources.forEach(([text, file], index) => {
    assert.ok(quoted[index].includes(text), quoted[index])
    if (file) assert.ok(read(file).includes(text), `${file}: ${text}`)
  })
  const budget = quoted.at(-1).match(/(\d+) KiB/)[1]
  assert.match(read('scripts/check-bundle.mjs'), new RegExp(`\\b${budget}\\b`))
})

test('counts, versions and the prompt match the repository', async () => {
  const views = await compositions()
  const text = plain(html)
  assert.ok(text.includes(`${views.length} screens to copy from`))
  assert.ok(meta('description').includes(`${views.length} working screens`))
  assert.ok(text.includes(`Node ${read('.nvmrc').trim().split('.')[0]} `))
  for (const { view } of views)
    for (const theme of ['light', 'dark'])
      assert.ok(
        existsSync(path.join(here, `public/img/wall/${view}-${theme}.webp`)),
        `${view} has no ${theme} picture`,
      )

  const readme = read('README.md')
  const prompt = readme.match(
    /### 1\. Set up the project\s+```text\n([^]*?)```/,
  )
  assert.equal(
    plain(html.match(/id="prompt"\s*>([^]*?)<\/pre/)[1]),
    prompt[1].split(/\s+/).join(' ').trim(),
  )
  const others = all(/^### [2-9]\. /gm, readme).length
  assert.equal(others, 6, 'the page says "Six more prompts"')
})

test('the page writes plain dashes', () => {
  assert.doesNotMatch(html, /[\u2013\u2014]/)
})

test('unknown addresses: the demo opens, old demo links move, others explain', () => {
  const visit = (address) => {
    const url = new URL(address, siteUrl)
    let target = null
    runInNewContext(readFileSync(path.join(here, 'redirect.js'), 'utf8'), {
      location: {
        pathname: url.pathname,
        search: url.search,
        hash: url.hash,
        replace: (to) => (target = to),
      },
      document: { documentElement: {} },
    })
    return target
  }
  assert.equal(visit('demo/requests/42'), null)
  assert.equal(visit('requests'), `${basePath}demo/requests`)
  assert.equal(
    visit('requests/42?tab=history#note'),
    `${basePath}demo/requests/42?tab=history#note`,
  )
  assert.equal(
    visit('compositions?view=kanban'),
    `${basePath}demo/compositions?view=kanban`,
  )
  assert.equal(visit('ref/counter'), `${basePath}demo/ref/counter`)
  for (const route of demoRoutes())
    assert.equal(visit(route), `${basePath}demo/${route}`)
  assert.equal(visit('requestsx'), `${basePath}not-found.html`)
  assert.equal(visit('nothing/here'), `${basePath}not-found.html`)
})
