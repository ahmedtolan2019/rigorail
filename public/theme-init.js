// Applies the saved theme and direction before first paint (no flash).
// A separate file so a strict CSP (script-src 'self') needs no inline hash.
// Keys start with appConfig.id, which index.html passes as data-app.
try {
  var app = document.currentScript.getAttribute('data-app')
  var root = document.documentElement
  var theme = localStorage.getItem(app + ':theme') || 'light'
  if (theme === 'system')
    theme = matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  root.classList.add(theme)
  root.style.colorScheme = theme
  var language = localStorage.getItem(app + ':language')
  if (language === 'ar') {
    root.lang = 'ar'
    root.dir = 'rtl'
  }
} catch (error) {}
