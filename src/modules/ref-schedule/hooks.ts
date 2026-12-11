// Web-only: React hooks over i18n, the session clock and the setup query.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useServices } from '@/shared/api/services'
import { setupOptions } from './queries'
import { nowIn, type Now } from './rules'
import type { Label, Setup } from './schema'

/** Picks the current language from a bilingual catalog label. */
export function useLabel() {
  const { i18n } = useTranslation()
  return (label: Label | undefined) =>
    label ? (i18n.language === 'ar' ? label.ar : label.en) : ''
}

/** A clock time such as "10:30" (or "١٠:٣٠ ص") from minutes after midnight. */
export function useTime() {
  const { i18n } = useTranslation()
  const format = new Intl.DateTimeFormat(i18n.language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  })
  return (minutes: number) =>
    format.format(new Date(Date.UTC(2000, 0, 1, 0, minutes)))
}

/** A calendar day (YYYY-MM-DD) in words, without time zone drift. */
export function useDayText() {
  const { i18n } = useTranslation()
  return (day: string, style: 'long' | 'short' | 'month' = 'long') =>
    new Intl.DateTimeFormat(
      i18n.language,
      style === 'long'
        ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }
        : style === 'short'
          ? {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              timeZone: 'UTC',
            }
          : { month: 'long', year: 'numeric', timeZone: 'UTC' },
    ).format(new Date(`${day}T00:00:00Z`))
}

/** The business "now" in the workspace's time zone, refreshed every 30 seconds. */
export function useNow(): Now {
  const { session } = useServices()
  const zone = session.workspace.timeZone
  const [now, setNow] = useState(() => nowIn(Date.now(), zone))
  useEffect(() => {
    const timer = setInterval(() => {
      const next = nowIn(Date.now(), zone)
      setNow((current) =>
        current.day === next.day && current.minutes === next.minutes
          ? current
          : next,
      )
    }, 30_000)
    return () => clearInterval(timer)
  }, [zone])
  return now
}

/** Bays, services and hours (cached for ten minutes). */
export function useSetup() {
  const { api, session } = useServices()
  return useQuery(setupOptions(api, session.workspace.id))
}

export const bayName = (setup: Setup | undefined, id: string) =>
  setup?.bays.find((bay) => bay.id === id)?.name
export const serviceOf = (setup: Setup | undefined, id: string) =>
  setup?.services.find((service) => service.id === id)
