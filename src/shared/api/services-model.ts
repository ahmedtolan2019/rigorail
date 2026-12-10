// The application services every screen reads through useServices(). A type
// only, so a native app can share it; the React context lives in services.ts.
import type { Uploader } from '../uploads/model'
import type { ApiClient } from './client'
import type {
  AuthorizationAdapter,
  PermissionDefinition,
  Session,
} from '../auth/model'
/** Someone the demo can be seen as; labels are inline like presenter notes. */
export interface DemoPersona {
  id: string
  name: { en: string; ar: string }
  /** What this person can do, in a few words. */
  hint: { en: string; ar: string }
}
export interface Services {
  api: ApiClient
  session: Session
  access: AuthorizationAdapter
  catalog: readonly PermissionDefinition[]
  /** Loads every module's permission labels; the access screens await it before rendering. */
  loadPermissionLabels: () => Promise<void>
  mode: 'demo' | 'api'
  aiEnabled: boolean
  refreshSession: () => Promise<unknown>
  /** Sends a file to storage; see `shared/uploads/model.ts`. */
  upload: Uploader
  /** Ends the session with the backend and shows the sign-in screen. */
  signOut: () => Promise<void>
  demo?: {
    plan: string
    setPlan: (value: string) => void
    requestsEnabled: boolean
    setRequestsEnabled: (value: boolean) => void
    persona: string
    /** Everyone the header role switch offers, from the demo backend. */
    personas: readonly DemoPersona[]
    setPersona: (value: string) => void
    workspace: string
    setWorkspace: (value: string) => void
    /** Re-seeds demo data and starts a fresh session scope (empty query cache). */
    reset: () => void
    /** Pauses or resumes simulated activity by other users (live approvals). */
    setSimulation: (on: boolean) => void
  }
}
