import type { ReactNode } from 'react'
import { useServices } from '@/shared/api/services'
import { BrandMark } from '@/shared/brand/brand-mark'
import { getBrand } from '@/shared/brand/brand'
import { dateTime, money, quantity } from '@/shared/lib/format'
import { cn } from '@/shared/lib/utils'

export interface ReceiptLine {
  /** Stable key (never shown). */
  key: string
  name: string
  quantity?: number
  /** Minor units per unit, shown under the name as "2 × 15.00". */
  unitMinor?: number
  totalMinor: number
  /** A second line such as a serial number or a discount. */
  note?: string
}

/**
 * A till receipt for an 80 mm thermal roll: letterhead, reference and time, one
 * row per line, totals and payments, and a footer note. Open it in `PrintPreview`
 * with `orientation="receipt"`; the same markup prints on A4 when chosen.
 * Amounts are minor units; every figure isolates its direction for Arabic.
 */
export function ReceiptDocument({
  title,
  reference,
  issuedAt,
  lines,
  totals,
  payments,
  details,
  footer,
}: {
  title: string
  reference: string
  issuedAt: string
  lines: ReceiptLine[]
  /** Subtotal, discount, tax, total; `strong` marks the grand total. */
  totals: { label: string; minor: number; strong?: boolean }[]
  /** Method and amount rows, then change given. */
  payments?: [label: string, value: ReactNode][]
  /** Cashier, customer, plan: short label/value rows under the heading. */
  details?: [label: string, value: ReactNode][]
  footer?: ReactNode
}) {
  const { session } = useServices()
  const brand = getBrand()
  return (
    <article
      data-slot="receipt"
      className="mx-auto flex max-w-[72mm] flex-col gap-2.5 text-[9pt] leading-snug text-foreground"
    >
      <header className="flex flex-col items-center gap-1 text-center">
        <BrandMark className="size-8 rounded-md" />
        <p className="text-[11pt] font-semibold">
          {brand.letterhead?.organization ?? brand.name}
        </p>
        <p className="text-[8pt] text-muted-foreground">
          {session.workspace.name}
        </p>
      </header>
      <Rule />
      <div className="flex flex-col items-center gap-0.5 text-center">
        <p className="text-[10pt] font-semibold">{title}</p>
        <bdi className="font-mono text-[9pt] font-semibold">{reference}</bdi>
        <p className="text-[8pt] text-muted-foreground">{dateTime(issuedAt)}</p>
      </div>
      {details && details.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[8.5pt]">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-end font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Rule />
      <ul className="flex flex-col gap-1.5">
        {lines.map((line) => (
          <li
            key={line.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3"
          >
            <span dir="auto" className="font-medium break-words">
              {line.name}
            </span>
            <bdi className="text-end font-medium tabular-nums">
              {money(line.totalMinor)}
            </bdi>
            {(line.quantity !== undefined || line.note) && (
              <span className="col-span-2 text-[8pt] text-muted-foreground">
                {line.quantity !== undefined &&
                  line.unitMinor !== undefined && (
                    <bdi className="tabular-nums">
                      {quantity(line.quantity, null)} × {money(line.unitMinor)}
                    </bdi>
                  )}
                {line.quantity !== undefined && line.note && ' · '}
                {line.note && <span dir="auto">{line.note}</span>}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Rule />
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5">
        {totals.map((total) => (
          <div key={total.label} className="contents">
            <dt className={cn(total.strong && 'text-[10.5pt] font-semibold')}>
              {total.label}
            </dt>
            <dd
              className={cn(
                'text-end tabular-nums',
                total.strong && 'text-[10.5pt] font-semibold',
              )}
            >
              <bdi>{money(total.minor)}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {payments && payments.length > 0 && (
        <>
          <Rule />
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 text-[8.5pt]">
            {payments.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-end font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {footer && (
        <>
          <Rule />
          <p className="text-center text-[8pt] text-muted-foreground">
            {footer}
          </p>
        </>
      )}
    </article>
  )
}

/** The dashed tear line between receipt blocks. */
function Rule() {
  return (
    <hr
      aria-hidden="true"
      className="border-0 border-t border-dashed border-foreground/40"
    />
  )
}
