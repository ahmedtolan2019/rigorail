import { z } from 'zod'
import { queryOptions } from '@tanstack/react-query'
import type { ApiClient } from '../api/client'
import type { Session } from '../auth/model'
export const configurationSchema = z.object({
  revision: z.string(),
  limits: z.object({
    requestAmountMinor: z.number().int().min(1).max(999999999),
  }),
  features: z.object({ aiSuggestions: z.boolean() }),
})
export type BusinessConfiguration = z.infer<typeof configurationSchema>
/** Business configuration for the session; `useConfiguration` (hooks.ts) reads it. */
export function configurationOptions(
  api: ApiClient,
  session: Pick<Session, 'user' | 'workspace' | 'revision'>,
) {
  return queryOptions({
    queryKey: [
      'configuration',
      session.user.id,
      session.workspace.id,
      session.revision,
    ],
    queryFn: ({ signal }) =>
      api.request('/configuration', configurationSchema, { signal }),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  })
}
export const selectRequestLimit = (configuration: BusinessConfiguration) =>
  configuration.limits.requestAmountMinor
export const selectAiEnabled = (configuration: BusinessConfiguration) =>
  configuration.features.aiSuggestions
