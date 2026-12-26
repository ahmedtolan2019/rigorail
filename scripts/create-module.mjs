import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'

// Scaffolds a domain module the template's way: contract, public API, permissions,
// eager and lazy strings, schema, queries, a lazy list page, presenter notes, a
// demo backend (src/app/demo/<id>/handlers.ts) and a browser smoke test.
// The result passes the checks except the presenter note, which still says TODO until
// someone writes it; replace the placeholder schema, endpoint and note next.

const camel = (id) => id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
const pascal = (id) => camel(id).replace(/^./, (c) => c.toUpperCase())
const title = (id) =>
  id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())

export function moduleFiles(id) {
  const name = camel(id),
    Name = pascal(id),
    label = title(id)
  return {
    'AGENTS.md': `# ${label}

Read \`contract.md\` before source. Build screens with \`docs/screen-recipes.md\`
(list, detail, form) and keep ${label.toLowerCase()} business rules here;
other modules consume only \`public.ts\`. Before building screens, find the nearest
pattern in \`docs/pattern-coverage.md\` and follow \`docs/composition-authoring.md\`.
Keep translation keys in sync across locales. Focused checks: \`npm test -- src/modules/${id}\`.
Check screens with pictures and walk the main flow once in the browser pane; never run Playwright.
`,
    'contract.md': `# ${label} contract

Route \`/${id}\`; \`public.ts\` exports \`${name}Module\` and \`${name}Routes\`.
Strings: eager \`i18n.ts\` (navigation), \`permission-labels.ts\` (loaded by the access screens), lazy \`messages.ts\`.
Query keys start with \`'${id}'\`; \`refreshOn: ['${id}']\` refreshes them on live events.

## API

| Endpoint | Result |
| --- | --- |
| \`GET /${id}\` | \`{items, total}\` of \`${name}Schema\` records (placeholder; agree with the backend) |

Add the endpoint to \`contracts/openapi.yaml\`, run \`npm run api:types\` and assert
conformance in \`contract.check.ts\`. Show business references, never internal ids.
`,
    'permissions.ts': `import type { PermissionDefinition } from '@/shared/auth/model'

export const permissions = {
  read: '${id}.read',
} as const
export const ${name}Permissions: readonly PermissionDefinition[] = [
  { action: permissions.read, labelKey: '${id}:permissionRead' },
]
`,
    'i18n.ts': `import { defineTranslations } from '@/shared/i18n/core'

// Eager strings: navigation only. Page strings live in messages.ts.
export const ns = defineTranslations(
  '${id}',
  {
    navigation: '${label}',
  },
  {
    navigation: '${label}',
  },
)
`,
    'permission-labels.ts': `import { defineTranslations } from '@/shared/i18n/core'

// Permission labels, read only on the access screens; they load with them, not at startup.
defineTranslations(
  '${id}',
  {
    permissionRead: 'View ${label.toLowerCase()}',
  },
  {
    permissionRead: 'عرض ${label.toLowerCase()}',
  },
)
`,
    'messages.ts': `import { defineTranslations } from '@/shared/i18n/core'

// Page strings, loaded with the lazy page. Translate the Arabic values.
export const ns = defineTranslations(
  '${id}',
  {
    subtitle: 'Describe what people do here.',
    emptyTitle: 'Nothing here yet',
    emptyHint: 'Records appear here once the backend returns them.',
  },
  {
    subtitle: 'صف ما يفعله المستخدمون هنا.',
    emptyTitle: 'لا يوجد شيء بعد',
    emptyHint: 'تظهر السجلات هنا عندما يعيدها الخادم.',
  },
)
`,
    'rules.ts': `// Business decisions: what a record allows next and what blocks a save.
// Pages render; rules and queries decide. Plain TypeScript with no React or
// browser APIs, so a native app copies it unchanged (docs/porting-to-expo.md).
// Test every rule in rules.test.ts.
export {}
`,
    'schema.ts': `import { z } from 'zod'

/** Placeholder record; replace with the agreed contract. */
export const ${name}Schema = z.object({
  /** Internal identifier for URLs and API calls. Never shown to users. */
  id: z.string(),
  /** Business reference shown in the UI. */
  reference: z.string(),
  name: z.string(),
})
export type ${Name}Record = z.infer<typeof ${name}Schema>
export const ${name}ListSchema = z.object({
  items: z.array(${name}Schema),
  total: z.number().int().nonnegative(),
})
`,
    'queries.ts': `import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '@/shared/api/client'
import { ${name}ListSchema } from './schema'

// Keys start with the module id so live updates and invalidation stay scoped.
export const ${name}Keys = {
  all: (scope: string) => ['${id}', scope] as const,
}
export const ${name}ListOptions = (api: ApiClient, scope: string) =>
  queryOptions({
    queryKey: [...${name}Keys.all(scope), 'list'],
    queryFn: ({ signal }) => api.request('/${id}', ${name}ListSchema, { signal }),
  })
`,
    'routes.ts': `import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { rootRoute } from '@/shared/routing/root'

// Queries and their schemas load with the route, not at startup.
const queries = () => import('./queries')

export const ${name}Routes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: '${id}',
    loader: async ({ context: { queryClient, services } }) =>
      queryClient.prefetchQuery((await queries()).${name}ListOptions(services.api, services.session.workspace.id)),
    component: lazyRouteComponent(() => import('./pages/list')),
  }),
] as const
`,
    'public.test.ts': `import { expect, test } from 'vitest'
import { ${name}Module, ${name}Routes } from './public'

test('${id} is registered with its routes and navigation', () => {
  expect(${name}Module.id).toBe('${id}')
  expect(${name}Routes.length).toBeGreaterThan(0)
})
`,
    'public.ts': `import { linkOptions } from '@tanstack/react-router'
import { LayoutGrid } from 'lucide-react'
import type { ModuleDefinition } from '@/shared/routing/module'
import { ns } from './i18n'
import { permissions, ${name}Permissions } from './permissions'
export { ${name}Routes } from './routes'

export const ${name}Module = {
  id: ns,
  navigation: {
    link: linkOptions({ to: '/${id}' }),
    labelKey: '${id}:navigation',
    icon: LayoutGrid,
    section: 'main',
    requires: { action: permissions.read },
  },
  permissions: ${name}Permissions,
  permissionLabels: () => import('./permission-labels'),
  refreshOn: ['${id}'],
} satisfies ModuleDefinition
`,
    'presenter.ts': `import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for client demos (docs/presenter.md). A feature is not done until
// its screen has a note; raise the tier to 'hero' once a cycle shows it.
export default definePresenter({
  module: '${id}',
  screens: [
    {
      route: '/${id}',
      tier: 'safe',
      title: { en: '${label}', ar: '${label}' },
      does: {
        en: 'TODO: describe what this screen does, in the client’s words.',
        ar: 'TODO: صف ما تفعله هذه الشاشة بكلمات العميل.',
      },
      value: {
        en: 'TODO: name the client problem this screen solves.',
        ar: 'TODO: اذكر مشكلة العميل التي تحلها هذه الشاشة.',
      },
    },
  ],
})
`,
    'pages/list.tsx': `import { useTranslation } from 'react-i18next'
import { AccessBoundary } from '@/shared/auth/access'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/shared/ui/empty'
import { Illustration } from '@/shared/ui/illustration'
import { PageHeader } from '@/shared/ui/page'
import { ns } from '../messages'
import { ns as eager } from '../i18n'
import { permissions } from '../permissions'

// Start from the nearest composition (docs/pattern-coverage.md): replace this empty
// state with the list, then add loading, error and permission states.
export default function ${Name}List() {
  return (
    <AccessBoundary action={permissions.read}>
      <Content />
    </AccessBoundary>
  )
}

function Content() {
  const { t } = useTranslation(ns)
  return (
    <>
      <PageHeader title={t(\`\${eager}:navigation\`)} description={t('subtitle')} />
      <Empty className="rounded-xl border">
        <EmptyHeader>
          <EmptyMedia>
            <Illustration name="empty" />
          </EmptyMedia>
          <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
          <EmptyDescription>{t('emptyHint')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </>
  )
}
`,
  }
}

/**
 * The module's part of the demo backend: answers its placeholder endpoint from data
 * kept in the browser, so screens work in demo builds before the real API exists.
 */
export function demoHandlers(id) {
  const name = camel(id),
    Name = pascal(id),
    label = title(id),
    prefix = id
      .replace(/[^a-z]/g, '')
      .slice(0, 3)
      .toUpperCase()
  return `import { z } from 'zod'
import { ${name}Schema, type ${Name}Record } from '@/modules/${id}/schema'
import type { DemoDomainFactory } from '../kit/domain'
import { fail, forbidden, json } from '../kit/http'
import { persisted } from '../kit/storage'

// Demo backend for ${label.toLowerCase()}: answers the agreed endpoints from data kept
// in this browser, standing in for the real API (docs/demo-playbook.md). Raise the
// key version whenever the seed or the record shape changes.
export const createHandlers: DemoDomainFactory = ({ storage, key }) => {
  const seed = (): ${Name}Record[] =>
    Array.from({ length: 12 }, (_, index) => ({
      id: \`${id}-\${index + 1}\`,
      reference: \`${prefix}-\${1001 + index}\`,
      name: \`${label} \${index + 1}\`,
    }))
  const store = persisted({
    storage,
    key: key('${id}', 1),
    seed,
    schema: z.array(${name}Schema),
  })
  let records = store.load()
  return {
    handle(request, url, _actor, allowed) {
      if (url.pathname !== '/${id}') return undefined
      if (!allowed('${id}.read')) return forbidden()
      if (request.method !== 'GET')
        return fail(405, 'method', 'Method not allowed.')
      return json({ items: records, total: records.length })
    },
    reset() {
      records = store.reset()
    },
  }
}
`
}

/** Adds a module's demo backend to src/app/demo/registry.ts source text. */
export function registerDemoHandlers(source, id) {
  const name = `${camel(id)}Handlers`
  const anchor = "import type { DemoDomainFactory } from './kit/domain'\n"
  const list = /(export const demoDomains: readonly DemoDomainFactory\[\] = \[)/
  if (
    !source.includes(anchor) ||
    !list.test(source) ||
    source.includes(`'./${id}/handlers'`)
  )
    return null
  return source
    .replace(
      anchor,
      `${anchor}import { createHandlers as ${name} } from './${id}/handlers'\n`,
    )
    .replace(list, `$1\n  ${name},`)
}

export function registerModule(source, id) {
  const name = camel(id)
  const anchor =
    "import type { ModuleDefinition } from '@/shared/routing/module'\n"
  if (!source.includes(anchor) || source.includes(`'@/modules/${id}/public'`))
    return null
  return source
    .replace(
      anchor,
      `${anchor}import { ${name}Module, ${name}Routes } from '@/modules/${id}/public'\n`,
    )
    .replace(
      /(export const modules: readonly ModuleDefinition\[\] = \[\n)/,
      `$1  ${name}Module,\n`,
    )
    .replace(/(export const moduleRoutes = \[\n)/, `$1  ...${name}Routes,\n`)
}

/** Adds a module's presenter to src/app/presenter/registry.ts source text. */
export function registerPresenter(source, id) {
  const name = `${camel(id)}Presenter`
  const anchor =
    "import type { ModulePresenter } from '@/shared/presenter/model'\n"
  const list = /(export const presenters: readonly ModulePresenter\[\] = \[)/
  if (
    !source.includes(anchor) ||
    !list.test(source) ||
    source.includes(`'@/modules/${id}/presenter'`)
  )
    return null
  return source
    .replace(
      anchor,
      `${anchor}import ${name} from '@/modules/${id}/presenter'\n`,
    )
    .replace(list, `$1\n  ${name},`)
}

async function write(file, content) {
  const options = (await prettier.resolveConfig(file)) ?? {}
  writeFileSync(
    file,
    await prettier.format(content, { ...options, filepath: file }),
  )
}

async function main() {
  const [id, ...rest] = process.argv.slice(2)
  if (!id || rest.length || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) {
    console.error('Usage: npm run module:create -- <kebab-case-id>')
    process.exitCode = 1
    return
  }
  const dir = path.join('src/modules', id)
  if (existsSync(dir)) {
    console.error(`src/modules/${id} already exists.`)
    process.exitCode = 1
    return
  }
  const registry = 'src/app/modules.ts'
  const registered = registerModule(readFileSync(registry, 'utf8'), id)
  if (!registered) {
    console.error(`Could not register ${id} in ${registry}; edit it by hand.`)
    process.exitCode = 1
    return
  }
  const presenterRegistry = 'src/app/presenter/registry.ts'
  const presenter = registerPresenter(
    readFileSync(presenterRegistry, 'utf8'),
    id,
  )
  if (!presenter) {
    console.error(
      `Could not register ${id} in ${presenterRegistry}; edit it by hand.`,
    )
    process.exitCode = 1
    return
  }
  const demoRegistry = 'src/app/demo/registry.ts'
  const demo = registerDemoHandlers(readFileSync(demoRegistry, 'utf8'), id)
  if (!demo) {
    console.error(
      `Could not register ${id} in ${demoRegistry}; edit it by hand.`,
    )
    process.exitCode = 1
    return
  }
  for (const [file, content] of Object.entries(moduleFiles(id))) {
    const target = path.join(dir, file)
    mkdirSync(path.dirname(target), { recursive: true })
    await write(target, content)
  }
  await write(registry, registered)
  await write(presenterRegistry, presenter)
  mkdirSync(`src/app/demo/${id}`, { recursive: true })
  await write(`src/app/demo/${id}/handlers.ts`, demoHandlers(id))
  await write(demoRegistry, demo)
  console.log(
    `Created src/modules/${id}, registered it (modules, presenter notes and the demo backend in src/app/demo/${id}/handlers.ts) and added src/modules/${id}/public.test.ts.\n` +
      'Next: agree the API, update schema.ts/contract.md and contracts/openapi.yaml,\n' +
      'then follow docs/screen-recipes.md for the list, detail and form screens.\n' +
      'Write the presenter note (it says TODO until then), then run npm run check:fast while editing.',
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
