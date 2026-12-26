import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { appProgram, missingTexts } from './check-messages.mjs'

/** What the check says about one screen, with the texts of a small shop around it. */
function problemsOf(screen) {
  const folder = mkdtempSync(path.join(tmpdir(), 'messages-'))
  try {
    const write = (name, text) => writeFileSync(path.join(folder, name), text)
    write(
      'tsconfig.json',
      JSON.stringify({
        compilerOptions: { strict: true, noEmit: true, types: [] },
        include: ['*.ts'],
      }),
    )
    write(
      'i18n.ts',
      `export declare function defineTranslations<const N extends string, const K extends string>(
        namespace: N, english: Record<K, string>, arabic: Record<string, string>): N
      export declare function useTranslation<N extends string>(ns?: N | readonly string[]): {
        t: (key: string, values?: object) => string }
      declare const i18n: { t: (key: string, values?: object) => string }
      export default i18n`,
    )
    write(
      'messages.ts',
      `import { defineTranslations } from './i18n'
      export const ns = defineTranslations('requests',
        { save: 'Save', by_kind: 'By kind', by_owner: 'By owner', onlyEnglish: 'x', empty: 'x',
          items_one: 'one', items_other: 'many' },
        { save: 'حفظ', by_kind: 'حسب النوع', by_owner: 'حسب المسؤول', empty: '', items_other: 'عناصر' })`,
    )
    write(
      'screen.ts',
      `import i18n, { useTranslation } from './i18n'
      import { ns } from './messages'
      const { t } = useTranslation(ns)
      declare const by: 'kind' | 'owner'
      declare const wide: 'kind' | 'owner' | 'status'
      ${screen}
      export { i18n, t, by, wide }`,
    )
    return missingTexts(appProgram(path.join(folder, 'tsconfig.json')))
      .problems.map(
        (problem) =>
          /"(.+)" has no (\w+)/.exec(problem)?.slice(1).join(' ') ?? problem,
      )
      .sort()
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

test('texts that exist pass, however their key is written', () => {
  assert.deepEqual(
    problemsOf(`
      t('save'); t(\`by_\${by}\`); t(by === 'kind' ? 'by_kind' : 'by_owner')
      t('items', { count: 2 }); i18n.t(\`\${ns}:save\`); t('requests:save')`),
    [],
  )
})

test('a key without a text is found in both languages', () => {
  assert.deepEqual(problemsOf(`t('awaitingReview')`), [
    'requests:awaitingReview Arabic',
    'requests:awaitingReview English',
  ])
})

test('one language alone, or an empty text, is not enough', () => {
  assert.deepEqual(problemsOf(`t('onlyEnglish'); t('empty')`), [
    'requests:empty Arabic',
    'requests:onlyEnglish Arabic',
  ])
})

test('every value of a part of the key is asked for', () => {
  assert.deepEqual(problemsOf('t(`by_${wide}`)'), [
    'requests:by_status Arabic',
    'requests:by_status English',
  ])
})

test('what a helper is called with is read where it is called', () => {
  assert.deepEqual(
    problemsOf(`
      const say = (key: string) => i18n.t(\`\${ns}:\${key}\`)
      say('save'); say('gone')`),
    ['requests:gone Arabic', 'requests:gone English'],
  )
})
