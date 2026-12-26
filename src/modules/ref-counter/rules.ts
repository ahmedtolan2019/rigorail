import { addDays } from '@/shared/lib/day'
import type {
  Payment,
  PaymentMethod,
  Period,
  Sale,
  SaleLine,
  SaleStatus,
} from './schema'

// Business decisions for the counter. Pages render; rules decide. Plain
// TypeScript with no React or browser APIs, so a native till app copies it
// unchanged (docs/porting-to-expo.md). The demo backend and the real server
// apply the same rules; these let the screen offer only what will succeed.

/** A line discount may take at most this share of the line (20%). */
export const MAX_DISCOUNT_SHARE = 0.2
/**
 * Cash at or above this amount (minor units) needs the cashier to confirm they
 * counted it ("did you take the money?") before the sale is recorded.
 */
export const BIG_CASH_MINOR = 50_000

export interface CartLine {
  itemId: string
  unitMinor: number
  quantity: number
  /** Discount on the whole line, minor units. */
  discountMinor: number
  /** Units on the shelf when the line was added. */
  stock: number
}

export const lineGross = (line: Pick<CartLine, 'unitMinor' | 'quantity'>) =>
  line.unitMinor * line.quantity
export const lineTotal = (
  line: Pick<CartLine, 'unitMinor' | 'quantity' | 'discountMinor'>,
) => Math.max(0, lineGross(line) - line.discountMinor)

/** The largest discount a line may carry. */
export const maxDiscount = (line: Pick<CartLine, 'unitMinor' | 'quantity'>) =>
  Math.floor(lineGross(line) * MAX_DISCOUNT_SHARE)

/** Why a discount is refused, or undefined when it is fine. */
export function discountBlock(
  line: Pick<CartLine, 'unitMinor' | 'quantity'>,
  discountMinor: number | undefined,
): 'invalid' | 'cap' | undefined {
  if (discountMinor === undefined || discountMinor < 0) return 'invalid'
  if (discountMinor > maxDiscount(line)) return 'cap'
  return undefined
}

/**
 * A quantity change: never below one (removing is a separate action), never
 * above the shelf. A discount that the new quantity no longer allows shrinks to
 * the new cap, so a line can never end up over its limit.
 */
export function withQuantity(line: CartLine, quantity: number): CartLine {
  const next = Math.min(Math.max(1, Math.round(quantity)), line.stock)
  const updated = { ...line, quantity: next }
  return {
    ...updated,
    discountMinor: Math.min(line.discountMinor, maxDiscount(updated)),
  }
}

/** Whether one more unit of an item fits on the shelf count. */
export const canAddMore = (stock: number, inCart: number) => inCart < stock

export function cartTotals(lines: readonly CartLine[]) {
  let subtotalMinor = 0,
    discountMinor = 0,
    units = 0
  for (const line of lines) {
    subtotalMinor += lineGross(line)
    discountMinor += Math.min(line.discountMinor, lineGross(line))
    units += line.quantity
  }
  return {
    subtotalMinor,
    discountMinor,
    totalMinor: subtotalMinor - discountMinor,
    units,
  }
}

export type TenderMode = PaymentMethod | 'split'

/** The draft of a payment, kept by the page so Cancel on a confirmation returns to it. */
export interface TenderDraft {
  mode: TenderMode
  tendered: string
  splitCash: string
}
export const emptyTender: TenderDraft = {
  mode: 'cash',
  tendered: '',
  splitCash: '',
}

/**
 * The payments a tender produces, or why it cannot be taken yet:
 * - `short`: cash handed over is less than what it must cover;
 * - `split`: a split needs some cash and some card, each less than the total.
 * Cash amounts are what the sale keeps; the change is tendered minus amount.
 */
export function tender({
  mode,
  totalMinor,
  tenderedMinor,
  splitCashMinor,
}: {
  mode: TenderMode
  totalMinor: number
  /** Cash handed over (cash mode, and the cash part of a split). */
  tenderedMinor?: number
  /** How much of the total the customer pays in cash (split mode). */
  splitCashMinor?: number
}):
  | { payments: Payment[]; changeMinor: number; cashMinor: number }
  | { block: 'short' | 'split' } {
  if (mode === 'card')
    return {
      payments: [{ method: 'card', amountMinor: totalMinor }],
      changeMinor: 0,
      cashMinor: 0,
    }
  const cashMinor = mode === 'cash' ? totalMinor : (splitCashMinor ?? 0)
  if (mode === 'split' && (cashMinor <= 0 || cashMinor >= totalMinor))
    return { block: 'split' }
  const handed = tenderedMinor ?? 0
  if (handed < cashMinor) return { block: 'short' }
  const payments: Payment[] = [
    { method: 'cash', amountMinor: cashMinor, tenderedMinor: handed },
  ]
  if (mode === 'split')
    payments.push({ method: 'card', amountMinor: totalMinor - cashMinor })
  return { payments, changeMinor: handed - cashMinor, cashMinor }
}

/**
 * Large cash is counted twice: when the notes handed over reach the threshold,
 * the cashier confirms they counted them before the sale is recorded.
 */
export const needsCashConfirmation = (tenderedMinor: number) =>
  tenderedMinor >= BIG_CASH_MINOR

/**
 * Notes a customer is likely to hand over for `totalMinor`: the exact amount,
 * then the next round amounts in notes that fit its size, at most four in all.
 */
export function quickTenders(totalMinor: number) {
  const values = new Set<number>([totalMinor])
  for (const step of [500, 1000, 2000, 5000, 10_000, 20_000, 50_000]) {
    // Notes far smaller than the total are not what people hand over.
    if (step * 10 < totalMinor) continue
    // The next round amount strictly above the total.
    values.add(Math.floor(totalMinor / step + 1) * step)
    if (values.size >= 4) break
  }
  return [...values].sort((a, b) => a - b)
}

/** Units of a sale line that can still come back. */
export const returnable = (
  line: Pick<SaleLine, 'quantity' | 'returnedQuantity'>,
) => line.quantity - line.returnedQuantity

/**
 * The refund for bringing back `quantity` more units of a line. Each unit gets
 * its share of the discounted line total; the share is computed on the running
 * count, so returning a line in several visits never refunds a cent too much
 * or too little in total.
 */
export function lineRefund(line: SaleLine, quantity: number) {
  const total = lineTotal(line)
  const after = line.returnedQuantity + quantity
  return (
    Math.round((total * after) / line.quantity) -
    Math.round((total * line.returnedQuantity) / line.quantity)
  )
}

/** Why a return cannot be taken, or undefined when it can. */
export function returnBlock(
  sale: Pick<Sale, 'lines'>,
  picks: Readonly<Record<string, number>>,
): 'empty' | 'exceeds' | undefined {
  const chosen = Object.entries(picks).filter(([, quantity]) => quantity > 0)
  if (!chosen.length) return 'empty'
  for (const [lineId, quantity] of chosen) {
    const line = sale.lines.find((item) => item.id === lineId)
    if (!line || quantity > returnable(line)) return 'exceeds'
  }
  return undefined
}

export function refundTotal(
  sale: Pick<Sale, 'lines'>,
  picks: Readonly<Record<string, number>>,
) {
  return sale.lines.reduce(
    (sum, line) => sum + lineRefund(line, picks[line.id] ?? 0),
    0,
  )
}

/** Card refunds go back to a card used on the sale; cash is always possible. */
export const refundMethods = (sale: Pick<Sale, 'payments'>): PaymentMethod[] =>
  sale.payments.some((payment) => payment.method === 'card')
    ? ['cash', 'card']
    : ['cash']

export function saleStatusOf(lines: readonly SaleLine[]): SaleStatus {
  const returned = lines.reduce((sum, line) => sum + line.returnedQuantity, 0)
  if (!returned) return 'completed'
  return lines.every((line) => returnable(line) === 0)
    ? 'returned'
    : 'partly-returned'
}

/** How a sale was paid, as the list filters it. */
export const paidWith = (
  payments: readonly Pick<Payment, 'method'>[],
): PaymentMethod | 'split' =>
  new Set(payments.map((payment) => payment.method)).size > 1
    ? 'split'
    : payments[0]!.method

/**
 * The first calendar day of a list period, given today in the workspace time
 * zone: today, the last seven days, or everything (undefined).
 */
export function periodFrom(period: Period, today: string) {
  if (period === 'today') return today
  if (period === 'week') return addDays(today, -6)
  return undefined
}
