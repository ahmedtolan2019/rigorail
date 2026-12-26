import { permissions } from './permissions'
import { toMinorUnits, type RequestRecord } from './schema'

// Business decisions for requests. Pages render; rules and queries decide.
// Plain TypeScript with no React or browser APIs, so a native app copies it
// unchanged (docs/porting-to-expo.md). The server enforces the same rules; these
// let the screen offer only what will succeed.

type Status = RequestRecord['status']
export type RequestAction = 'submit' | 'approve'

/** Only drafts change. A new request (no record yet) is a draft. */
export function isEditable(record?: { status: Status }) {
  return !record || record.status === 'draft'
}

/**
 * The single workflow step a request offers next and the permission it needs:
 * a draft is submitted, a pending request approved, an approved one is done.
 */
export function nextAction(record: { status: Status }) {
  if (record.status === 'draft')
    return { action: 'submit', permission: permissions.submit } as const
  if (record.status === 'pending')
    return { action: 'approve', permission: permissions.approve } as const
  return undefined
}

/** The status a successful action produces; used for optimistic updates. */
export function statusAfter(action: RequestAction): Status {
  return action === 'approve' ? 'approved' : 'pending'
}

/**
 * Why a save cannot be sent yet, or undefined when it can:
 * - `locked`: the request left draft (someone submitted it meanwhile);
 * - `configuration`: the amount limit has not loaded, so it cannot be checked;
 * - `limit`: the amount is above the workspace limit.
 */
export function saveBlock({
  record,
  amount,
  limitMinor,
}: {
  record?: { status: Status }
  amount: string
  limitMinor: number | undefined
}): 'locked' | 'configuration' | 'limit' | undefined {
  if (!isEditable(record)) return 'locked'
  if (limitMinor === undefined) return 'configuration'
  if (toMinorUnits(amount) > limitMinor) return 'limit'
  return undefined
}
