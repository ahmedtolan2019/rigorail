import type { z } from 'zod'

/**
 * The storage calls the demo backend makes. The web build passes `localStorage`
 * or `sessionStorage` (see `app/demo-storage.ts`); a native app can pass a
 * synchronous cache over its own storage, and tests use `memoryStore()`.
 */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Storage that lives as long as the page; the default when none is given. */
export function memoryStore(): KeyValueStore {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }
}

/**
 * Storage key for one demo data set: `<app id>:demo:<name>:v<version>`. Raise the
 * version whenever the stored shape or the seed changes, so visitors with older
 * data start again from the new seed instead of reading data that no longer fits.
 */
export const demoKey = (appId: string, name: string, version: number) =>
  `${appId}:demo:${name}:v${version}`

export interface PersistedStore<T> {
  /** The saved data, or a fresh seed when nothing usable is saved. */
  load(): T
  save(value: T): void
  /** Forgets the saved data and returns a fresh seed. */
  reset(): T
}

/**
 * A demo data set kept between visits, standing in for the backend database.
 * Storage failures (private windows, quota) never break the demo: it keeps working
 * for the current page and starts from the seed next time.
 */
export function persisted<T>({
  storage,
  key,
  seed,
  schema,
}: {
  storage: KeyValueStore
  /** Build it with `demoKey` so the app id and version are part of it. */
  key: string
  seed: () => T
  /** Validates saved data; data that no longer matches is replaced by the seed. */
  schema?: z.ZodType<T>
}): PersistedStore<T> {
  return {
    load() {
      try {
        const saved = storage.getItem(key)
        if (saved !== null) {
          const value: unknown = JSON.parse(saved)
          if (!schema) return value as T
          const parsed = schema.safeParse(value)
          if (parsed.success) return parsed.data
        }
      } catch {
        /* Unreadable or blocked storage: start from the seed. */
      }
      return seed()
    },
    save(value) {
      try {
        storage.setItem(key, JSON.stringify(value))
      } catch {
        /* The demo keeps working for this page load. */
      }
    },
    reset() {
      try {
        storage.removeItem(key)
      } catch {
        /* Nothing stored. */
      }
      return seed()
    },
  }
}
