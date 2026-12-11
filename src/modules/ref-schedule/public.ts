import { linkOptions } from '@tanstack/react-router'
import { CalendarDays, CarFront } from 'lucide-react'
import type { ModuleDefinition } from '@/shared/routing/module'
import { ns } from './i18n'
import { permissions, schedulePermissions } from './permissions'
export { scheduleRoutes } from './routes'

/**
 * Deep reference: bookings for a car care center (month, day, arrival board).
 * Registered only in app/reference.ts, behind VITE_REFERENCE_SCREENS.
 */
export const scheduleModule = {
  id: ns,
  navigation: [
    {
      link: linkOptions({ to: '/ref/schedule', search: {} }),
      labelKey: 'ref-schedule:navigation',
      icon: CalendarDays,
      section: 'reference',
      requires: { action: permissions.read },
    },
    {
      link: linkOptions({ to: '/ref/schedule/board', search: {} }),
      labelKey: 'ref-schedule:navigationBoard',
      icon: CarFront,
      section: 'reference',
      requires: { action: permissions.read },
    },
  ],
  permissions: schedulePermissions,
  permissionLabels: () => import('./permission-labels'),
  refreshOn: ['ref-schedule'],
} satisfies ModuleDefinition
