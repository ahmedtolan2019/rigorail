const HOUR = 3_600_000

export interface DemoClock {
  /** The instant seeded data is anchored to: dates read "2 hours ago", not a fixed day. */
  readonly seededAt: number
  /** The current time for writes (`createdAt`, `updatedAt`). */
  now(): number
}

/**
 * Time for the demo backend. By default seed data is anchored to the current hour
 * so relative dates stay natural; tests pin it (`createClock({ pinned })`) so
 * seeds and timestamps are identical on every run.
 */
export function createClock({ pinned }: { pinned?: number } = {}): DemoClock {
  if (pinned !== undefined) return { seededAt: pinned, now: () => pinned }
  return {
    seededAt: Math.floor(Date.now() / HOUR) * HOUR,
    now: () => Date.now(),
  }
}
