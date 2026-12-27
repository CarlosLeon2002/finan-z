;(function () {
  try {
    var raw = localStorage.getItem('finanzas-personales::state')
    var record = raw ? JSON.parse(raw) : null
    var settings = (record && record.data && record.data.settings) || {}
    var mode = settings.themeMode || 'auto'
    var dark =
      mode === 'dark' ||
      (mode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    var root = document.documentElement
    root.setAttribute('data-theme', dark ? 'dark' : 'light')
    if (
      settings.accent &&
      ['indigo', 'vrock', 'ocean', 'emerald', 'violet', 'amber', 'rose', 'graphite'].includes(
        settings.accent,
      )
    ) {
      root.setAttribute('data-accent', settings.accent)
    }
    root.style.colorScheme = dark ? 'dark' : 'light'
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#0a0d16' : '#0f7a55')
  } catch {
    /* Estado ilegible: se usa el tema por defecto. */
  }
})()
