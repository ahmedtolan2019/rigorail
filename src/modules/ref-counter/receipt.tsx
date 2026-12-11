import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { money } from '@/shared/lib/format'
import { PrintPreview } from '@/shared/print/print-preview'
import { ReceiptDocument } from '@/shared/print/receipt-document'
import { ns } from './messages'
import { useLabel } from './display'
import type { Sale, SaleReturn } from './schema'

/**
 * The till receipt of a sale, or of one return on it, in the 80 mm preview.
 * `actions` sits beside Print (for example "New sale" right after a payment).
 */
export function SaleReceipt({
  sale,
  saleReturn,
  open,
  onOpenChange,
  actions,
}: {
  sale: Sale
  /** Print this return instead of the sale. */
  saleReturn?: SaleReturn
  open: boolean
  onOpenChange: (open: boolean) => void
  actions?: ReactNode
}) {
  const { t } = useTranslation(ns)
  const label = useLabel()
  const amount = (minor: number) => <bdi>{money(minor)}</bdi>
  const title = t(saleReturn ? 'returnReceipt' : 'salesReceipt')
  const document = saleReturn ? (
    <ReceiptDocument
      title={title}
      reference={saleReturn.reference}
      issuedAt={saleReturn.createdAt}
      details={[
        [t('reference'), <bdi key="sale">{sale.reference}</bdi>],
        [t('cashier'), <bdi key="cashier">{saleReturn.cashierName}</bdi>],
      ]}
      lines={saleReturn.lines.map((returned) => {
        const line = sale.lines.find((item) => item.id === returned.lineId)!
        return {
          key: returned.lineId,
          name: label(line.name),
          quantity: returned.quantity,
          unitMinor: Math.round(returned.amountMinor / returned.quantity),
          totalMinor: returned.amountMinor,
          note: line.code,
        }
      })}
      totals={[
        {
          label: t('refundTotal'),
          minor: saleReturn.refundMinor,
          strong: true,
        },
      ]}
      payments={[
        [
          t('refundTo'),
          t(saleReturn.method === 'cash' ? 'paidCash' : 'paidCard'),
        ],
      ]}
      footer={t('thanks')}
    />
  ) : (
    <ReceiptDocument
      title={title}
      reference={sale.reference}
      issuedAt={sale.createdAt}
      details={[[t('cashier'), <bdi key="cashier">{sale.cashierName}</bdi>]]}
      lines={sale.lines.map((line) => ({
        key: line.id,
        name: label(line.name),
        quantity: line.quantity,
        unitMinor: line.unitMinor,
        totalMinor: line.quantity * line.unitMinor - line.discountMinor,
        note: line.discountMinor
          ? `${line.code} · ${t('discount')} -${money(line.discountMinor)}`
          : line.code,
      }))}
      totals={[
        ...(sale.discountMinor
          ? [
              { label: t('subtotal'), minor: sale.subtotalMinor },
              { label: t('discount'), minor: -sale.discountMinor },
            ]
          : []),
        { label: t('total'), minor: sale.totalMinor, strong: true },
      ]}
      payments={sale.payments.flatMap((payment) => {
        const rows: [string, ReactNode][] = [
          [
            t(payment.method === 'cash' ? 'paidCash' : 'paidCard'),
            amount(payment.amountMinor),
          ],
        ]
        if (
          payment.method === 'cash' &&
          payment.tenderedMinor !== undefined &&
          payment.tenderedMinor > payment.amountMinor
        )
          rows.push(
            [t('tendered'), amount(payment.tenderedMinor)],
            [t('change'), amount(payment.tenderedMinor - payment.amountMinor)],
          )
        return rows
      })}
      footer={t('thanks')}
    />
  )
  return (
    <PrintPreview
      open={open}
      onOpenChange={onOpenChange}
      title={`${title} ${saleReturn?.reference ?? sale.reference}`}
      orientation="receipt"
      actions={actions}
    >
      <div data-guide="ref-counter.receipt">{document}</div>
    </PrintPreview>
  )
}
