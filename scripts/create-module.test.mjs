import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as prettier from 'prettier'
import {
  demoHandlers,
  moduleFiles,
  registerDemoHandlers,
  registerModule,
  registerPresenter,
} from './create-module.mjs'
import {
  unregisterDemoHandlers,
  unregisterModule,
  unregisterPresenter,
} from './remove-module.mjs'

test('a scaffolded module has every required contract file', () => {
  const files = moduleFiles('purchase-orders')
  for (const required of ['AGENTS.md', 'contract.md', 'public.ts'])
    assert(files[required]?.trim(), `${required} is missing`)
  assert.match(files['public.ts'], /purchaseOrdersModule/)
  assert.match(files['permissions.ts'], /'purchase-orders\.read'/)
  assert.match(files['queries.ts'], /\['purchase-orders', scope\]/)
  assert.match(files['rules.ts'], /Pages render; rules and queries decide/)
  assert.match(files['presenter.ts'], /route: '\/purchase-orders'/)
  assert.match(files['presenter.ts'], /tier: 'safe'/)
})

test('registration round-trips with module removal', () => {
  const source = readFileSync('src/app/modules.ts', 'utf8')
  const added = registerModule(source, 'purchase-orders')
  assert.match(added, /purchaseOrdersModule,/)
  assert.match(added, /\.\.\.purchaseOrdersRoutes,/)
  assert.equal(registerModule(added, 'purchase-orders'), null)
  assert.equal(unregisterModule(added, 'purchase-orders').source, source)
})

test('presenter registration round-trips with module removal', () => {
  const source = readFileSync('src/app/presenter/registry.ts', 'utf8')
  const added = registerPresenter(source, 'purchase-orders')
  assert.match(
    added,
    /import purchaseOrdersPresenter from '@\/modules\/purchase-orders\/presenter'/,
  )
  assert.match(added, /= \[\n  purchaseOrdersPresenter,/)
  assert.equal(registerPresenter(added, 'purchase-orders'), null)
  assert.equal(unregisterPresenter(added, 'purchase-orders').source, source)
  // Formatted lists (one entry per line or inline) unregister cleanly too.
  const inline = source.replace(
    /= \[[^\]]*\]/,
    '= [requestsPresenter, purchaseOrdersPresenter]',
  )
  const removed = unregisterPresenter(
    "import purchaseOrdersPresenter from '@/modules/purchase-orders/presenter'\n" +
      inline,
    'purchase-orders',
  ).source
  assert.match(removed, /= \[requestsPresenter\]/)
})

test('the demo backend is scaffolded and its registration round-trips with removal', async () => {
  const handlers = demoHandlers('purchase-orders')
  assert.match(handlers, /from '@\/modules\/purchase-orders\/schema'/)
  assert.match(handlers, /key\('purchase-orders', 1\)/)
  assert.match(handlers, /allowed\('purchase-orders\.read'\)/)
  assert.match(handlers, /reference: `PUR-/)
  const file = 'src/app/demo/registry.ts'
  const source = readFileSync(file, 'utf8')
  const added = registerDemoHandlers(source, 'purchase-orders')
  assert.match(
    added,
    /import \{ createHandlers as purchaseOrdersHandlers \} from '\.\/purchase-orders\/handlers'/,
  )
  assert.equal(registerDemoHandlers(added, 'purchase-orders'), null)
  // The scaffold formats the registry, so removal must undo the formatted form.
  const options = (await prettier.resolveConfig(file)) ?? {}
  const formatted = await prettier.format(added, { ...options, filepath: file })
  assert.match(formatted, /purchaseOrdersHandlers/)
  assert.equal(
    unregisterDemoHandlers(formatted, 'purchase-orders').source,
    source,
  )
  assert.equal(unregisterDemoHandlers(source, 'purchase-orders'), null)
})
