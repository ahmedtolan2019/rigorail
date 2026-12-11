import {
  createRoute,
  lazyRouteComponent,
  type SearchSchemaInput,
} from '@tanstack/react-router'
import { rootRoute } from '@/shared/routing/root'
import { calendarDay } from '@/shared/lib/day'
import {
  boardSearch,
  daySearch,
  monthSearch,
  type BoardSearch,
  type DaySearch,
  type MonthSearch,
} from './schema'
// Queries and their schemas load with the route, not at startup.
const queries = () => import('./queries')

const schedule = createRoute({
  getParentRoute: () => rootRoute,
  path: 'ref/schedule',
})
// Loaders only prefetch: hovering a link warms the cache, pages still own errors.
const month = createRoute({
  getParentRoute: () => schedule,
  path: '/',
  validateSearch: (search: Partial<MonthSearch> & SearchSchemaInput) =>
    monthSearch.parse(search),
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: async ({ context: { queryClient, services }, deps }) => {
    const { monthOptions, setupOptions } = await queries()
    const scope = services.session.workspace.id
    const shown =
      deps.month ??
      calendarDay(Date.now(), services.session.workspace.timeZone).slice(0, 7)
    await Promise.all([
      queryClient.prefetchQuery(setupOptions(services.api, scope)),
      queryClient.prefetchQuery(monthOptions(services.api, scope, shown)),
    ])
  },
  component: lazyRouteComponent(() => import('./pages/month')),
})
const day = createRoute({
  getParentRoute: () => schedule,
  path: 'day/$day',
  validateSearch: (search: Partial<DaySearch> & SearchSchemaInput) =>
    daySearch.parse(search),
  loader: async ({ context: { queryClient, services }, params }) => {
    const { dayOptions, setupOptions } = await queries()
    const scope = services.session.workspace.id
    await Promise.all([
      queryClient.prefetchQuery(setupOptions(services.api, scope)),
      queryClient.prefetchQuery(dayOptions(services.api, scope, params.day)),
    ])
  },
  component: lazyRouteComponent(() => import('./pages/day')),
})
const board = createRoute({
  getParentRoute: () => schedule,
  path: 'board',
  validateSearch: (search: Partial<BoardSearch> & SearchSchemaInput) =>
    boardSearch.parse(search),
  loader: async ({ context: { queryClient, services } }) => {
    const { dayOptions, setupOptions } = await queries()
    const scope = services.session.workspace.id
    const today = calendarDay(Date.now(), services.session.workspace.timeZone)
    await Promise.all([
      queryClient.prefetchQuery(setupOptions(services.api, scope)),
      queryClient.prefetchQuery(dayOptions(services.api, scope, today)),
    ])
  },
  component: lazyRouteComponent(() => import('./pages/board')),
})
const booking = createRoute({
  getParentRoute: () => schedule,
  path: 'bookings/$bookingId',
  loader: async ({ context: { queryClient, services }, params }) => {
    const { bookingOptions, setupOptions } = await queries()
    const scope = services.session.workspace.id
    await Promise.all([
      queryClient.prefetchQuery(setupOptions(services.api, scope)),
      queryClient.prefetchQuery(
        bookingOptions(services.api, scope, params.bookingId),
      ),
    ])
  },
  component: lazyRouteComponent(() => import('./pages/booking')),
})
export const scheduleRoutes = [
  schedule.addChildren([month, day, board, booking]),
] as const
