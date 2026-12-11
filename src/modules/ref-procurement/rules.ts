import { daysBetween } from '@/shared/lib/day'
import { parseMoney } from '@/shared/lib/money'
import { permissions } from './permissions'
import type {
  ApprovalLevel,
  Line,
  LineInput,
  Quote,
  Requisition,
  Status,
} from './schema'

// Purchasing decisions. Pages render; rules and queries decide. Plain TypeScript
// (no React, no browser APIs) so a native app copies it unchanged. The backend
// enforces the same rules; these let the screen offer only what will succeed.

/** Above this estimate (2,500.00) finance approves after the department. */
export const FINANCE_APPROVAL_ABOVE_MINOR = 250_000
/** A choice other than the cheapest quote needs a reason this long. */
export const REASON_MIN_LENGTH = 10
/** Needed-by dates this close count as "due soon". */
export const SOON_DAYS = 3

export const lineEstimate = (line: Pick<Line, 'quantity' | 'estimateMinor'>) =>
  line.quantity * line.estimateMinor

export const estimateTotal = (
  lines: readonly Pick<Line, 'quantity' | 'estimateMinor'>[],
) => lines.reduce((sum, line) => sum + lineEstimate(line), 0)

/** The form's running total; lines whose text is not a number count as zero. */
export function inputTotal(
  lines: readonly Pick<LineInput, 'quantity' | 'price'>[],
) {
  return lines.reduce((sum, line) => {
    const quantity = /^\d{1,5}$/.test(line.quantity) ? Number(line.quantity) : 0
    return sum + quantity * (parseMoney(line.price) ?? 0)
  }, 0)
}

/** Who must approve: the department always, finance above the threshold. */
export function approvalLevelsFor(totalMinor: number): ApprovalLevel[] {
  return totalMinor > FINANCE_APPROVAL_ABOVE_MINOR
    ? ['department', 'finance']
    : ['department']
}

/** Only drafts change. A new requisition (no record yet) is a draft. */
export const isEditable = (record?: { status: Status }) =>
  !record || record.status === 'draft'

export const quoteTotal = (
  quote: Pick<Quote, 'prices'>,
  lines: readonly Pick<Line, 'id' | 'quantity'>[],
) =>
  lines.reduce(
    (sum, line) => sum + (quote.prices[line.id] ?? 0) * line.quantity,
    0,
  )

/** The cheapest and the fastest quote; ties go to the cheaper, then the faster. */
export function bestQuotes(
  quotes: readonly Quote[],
  lines: readonly Pick<Line, 'id' | 'quantity'>[],
) {
  if (!quotes.length) return { cheapest: undefined, fastest: undefined }
  const total = (quote: Quote) => quoteTotal(quote, lines)
  const cheapest = [...quotes].sort(
    (a, b) => total(a) - total(b) || a.leadDays - b.leadDays,
  )[0]!
  const fastest = [...quotes].sort(
    (a, b) => a.leadDays - b.leadDays || total(a) - total(b),
  )[0]!
  return { cheapest: cheapest.id, fastest: fastest.id }
}

/**
 * Why a supplier choice cannot be sent yet: none picked, or a pick other than
 * the cheapest without a reason the auditors can read.
 */
export function choiceProblem({
  quotes,
  lines,
  quoteId,
  reason,
}: {
  quotes: readonly Quote[]
  lines: readonly Pick<Line, 'id' | 'quantity'>[]
  quoteId: string | undefined
  reason: string
}): 'missing' | 'reason' | undefined {
  if (!quoteId || !quotes.some((quote) => quote.id === quoteId))
    return 'missing'
  if (
    quoteId !== bestQuotes(quotes, lines).cheapest &&
    reason.trim().length < REASON_MIN_LENGTH
  )
    return 'reason'
  return undefined
}

export type NextAction =
  | { action: 'submit'; permission: string }
  | { action: 'approve'; permission: string; level: ApprovalLevel }
  | { action: 'choose'; permission: string }
  | { action: 'order'; permission: string }
  | { action: 'receive'; permission: string }

/** The single step a requisition offers next and the permission it needs. */
export function nextAction(
  record: Pick<Requisition, 'status' | 'approvals' | 'choice'>,
): NextAction | undefined {
  switch (record.status) {
    case 'draft':
      return { action: 'submit', permission: permissions.submit }
    case 'approval': {
      const pending = record.approvals.find((step) => step.state === 'pending')
      return pending
        ? {
            action: 'approve',
            permission: permissions.approve,
            level: pending.level,
          }
        : undefined
    }
    case 'quoting':
      return record.choice
        ? { action: 'order', permission: permissions.order }
        : { action: 'choose', permission: permissions.order }
    case 'ordered':
    case 'partial':
      return { action: 'receive', permission: permissions.receive }
    default:
      return undefined
  }
}

export type StageState = 'done' | 'current' | 'upcoming' | 'blocked'
export const stages = [
  'draft',
  'approval',
  'quotes',
  'ordered',
  'received',
] as const
export type Stage = (typeof stages)[number]

/** The lifecycle shown in the stepper: where the requisition is and what is done. */
export function stageStates(
  status: Status,
): { stage: Stage; state: StageState }[] {
  const reached: Record<Status, number> = {
    draft: 0,
    approval: 1,
    rejected: 1,
    quoting: 2,
    ordered: 3,
    partial: 3,
    received: 5,
  }
  const at = reached[status]
  return stages.map((stage, index) => ({
    stage,
    state:
      status === 'rejected' && index === at
        ? 'blocked'
        : index < at
          ? 'done'
          : index === at
            ? 'current'
            : 'upcoming',
  }))
}

/** What is still to arrive on a line. */
export const remaining = (line: Pick<Line, 'quantity' | 'received'>) =>
  Math.max(0, line.quantity - line.received)

/**
 * Checks a goods receipt before it is sent: nothing received at all, or a line
 * receiving more than is still outstanding (`over` lists those lines).
 */
export function receiptProblems(
  lines: readonly Pick<Line, 'id' | 'quantity' | 'received'>[],
  entries: Readonly<Record<string, number>>,
) {
  const over = lines
    .filter((line) => (entries[line.id] ?? 0) > remaining(line))
    .map((line) => line.id)
  const empty = lines.every((line) => !(entries[line.id] ?? 0))
  return { over, empty, ok: !over.length && !empty }
}

/** The status a receipt leaves behind: every line complete, or still partial. */
export function statusAfterReceipt(
  lines: readonly Pick<Line, 'id' | 'quantity' | 'received'>[],
  entries: Readonly<Record<string, number>>,
): Status {
  return lines.every(
    (line) => line.received + (entries[line.id] ?? 0) >= line.quantity,
  )
    ? 'received'
    : 'partial'
}

/** Share of ordered units received, 0 to 1, for progress bars. */
export function receivedShare(
  lines: readonly Pick<Line, 'quantity' | 'received'>[],
) {
  const ordered = lines.reduce((sum, line) => sum + line.quantity, 0)
  const received = lines.reduce(
    (sum, line) => sum + Math.min(line.received, line.quantity),
    0,
  )
  return ordered ? received / ordered : 0
}

/**
 * Whether the needed-by date is at risk: `late` once passed, `soon` within
 * SOON_DAYS, for anything not yet fully received.
 */
export function urgency(
  record: Pick<Requisition, 'status' | 'neededBy'>,
  today: string,
): 'late' | 'soon' | undefined {
  if (['received', 'rejected'].includes(record.status)) return undefined
  const days = daysBetween(today, record.neededBy)
  if (days < 0) return 'late'
  if (days <= SOON_DAYS) return 'soon'
  return undefined
}

/** The record as the authorization adapter sees it (owner and amount). */
export const resourceOf = (
  record: Pick<Requisition, 'id' | 'requesterId' | 'lines'>,
  workspaceId: string,
) => ({
  id: record.id,
  workspaceId,
  ownerId: record.requesterId,
  amountMinor: estimateTotal(record.lines),
})
