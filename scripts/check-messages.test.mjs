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
      export const ns = defineTranslations('goods',
        { sell: 'Sell', by_item: 'By item', by_group: 'By group', onlyEnglish: 'x', empty: 'x',
          items_one: 'one', items_other: 'many' },
        { sell: 'بيع', by_item: 'بالصنف', by_group: 'بالجهاز', empty: '', items_other: 'أصناف' })`,
    )
    write(
      'screen.ts',
      `import i18n, { useTranslation } from './i18n'
      import { ns } from './messages'
      const { t } = useTranslation(ns)
      declare const by: 'item' | 'group'
      declare const wide: 'item' | 'group' | 'make'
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
      t('sell'); t(\`by_\${by}\`); t(by === 'item' ? 'by_item' : 'by_group')
      t('items', { count: 2 }); i18n.t(\`\${ns}:sell\`); t('goods:sell')`),
    [],
  )
})

test('a key without a text is found in both languages', () => {
  assert.deepEqual(problemsOf(`t('youHold')`), [
    'goods:youHold Arabic',
    'goods:youHold English',
  ])
})

test('one language alone, or an empty text, is not enough', () => {
  assert.deepEqual(problemsOf(`t('onlyEnglish'); t('empty')`), [
    'goods:empty Arabic',
    'goods:onlyEnglish Arabic',
  ])
})

test('every value of a part of the key is asked for', () => {
  assert.deepEqual(problemsOf('t(`by_${wide}`)'), [
    'goods:by_make Arabic',
    'goods:by_make English',
  ])
})

test('what a helper is called with is read where it is called', () => {
  assert.deepEqual(
    problemsOf(`
      const say = (key: string) => i18n.t(\`\${ns}:\${key}\`)
      say('sell'); say('gone')`),
    ['goods:gone Arabic', 'goods:gone English'],
  )
})
