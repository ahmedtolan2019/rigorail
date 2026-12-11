import {
  createRoute,
  lazyRouteComponent,
  stripSearchParams,
  type SearchSchemaInput,
} from '@tanstack/react-router'
import { calendarDay } from '@/shared/lib/day'
import { rootRoute } from '@/shared/routing/root'
import { periodFrom } from './rules'
import { defaultSaleSearch, saleSearch, type SaleSearch } from './schema'
// Queries and their schemas load with the route, not at startup.
const queries = () => import('./queries')

const counter = createRoute({
  getParentRoute: () => rootRoute,
  path: 'ref/counter',
})
// The sale screen: the counter itself. Loaders only prefetch; pages own errors.
const sale = createRoute({
  getParentRoute: () => counter,
  path: '/',
  loader: async ({ context: { queryClient, services } }) =>
    queryClient.prefetchQuery(
      (await queries()).itemsOptions(
        services.api,
        services.session.workspace.id,
        { q: '' },
      ),
    ),
  component: lazyRouteComponent(() => import('./pages/sale')),
})
// History owns its search, so a sale opened from it returns to the same list.
const sales = createRoute({
  getParentRoute: () => counter,
  path: 'sales',
  validateSearch: (
    search: Partial<SaleSearch> & SearchSchemaInput,
  ): SaleSearch => saleSearch.parse(search),
  search: { middlewares: [stripSearchParams(defaultSaleSearch)] },
})
const history = createRoute({
  getParentRoute: () => sales,
  path: '/',
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, services }, deps }) => {
    const timeZone = services.session.workspace.timeZone
    return queryClient.prefetchQuery(
      (await queries()).salesOptions(
        services.api,
        services.session.workspace.id,
        deps,
        {
          from: periodFrom(deps.period, calendarDay(Date.now(), timeZone)),
          timeZone,
        },
      ),
    )
  },
  component: lazyRouteComponent(() => import('./pages/sales')),
})
const detail = createRoute({
  getParentRoute: () => sales,
  path: '$saleId',
  loader: async ({ context: { queryClient, services }, params }) =>
    queryClient.prefetchQuery(
      (await queries()).saleOptions(
        services.api,
        services.session.workspace.id,
        params.saleId,
      ),
    ),
  component: lazyRouteComponent(() => import('./pages/detail')),
})
export const counterRoutes = [
  counter.addChildren([sale, sales.addChildren([history, detail])]),
] as const
