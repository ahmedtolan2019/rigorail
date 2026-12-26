import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CalendarClock, CheckCheck, FilePlus2, Wallet } from 'lucide-react'
import { money } from '@/shared/lib/format'
import { parseMoney } from '@/shared/lib/money'
import { ReceiptDocument } from '@/shared/print/receipt-document'
import { PrintPreview } from '@/shared/print/print-preview'
import { AmountConfirm } from '@/shared/ui/amount-confirm'
import { Button } from '@/shared/ui/button'
import { DescriptionList } from '@/shared/ui/description-list'
import { MoneyInput } from '@/shared/ui/money-input'
import { Section } from '@/shared/ui/page'
import { StatStrip } from '@/shared/ui/stat-strip'
import { StatusBadge } from '@/shared/ui/status-badge'
import { Stepper } from '@/shared/ui/stepper'
import { Timeline } from '@/shared/ui/timeline'
import { ns } from '../messages'
import { Showcase } from './section'

const HOUR = 3_600_000
// Fixed at module load so the sample history keeps its relative times.
const now = Date.now()

function Example({
  title,
  path,
  children,
}: {
  title: string
  path: string
  children: ReactNode
}) {
  return (
    <section className="grid min-w-0 content-start gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        <code
          dir="ltr"
          className="w-fit rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground"
        >
          {path}
        </code>
      </div>
      {children}
    </section>
  )
}

/**
 * The building blocks of the deep reference flows (counter, case file,
 * procurement, schedule, receivables): lifecycle, history, figures, facts, money
 * entry, cash confirmation and the till receipt.
 */
export function FlowComponents() {
  const { t } = useTranslation(ns)
  const [amount, setAmount] = useState('1250')
  const [confirming, setConfirming] = useState(false)
  const [receipt, setReceipt] = useState(false)
  const minor = parseMoney(amount)
  return (
    <Showcase
      title={t('flowComponents')}
      hint={t('flowComponentsHint')}
      className="grid gap-8 lg:grid-cols-2"
    >
      <Example title={t('flowStepper')} path="@/shared/ui/stepper">
        <Stepper
          label={t('flowStepper')}
          steps={[
            { label: t('flowDraft'), state: 'done', meta: 'Nadia Saleh · 2h' },
            { label: t('flowApproval'), state: 'current' },
            { label: t('flowOrdered'), state: 'upcoming' },
            { label: t('flowReceived'), state: 'upcoming' },
          ]}
        />
      </Example>
      <Example title={t('flowStatus')} path="@/shared/ui/status-badge">
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="neutral">{t('flowDraft')}</StatusBadge>
          <StatusBadge tone="warning">{t('flowApproval')}</StatusBadge>
          <StatusBadge tone="progress" live>
            {t('flowInProgress')}
          </StatusBadge>
          <StatusBadge tone="success">{t('flowReceived')}</StatusBadge>
          <StatusBadge tone="danger">{t('flowOverdue')}</StatusBadge>
        </div>
      </Example>
      <Example title={t('flowStats')} path="@/shared/ui/stat-strip">
        <StatStrip
          label={t('flowStats')}
          stats={[
            {
              label: t('flowSales'),
              value: money(1_284_050),
              icon: Wallet,
              hint: t('flowSalesHint'),
            },
            {
              label: t('flowOverdue'),
              value: 7,
              icon: CalendarClock,
              tone: 'danger',
            },
          ]}
        />
      </Example>
      <Example title={t('flowFacts')} path="@/shared/ui/description-list">
        <DescriptionList
          items={[
            { label: t('flowReference'), value: <bdi>PO-2041</bdi> },
            { label: t('flowOwner'), value: 'Nadia Saleh' },
            { label: t('flowTotal'), value: <bdi>{money(4_820_000)}</bdi> },
            { label: t('flowDue'), value: '12 Jan' },
          ]}
        />
      </Example>
      <Example title={t('flowHistory')} path="@/shared/ui/timeline">
        <Timeline
          label={t('flowHistory')}
          events={[
            {
              id: 'approved',
              title: t('flowApproved'),
              actor: 'Omar Haddad',
              at: new Date(now - 2 * HOUR).toISOString(),
              icon: CheckCheck,
              tone: 'success',
            },
            {
              id: 'created',
              title: t('flowCreated'),
              actor: 'Nadia Saleh',
              at: new Date(now - 26 * HOUR).toISOString(),
              icon: FilePlus2,
              tone: 'muted',
            },
          ]}
        />
      </Example>
      <Example title={t('flowMoney')} path="@/shared/ui/money-input">
        <p className="text-sm text-muted-foreground">{t('flowMoneyHint')}</p>
        <MoneyInput
          aria-label={t('flowMoney')}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={minor === undefined}
            onClick={() => setConfirming(true)}
          >
            {t('flowConfirmCash')}
          </Button>
          <Button variant="outline" onClick={() => setReceipt(true)}>
            {t('flowReceipt')}
          </Button>
        </div>
        <AmountConfirm
          open={confirming}
          onOpenChange={setConfirming}
          title={t('flowTookCash')}
          description={t('flowTookCashHint')}
          amount={minor ?? 0}
          details={[[t('flowMethod'), t('flowCash')]]}
          acknowledge={t('flowCounted')}
          confirmLabel={t('flowRecord')}
          onConfirm={() => {
            setConfirming(false)
            toast.success(t('flowRecorded'))
          }}
        />
        <PrintPreview
          open={receipt}
          onOpenChange={setReceipt}
          title={t('flowReceipt')}
          orientation="receipt"
        >
          <ReceiptDocument
            title={t('flowReceipt')}
            reference="SL-20418"
            issuedAt={new Date(now).toISOString()}
            lines={[
              {
                key: 'a',
                name: t('flowItemA'),
                quantity: 2,
                unitMinor: 45_000,
                totalMinor: 90_000,
              },
              { key: 'b', name: t('flowItemB'), totalMinor: 35_000 },
            ]}
            totals={[{ label: t('flowTotal'), minor: 125_000, strong: true }]}
            payments={[[t('flowCash'), <bdi key="cash">{money(125_000)}</bdi>]]}
            footer={t('flowThanks')}
          />
        </PrintPreview>
      </Example>
      <div className="lg:col-span-2">
        <Example title={t('flowSection')} path="@/shared/ui/page">
          <Section
            title={t('flowFacts')}
            description={t('flowSectionHint')}
            action={
              <Button size="sm" variant="outline">
                {t('flowEdit')}
              </Button>
            }
          >
            <DescriptionList
              columns={3}
              items={[
                { label: t('flowReference'), value: <bdi>CF-1182</bdi> },
                { label: t('flowOwner'), value: 'Hana Mansour' },
                { label: t('flowDue'), value: '12 Jan' },
              ]}
            />
          </Section>
        </Example>
      </div>
    </Showcase>
  )
}
