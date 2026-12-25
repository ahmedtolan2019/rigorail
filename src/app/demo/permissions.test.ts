import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'

// The demo backend names permissions as literals ('requests.submit'). A module renames
// one in its permissions.ts and the demo keeps answering with the old name: every check
// on that action denies or allows the wrong thing and nothing fails. The catalogs are
// read as text: the demo backend may not import module files, and this test stays free
// of module imports too.

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return sourceFiles(full)
    return name.endsWith('.ts') && !name.endsWith('.test.ts') ? [full] : []
  })
}

test('every permission the demo backend names is defined by its module', () => {
  const modulesDir = path.resolve('src/modules')
  const modules = new Set(
    readdirSync(modulesDir).filter((name) =>
      statSync(path.join(modulesDir, name)).isDirectory(),
    ),
  )
  const catalog = new Set<string>()
  for (const id of modules) {
    const file = path.join(modulesDir, id, 'permissions.ts')
    if (existsSync(file))
      for (const [, name] of readFileSync(file, 'utf8').matchAll(
        /'([a-z][a-z-]*\.[a-zA-Z]+)'/g,
      ))
        catalog.add(name!)
  }
  const problems: string[] = []
  for (const file of sourceFiles(path.resolve('src/app/demo'))) {
    const text = readFileSync(file, 'utf8')
    for (const [, name] of text.matchAll(/'([a-z][a-z-]*\.[a-zA-Z]+)'/g))
      if (modules.has(name!.split('.')[0]!) && !catalog.has(name!))
        problems.push(
          `${path.relative(process.cwd(), file)} names "${name}", which no module's permissions.ts defines`,
        )
  }
  expect(problems).toEqual([])
})
