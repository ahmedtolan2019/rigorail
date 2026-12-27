// Keeps the page honest: every number, check name, message and link on it is
// compared with the repository it describes.
import assert from 'node:assert/strict'
import { existsSync, globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { asks, files, flows, parts } from './content.mjs'
import {
  agentGuide,
  basePath,
  checks,
  compositions,
  demoPage,
  demoRoutes,
  landingPage,
  screensPage,
  siteUrl,
  visitsUrl,
} from './build.mjs'

const here = fileURLToPath(new URL('./', import.meta.url))
const repository = path.join(here, '../..')
const read = (file) => readFileSync(path.join(repository, file), 'utf8')
const html = await landingPage()
const screens = await screensPage()
const guide = await agentGuide()
const npmReadme = read('packages/create-rigorail/README.md')
const views = await compositions()
const [, major, minor] = JSON.parse(read('package.json')).engines.node.match(
  /^>=(\d+)\.(\d+)/,
)
const node = `Node ${major} (${major}.${minor} or newer) and npm 11`
const components = JSON.parse(
  read('src/modules/design-system/components.json'),
).length
const all = (pattern, text = html) => [...text.matchAll(pattern)]
const decode = (text) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')
const words = (text) => decode(text.replace(/<[^>]+>/g, '')).split(/\s+/)
const plain = (text) => words(text).join(' ').trim()
const meta = (name, page = html) =>
  page.match(
    new RegExp(`<meta\\s+(?:name|property)="${name}"\\s+content="([^"]*)"`),
  )?.[1]

test('search engines and link previews get complete, matching details', () => {
  for (const [page, address] of [
    [html, siteUrl],
    [screens, `${siteUrl}screens`],
  ]) {
    const title = page.match(/<title>(.*)<\/title>/)[1]
    assert.ok(title.length <= 60, `title has ${title.length} characters`)
    const description = meta('description', page)
    assert.ok(
      description.length >= 110 && description.length <= 160,
      `description has ${description.length} characters`,
    )
    assert.equal(all(/<h1[ >]/g, page).length, 1)
    assert.match(
      page,
      new RegExp(`<link\\s+rel="canonical"\\s+href="${address}"`),
    )
    assert.ok(page.includes('rel="describedby"'))
    assert.equal(meta('robots', page), undefined)
    assert.equal(meta('og:url', page), address)
    assert.equal(meta('og:title', page), title)
    assert.equal(meta('twitter:card', page), 'summary_large_image')
    assert.equal(meta('og:image', page), `${siteUrl}og.png`)
  }
  assert.equal(meta('twitter:title'), meta('og:title'))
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
    [siteUrl, `${siteUrl}screens`],
  )

  // The key that lets Bing accept addresses from us is a file named after itself.
  const [key, ...others] = globSync('*.txt', { cwd: path.join(here, 'public') })
  assert.deepEqual(others, [])
  assert.match(key, /^[0-9a-f]{32}\.txt$/)
  assert.equal(
    `${readFileSync(path.join(here, 'public', key), 'utf8')}.txt`,
    key,
  )
})

test('the file that proves ownership to Google is as Google gave it', () => {
  const [file, ...others] = globSync('google*.html', {
    cwd: path.join(here, 'public'),
  })
  assert.deepEqual(others, [])
  assert.equal(
    read(`packages/landing/public/${file}`),
    `google-site-verification: ${file}`,
  )
})

test('every picture exists, keeps its space and has a text alternative', () => {
  const pages = html + screens
  const images = all(/<img\b[^>]*>/g, pages).map((match) => match[0])
  assert.ok(images.length >= 10)
  for (const image of images)
    for (const attribute of ['alt', 'width', 'height'])
      assert.match(image, new RegExp(`\\s${attribute}="`), image)
  const attributes = all(
    /(?:src|srcset|href)="([^"]*\.(?:webp|png|svg|woff2|js)[^"]*)"/g,
    pages,
  ).flatMap((match) => match[1].split(','))
  // The style sheet and the opening name pictures too.
  const scene = readFileSync(path.join(here, 'public/scene.js'), 'utf8')
  const others = [
    ...all(/url\(([^)"']+)\)/g),
    ...all(/\.src = '([^']+)'/g, scene),
  ].map((match) => match[1])
  assert.ok(others.length >= 6)
  const used = [...attributes, ...others]
    .map((file) => file.trim().split(' ')[0])
    .filter((file) => file && !file.startsWith('http'))
  for (const file of new Set(used))
    assert.ok(
      existsSync(path.join(here, 'public', file)) ||
        existsSync(path.join(repository, 'public', file)),
      `${file} is missing`,
    )
})

test('every link leads somewhere', () => {
  const github = 'https://github.com/ahmedtolan2019/rigorail'
  const links = [html, screens].flatMap((page) =>
    all(/<a\b[^>]*\shref="([^"]+)"/g, page).map(([, link]) => [link, page]),
  )
  for (const [link, page] of links) {
    if (link.startsWith('#')) assert.ok(page.includes(`id="${link.slice(1)}"`))
    else if (link === 'screens') continue
    else if (link.startsWith('demo/')) {
      const [route, view] = link.slice(5).split('?view=')
      assert.ok(!route || demoRoutes().includes(route), link)
      assert.ok(!view || views.some((screen) => screen.view === view), link)
    } else if (link.startsWith(`${github}/blob/main/`))
      assert.ok(
        existsSync(path.join(repository, link.slice(github.length + 11))),
      )
    else assert.match(link, /^(\.\/|https:\/\/(github|www\.npmjs)\.com\/)/)
  }
})

test('the page asks what `npm run check` asks, in order', () => {
  assert.deepEqual(
    asks.map(({ check }) => check),
    checks(),
  )
  const text = plain(html)
  assert.equal(checks().length, 16)
  assert.ok(text.includes('There are 16.'))
  assert.ok(text.includes('The last of the 16 checks'))
  assert.equal(checks().at(-1), 'check:production')
  // Every name in the scene of the opening is one of them.
  for (const [, name] of all(/data-check="([^"]+)"/g))
    assert.ok(checks().includes(name), name)
})

test('the quoted messages are what the checks print today', () => {
  // The fixed part of each message, next to the file that prints it.
  const sources = {
    lint: [
      'Use logical Tailwind utilities (ms, me, ps, pe,',
      'eslint.config.js',
    ],
    'format:check': ['Run Prettier with --write to fix.', null],
    'check:architecture': [
      'violates module ownership',
      'scripts/architecture-audit.mjs',
    ],
    'check:catalog': ['is stale. Run npm run catalog.', 'scripts/catalog.mjs'],
    'check:api': ['is stale. Run npm run api:types.', 'scripts/api-types.mjs'],
    'check:plan': [
      'Rewrite it as current state and next steps; drop history (git log keeps it).',
      'scripts/check-plan.mjs',
    ],
    'check:messages': ['has no Arabic text', null],
    'check:docs': [
      'which does not exist: fix the path or remove the line',
      'scripts/check-docs.mjs',
    ],
    'check:query-keys': [
      "so the module's invalidation reaches it",
      'scripts/check-query-keys.mjs',
    ],
    'check:presenter': [
      'still says TODO',
      'src/app/presenter/coverage.test.ts',
    ],
    typecheck: ["error TS2344: Type 'false' does not satisfy", null],
    test: [
      "which no module's permissions.ts defines",
      'src/app/demo/permissions.test.ts',
    ],
    'check:bundle': ['inspect eager dependencies.', 'scripts/check-bundle.mjs'],
  }
  const followed = decode(html.match(/<samp\s*>([^]*?)<\/samp/)[1])
  const quoted = Object.fromEntries([
    ['check:architecture', followed.replace(/\s+/g, ' ')],
    ...asks
      .filter(({ said }) => said)
      .map(({ check, said }) => [check, said.replace(/\s+/g, ' ')]),
  ])
  assert.deepEqual(Object.keys(quoted).sort(), Object.keys(sources).sort())
  for (const [check, [text, file]] of Object.entries(sources)) {
    assert.ok(quoted[check].includes(text), quoted[check])
    if (file) assert.ok(read(file).includes(text), `${file}: ${text}`)
  }
  const budget = quoted['check:bundle'].match(/(\d+) KiB/)[1]
  assert.match(read('scripts/check-bundle.mjs'), new RegExp(`\\b${budget}\\b`))
  const limit = quoted['check:plan'].match(/under (\d+) KB/)[1]
  assert.match(read('scripts/check-plan.mjs'), new RegExp(`${limit} \\* 1024`))
})

test('counts, versions, names and the prompt match the repository', async () => {
  const text = plain(html)
  assert.ok(text.includes(`${views.length} finished screens to start from`))
  assert.ok(meta('description').includes(`${views.length} working screens`))
  assert.ok(text.includes(`Node ${read('.nvmrc').trim().split('.')[0]} `))
  assert.ok(text.includes(`See all ${views.length} with pictures`))
  assert.ok(text.includes(`catalog of ${components} components`))

  // A module gets the files the page lists.
  const { moduleFiles } = await import('../../scripts/create-module.mjs')
  const written = Object.keys(moduleFiles('orders'))
  for (const [name] of files)
    assert.ok(
      written.some((file) => file === name || file.startsWith(name)),
      `module:create does not write ${name}`,
    )
  const source = globSync('src/shared/{ui,data-table}/*.tsx', {
    cwd: repository,
  })
    .map(read)
    .join('\n')
  for (const { name } of parts)
    assert.match(source, new RegExp(`\\b${name}\\b`), name)
  for (const { link } of flows)
    assert.ok(demoRoutes().includes(link.replace('demo/', '')), link)

  const readme = read('README.md')
  const prompt = readme.match(
    /### 1\. Set up the project\s+```text\n([^]*?)```/,
  )
  assert.equal(
    plain(html.match(/id="prompt"\s*>([^]*?)<\/pre/)[1]),
    prompt[1].split(/\s+/).join(' ').trim(),
  )
  const others = all(/^### [2-9]\. /gm, readme).length
  assert.equal(others, 6, 'the page says "six more prompts"')
})

test('the page of screens shows every one, in both themes', () => {
  assert.deepEqual(
    all(/<li id="([^"]+)"/g, screens).map((match) => match[1]),
    views.map(({ view }) => view),
  )
  const { length } = views
  assert.ok(meta('og:title', screens).startsWith(`${length} React`))
  const text = plain(screens)
  assert.ok(text.includes(`${length} screens to start from.`))
  assert.ok(text.includes(`Take all ${length}.`))
  // A removed screen takes its pictures with it.
  assert.deepEqual(
    globSync('*', { cwd: path.join(here, 'public/img/screens') }).sort(),
    views
      .flatMap(({ view }) => [`${view}-dark.webp`, `${view}-light.webp`])
      .sort(),
  )
})

test('agents get a guide that matches the repository', () => {
  const raw = 'https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/'
  const links = all(/\]\((https:[^)]+)\)/g, guide).map((match) => match[1])
  assert.ok(links.length > views.length)
  for (const link of links) {
    assert.ok(link.startsWith(raw), link)
    assert.ok(existsSync(path.join(repository, link.slice(raw.length))), link)
  }
  assert.ok(guide.includes(`runs ${asks.length} checks`))
  assert.ok(guide.includes(`The ${views.length} finished screens`))
  assert.ok(guide.includes(`The ${components} shared components`))
  assert.ok(guide.includes(node))
  const { scripts } = JSON.parse(read('package.json'))
  for (const [, name] of all(/npm run ([\w:-]+)/g, guide))
    assert.ok(scripts[name], `npm run ${name}`)
})

test('the npm page tells the same story', () => {
  assert.ok(npmReadme.includes(`asks ${asks.length} questions`))
  assert.ok(npmReadme.includes(`[${views.length} finished screens]`))
  assert.ok(npmReadme.includes(`See the ${views.length} screens`))
  assert.ok(
    npmReadme.replace(/\s+/g, ' ').includes(`and ${components} components`),
  )
  assert.ok(npmReadme.replace(/\s+/g, ' ').includes(node))
  const { description, homepage } = JSON.parse(
    read('packages/create-rigorail/package.json'),
  )
  assert.ok(description.includes(`${views.length} finished screens`))
  assert.equal(homepage, siteUrl)
  // npm does not serve the package's own files, so pictures come from main.
  const folder =
    'https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/'
  const pictures = all(/!\[[^\]]+\]\(([^)]+)\)/g, npmReadme)
  assert.ok(pictures.length)
  for (const [, address] of pictures) {
    assert.ok(address.startsWith(folder), address)
    assert.ok(existsSync(path.join(repository, address.slice(folder.length))))
  }
})

test('the README tells the same story', () => {
  const readme = read('README.md')
  const rows = all(/^\| `([\w:-]+)`\s+\| (.+\?)\s*\|$/gm, readme)
  assert.deepEqual(
    rows.map(([, check, question]) => [check, question]),
    asks.map(({ check, question }) => [check, question]),
  )
  assert.ok(readme.includes(`There are ${asks.length}.`))
  assert.ok(readme.includes(`[${views.length} finished screens]`))
  assert.ok(readme.includes(`[catalog of ${components} components]`))
  for (const [name, use] of files)
    assert.match(readme, new RegExp(`^ {2}${name}\\s+${use}$`, 'm'))

  // Pictures come from this folder on main, so a project's copy shows them too.
  const folder =
    'https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/'
  const pictures = all(/(?:src|srcset)="(https:[^"]+)"/g, readme).map(
    ([, address]) => {
      assert.ok(address.startsWith(folder), address)
      return address.slice(folder.length)
    },
  )
  for (const file of pictures)
    assert.ok(existsSync(path.join(here, 'public', file)), file)
  // A picture made for the README alone goes when the README drops it.
  for (const file of globSync('img/readme-*', {
    cwd: path.join(here, 'public'),
  }))
    assert.ok(pictures.includes(file), `the README does not use ${file}`)
})

test('the page is complete without script or motion', () => {
  // The hook is in the HTML; the opening only draws over it.
  assert.equal(
    plain(html.match(/<h1[^>]*>([^]*?)<\/h1>/)[1]),
    'Your 1,000th prompt should be as easy as the first.',
  )
  const styles = html.match(/<style>([^]*?)<\/style>/)[1]
  assert.match(styles, /\[data-scene\] \{\s+--p: 1;/)
  // Whatever waits for the visitor waits only once a script has said so.
  for (const [rule, selector] of all(
    /([^{}]+)\{[^{}]*(?:opacity: 0;|visibility: hidden)[^{}]*\}/g,
    styles,
  ))
    assert.match(
      selector,
      /\.moving|\.rot|\.hero canvas|\.mirror input|\d%/,
      rule.trim(),
    )
  for (const script of [html, readFileSync(path.join(here, 'public/scene.js'))])
    assert.match(String(script), /classList\.remove\('live'\)/)
})

test('the pages write plain dashes', () => {
  for (const text of [html, screens, guide, npmReadme])
    assert.doesNotMatch(text, /[\u2013\u2014]/)
})

test('each page counts a visit once, with a script that cannot change', () => {
  // The app itself has no counter: a project made from the template must not
  // report to this one.
  const app = read('index.html')
  assert.doesNotMatch(app, /goatcounter/)
  const [, description] = read('src/app/config.ts').match(
    /description:\s*'([^']+)'/,
  )
  const demo = demoPage(
    app
      .replaceAll('%APP_NAME%', 'Rigorail')
      .replace('%APP_DESCRIPTION%', description),
  )
  for (const page of [html, screens, demo]) {
    const [counter, ...others] = all(/<script data-goatcounter[^]*?>/g, page)
    assert.deepEqual(others, [])
    assert.ok(counter[0].includes(`"${visitsUrl}count"`))
    assert.match(counter[0], / async src="[^"]+\/count\.v\d+\.js"/)
    assert.match(counter[0], / integrity="sha384-[\w+/]{64}"/)
  }
  const settings = demo.match(/data-goatcounter-settings='([^']+)'/)[1]
  assert.deepEqual(JSON.parse(settings), { path: 'demo' })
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
