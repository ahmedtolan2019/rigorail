import { useRouter, useRouterState } from '@tanstack/react-router'

/** Full paths of the matched routes, deepest last ('/requests/$requestId'). */
export function useMatchedRoutes() {
  const router = useRouter()
  const ids = useRouterState({
    select: (state) => state.matches.map((match) => match.routeId).join('\n'),
  })
  const byId = router.routesById as Record<string, { fullPath: string }>
  return ids
    .split('\n')
    .filter(Boolean)
    .map((id) => byId[id]?.fullPath ?? id)
}
