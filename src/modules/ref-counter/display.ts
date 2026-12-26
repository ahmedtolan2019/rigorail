// Web-only: React hook and lucide icon components for catalog display.
import { useTranslation } from 'react-i18next'
import {
  CookingPot,
  HardDrive,
  House,
  Lightbulb,
  PlugZap,
  Smartphone,
  Sparkles,
  Tv,
  type LucideIcon,
} from 'lucide-react'
import type { ItemCategory, Label } from './schema'

/** The catalog label in the current language. */
export function useLabel() {
  const { i18n } = useTranslation()
  return (label: Label) => (i18n.language === 'ar' ? label.ar : label.en)
}

export const categoryIcons: Record<ItemCategory, LucideIcon> = {
  audio: Tv,
  lighting: Lightbulb,
  kitchen: CookingPot,
  power: PlugZap,
  phone: Smartphone,
  storage: HardDrive,
  'smart-home': House,
  'home-care': Sparkles,
}
// Tints keep the icon readable; the category name always sits next to it.
export const categoryTints: Record<ItemCategory, string> = {
  audio: 'bg-chart-2/12 text-chart-2',
  lighting: 'bg-chart-3/15 text-warning',
  kitchen: 'bg-chart-4/10 text-chart-4',
  power: 'bg-primary/10 text-primary',
  phone: 'bg-info/10 text-info',
  storage: 'bg-chart-5/15 text-foreground',
  'smart-home': 'bg-success/10 text-success',
  'home-care': 'bg-chart-1/12 text-primary',
}
