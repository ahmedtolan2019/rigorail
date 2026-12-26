// Web-only: React i18n hook and icon components for the module's pages.
import { useTranslation } from 'react-i18next'
import {
  AirVent,
  CookingPot,
  Droplets,
  Refrigerator,
  ShowerHead,
  WashingMachine,
  type LucideIcon,
} from 'lucide-react'
import { calendarDay } from '@/shared/lib/day'
import { getTimeZone } from '@/shared/lib/format'
import type { Bilingual, EquipmentKind } from './schema'

/** Picks the current language's text of a catalog name. */
export function useBilingual() {
  const { i18n } = useTranslation()
  return (text: Bilingual) => (i18n.language === 'ar' ? text.ar : text.en)
}

/** Today in the workspace's calendar, for follow-up and warranty decisions. */
export const today = () => calendarDay(Date.now(), getTimeZone())

export const equipmentIcons: Record<EquipmentKind, LucideIcon> = {
  'air-conditioner': AirVent,
  'water-heater': ShowerHead,
  'washing-machine': WashingMachine,
  refrigerator: Refrigerator,
  dishwasher: Droplets,
  oven: CookingPot,
}

/** A calendar day ("2026-03-14") as "14 Mar 2026" in the current language. */
export function shortDay(day: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`))
}
