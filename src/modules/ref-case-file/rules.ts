import { addDays, daysBetween } from '@/shared/lib/day'
import { parseMoney } from '@/shared/lib/money'
import type {
  CaseFile,
  Equipment,
  Finding,
  FileStatus,
  Plan,
  VisitInput,
  VisitOutcome,
  VisitReason,
} from './schema'

// Business decisions for customer files. Pages render; rules decide. Plain
// TypeScript, no React or browser APIs, so a native app copies it unchanged. The
// backend enforces the same rules; these let the screen offer only what will work.

/** How close a file's next follow-up is. `due` means within the next 7 days. */
export type FollowUpState = 'none' | 'scheduled' | 'due' | 'overdue'
export const DUE_WINDOW_DAYS = 7

export function followUpState(
  nextFollowUp: string | null,
  today: string,
): FollowUpState {
  if (!nextFollowUp) return 'none'
  const days = daysBetween(today, nextFollowUp)
  if (days < 0) return 'overdue'
  if (days <= DUE_WINDOW_DAYS) return 'due'
  return 'scheduled'
}

/** Closed files are read-only history: no new visits, notes or files. */
export const canRecordVisit = (file: { status: FileStatus }) =>
  file.status !== 'closed'

/** Outcomes that promise the customer another visit, so they need a date. */
export const needsFollowUp = (outcome: VisitOutcome | '') =>
  outcome === 'follow-up' || outcome === 'parts-ordered'

/** The file's status once a visit with this outcome is saved. */
export const statusAfterVisit = (outcome: VisitOutcome): FileStatus =>
  needsFollowUp(outcome) ? 'follow-up' : 'active'

/**
 * The follow-up date the wizard proposes: two weeks to check a repair, one week
 * for ordered parts to arrive. The technician may move it.
 */
export function suggestedFollowUp(outcome: VisitOutcome | '', today: string) {
  if (outcome === 'follow-up') return addDays(today, 14)
  if (outcome === 'parts-ordered') return addDays(today, 7)
  return null
}

export const isUnderWarranty = (
  equipment: Pick<Equipment, 'warrantyUntil'> | undefined,
  today: string,
) =>
  Boolean(equipment?.warrantyUntil) &&
  daysBetween(today, equipment!.warrantyUntil!) >= 0

/** Share of labor the maintenance plan pays, in percent. */
export const planLaborCover: Record<Plan, number> = {
  none: 0,
  basic: 0,
  plus: 50,
  premium: 100,
}

export interface Charges {
  partsMinor: number
  laborMinor: number
  totalMinor: number
  /** Parts paid by the warranty. */
  warrantyMinor: number
  /** Labor paid by the maintenance plan. */
  planMinor: number
  /** warrantyMinor + planMinor. */
  coveredMinor: number
  chargedMinor: number
  /** Why something is covered, in the order the review explains it. */
  cover: ('warranty' | 'plan')[]
}

/**
 * What a visit costs and who pays. Parts are free while the unit is under
 * warranty (or the visit is a warranty claim); the plan pays its share of labor.
 */
export function visitCharges({
  parts,
  laborMinor,
  reason,
  underWarranty,
  plan,
}: {
  parts: { quantity: number; unitMinor: number }[]
  laborMinor: number
  reason: VisitReason | ''
  underWarranty: boolean
  plan: Plan
}): Charges {
  const partsMinor = parts.reduce(
    (sum, part) => sum + part.quantity * part.unitMinor,
    0,
  )
  const cover: Charges['cover'] = []
  const warrantyMinor =
    (underWarranty || reason === 'warranty') && partsMinor > 0 ? partsMinor : 0
  if (warrantyMinor > 0) cover.push('warranty')
  const planMinor = Math.round((laborMinor * planLaborCover[plan]) / 100)
  if (planMinor > 0) cover.push('plan')
  const coveredMinor = warrantyMinor + planMinor
  const totalMinor = partsMinor + laborMinor
  return {
    partsMinor,
    laborMinor,
    totalMinor,
    warrantyMinor,
    planMinor,
    coveredMinor,
    chargedMinor: totalMinor - coveredMinor,
    cover,
  }
}

// The new-visit wizard.
export const visitSteps = [
  'reason',
  'findings',
  'work',
  'outcome',
  'review',
] as const
export type VisitStep = (typeof visitSteps)[number]

/** The wizard's form values; text fields stay text until they are sent. */
export interface VisitDraft {
  reason: VisitReason | ''
  equipmentId: string
  technician: string
  findings: Finding[]
  findingsNote: string
  work: string
  parts: { partId: string; quantity: number }[]
  /** Typed amount, Latin or Arabic digits. */
  labor: string
  outcome: VisitOutcome | ''
  followUpOn: string | null
}

export const emptyVisitDraft = (
  file: Pick<CaseFile, 'equipment'>,
): VisitDraft => ({
  reason: '',
  // One unit: nothing to choose.
  equipmentId: file.equipment.length === 1 ? file.equipment[0]!.id : '',
  technician: '',
  findings: [],
  findingsNote: '',
  work: '',
  parts: [],
  labor: '',
  outcome: '',
  followUpOn: null,
})

export type VisitError =
  | 'required'
  | 'findingRequired'
  | 'tooLong'
  | 'workShort'
  | 'invalidAmount'
  | 'quantity'
  | 'followUpRequired'
  | 'followUpPast'
export type VisitErrors = Partial<
  Record<keyof VisitDraft | `parts.${number}`, VisitError>
>

/** Reasons that start from a symptom, so the technician must record one. */
const symptomReasons: VisitReason[] = ['repair', 'warranty']

/** Why a step cannot be left yet; empty when it can. */
export function stepErrors(
  step: VisitStep,
  draft: VisitDraft,
  today: string,
): VisitErrors {
  const errors: VisitErrors = {}
  if (step === 'reason' || step === 'review') {
    if (!draft.reason) errors.reason = 'required'
    if (!draft.equipmentId) errors.equipmentId = 'required'
    if (!draft.technician) errors.technician = 'required'
  }
  if (step === 'findings' || step === 'review') {
    if (
      draft.reason &&
      symptomReasons.includes(draft.reason) &&
      draft.findings.length === 0
    )
      errors.findings = 'findingRequired'
    if (draft.findingsNote.trim().length > 1000) errors.findingsNote = 'tooLong'
  }
  if (step === 'work' || step === 'review') {
    if (draft.work.trim().length < 3) errors.work = 'workShort'
    if (draft.labor.trim() !== '' && parseMoney(draft.labor) === undefined)
      errors.labor = 'invalidAmount'
    draft.parts.forEach((part, index) => {
      if (
        !Number.isInteger(part.quantity) ||
        part.quantity < 1 ||
        part.quantity > 99
      )
        errors[`parts.${index}`] = 'quantity'
    })
  }
  if (step === 'outcome' || step === 'review') {
    if (!draft.outcome) errors.outcome = 'required'
    else if (needsFollowUp(draft.outcome)) {
      if (!draft.followUpOn) errors.followUpOn = 'followUpRequired'
      else if (daysBetween(today, draft.followUpOn) <= 0)
        errors.followUpOn = 'followUpPast'
    }
  }
  return errors
}

/** The first step with a problem, so Save on the review can jump straight to it. */
export function firstInvalidStep(draft: VisitDraft, today: string) {
  return visitSteps
    .slice(0, -1)
    .find((step) => Object.keys(stepErrors(step, draft, today)).length > 0)
}

/** The request body for a complete draft (check `firstInvalidStep` first). */
export function toVisitInput(draft: VisitDraft, version: number): VisitInput {
  return {
    reason: draft.reason as VisitReason,
    equipmentId: draft.equipmentId,
    technician: draft.technician,
    findings: draft.findings,
    findingsNote: draft.findingsNote.trim(),
    work: draft.work.trim(),
    parts: draft.parts,
    laborMinor: parseMoney(draft.labor) ?? 0,
    outcome: draft.outcome as VisitOutcome,
    followUpOn: needsFollowUp(draft.outcome) ? draft.followUpOn : null,
    version,
  }
}

/** One entry of the file's history, newest first. */
export type HistoryEvent =
  | { kind: 'opened'; id: string; at: string }
  | {
      kind: 'visit'
      id: string
      at: string
      actor: string
      reference: string
      outcome: VisitOutcome
    }
  | { kind: 'note'; id: string; at: string; actor: string }
  | { kind: 'file'; id: string; at: string; actor: string; name: string }

/** The file's story, derived from its contents rather than stored twice. */
export function fileHistory(
  file: Pick<CaseFile, 'since' | 'visits' | 'notes' | 'attachments'>,
  limit = 12,
): HistoryEvent[] {
  const events: HistoryEvent[] = [
    ...file.visits.map((visit): HistoryEvent => ({
      kind: 'visit',
      id: `visit-${visit.id}`,
      at: visit.at,
      actor: visit.technician,
      reference: visit.reference,
      outcome: visit.outcome,
    })),
    ...file.notes.map((note): HistoryEvent => ({
      kind: 'note',
      id: `note-${note.id}`,
      at: note.at,
      actor: note.author,
    })),
    ...file.attachments.map((attachment): HistoryEvent => ({
      kind: 'file',
      id: `file-${attachment.id}`,
      at: attachment.addedAt,
      actor: attachment.addedBy,
      name: attachment.name,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  const shown = events.slice(0, limit)
  // The opening is the story's first line; show it once the rest fits.
  if (events.length < limit)
    shown.push({
      kind: 'opened',
      id: 'opened',
      at: `${file.since}T08:00:00.000Z`,
    })
  return shown
}

/** Total spent by the customer across visits (what they were charged). */
export const lifetimeCharged = (file: Pick<CaseFile, 'visits'>) =>
  file.visits.reduce((sum, visit) => sum + visit.chargedMinor, 0)
