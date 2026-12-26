/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Build identifier for error reports and analytics, for example a commit SHA. */
  readonly VITE_APP_RELEASE?: string
  /** 'off' leaves presenter notes out of a demo build (docs/presenter.md). */
  readonly VITE_PRESENTER?: 'on' | 'off'
  /** 'true' lists the builder reference screens in navigation (`npm run dev:reference`). */
  readonly VITE_REFERENCE_SCREENS?: 'true' | 'false'
}
