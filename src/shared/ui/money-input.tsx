import type { ComponentProps } from 'react'
import { getCurrency, normalizeNumber } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from './input-group'

/**
 * An amount field: the currency beside it, a decimal keypad on phones, and Arabic
 * or Persian digits (٣٥٠٫٥٠) turned into a plain value ("350.50") as the user types,
 * so validation and the API always see one format. Works with React Hook Form's
 * `register` (pass its props through) or as a controlled input.
 */
export function MoneyInput({
  currency = getCurrency(),
  onChange,
  className,
  size,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'size'> & {
  currency?: string
  /** `lg` for a counter or payment screen where the amount is the point. */
  size?: 'default' | 'lg'
}) {
  return (
    <InputGroup className={cn(size === 'lg' && 'h-14 rounded-xl')}>
      <InputGroupAddon>
        <InputGroupText className={cn(size === 'lg' && 'text-base')}>
          {currency}
        </InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        inputMode="decimal"
        autoComplete="off"
        dir="ltr"
        className={cn(
          'tabular-nums',
          size === 'lg' && 'text-2xl font-semibold md:text-2xl',
          className,
        )}
        onChange={(event) => {
          const value = normalizeNumber(event.target.value)
          if (value !== event.target.value) event.target.value = value
          onChange?.(event)
        }}
        {...props}
      />
    </InputGroup>
  )
}
