import type { AnyRouter } from '@tanstack/react-router'
import type { Services } from '@/shared/api/services-model'

/**
 * What the cycle player needs from the mounted app. The host registers it on mount;
 * a persona switch or demo reset remounts the shell, which registers a new one.
 */
export interface PresenterEnvironment {
  router: AnyRouter
  services: Services
  language: () => string
}

let current: PresenterEnvironment | null = null

export function registerEnvironment(next: PresenterEnvironment) {
  current = next
  return () => {
    if (current === next) current = null
  }
}

export function environment() {
  return current
}
