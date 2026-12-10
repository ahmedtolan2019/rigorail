/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Build identifier for error reports and analytics, for example a commit SHA. */
  readonly VITE_APP_RELEASE?: string
  /** 'off' leaves presenter notes out of a demo build (docs/presenter.md). */
  readonly VITE_PRESENTER?: 'on' | 'off'
}
