const isPublic = (file) => /^modules\/[^/]+\/public\.ts$/.test(file)
const isTest = (file) =>
  file.startsWith('test/') || /\.test\.[cm]?[jt]sx?$/.test(file)
// Presenter code (docs/presenter.md) ships only in demo builds: module notes are read
// by app/presenter alone, and app/presenter is reached only through the two guarded
// dynamic imports in the shell and bootstrap.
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
export { isTest }
