import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'

/** Named runtime exports: export lists, functions, classes and consts. */
function exportsOf(path) {
  const tree = ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  const names = []
  const exported = (node) =>
    node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  for (const statement of tree.statements) {
    if (
      ts.isExportDeclaration(statement) &&
      !statement.isTypeOnly &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
    )
      for (const item of statement.exportClause.elements)
        if (!item.isTypeOnly) names.push(item.name.text)
    if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement)) &&
      exported(statement) &&
      statement.name
    )
      names.push(statement.name.text)
    if (ts.isVariableStatement(statement) && exported(statement))
      for (const declaration of statement.declarationList.declarations)
        if (ts.isIdentifier(declaration.name)) names.push(declaration.name.text)
  }
  return names
}

// Application kits built on the registry components. Product screens use these
// instead of rebuilding them; see docs/screen-recipes.md for where each fits.
const kits = [
  ['Page layout and skeletons', 'src/shared/ui/page.tsx'],
  ['Failure, not found and route errors', 'src/shared/ui/route-feedback.tsx'],
  ['State illustrations', 'src/shared/ui/illustration.tsx'],
  ['Confirm consequential actions', 'src/shared/ui/confirm-action.tsx'],
  ['Leave guard for unsaved work', 'src/shared/ui/unsaved-changes.tsx'],
  ['Dialog on desktop, bottom sheet on phones', 'src/shared/ui/modal.tsx'],
  ['Menu on desktop, action sheet on phones', 'src/shared/ui/action-menu.tsx'],
  [
    'Popover on desktop, titled sheet on phones',
    'src/shared/ui/responsive-popover.tsx',
  ],
  ['Phone bottom sheet parts', 'src/shared/ui/sheet-surface.tsx'],
  ['Save bar above the tab bar and keyboard', 'src/shared/ui/form-actions.tsx'],
  ['Date range with presets', 'src/shared/ui/date-range-picker.tsx'],
  ['Single date field', 'src/shared/ui/date-picker.tsx'],
  ['Picker with server search', 'src/shared/ui/remote-combobox.tsx'],
  ['One-line row with edge fades', 'src/shared/ui/scroll-fade.tsx'],
  ['Spreadsheet-style line entry', 'src/shared/ui/grid-editor.tsx'],
  ['Record lifecycle and wizard steps', 'src/shared/ui/stepper.tsx'],
  ['Record history: who did what, when', 'src/shared/ui/timeline.tsx'],
  ['Status with a dot and wording', 'src/shared/ui/status-badge.tsx'],
  ['Headline figures above a list', 'src/shared/ui/stat-strip.tsx'],
  ['Label and value facts', 'src/shared/ui/description-list.tsx'],
  ['Amount field with Arabic digits', 'src/shared/ui/money-input.tsx'],
  [
    '"Did you take the money?" confirmation',
    'src/shared/ui/amount-confirm.tsx',
  ],
  ['Typed amounts to minor units', 'src/shared/lib/money.ts'],
  ['Permission and capability gates', 'src/shared/auth/access.tsx'],
  ['Server data table', 'src/shared/data-table/data-table.tsx'],
  [
    'Sortable, pinnable column header',
    'src/shared/data-table/column-header.tsx',
  ],
  ['Filters panel and chips', 'src/shared/data-table/filters.tsx'],
  ['Debounced table search', 'src/shared/data-table/search-input.tsx'],
  ['Pagination', 'src/shared/data-table/pagination.tsx'],
  ['Column visibility', 'src/shared/data-table/view-options.tsx'],
  ['Cross-page selection and bulk bar', 'src/shared/data-table/selection.tsx'],
  ['Saved views', 'src/shared/data-table/saved-views.tsx'],
  ['Excel, CSV and PDF export menu', 'src/shared/export/export-menu.tsx'],
  ['Report export and print actions', 'src/shared/print/report-actions.tsx'],
  ['Print preview', 'src/shared/print/print-preview.tsx'],
  ['Printable document blocks', 'src/shared/print/print-document.tsx'],
  ['80 mm till receipt', 'src/shared/print/receipt-document.tsx'],
  ['Financial statement table', 'src/shared/finance/statement.tsx'],
  ['Statement rows and accounting figures', 'src/shared/finance/model.ts'],
  ['File uploads with progress', 'src/shared/uploads/file-upload.tsx'],
  ['Keyboard shortcuts', 'src/shared/shortcuts/registry.ts'],
  ['Dates, money and numbers', 'src/shared/lib/format.ts'],
].map(([purpose, path]) => {
  if (!existsSync(path)) throw Error(`Catalog kit is missing: ${path}`)
  return { purpose, path, exports: exportsOf(path) }
})
const items = readdirSync('src/shared/ui')
  .filter(
    (name) =>
      name.endsWith('.tsx') &&
      !name.endsWith('.test.tsx') &&
      ![
        'route-feedback.tsx',
        'error-boundary.tsx',
        'page.tsx',
        'illustration.tsx',
        'date-range-picker.tsx',
        'date-picker.tsx',
        'remote-combobox.tsx',
        'scroll-fade.tsx',
        'grid-editor.tsx',
        'confirm-action.tsx',
        'unsaved-changes.tsx',
        'modal.tsx',
        'action-menu.tsx',
        'responsive-popover.tsx',
        'sheet-surface.tsx',
        'form-actions.tsx',
        'stepper.tsx',
        'timeline.tsx',
        'status-badge.tsx',
        'stat-strip.tsx',
        'description-list.tsx',
        'money-input.tsx',
        'amount-confirm.tsx',
      ].includes(name),
  )
  .sort()
  .map((file) => {
    const source = readFileSync(`src/shared/ui/${file}`, 'utf8'),
      tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    const exports = []
    for (const statement of tree.statements)
      if (
        ts.isExportDeclaration(statement) &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause)
      )
        for (const item of statement.exportClause.elements)
          exports.push(item.name.text)
    return {
      name: file.replace('.tsx', ''),
      path: `src/shared/ui/${file}`,
      exports,
      docs: `https://ui.shadcn.com/docs/components/radix/${file.replace('.tsx', '')}`,
    }
  })
const outputs = {
  'src/modules/design-system/components.json':
    JSON.stringify(items, null, 2) + '\n',
  'docs/component-catalog.md':
    '# Component catalog\n\nGenerated by `npm run catalog` from installed source. Do not edit manually.\nImport individual files. Use the shadcn CLI to add or update registry components.\n\n| Component | Source | Exports |\n| --- | --- | --- |\n' +
    items
      .map(
        (item) =>
          `| [${item.name}](${item.docs}) | [source](../${item.path}) | ${item.exports.join(', ')} |`,
      )
      .join('\n') +
    '\n\n## Application kits\n\nBuilt on the components above. Use these before writing new UI; the\n`/design-system` Components tab demonstrates them and `docs/screen-recipes.md`\nshows where each fits.\n\n| Purpose | Source | Exports |\n| --- | --- | --- |\n' +
    kits
      .map(
        (kit) =>
          `| ${kit.purpose} | [source](../${kit.path}) | ${kit.exports.join(', ')} |`,
      )
      .join('\n') +
    '\n',
}
for (const [file, content] of Object.entries(outputs)) {
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== content)
      throw Error(`${file} is stale. Run npm run catalog.`)
  } else writeFileSync(file, content)
}
console.log(
  `${items.length} installed component entries ${process.argv.includes('--check') ? 'verified' : 'indexed'}.`,
)
