import {
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'
import { rootRoute } from '@/shared/routing/root'
import { basePath } from '@/shared/routing/base'
import { PageSkeleton } from '@/shared/ui/page'
import { RouteError, NotFound } from '@/shared/ui/route-feedback'
import { requestSearch } from '@/modules/requests/public'
import { moduleRoutes } from './modules'

rootRoute.update({
  // Load navigation and account-menu UI only when the workspace mounts.
  component: lazyRouteComponent(() => import('./shell'), 'Shell'),
  errorComponent: RouteError,
  notFoundComponent: NotFound,
})
// The application's start page. Change it when a different module is the home.
const index = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/requests', search: requestSearch.parse({}) })
  },
})
export const router = createRouter({
  routeTree: rootRoute.addChildren([index, ...moduleRoutes]),
  // Subpath hosting (for example GitHub Pages): VITE_BASE_PATH sets Vite's base.
  basepath: basePath || '/',
  // Provided per session by <RouterProvider context> in bootstrap.tsx.
  context: { queryClient: undefined!, services: undefined! },
  defaultPreload: 'intent',
  // TanStack Query owns freshness; the router always asks it.
  defaultPreloadStaleTime: 0,
  // Back/forward returns to the previous scroll position, as in a classic site.
  scrollRestoration: true,
  defaultPendingComponent: PageSkeleton,
  // Warm navigations (code and data cached or prefetched) finish well within
  // this, so they never flash a skeleton; a skeleton that does show stays long
  // enough to read as intentional instead of a flicker.
  defaultPendingMs: 400,
  defaultPendingMinMs: 300,
  // Phones slide pushed screens in and out (index.css); tablets, desktops and
  // reduced motion keep instant changes. Search-only changes never animate.
  defaultViewTransition: { types: screenTransition },
  defaultErrorComponent: RouteError,
})
const depth = (pathname: string) => pathname.split('/').filter(Boolean).length
function screenTransition({
  fromLocation,
  toLocation,
  pathChanged,
}: {
  fromLocation?: { pathname: string }
  toLocation: { pathname: string }
  pathChanged: boolean
}) {
  if (!fromLocation || !pathChanged) return false
  if (
    !window.matchMedia('(max-width: 767.98px)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return false
  const from = depth(fromLocation.pathname)
  const to = depth(toLocation.pathname)
  return [to > from ? 'forward' : to < from ? 'back' : 'fade']
}
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
