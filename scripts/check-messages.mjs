// Every text a screen asks for exists, in Arabic and in English. A key without a text is
// shown to the user as it is written in the code ("awaitingReview"), and nothing else notices:
// i18next returns it and the types accept any string.
//
// Reads the source: which namespace a `t` belongs to, every value its key can have
// (t(`by_${id}`) is one key for each id), and the dictionaries of `defineTranslations`.
// A key that only exists while the app runs is caught by check-density.mjs, which opens
// every screen. Part of `npm run check:fast`.
import path from 'node:path'
import ts from 'typescript'

const LANGUAGES = { en: 'English', ar: 'Arabic' }
const PLURALS = ['zero', 'one', 'two', 'few', 'many', 'other']
/** A part of a key with more values than this is not a list of words. */
const MOST = 400
/** What a part of a key is when nobody can list its values. */
const ANY = null

/** The program of the app itself, so paths and types are the ones the build uses. */
export function appProgram(config = 'tsconfig.app.json') {
  const read = ts.getParsedCommandLineOfConfigFile(
    config,
    { incremental: false, tsBuildInfoFile: undefined },
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: ({ messageText }) => {
        throw new Error(ts.flattenDiagnosticMessageText(messageText, ' '))
      },
    },
  )
  return ts.createProgram(
    read.fileNames.filter((file) => !/\.test\.tsx?$/.test(file)),
    read.options,
  )
}

const callOf = (node, name) =>
  node &&
  ts.isCallExpression(node) &&
  ts.isIdentifier(node.expression) &&
  node.expression.text === name

/** Every key a program asks for that one of the languages does not have. */
export function missingTexts(program) {
  const checker = program.getTypeChecker()
  const files = program
    .getSourceFiles()
    .filter(
      (file) =>
        !file.isDeclarationFile && !file.fileName.includes('node_modules'),
    )
  const walk = (visit) => {
    for (const file of files) {
      const down = (node) => {
        visit(node, file)
        ts.forEachChild(node, down)
      }
      down(file)
    }
  }
  const typeOf = (node) => checker.getTypeAtLocation(node)

  /** The words a type can be; undefined when it is any string. */
  function wordsOf(type) {
    if (type.isUnion()) {
      const parts = type.types.map(wordsOf)
      return parts.every(Boolean) ? parts.flat() : undefined
    }
    if (type.isStringLiteral() || type.isNumberLiteral())
      return [String(type.value)]
    if (type.flags & ts.TypeFlags.BooleanLiteral)
      return [checker.typeToString(type)]
    const base = checker.getBaseConstraintOfType(type)
    return base && base !== type ? wordsOf(base) : undefined
  }

  // ---- the dictionaries ----------------------------------------------------------

  /** namespace -> language -> the keys that have a text */
  const known = new Map()
  /** Built while the app runs (the pattern screens): their keys cannot be read here. */
  const open = new Set()
  const add = (namespace, language, node) => {
    const entry = known.get(namespace) ?? { en: new Set(), ar: new Set() }
    known.set(namespace, entry)
    const type = typeOf(node)
    const spread = ts.isObjectLiteralExpression(node)
      ? node.properties.filter(ts.isSpreadAssignment)
      : []
    for (const entry of [
      type,
      ...spread.map(({ expression }) => typeOf(expression)),
    ])
      if (checker.getIndexInfosOfType(entry).length) open.add(namespace)
    for (const property of checker.getPropertiesOfType(type)) {
      const text = property.valueDeclaration?.initializer
      // An empty text is a hole on the screen as much as a missing one.
      if (!(text && ts.isStringLiteralLike(text) && !text.text.trim()))
        entry[language].add(property.name)
    }
  }
  walk((node, file) => {
    if (callOf(node, 'defineTranslations') && node.arguments.length === 3) {
      const [name, en, ar] = node.arguments
      for (const namespace of wordsOf(typeOf(name)) ?? []) {
        add(namespace, 'en', en)
        add(namespace, 'ar', ar)
      }
    }
    if (
      ts.isVariableDeclaration(node) &&
      file.fileName.endsWith('/shared/i18n/common.ts') &&
      node.name.getText() in LANGUAGES
    )
      add('common', node.name.getText(), node.name)
  })
  /** Whether a namespace has a text for a key, whichever count it is asked with. */
  const has = (namespace, language, key) => {
    const texts = known.get(namespace)?.[language]
    return Boolean(texts?.has(key) || texts?.has(`${key}_other`))
  }
  const fits = (namespace, language, parts) => {
    const pattern = new RegExp(
      `^${parts.map((part) => (part === ANY ? '.+' : RegExp.escape(part))).join('')}(_(${PLURALS.join('|')}))?$`,
    )
    return [...(known.get(namespace)?.[language] ?? [])].some((key) =>
      pattern.test(key),
    )
  }

  // ---- the keys ------------------------------------------------------------------

  /** Every key an expression can be, each as its parts in order. */
  function keysOf(node) {
    if (ts.isParenthesizedExpression(node)) return keysOf(node.expression)
    if (ts.isStringLiteralLike(node)) return [[node.text]]
    if (ts.isConditionalExpression(node))
      return [...keysOf(node.whenTrue), ...keysOf(node.whenFalse)]
    if (ts.isTemplateExpression(node))
      return node.templateSpans.reduce(
        (keys, { expression, literal }) => {
          const words = keysOf(expression)
          return (keys.length * words.length > MOST ? [[ANY]] : words).flatMap(
            (word) => keys.map((key) => [...key, ...word, literal.text]),
          )
        },
        [[node.head.text]],
      )
    const words = wordsOf(typeOf(node))
    return words ? words.map((word) => [word]) : [[ANY]]
  }
  /**
   * t(`why_${field}_${problem}` as 'why_retail_missing') says that not every pair is
   * real. Then each word on its own has to be in some text.
   */
  function askedBy(node) {
    if (!ts.isAsExpression(node) || !ts.isTemplateExpression(node.expression))
      return keysOf(node)
    const { head, templateSpans } = node.expression
    return templateSpans.flatMap(({ expression }, at) =>
      keysOf(expression).map((word) => [
        head.text,
        ...templateSpans.flatMap(({ literal }, other) => [
          ...(other === at ? word : [ANY]),
          literal.text,
        ]),
      ]),
    )
  }

  // ---- whose texts ---------------------------------------------------------------

  const listed = (node) =>
    ts.isArrayLiteralExpression(node)
      ? node.elements.flatMap((entry) => wordsOf(typeOf(entry)) ?? [])
      : wordsOf(typeOf(node))
  /** The namespaces a `t` reads, first its own; undefined when the code does not say. */
  function spacesOf(callee) {
    let at = checker.getSymbolAtLocation(callee)?.valueDeclaration
    while (at && !ts.isVariableDeclaration(at) && !ts.isParameter(at))
      at = at.parent
    // const { t } = useTranslation(ns)
    if (callOf(at?.initializer, 'useTranslation')) {
      const [asked] = at.initializer.arguments
      return asked ? listed(asked) : ['common']
    }
    // (t: TFunction<typeof ns>) => ...
    const type = typeOf(callee)
    const [first] = type.aliasTypeArguments ?? type.typeArguments ?? []
    return first && wordsOf(first)
  }

  const problems = new Set()
  let read = 0
  /** Texts beside each other are one text: ['', 'shop', ':and'] is 'shop:and'. */
  const joined = (parts) =>
    parts.reduce((all, part) => {
      const last = all.at(-1)
      return typeof last === 'string' && part !== ANY
        ? [...all.slice(0, -1), last + part]
        : [...all, part]
    }, [])
  function look(node, file, asked, spaces) {
    const parts = joined(asked)
    const { line } = file.getLineAndCharacterOfPosition(node.getStart())
    const where = `${path.relative(process.cwd(), file.fileName)}:${line + 1}`
    // "shop:and" names its namespace itself.
    const [, named, rest] = /^([\w-]+):(.*)$/.exec(parts[0] ?? '') ?? []
    const own = known.has(named) ? [named] : spaces
    if (!own) {
      problems.add(`${where} nobody can tell which texts this reads`)
      return
    }
    const key = known.has(named) ? [rest, ...parts.slice(1)] : parts
    const whole = key.includes(ANY) ? undefined : key.join('')
    // Shared words answer for a module that has none of its own (i18n/core.ts).
    const places = [...own, 'common']
    if (places.some((name) => open.has(name))) return
    for (const [language, name] of Object.entries(LANGUAGES))
      if (
        !places.some((space) =>
          whole === undefined
            ? fits(space, language, key)
            : has(space, language, whole),
        )
      )
        problems.add(
          `${where} "${own[0]}:${key.map((part) => part ?? '*').join('')}" has no ${name} text`,
        )
  }

  /**
   * const say = (key: string, values) => i18n.t(`${ns}:${key}`, values)
   * What it is called with is the key, so those calls are read instead of this one.
   */
  const helpers = new Map()
  const isGlobal = ({ expression, name }) =>
    name?.text === 't' &&
    ts.isIdentifier(expression) &&
    expression.text === 'i18n'
  function helperOf(asked) {
    const span = ts.isTemplateExpression(asked) && asked.templateSpans.at(-1)
    if (!span || !ts.isIdentifier(span.expression)) return undefined
    const parameter = checker.getSymbolAtLocation(
      span.expression,
    )?.valueDeclaration
    if (!parameter || !ts.isParameter(parameter)) return undefined
    if (wordsOf(typeOf(span.expression))) return undefined
    const owner = parameter.parent
    const name = owner.name ?? owner.parent.name
    return (
      name && {
        symbol: checker.getSymbolAtLocation(name),
        at: owner.parameters.indexOf(parameter),
        // Everything of the key but its last part, which is any text here.
        before: keysOf(asked).map((parts) => parts.slice(0, -2)),
      }
    )
  }
  walk((node) => {
    if (!ts.isCallExpression(node) || !isGlobal(node.expression)) return
    const helper = helperOf(node.arguments[0])
    if (helper) helpers.set(helper.symbol, helper)
  })
  const symbolOf = (callee) => {
    const symbol = checker.getSymbolAtLocation(callee)
    return symbol && symbol.flags & ts.SymbolFlags.Alias
      ? checker.getAliasedSymbol(symbol)
      : symbol
  }

  walk((node, file) => {
    if (!ts.isCallExpression(node) || !node.arguments.length) return
    const { expression: callee, arguments: given } = node
    const helper = ts.isIdentifier(callee) && helpers.get(symbolOf(callee))
    if (helper) {
      read++
      for (const parts of askedBy(given[helper.at]))
        for (const before of helper.before)
          look(node, file, [...before, ...parts], ['common'])
      return
    }
    const own = ts.isIdentifier(callee) && callee.text === 't'
    if (!own && !isGlobal(callee)) return
    if (!own && helperOf(given[0])) return
    read++
    const option =
      given[1] &&
      ts.isObjectLiteralExpression(given[1]) &&
      given[1].properties.find((entry) => entry.name?.getText() === 'ns')
    const spaces = option
      ? listed(option.initializer ?? option.name)
      : own
        ? spacesOf(callee)
        : ['common']
    for (const parts of askedBy(given[0])) look(node, file, parts, spaces)
  })
  return { problems: [...problems].sort(), read }
}

if (process.argv[1] === import.meta.filename) {
  const { problems, read } = missingTexts(appProgram())
  if (problems.length) {
    console.error(
      [
        ...problems,
        '',
        'A key without a text is shown to the user as it is written. Add it to the messages of its module.',
      ].join('\n'),
    )
    process.exit(1)
  }
  console.log(`Texts: every key of ${read} calls has its Arabic and English.`)
}
