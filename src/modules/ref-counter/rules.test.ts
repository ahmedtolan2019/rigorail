import { expect, test } from 'vitest'
import {
  BIG_CASH_MINOR,
  cartTotals,
  discountBlock,
  lineRefund,
  maxDiscount,
  needsCashConfirmation,
  paidWith,
  periodFrom,
  quickTenders,
  refundMethods,
  refundTotal,
  returnBlock,
  saleStatusOf,
  tender,
  withQuantity,
  type CartLine,
} from './rules'
import type { SaleLine } from './schema'

const lamp: CartLine = {
  itemId: 'lamp',
  unitMinor: 3_500,
  quantity: 2,
  discountMinor: 0,
  stock: 5,
}
const kettle: CartLine = {
  itemId: 'kettle',
  unitMinor: 4_999,
  quantity: 1,
  discountMinor: 500,
  stock: 1,
}

test('cart totals add lines and their discounts', () => {
  expect(cartTotals([lamp, kettle])).toEqual({
    subtotalMinor: 11_999,
    discountMinor: 500,
    totalMinor: 11_499,
    units: 3,
  })
  expect(cartTotals([])).toEqual({
    subtotalMinor: 0,
    discountMinor: 0,
    totalMinor: 0,
    units: 0,
  })
})

test('a line discount is capped at 20% of the line', () => {
  expect(maxDiscount(lamp)).toBe(1_400)
  expect(discountBlock(lamp, 1_400)).toBeUndefined()
  expect(discountBlock(lamp, 1_401)).toBe('cap')
  expect(discountBlock(lamp, undefined)).toBe('invalid')
  expect(discountBlock(lamp, -1)).toBe('invalid')
})

test('quantities stay between one and the shelf, and shrink an oversized discount', () => {
  expect(withQuantity(lamp, 9).quantity).toBe(5)
  expect(withQuantity(lamp, 0).quantity).toBe(1)
  const discounted = { ...lamp, discountMinor: 1_400 }
  expect(withQuantity(discounted, 1)).toMatchObject({
    quantity: 1,
    discountMinor: 700,
  })
})

test('cash needs enough tendered and gives change', () => {
  expect(
    tender({ mode: 'cash', totalMinor: 11_499, tenderedMinor: 12_000 }),
  ).toEqual({
    payments: [{ method: 'cash', amountMinor: 11_499, tenderedMinor: 12_000 }],
    changeMinor: 501,
    cashMinor: 11_499,
  })
  expect(
    tender({ mode: 'cash', totalMinor: 11_499, tenderedMinor: 11_000 }),
  ).toEqual({ block: 'short' })
  expect(tender({ mode: 'card', totalMinor: 11_499 })).toMatchObject({
    payments: [{ method: 'card', amountMinor: 11_499 }],
    changeMinor: 0,
  })
})

test('a split takes some cash and puts the rest on the card', () => {
  expect(
    tender({
      mode: 'split',
      totalMinor: 20_000,
      splitCashMinor: 5_000,
      tenderedMinor: 5_000,
    }),
  ).toMatchObject({
    payments: [
      { method: 'cash', amountMinor: 5_000 },
      { method: 'card', amountMinor: 15_000 },
    ],
  })
  expect(
    tender({ mode: 'split', totalMinor: 20_000, splitCashMinor: 20_000 }),
  ).toEqual({ block: 'split' })
  expect(
    tender({ mode: 'split', totalMinor: 20_000, splitCashMinor: 0 }),
  ).toEqual({ block: 'split' })
})

test('large cash asks for confirmation; quick tenders round up', () => {
  expect(needsCashConfirmation(BIG_CASH_MINOR - 1)).toBe(false)
  expect(needsCashConfirmation(BIG_CASH_MINOR)).toBe(true)
  expect(quickTenders(11_499)).toEqual([11_499, 12_000, 15_000, 20_000])
  expect(quickTenders(10_000)).toEqual([10_000, 11_000, 12_000, 15_000])
  expect(quickTenders(350)).toEqual([350, 500, 1_000, 2_000])
})

const line = (patch: Partial<SaleLine>): SaleLine => ({
  id: 'l1',
  itemId: 'lamp',
  code: '62010001',
  name: { en: 'Lamp', ar: 'مصباح' },
  quantity: 3,
  unitMinor: 1_000,
  discountMinor: 100,
  returnedQuantity: 0,
  ...patch,
})

test('refunds split a discounted line exactly, across several returns', () => {
  const first = line({})
  // 2,900 over three units: 967 + 966 + 967, never more than the line.
  expect(lineRefund(first, 1)).toBe(967)
  expect(lineRefund(line({ returnedQuantity: 1 }), 1)).toBe(966)
  expect(lineRefund(line({ returnedQuantity: 2 }), 1)).toBe(967)
  expect(lineRefund(first, 3)).toBe(2_900)
})

test('a return cannot exceed what is left of a line', () => {
  const sale = { lines: [line({ returnedQuantity: 2 })] }
  expect(returnBlock(sale, {})).toBe('empty')
  expect(returnBlock(sale, { l1: 0 })).toBe('empty')
  expect(returnBlock(sale, { l1: 2 })).toBe('exceeds')
  expect(returnBlock(sale, { other: 1 })).toBe('exceeds')
  expect(returnBlock(sale, { l1: 1 })).toBeUndefined()
  expect(refundTotal(sale, { l1: 1 })).toBe(967)
})

test('sale status, payment mix and refund methods follow the record', () => {
  expect(saleStatusOf([line({})])).toBe('completed')
  expect(saleStatusOf([line({ returnedQuantity: 1 })])).toBe('partly-returned')
  expect(saleStatusOf([line({ returnedQuantity: 3 })])).toBe('returned')
  expect(paidWith([{ method: 'cash' }])).toBe('cash')
  expect(paidWith([{ method: 'cash' }, { method: 'card' }])).toBe('split')
  expect(
    refundMethods({ payments: [{ method: 'cash', amountMinor: 1 }] }),
  ).toEqual(['cash'])
  expect(
    refundMethods({ payments: [{ method: 'card', amountMinor: 1 }] }),
  ).toEqual(['cash', 'card'])
})

test('list periods start on a calendar day', () => {
  expect(periodFrom('today', '2026-03-10')).toBe('2026-03-10')
  expect(periodFrom('week', '2026-03-10')).toBe('2026-03-04')
  expect(periodFrom('all', '2026-03-10')).toBeUndefined()
})
