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
    // Barra del navegador sincronizada con el acento (misma tabla que
    // `src/theme/accents.ts`): verde de marca o V-Rock, según lo guardado.
    var ACCENTS = {
      indigo: { light: '#0f7a55', dark: '#54d6a0' },
      vrock: { light: '#c2418a', dark: '#c9558c' },
      ocean: { light: '#1e88d6', dark: '#54b6f0' },
      emerald: { light: '#0d9488', dark: '#5eead4' },
      violet: { light: '#7d4fe0', dark: '#a78bfa' },
      amber: { light: '#c8871a', dark: '#f6bf4a' },
      rose: { light: '#e04470', dark: '#fb7189' },
      graphite: { light: '#515c6e', dark: '#9aa6b8' },
    }
    var accent = ACCENTS[settings.accent] ? settings.accent : 'indigo'
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', ACCENTS[accent][dark ? 'dark' : 'light'])
  } catch {
    /* Estado ilegible: se usa el tema por defecto. */
  }
})()
