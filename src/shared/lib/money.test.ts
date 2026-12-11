import { expect, test } from 'vitest'
import { moneyText, parseMoney } from './money'

test('typed amounts become minor units, in Latin or Arabic digits', () => {
  expect(parseMoney('350.5')).toBe(35050)
  expect(parseMoney('٣٥٠٫٥٠')).toBe(35050)
  expect(parseMoney(' 12 ')).toBe(1200)
  expect(parseMoney('1.234')).toBeUndefined()
  expect(parseMoney('-5')).toBeUndefined()
  expect(parseMoney('')).toBeUndefined()
  expect(moneyText(35050)).toBe('350.50')
})
