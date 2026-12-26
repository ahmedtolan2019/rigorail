// Runs first in 404.html, the one page GitHub Pages serves for every address it
// has no file for. That page is the demo's own index.html, so a deep link into
// the demo (/rigorail/demo/requests/42) needs nothing: the app reads the address
// and opens the record.
//
// Until December 2026 the demo lived at the root (/rigorail/requests/42). The
// list below is that demo's first path segments, frozen: links shared back then
// move to the new address with their filters and anchors.
;(() => {
  const root = '/rigorail/'
  const moved =
    /^(access|account|appearance|components|compositions|design-system|forgot-password|ref|reports|requests|reset-password|sign-in)(\/|$)/
  const page = location.pathname.slice(root.length)
  if (page.startsWith('demo/')) return
  // The app would start on an address it does not own while the browser leaves.
  document.documentElement.hidden = true
  location.replace(
    moved.test(page)
      ? root + 'demo/' + page + location.search + location.hash
      : root + 'not-found.html',
  )
})()
