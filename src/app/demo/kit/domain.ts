import type { Resource, Session } from '@/shared/auth/model'
import type { RealtimeEvent } from '@/shared/realtime/events'
import type { DemoClock } from './clock'
import type { KeyValueStore } from './storage'

/** Whether the signed-in persona may do `action`, optionally on one record. */
export type DemoAllowed = (action: string, resource?: Resource) => boolean

/**
 * One domain's part of the demo backend. `handle` answers the requests it owns
 * and returns undefined for the rest, so the transport asks the next domain.
 */
export interface DemoDomain {
  handle(
    request: Request,
    url: URL,
    actor: Session,
    allowed: DemoAllowed,
  ): Promise<Response | undefined> | Response | undefined
  /** Puts the domain's data back to its seed (presenter and demo reset). */
  reset(): void
  /**
   * Actions each demo persona holds in this domain, by persona id (`editor`,
   * `viewer`). The manager persona holds every action of the catalog already.
   */
  grants?: Readonly<Record<string, readonly string[]>>
}

/** What the transport gives each domain: storage, time and live updates. */
export interface DemoContext {
  /** Persistent storage for this browser; use with `persisted` and `key`. */
  storage: KeyValueStore
  /** Versioned storage key scoped to this app: `key('orders', 1)`. */
  key(name: string, version: number): string
  clock: DemoClock
  /** Tells open screens that records changed, as server events would. */
  notify(event: RealtimeEvent): void
}

export type DemoDomainFactory = (context: DemoContext) => DemoDomain
