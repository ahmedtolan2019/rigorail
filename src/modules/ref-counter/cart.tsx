import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Minus,
  PercentCircle,
  Plus,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react'
import { money } from '@/shared/lib/format'
import { moneyText, parseMoney } from '@/shared/lib/money'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { ConfirmAction } from '@/shared/ui/confirm-action'
import { MoneyInput } from '@/shared/ui/money-input'
import {
  ResponsivePopover,
  ResponsivePopoverContent,
  ResponsivePopoverTrigger,
} from '@/shared/ui/responsive-popover'
import { ns } from './messages'
import { categoryIcons, categoryTints, useLabel } from './display'
import {
  cartTotals,
  discountBlock,
  lineGross,
  lineTotal,
  maxDiscount,
  type CartLine,
} from './rules'
import type { CounterItem } from './schema'

/** One line of the sale being rung up: the item as priced when it was added. */
export interface CartEntry extends CartLine {
  item: CounterItem
}

/**
 * The current sale: lines with steppers, a discount per line, remove with Undo,
 * totals and Pay. The desktop side panel and the phone sheet render the same
 * panel; `onPay` starts the payment.
 */
export function CartPanel({
  cart,
  onQuantity,
  onDiscount,
  onRemove,
  onClear,
  onPay,
  canSell,
  className,
}: {
  cart: CartEntry[]
  onQuantity: (itemId: string, quantity: number) => void
  onDiscount: (itemId: string, discountMinor: number) => void
  onRemove: (itemId: string) => void
  onClear: () => void
  onPay: () => void
  canSell: boolean
  className?: string
}) {
  const { t } = useTranslation(ns)
  const totals = cartTotals(cart)
  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {cart.length === 0 ? (
        <div className="grid flex-1 place-items-center px-6 py-12 text-center">
          <div className="grid justify-items-center gap-2">
            <span
              aria-hidden="true"
              className="mb-1 grid size-12 place-items-center rounded-full bg-muted text-muted-foreground"
            >
              <ShoppingBasket className="size-6" />
            </span>
            <p className="font-medium">{t('emptyCart')}</p>
            <p className="max-w-56 text-sm text-muted-foreground">
              {t('emptyCartHint')}
            </p>
          </div>
        </div>
      ) : (
        <ul
          aria-label={t('currentSale')}
          className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain"
        >
          {cart.map((line) => (
            <CartRow
              key={line.itemId}
              line={line}
              onQuantity={onQuantity}
              onDiscount={onDiscount}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}
      <div className="grid gap-3 border-t px-4 pt-3 pb-4 sm:px-5">
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t('subtotal')}</dt>
          <dd className="text-end tabular-nums">
            <bdi>{money(totals.subtotalMinor)}</bdi>
          </dd>
          {totals.discountMinor > 0 && (
            <>
              <dt className="text-muted-foreground">{t('discount')}</dt>
              <dd className="text-end text-success tabular-nums">
                <bdi>-{money(totals.discountMinor)}</bdi>
              </dd>
            </>
          )}
          <dt className="mt-1 text-base font-semibold">{t('total')}</dt>
          <dd
            data-guide="ref-counter.total"
            className="mt-1 text-end text-xl font-semibold tracking-tight tabular-nums"
          >
            <bdi>{money(totals.totalMinor)}</bdi>
          </dd>
        </dl>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <ConfirmAction
              title={t('clearSaleTitle')}
              description={t('clearSaleHint')}
              confirmLabel={t('clearSale')}
              tone="destructive"
              icon={Trash2}
              onConfirm={onClear}
            >
              <Button
                variant="outline"
                size="icon"
                className="size-11 shrink-0"
                aria-label={t('clearSale')}
              >
                <Trash2 />
              </Button>
            </ConfirmAction>
          )}
          <Button
            data-guide="ref-counter.pay"
            size="lg"
            className="h-11 flex-1 text-base"
            disabled={!cart.length || !canSell}
            onClick={onPay}
          >
            {t('pay', { amount: money(totals.totalMinor) })}
          </Button>
        </div>
      </div>
    </div>
  )
}

function CartRow({
  line,
  onQuantity,
  onDiscount,
  onRemove,
}: {
  line: CartEntry
  onQuantity: (itemId: string, quantity: number) => void
  onDiscount: (itemId: string, discountMinor: number) => void
  onRemove: (itemId: string) => void
}) {
  const { t } = useTranslation(ns)
  const label = useLabel()
  const name = label(line.item.name)
  const Icon = categoryIcons[line.item.category]
  const atStock = line.quantity >= line.stock
  return (
    <li className="grid gap-2 px-4 py-3 sm:px-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg',
            categoryTints[line.item.category],
          )}
        >
          <Icon className="size-4.5" />
        </span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <p className="text-sm leading-snug font-medium">{name}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            <bdi>
              {t('each', {
                quantity: line.quantity,
                price: money(line.unitMinor),
              })}
            </bdi>
          </p>
        </div>
        <div className="grid justify-items-end gap-0.5">
          <p className="text-sm font-semibold tabular-nums">
            <bdi>{money(lineTotal(line))}</bdi>
          </p>
          {line.discountMinor > 0 && (
            <p className="text-xs text-muted-foreground tabular-nums line-through">
              <bdi>{money(lineGross(line))}</bdi>
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 ps-12">
        <div
          role="group"
          aria-label={t('quantity', { name })}
          className="flex items-center rounded-lg border"
        >
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-e-none max-md:size-11"
            aria-label={t('decrease', { name })}
            disabled={line.quantity <= 1}
            onClick={() => onQuantity(line.itemId, line.quantity - 1)}
          >
            <Minus />
          </Button>
          <output
            aria-live="polite"
            className="min-w-8 text-center text-sm font-semibold tabular-nums"
          >
            {line.quantity}
          </output>
          <Button
            data-guide="ref-counter.increase"
            variant="ghost"
            size="icon"
            className="size-9 rounded-s-none max-md:size-11"
            aria-label={t('increase', { name })}
            title={atStock ? t('notMore', { count: line.stock }) : undefined}
            disabled={atStock}
            onClick={() => onQuantity(line.itemId, line.quantity + 1)}
          >
            <Plus />
          </Button>
        </div>
        <DiscountButton line={line} name={name} onDiscount={onDiscount} />
        <Button
          variant="ghost"
          size="icon"
          className="ms-auto size-9 text-muted-foreground hover:text-destructive max-md:size-11"
          aria-label={t('remove', { name })}
          onClick={() => onRemove(line.itemId)}
        >
          <X />
        </Button>
      </div>
    </li>
  )
}

function DiscountButton({
  line,
  name,
  onDiscount,
}: {
  line: CartEntry
  name: string
  onDiscount: (itemId: string, discountMinor: number) => void
}) {
  const { t } = useTranslation(ns)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [touched, setTouched] = useState(false)
  const value = parseMoney(draft)
  const block = draft.trim() ? discountBlock(line, value) : 'invalid'
  const apply = () => {
    setTouched(true)
    if (block) return
    onDiscount(line.itemId, value!)
    setOpen(false)
  }
  return (
    <ResponsivePopover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setDraft(line.discountMinor ? moneyText(line.discountMinor) : '')
          setTouched(false)
        }
      }}
    >
      <ResponsivePopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            'h-9 gap-1.5 px-2.5 max-md:h-11',
            line.discountMinor > 0 ? 'text-success' : 'text-muted-foreground',
          )}
          aria-label={t('discountFor', { name })}
        >
          <PercentCircle />
          {line.discountMinor > 0 ? (
            <bdi className="tabular-nums">-{money(line.discountMinor)}</bdi>
          ) : (
            t('discount')
          )}
        </Button>
      </ResponsivePopoverTrigger>
      <ResponsivePopoverContent
        title={t('discountFor', { name })}
        align="start"
        className="w-72"
      >
        <form
          noValidate
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            apply()
          }}
        >
          <label
            htmlFor={`discount-${line.itemId}`}
            className="text-sm font-medium max-md:sr-only"
          >
            {t('discountFor', { name })}
          </label>
          <MoneyInput
            id={`discount-${line.itemId}`}
            value={draft}
            aria-invalid={touched && !!block}
            aria-describedby={`discount-${line.itemId}-hint`}
            onChange={(event) => setDraft(event.target.value)}
          />
          <p
            id={`discount-${line.itemId}-hint`}
            className={cn(
              'text-xs',
              touched && block ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {touched && block
              ? t(block === 'cap' ? 'discountCap' : 'discountInvalid')
              : t('discountHint', { amount: money(maxDiscount(line)) })}
          </p>
          <div className="flex justify-end gap-2">
            {line.discountMinor > 0 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onDiscount(line.itemId, 0)
                  setOpen(false)
                }}
              >
                {t('removeDiscount')}
              </Button>
            )}
            <Button type="submit">{t('applyDiscount')}</Button>
          </div>
        </form>
      </ResponsivePopoverContent>
    </ResponsivePopover>
  )
}
