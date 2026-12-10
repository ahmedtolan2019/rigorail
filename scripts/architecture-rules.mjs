const isPublic = (file) => /^modules\/[^/]+\/public\.ts$/.test(file)
const isTest = (file) =>
  file.startsWith('test/') || /\.test\.[cm]?[jt]sx?$/.test(file)
// Presenter code (docs/presenter.md) ships only in demo builds: module notes are read
// by app/presenter alone, and app/presenter is reached only through the two guarded
// dynamic imports in the shell and bootstrap.
// Portable core (docs/porting-to-expo.md): platform-agnostic TypeScript that a
// native app copies unchanged. A file is portable by its path; everything else
// (every .tsx, routes, shared UI, hooks, theme, routing, app/**) is web-only.
const portablePaths = [
  /^modules\/[^/]+\/(schema|queries|permissions|permission-labels|i18n|messages|presenter|rules|paths)\.tsx?$/,
  /^modules\/[^/]+\/domain\/.+\.tsx?$/,
  /^shared\/api\/(client|contract|error-feedback|openapi\.gen|services-model)\.tsx?$/,
  /^shared\/(auth\/model|capabilities\/model|uploads\/model|realtime\/events|data-table\/saved-views-model)\.tsx?$/,
  // A folder's hooks.ts is its React side (auth/hooks.ts, config/hooks.ts).
  /^shared\/(config|lib|presenter)\/(?!hooks\.tsx?$).+\.tsx?$/,
  /^shared\/i18n\/(core|common|formatter)\.tsx?$/,
]
const isPortable = (file) =>
  !isTest(file) && portablePaths.some((pattern) => pattern.test(file))
/** Packages a portable file may import: each runs unchanged in React Native. */
const portablePackages = new Set([
  'zod',
  '@tanstack/react-query',
  'i18next',
  'date-fns',
  'zustand',
  'clsx',
  'tailwind-merge',
])
const packageName = (specifier) =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/')
const allowedPortablePackage = (specifier) =>
  portablePackages.has(packageName(specifier))
/** Browser globals a portable file must not reference. */
const browserGlobals = new Set([
  'document',
  'window',
  'localStorage',
  'sessionStorage',
  'navigator',
  'location',
  'history',
  'matchMedia',
  'BroadcastChannel',
  'indexedDB',
  'HTMLElement',
])
const isModulePresenter = (file) => /^modules\/[^/]+\/presenter\.ts$/.test(file)
const isAppPresenter = (file) => file.startsWith('app/presenter/')
const isSharedPresenter = (file) => file.startsWith('shared/presenter/')
const presenterEntries = ['app/shell.tsx', 'app/bootstrap.tsx']
function allowedPresenterImport(from, to, dynamic) {
  if (isTest(from)) return true
  if (isModulePresenter(from) && !to.startsWith('shared/')) return false
  if (isModulePresenter(to) && !isAppPresenter(from)) return false
  if (
    isSharedPresenter(to) &&
    !isSharedPresenter(from) &&
    !isModulePresenter(from) &&
    !isAppPresenter(from)
  )
    return false
  if (
    isAppPresenter(to) &&
    !isAppPresenter(from) &&
    !(dynamic && presenterEntries.includes(from))
  )
    return false
  return true
}
export function allowedImport(from, to, { dynamic = false } = {}) {
  if (
    from === 'main.tsx' &&
    to !== 'index.css' &&
    !to.startsWith('app/') &&
    !to.startsWith('shared/')
  )
    return false
  if (isTest(to) && !isTest(from)) return false
  // Portable files stay portable together: no web-only file, not even for a type.
  if (isPortable(from) && !isPortable(to)) return false
  if (!allowedPresenterImport(from, to, dynamic)) return false
  if (from.startsWith('shared/') && !to.startsWith('shared/')) return false
  if (from.startsWith('modules/')) {
    if (!to.startsWith('shared/') && !to.startsWith('modules/')) return false
    if (
      to.startsWith('modules/') &&
      from.split('/')[1] !== to.split('/')[1] &&
      !isPublic(to)
    )
      return false
  }
  if (
    from.startsWith('app/') &&
    to.startsWith('modules/') &&
    !isPublic(to) &&
    !(isAppPresenter(from) && isModulePresenter(to))
  )
    return false
  return true
}
export { isTest, isPortable, allowedPortablePackage, browserGlobals }
