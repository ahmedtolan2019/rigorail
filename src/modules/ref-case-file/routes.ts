import {
  createRoute,
  lazyRouteComponent,
  stripSearchParams,
  type SearchSchemaInput,
} from '@tanstack/react-router'
import { rootRoute } from '@/shared/routing/root'
import {
  defaultFileSearch,
  detailSearch,
  fileSearch,
  type DetailSearch,
  type FileSearch,
} from './schema'
// Queries and their schemas load with the route, not at startup.
const queries = () => import('./queries')

// The parent owns the list's search, so the file and the wizard return to the
// same filtered list.
const files = createRoute({
  getParentRoute: () => rootRoute,
  path: 'ref/case-files',
  validateSearch: (
    search: Partial<FileSearch> & SearchSchemaInput,
  ): FileSearch => fileSearch.parse(search),
  search: { middlewares: [stripSearchParams(defaultFileSearch)] },
})
const list = createRoute({
  getParentRoute: () => files,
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
const file = createRoute({
  getParentRoute: () => files,
  path: '$fileId',
  validateSearch: (
    search: Partial<DetailSearch> & SearchSchemaInput,
  ): DetailSearch => detailSearch.parse(search),
  search: {
    middlewares: [stripSearchParams({ section: 'overview' } as const)],
  },
  loader: async ({ context: { queryClient, services }, params }) =>
    queryClient.prefetchQuery(
      (await queries()).fileOptions(
        services.api,
        services.session.workspace.id,
        params.fileId,
      ),
    ),
  component: lazyRouteComponent(() => import('./pages/file')),
})
const newVisit = createRoute({
  getParentRoute: () => files,
  path: '$fileId/visits/new',
  loader: async ({ context: { queryClient, services }, params }) => {
    const { fileOptions, catalogOptions } = await queries()
    const scope = services.session.workspace.id
    await Promise.all([
      queryClient.prefetchQuery(
        fileOptions(services.api, scope, params.fileId),
      ),
      queryClient.prefetchQuery(catalogOptions(services.api, scope)),
    ])
  },
  component: lazyRouteComponent(() => import('./pages/new-visit')),
})
export const caseFileRoutes = [
  files.addChildren([list, file, newVisit]),
] as const
