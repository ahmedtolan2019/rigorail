import { createContext, useContext } from 'react'
import type { Services } from './services-model'

export type { Services }
export const ServicesContext = createContext<Services | null>(null)
export function useServices() {
  const services = useContext(ServicesContext)
  if (!services) throw new Error('Application services are missing.')
  return services
}
