import { normalizeNumber } from './format'

/**
 * Minor units (cents) from a typed amount ("350.5", "٣٥٠٫٥"), or undefined when
 * the text is not a positive amount with at most two decimals. Amounts travel as
 * integers in minor units; never parse a formatted display string.
 */
export function parseMoney(value: string): number | undefined {
  const plain = normalizeNumber(value).trim()
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(plain)) return undefined
  const [whole = '0', fraction = ''] = plain.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

/** The editable text for an amount in minor units: 35050 -> "350.50". */
export const moneyText = (minor: number) => (minor / 100).toFixed(2)
