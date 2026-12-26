import { useQuery } from '@tanstack/react-query'
import { useServices } from '../api/services'
import type { Decision, Resource } from '../auth/model'
import {
  capabilitySchema,
  evaluateCapability,
  type Capabilities,
  type Requirements,
} from './model'

/**
 * The last capabilities loaded for a person in a workspace. A session change (a
 * demo persona, plan or flag switch, a new revision) mounts a fresh query cache;
 * navigation keeps showing these until the new ones arrive instead of emptying
 * the tab bar and sidebar for a request's time. Access decisions never use them.
 */
let previous: { owner: string; value: Capabilities } | undefined

export function useCapabilities<T>(
  select: (value: Capabilities) => T,
  {
    keepPrevious = false,
  }: {
    /** Show the previous session's capabilities while these load (navigation only). */
    keepPrevious?: boolean
  } = {},
) {
  const { api, session } = useServices()
  const owner = `${session.user.id}:${session.workspace.id}`
  return useQuery({
    queryKey: [
      'capabilities',
      session.user.id,
      session.workspace.id,
      session.revision,
    ],
    queryFn: async ({ signal }) => {
      const value = await api.request('/capabilities', capabilitySchema, {
        signal,
      })
      previous = { owner, value }
      return value
    },
    placeholderData:
      keepPrevious && previous?.owner === owner ? previous.value : undefined,
    select,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  })
}
export function useCapability(
  requirements: Requirements & { action?: string; resource?: Resource },
  options?: { keepPrevious?: boolean },
): Decision {
  // Selecting a primitive prevents unrelated configuration updates rerendering this consumer.
  const query = useCapabilities((value) => {
    const decision = evaluateCapability(value, requirements)
    return decision.status === 'allowed' ? 'allowed' : decision.reason
  }, options)
  const { access } = useServices()
  if (query.isPending) return { status: 'loading', reason: 'loading' }
  if (query.isError) return { status: 'error', reason: 'unavailable' }
  if (query.data !== 'allowed') return { status: 'denied', reason: query.data }
  return requirements.action
    ? access.decide(requirements.action, requirements.resource)
    : { status: 'allowed' }
}
