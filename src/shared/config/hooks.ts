import { useQuery } from '@tanstack/react-query'
import { useServices } from '../api/services'
import { configurationOptions, type BusinessConfiguration } from './business'

/** Reads one value from the business configuration (limits, feature switches). */
export function useConfiguration<T>(
  select: (configuration: BusinessConfiguration) => T,
) {
  const { api, session } = useServices()
  return useQuery({ ...configurationOptions(api, session), select })
}
