import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

// Layout follows the reading direction, so Arabic mirrors without extra work:
// `ms-*`/`pe-*`/`start-*`/`border-s`/`rounded-e-*`/`text-start`, never their
// physical left/right forms. Applied to every string and template literal.
const physical =
  '/(^|\\s|:)-?((m[lr]|p[lr]|left|right|scroll-[mp][lr])-(?!to-|aligned|hand|side)[\\w\\[(.]|(border|rounded)-[lr](\\s|$|-)|rounded-[tb][lr](\\s|$|-)|(text|float|clear)-(left|right)(\\s|$))/'
const logicalOnly = [
  { selector: `Literal[value=${physical}]` },
  { selector: `TemplateElement[value.raw=${physical}]` },
].map((rule) => ({
  ...rule,
  message:
    'Use logical Tailwind utilities (ms, me, ps, pe, start, end, border-s, rounded-e, text-start) so the layout mirrors in right-to-left languages.',
}))
export default tseslint.config(
  { ignores: ['dist', 'coverage', 'test-results', 'playwright-report'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react-refresh/only-export-components': [
        'error',
        { allowConstantExport: true },
      ],
    },
  },
  // Registry primitives and the data-table kit deliberately export variants, hooks and column helpers alongside components.
  {
    files: ['src/shared/ui/**/*.tsx', 'src/shared/data-table/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...logicalOnly] },
  },
  // Product screens use DatePicker/DateRangePicker, never native date inputs (docs/architecture.md).
  {
    files: ['src/modules/**/*.tsx'],
    rules: {
      // Repeats logicalOnly: a later block's options replace earlier ones.
      'no-restricted-syntax': [
        'error',
        ...logicalOnly,
        {
          selector:
            "JSXAttribute[name.name='type'][value.value=/^(date|datetime-local)$/]",
          message:
            'Use DatePicker or DateRangePicker from @/shared/ui instead of a native date input.',
        },
        {
          selector:
            "JSXAttribute[name.name='type'] > JSXExpressionContainer > Literal[value=/^(date|datetime-local)$/]",
          message:
            'Use DatePicker or DateRangePicker from @/shared/ui instead of a native date input.',
        },
      ],
    },
  },
  // Modules get phone behavior from the shared responsive primitives: a dialog is a
  // bottom sheet and a dropdown an action sheet below `md` (docs/architecture.md).
  // The design system documents the raw registry components, so it may import them.
  {
    files: ['src/modules/**/*.{ts,tsx}'],
    ignores: ['src/modules/design-system/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/shared/ui/dialog',
              message:
                'Use Modal from @/shared/ui/modal: a dialog on desktop, a bottom sheet on phones.',
            },
            {
              name: '@/shared/ui/dropdown-menu',
              message:
                'Use ActionMenu from @/shared/ui/action-menu: a dropdown on desktop, an action sheet on phones.',
            },
          ],
        },
      ],
    },
  },
)
