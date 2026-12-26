import {
  createRoute,
  lazyRouteComponent,
  stripSearchParams,
  type SearchSchemaInput,
} from '@tanstack/react-router'
import { rootRoute } from '@/shared/routing/root'
import { defaultListSearch, listSearch, type ListSearch } from './schema'
// Queries and their schemas load with the route, not at startup.
const queries = () => import('./queries')

// The parent owns the list search, so the document and the form return to the
// same filtered queue.
const procurement = createRoute({
  getParentRoute: () => rootRoute,
  path: 'ref/procurement',
  validateSearch: (
    search: Partial<ListSearch> & SearchSchemaInput,
  ): ListSearch => listSearch.parse(search),
  search: { middlewares: [stripSearchParams(defaultListSearch)] },
})
const list = createRoute({
  getParentRoute: () => procurement,
  path: '/',
  loaderDeps: ({ search }) => search,
  loader: async ({ context: { queryClient, services }, deps }) =>
    queryClient.prefetchQuery(
      (await queries()).listOptions(
        services.api,
        services.session.workspace.id,
        deps,
      ),
    ),
  component: lazyRouteComponent(() => import('./pages/list')),
})
const create = createRoute({
  getParentRoute: () => procurement,
  path: 'new',
  component: lazyRouteComponent(() => import('./pages/form')),
})
const detail = createRoute({
  getParentRoute: () => procurement,
  path: '$requisitionId',
  loader: async ({ context: { queryClient, services }, params }) =>
    queryClient.prefetchQuery(
      (await queries()).detailOptions(
        services.api,
        services.session.workspace.id,
        params.requisitionId,
      ),
    ),
  component: lazyRouteComponent(() => import('./pages/detail')),
})
const edit = createRoute({
  getParentRoute: () => procurement,
  path: '$requisitionId/edit',
  loader: async ({ context: { queryClient, services }, params }) =>
    queryClient.prefetchQuery(
      (await queries()).detailOptions(
        services.api,
        services.session.workspace.id,
        params.requisitionId,
      ),
    ),
  component: lazyRouteComponent(() => import('./pages/form')),
})
export const procurementRoutes = [
  procurement.addChildren([list, create, detail, edit]),
] as const
