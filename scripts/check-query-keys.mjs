// Every query key a module builds starts with the module's own id, so one invalidation
// (`requestKeys.all(scope)`) reaches every list and detail of that module. A key that
// starts with another word is never invalidated with its module: the screen stays stale
// after a save and nothing fails. Reads the source of src/modules/<id>/**: the `*Keys`
// helpers and every `queryKey:` value. Part of `npm run check:fast`.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Calls that define a query; a queryKey given to any other call only names one. */
const DEFINERS = new Set([
  'queryOptions',
  'infiniteQueryOptions',
  'useQuery',
  'useSuspenseQuery',
  'useInfiniteQuery',
  'prefetchQuery',
  'ensureQueryData',
  'fetchQuery',
])
const definesQuery = (property) => {
  const options = property.parent
  const call = options?.parent
  if (!ts.isCallExpression(call) || !call.arguments.includes(options))
    return false
  const callee = call.expression.getText().split('.').pop()
  return DEFINERS.has(callee)
}

/** `dayKeys.today` (a key array) or `dayKeys.days(from)` (a function returning one). */
const isKeysMember = (node) => {
  const access = ts.isCallExpression(node) ? node.expression : node
  return (
    ts.isPropertyAccessExpression(access) &&
    /Keys$/.test(access.expression.getText())
  )
}

const firstWord = (array) => {
  const [first] = array.elements
  return first && ts.isStringLiteralLike(first) ? first.text : undefined
}
const arrayOf = (node) => {
  if (!node) return undefined
  if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node))
    return arrayOf(node.expression)
  return ts.isArrayLiteralExpression(node) ? node : undefined
}

/** Problems in one module file; `id` is the module's folder name. */
export function keyProblems(id, file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const problems = []
  const where = (node) =>
    `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`
  // A key kept outside its module on purpose says so on the line above, with the reason:
  // `// query-key: outside the module, <why>`. Only that comment exempts a key.
  const optedOut = (node) => {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line
    return /\/\/\s*query-key:\s*outside the module,\s*\S/.test(
      source.text.split('\n')[line - 1] ?? '',
    )
  }
  const wrongFirst = (node, array) => {
    const word = firstWord(array)
    if (word !== id && !optedOut(node))
      problems.push(
        `${where(node)} query key starts with ${word === undefined ? 'something other than a text' : `"${word}"`}; it must start with "${id}" so the module's invalidation reaches it`,
      )
  }
  const visit = (node) => {
    // const requestKeys = { all: (scope) => ['requests', scope], ... }
    if (
      ts.isVariableDeclaration(node) &&
      /Keys$/.test(node.name.getText()) &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    )
      for (const property of node.initializer.properties) {
        if (!ts.isPropertyAssignment(property)) continue
        // A member is a key array (`today: ['day', 'today']`) or a function returning one.
        const fn = property.initializer
        const isFunction = ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)
        const body = !isFunction
          ? fn
          : ts.isBlock(fn.body)
            ? fn.body.statements.find(ts.isReturnStatement)?.expression
            : fn.body
        const array = arrayOf(body)
        if (array) wrongFirst(property, array)
      }
    // queryKey: ['requests', scope, 'list'] or queryKey: requestKeys.list(...)
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText() === 'queryKey' &&
      definesQuery(node)
    ) {
      const array = arrayOf(node.initializer)
      if (array) wrongFirst(node, array)
      else if (!isKeysMember(node.initializer))
        problems.push(
          `${where(node)} queryKey is not a key array or a *Keys helper; build it with a helper so the module id is checked`,
        )
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return problems
}

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return sourceFiles(full)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const modules = path.join(root, 'src/modules')
  const problems = []
  let checked = 0
  for (const id of readdirSync(modules)) {
    if (!statSync(path.join(modules, id)).isDirectory()) continue
    for (const file of sourceFiles(path.join(modules, id))) {
      checked++
      problems.push(
        ...keyProblems(
          id,
          path.relative(root, file),
          readFileSync(file, 'utf8'),
        ),
      )
    }
  }
  if (problems.length) {
    console.error(
      [
        ...problems,
        '',
        'Build query keys as [module id, scope, ...] in the module queries.ts.',
      ].join('\n'),
    )
    process.exit(1)
  }
  console.log(
    `Query keys: every module key starts with its module id (${checked} files read).`,
  )
}
