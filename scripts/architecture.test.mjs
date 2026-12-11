import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowedImport, isPortable } from './architecture-rules.mjs'
test('shared code cannot depend on app composition or business modules', () => {
  assert.equal(allowedImport('shared/ui/button.tsx', 'app/config.ts'), false)
  assert.equal(
    allowedImport('shared/api/client.ts', 'modules/requests/public.ts'),
    false,
  )
})
test('domain consumers must use public contracts and cannot import app wiring', () => {
  assert.equal(
    allowedImport('modules/invoices/page.tsx', 'modules/requests/schema.ts'),
    false,
  )
  assert.equal(
    allowedImport('modules/invoices/page.tsx', 'modules/requests/public.ts'),
    true,
  )
  assert.equal(
    allowedImport('modules/requests/page.tsx', 'app/runtime.ts'),
    false,
  )
  assert.equal(
    allowedImport('app/router.tsx', 'modules/requests/pages/list.tsx'),
    false,
  )
  assert.equal(
    allowedImport('app/router.tsx', 'modules/requests/public.ts'),
    true,
  )
  assert.equal(
    allowedImport(
      'modules/requests/pages/list.tsx',
      'modules/requests/schema.ts',
    ),
    true,
  )
})

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { auditArchitecture } from './architecture-audit.mjs'
function audit(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'template-boundaries-'))
  try {
    const baseline = {
      'tsconfig.app.json': JSON.stringify({
        compilerOptions: {
          baseUrl: '.',
          paths: { '@/*': ['./src/*'] },
          moduleResolution: 'bundler',
        },
      }),
      'src/app/main.ts': 'export {}',
      'src/modules/a/public.ts': 'export {}',
      'src/modules/a/AGENTS.md': 'Read contract.md',
      'src/modules/a/contract.md': 'Module A contract',
    }
    for (const [file, content] of Object.entries({ ...baseline, ...files })) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
      writeFileSync(path.join(root, file), content)
    }
    return auditArchitecture(root).issues
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
test('resolves aliases, relative imports, re-exports and literal dynamic imports', () => {
  const issues = audit({
    'src/modules/a/private.ts': 'export const value = 1',
    'src/app/main.ts':
      "import { value } from '@/modules/a/private'; export * from '../modules/a/private'; import('@/modules/a/private')",
  })
  assert.equal(
    issues.filter((issue) => issue.includes('violates module ownership'))
      .length,
    3,
  )
})
test('rejects nested public files as a private-contract escape', () => {
  assert.equal(
    allowedImport('app/router.tsx', 'modules/requests/internal/public.ts'),
    false,
  )
})
test('rejects computed loaders, CommonJS and glob bypasses', () => {
  const issues = audit({
    'src/app/main.ts':
      "const name = 'x'; import(name); require('@/modules/a/private'); import.meta.glob('../modules/**/*.ts')",
  })
  assert.equal(
    issues.filter(
      (issue) => issue.includes('bypass') || issue.includes('explicit ESM'),
    ).length,
    3,
  )
})
test('requires documented module contracts and recognized source layers', () => {
  const issues = audit({
    'src/modules/b/page.ts': 'export {}',
    'src/features/page.ts': 'export {}',
  })
  assert.equal(
    issues.filter((issue) => issue.includes('missing module entry contract'))
      .length,
    3,
  )
  assert(issues.some((issue) => issue.includes('unregistered source layer')))
})
test('detects runtime cycles while ignoring inline type-only edges', () => {
  assert(
    audit({
      'src/shared/a.ts': "import './b'; export type A = string",
      'src/shared/b.ts': "import './a'",
    }).some((issue) => issue.startsWith('Cycle:')),
  )
  assert.deepEqual(
    audit({
      'src/shared/a.ts': "import './b'; export type A = string",
      'src/shared/b.ts': "import { type A } from './a'; export type B = A",
    }),
    [],
  )
})
test('rejects production dependencies on tests, Node-only imports and untyped source', () => {
  const issues = audit({
    'src/app/main.ts': "import '../test/fixture'; import fs from 'node:fs'",
    'src/test/fixture.ts': 'export {}',
    'src/app/escape.js': 'export {}',
  })
  assert(issues.some((issue) => issue.includes('violates module ownership')))
  assert(issues.some((issue) => issue.includes('Node-only')))
  assert(issues.some((issue) => issue.includes('must use TypeScript')))
})
test('requires resolvable internal imports, including type imports', () => {
  const issues = audit({
    'src/app/main.ts':
      "import type { Missing } from '@/modules/a/missing'; type Hidden = import('@/modules/a/private').Hidden",
    'src/modules/a/private.ts': 'export type Hidden = string',
  })
  assert(issues.some((issue) => issue.includes('unresolved internal import')))
  assert(issues.some((issue) => issue.includes('violates module ownership')))
})

test('entry point cannot bypass module public contracts', () => {
  assert(
    audit({
      'src/main.tsx': "import './modules/a/private'",
      'src/modules/a/private.ts': 'export {}',
    }).some((issue) => issue.includes('violates module ownership')),
  )
})
test('alternate TypeScript extensions cannot bypass source scanning', () => {
  assert(
    audit({ 'src/shared/escape.mts': "import '../modules/a/public'" }).some(
      (issue) => issue.includes('unsupported source extension'),
    ),
  )
})
test('assets follow ownership and must exist', () => {
  const issues = audit({
    'src/shared/widget.ts':
      "import '../modules/a/logo.svg'; import './missing.svg'",
    'src/modules/a/logo.svg': '<svg />',
  })
  assert(issues.some((issue) => issue.includes('violates module ownership')))
  assert(issues.some((issue) => issue.includes('unresolved internal import')))
})

test('index.css is the only stylesheet', () => {
  const issues = audit({
    'src/main.tsx': "import './index.css'; import './app/extra.css'",
    'src/index.css': ':root {}',
    'src/app/extra.css': '.page {}',
  })
  assert(
    issues.some((issue) =>
      issue.includes('app/extra.css: style with Tailwind'),
    ),
  )
  assert(!issues.some((issue) => issue.startsWith('index.css')))
})

test('entry imports of global CSS are explicit and legitimate', () => {
  assert.deepEqual(
    audit({
      'src/main.tsx': "import './index.css'",
      'src/index.css': ':root {}',
    }),
    [],
  )
})
test('source cannot route around ownership through root helpers', () => {
  assert(
    audit({
      'src/shared/widget.ts': "import '../../helper'",
      'helper.ts': 'export {}',
    }).some((issue) => issue.includes('must remain inside src')),
  )
})

test('Next.js-only imports from pasted registry blocks are rejected', () => {
  const issues = audit({
    'src/shared/blocks/app-sidebar.tsx':
      "import Link from 'next/link'; import { useTheme } from 'next-themes'",
  })
  assert(issues.some((issue) => issue.includes('next/link is Next.js-only')))
  assert(issues.some((issue) => issue.includes('next-themes is Next.js-only')))
})

test('presenter notes are read only by app/presenter and import only shared code', () => {
  assert.equal(
    allowedImport('app/presenter/registry.ts', 'modules/requests/presenter.ts'),
    true,
  )
  assert.equal(
    allowedImport(
      'modules/requests/pages/list.tsx',
      'modules/requests/presenter.ts',
    ),
    false,
  )
  assert.equal(
    allowedImport('modules/reports/page.tsx', 'modules/requests/presenter.ts'),
    false,
  )
  assert.equal(
    allowedImport('app/shell.tsx', 'modules/requests/presenter.ts'),
    false,
  )
  assert.equal(
    allowedImport('modules/requests/presenter.ts', 'shared/presenter/model.ts'),
    true,
  )
  assert.equal(
    allowedImport(
      'modules/requests/presenter.ts',
      'modules/requests/schema.ts',
    ),
    false,
  )
  assert.equal(
    allowedImport('modules/requests/presenter.ts', 'modules/reports/public.ts'),
    false,
  )
  assert.equal(
    allowedImport(
      'app/presenter/coverage.test.ts',
      'modules/requests/presenter.ts',
    ),
    true,
  )
})
test('shared presenter model is private to presenter code', () => {
  assert.equal(
    allowedImport(
      'modules/requests/pages/list.tsx',
      'shared/presenter/model.ts',
    ),
    false,
  )
  assert.equal(
    allowedImport('shared/ui/button.tsx', 'shared/presenter/model.ts'),
    false,
  )
  assert.equal(
    allowedImport('app/presenter/panel.tsx', 'shared/presenter/model.ts'),
    true,
  )
})
test('app/presenter is reached only by guarded dynamic imports from the shell and bootstrap', () => {
  assert.equal(
    allowedImport('app/shell.tsx', 'app/presenter/host.tsx', { dynamic: true }),
    true,
  )
  assert.equal(
    allowedImport('app/bootstrap.tsx', 'app/presenter/notes-window.tsx', {
      dynamic: true,
    }),
    true,
  )
  assert.equal(allowedImport('app/shell.tsx', 'app/presenter/host.tsx'), false)
  assert.equal(
    allowedImport('app/router.tsx', 'app/presenter/host.tsx', {
      dynamic: true,
    }),
    false,
  )
  assert.equal(
    allowedImport('modules/requests/pages/list.tsx', 'app/presenter/host.tsx', {
      dynamic: true,
    }),
    false,
  )
  assert.equal(
    allowedImport('app/presenter/panel.tsx', 'app/presenter/store.ts'),
    true,
  )
})
test('a static import of presenter code from a page fails the audit; a guarded dynamic one passes', () => {
  const issues = audit({
    'src/shared/presenter/model.ts': 'export const x = 1',
    'src/modules/a/presenter.ts':
      "import { x } from '@/shared/presenter/model'; export default x",
    'src/modules/a/page.tsx':
      "import notes from './presenter'; export default notes",
    'src/app/presenter/host.tsx':
      "import notes from '@/modules/a/presenter'; export default notes",
    'src/app/shell.tsx':
      "import host from './presenter/host'; export const lazyHost = () => import('./presenter/host'); export default host",
  })
  const ownership = issues.filter((issue) =>
    issue.includes('violates module ownership'),
  )
  assert(ownership.some((issue) => issue.startsWith('modules/a/page.tsx')))
  assert.equal(
    ownership.filter((issue) => issue.startsWith('app/shell.tsx')).length,
    1,
  )
  assert(!ownership.some((issue) => issue.startsWith('app/presenter/host.tsx')))
})

const portableIssues = (files) =>
  audit(files).filter((issue) => issue.includes('portable'))
test('portable files cannot touch browser globals', () => {
  assert.equal(
    portableIssues({
      'src/modules/a/schema.ts': "document.title = 'x'; export {}",
    }).length,
    1,
  )
  // A type reference counts too: a copied file must still typecheck.
  assert.equal(
    portableIssues({
      'src/shared/lib/focus.ts':
        'export const focus = (node: HTMLElement) => node.focus()',
    }).length,
    1,
  )
  // Property names are not the global, and web-only files are free to use it.
  assert.deepEqual(
    portableIssues({
      'src/modules/a/rules.ts':
        "export const link = { location: '/a', history: 1 }; export const path = link.location",
      'src/modules/a/page.tsx': "document.title = 'x'; export {}",
      'src/modules/a/schema.test.ts': 'window.scrollTo(0, 0); export {}',
    }),
    [],
  )
})
test('portable files import only allowlisted packages and portable files', () => {
  assert.equal(
    portableIssues({
      'src/modules/a/queries.ts': "import 'react-dom'; export {}",
    }).length,
    1,
  )
  assert.equal(
    portableIssues({
      'src/shared/hooks/use-thing.ts': 'export const useThing = () => 1',
      'src/modules/a/rules.ts':
        "import type { useThing } from '@/shared/hooks/use-thing'; export type T = typeof useThing",
    }).length,
    1,
  )
  assert.deepEqual(
    portableIssues({
      'src/shared/lib/format.ts':
        "import { z } from 'zod'; export const s = z.string()",
      'src/modules/a/queries.ts':
        "import { queryOptions } from '@tanstack/react-query'; import { s } from '@/shared/lib/format'; export const q = queryOptions({ queryKey: [s] })",
    }),
    [],
  )
})
test('portable names cannot be .tsx', () => {
  assert.equal(
    portableIssues({ 'src/modules/a/rules.tsx': 'export const a = 1' }).length,
    1,
  )
  assert.equal(isPortable('modules/a/pages/list.tsx'), false)
  assert.equal(isPortable('modules/a/routes.ts'), false)
  assert.equal(isPortable('shared/i18n/web.ts'), false)
  assert.equal(isPortable('shared/i18n/core.ts'), true)
  assert.equal(isPortable('modules/a/domain/totals.ts'), true)
})
test('the demo backend is portable and reads module schemas, never other module files', () => {
  assert.equal(isPortable('app/demo/kit/storage.ts'), true)
  assert.equal(isPortable('app/demo/transport.test.ts'), false)
  assert.equal(isPortable('app/runtime.ts'), false)
  assert.equal(
    allowedImport('app/demo/orders/handlers.ts', 'modules/orders/schema.ts'),
    true,
  )
  assert.equal(
    allowedImport('app/demo/orders/handlers.ts', 'modules/orders/queries.ts'),
    false,
  )
  // public.ts carries routes and icons, so the portable backend cannot use it.
  assert.equal(
    allowedImport('app/demo/orders/handlers.ts', 'modules/orders/public.ts'),
    false,
  )
  assert.equal(
    allowedImport('app/runtime.ts', 'modules/orders/schema.ts'),
    false,
  )
  assert.equal(
    portableIssues({
      'src/app/demo/identity.ts':
        "export const out = () => sessionStorage.getItem('x')",
    }).length,
    1,
  )
})
test('a module .ts file must be classified as portable or web-only', () => {
  assert.equal(
    portableIssues({ 'src/modules/a/helpers.ts': 'export const a = 1' }).length,
    1,
  )
  assert.deepEqual(
    portableIssues({
      'src/modules/a/helpers.ts':
        '// Web-only: formats for the browser print view.\nexport const a = 1',
      'src/modules/a/domain/totals.ts': 'export const total = 1',
      'src/modules/a/routes.ts': 'export {}',
      'src/modules/a/contract.check.ts': 'export {}',
      'src/modules/a/view.tsx': 'export const a = 1',
      'src/modules/a/helpers.test.ts': 'export {}',
    }),
    [],
  )
})

test('deep reference modules are reached only through their registration, presenter and demo backend', () => {
  const page = 'modules/ref-counter/pages/sale.tsx'
  assert.equal(
    allowedImport(
      'modules/requests/pages/list.tsx',
      'modules/ref-counter/public.ts',
    ),
    false,
  )
  assert.equal(
    allowedImport(
      'modules/ref-schedule/pages/day.tsx',
      'modules/ref-counter/public.ts',
    ),
    false,
  )
  assert.equal(
    allowedImport('app/modules.ts', 'modules/ref-counter/public.ts'),
    false,
  )
  assert.equal(
    allowedImport('app/shell.tsx', 'modules/ref-counter/public.ts'),
    false,
  )
  assert.equal(
    allowedImport('app/reference.ts', 'modules/ref-counter/public.ts'),
    true,
  )
  assert.equal(
    allowedImport(
      'app/presenter/reference.ts',
      'modules/ref-counter/presenter.ts',
    ),
    true,
  )
  assert.equal(
    allowedImport(
      'app/demo/reference/counter.ts',
      'modules/ref-counter/schema.ts',
    ),
    true,
  )
  assert.equal(
    allowedImport(
      'app/demo/reference/counter.ts',
      'modules/ref-counter/rules.ts',
    ),
    false,
  )
  assert.equal(allowedImport(page, 'modules/ref-counter/rules.ts'), true)
  assert.equal(allowedImport(page, 'shared/ui/button.tsx'), true)
  // The registration files load only behind the flag, from one place each.
  assert.equal(
    allowedImport('app/modules.ts', 'app/reference.ts', { dynamic: true }),
    true,
  )
  assert.equal(allowedImport('app/router.tsx', 'app/reference.ts'), false)
  assert.equal(
    allowedImport('app/runtime.ts', 'app/demo/reference/index.ts', {
      dynamic: true,
    }),
    true,
  )
  assert.equal(
    allowedImport('app/demo/transport.ts', 'app/demo/reference/index.ts'),
    false,
  )
  assert.equal(
    allowedImport(
      'app/demo/reference/index.ts',
      'app/demo/reference/counter.ts',
    ),
    true,
  )
})
