// Verificación funcional de la v1.3.0 sobre el build de producción.
// Uso: node scripts/verify-v1.3.mjs [url]
import { tmpdir } from 'node:os'
import puppeteer from 'puppeteer'

const BASE = process.argv[2] ?? 'http://localhost:4173/'
const THEME = process.env.THEME === 'dark' ? 'dark' : 'light'
const SUFFIX = THEME === 'dark' ? '-dark' : ''
const results = []
const log = (name, ok, extra = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const now = new Date().toISOString()
const categories = [
  ['housing', 'Hogar', '🏠', '#6366f1', 1000],
  ['food', 'Comida', '🛒', '#10b981', 900],
  ['transport', 'Transporte', '🚗', '#f59e0b', 800],
  ['utilities', 'Servicios', '💡', '#0ea5e9', 700],
  ['cards', 'Tarjetas', '💳', '#f43f5e', 600],
  ['health', 'Salud', '🩺', '#ec4899', 500],
  ['education', 'Educación', '🎓', '#8b5cf6', 400],
  ['leisure', 'Ocio', '🎬', '#14b8a6', 300],
  ['personal', 'Personal', '👕', '#eab308', 200],
  ['debt', 'Deudas', '🧾', '#fb923c', 100],
].map(([preset, label, emoji, color, amount], index) => ({
  id: `cat-${index + 1}`,
  preset,
  label,
  emoji,
  color,
  amount,
  paid: false,
  date: '2026-12-01',
}))

const state = {
  savedAt: now,
  data: {
    version: 1,
    settings: {
      locale: 'es-419',
      currency: 'USD',
      accent: 'indigo',
      themeMode: THEME,
      chartStyle: 'donut',
      onboardingCompletedAt: now,
      budgetMode: 'variable',
      dailyTipPopup: false,
      showTipFab: true,
      activeMonth: '2026-12',
    },
    income: {
      netAmount: 5000,
      payFrequency: 'monthly',
      paydayDate: '2026-12-25',
      customIntervalDays: 30,
    },
    categories: [],
    budgets: [
      {
        id: '2026-12',
        income: 5000,
        categories,
        note: '',
        updatedAt: now,
      },
    ],
    goals: [
      {
        id: 'goal-1',
        title: 'Viaje a la playa',
        objective: 'travel',
        targetAmount: 6000,
        initialAmount: 0,
        startDate: '2026-10-01',
        methodId: 'm1',
        horizon: { mode: 'calendar', unit: 'months', value: 6 },
        contributions: [
          { id: 'c-current', date: '2026-12-05', amount: 300 },
          { id: 'c-previous', date: '2026-11-10', amount: 100 },
        ],
        createdAt: '2026-10-01T00:00:00.000Z',
      },
    ],
  },
}

const browser = await puppeteer.launch({
  headless: 'shell',
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1000 })
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`)
})

const rowCounts = () =>
  page.evaluate(() => ({
    categories: document.querySelectorAll('[data-row="category"]').length,
    savings: document.querySelectorAll('[data-row="savings"]').length,
    first: document.querySelector('[data-row]')?.textContent ?? '',
    text: document.body.innerText,
  }))

// v1.3.2: la barra de filtros de Presupuesto nace plegada.
const openFilters = async () => {
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find(
      (item) =>
        item.hasAttribute('aria-expanded') && /Filtros y orden/.test(item.textContent ?? ''),
    )
    if (button && button.getAttribute('aria-expanded') !== 'true') button.click()
  })
  await sleep(250)
}

try {
  await page.evaluateOnNewDocument((record) => {
    localStorage.setItem('finanzas-personales::state', JSON.stringify(record))
  }, state)
  await page.goto(`${BASE}#/partition`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-row="category"]', { timeout: 5000 })
  await sleep(350)

  let snapshot = await rowCounts()
  log('partición: 10 categorías visibles', snapshot.categories === 10, `${snapshot.categories}`)
  log(
    'ahorros: aporte del mes visible como fila bloqueada',
    snapshot.savings === 1 && /Viaje a la playa/.test(snapshot.text),
    `${snapshot.savings} fila(s)`,
  )
  log(
    'ahorros: bloqueada y gestionada desde Ahorrar',
    /Movimiento bloqueado/.test(snapshot.text) && /Desde Ahorrar/.test(snapshot.text),
  )
  log(
    'ahorros: no muestra aportes de otros meses',
    !/10 nov 2026/.test(snapshot.text) && !/10 nov/.test(snapshot.text),
  )
  log('gráfica: agrupa categorías pequeñas en “Otros”', /Otros · 3/.test(snapshot.text))

  // v1.3.3: la gráfica protagonista va antes que el desglose; este se pliega.
  const chartFirst = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')?.getBoundingClientRect()
    const row = document.querySelector('[data-row]')?.getBoundingClientRect()
    return Boolean(canvas && row && canvas.top < row.top)
  })
  log('presupuesto: la gráfica va primero (hero)', chartFirst)
  await page.click('button[aria-expanded][aria-label="Gastos y categorías"]')
  await sleep(250)
  log(
    'presupuesto: el desglose se pliega',
    (await rowCounts()).categories === 0 && (await rowCounts()).savings === 0,
  )
  await page.click('button[aria-expanded][aria-label="Gastos y categorías"]')
  await sleep(250)
  log('presupuesto: el desglose se despliega', (await rowCounts()).categories === 10)

  // v1.3.3.4: la fila bloqueada de ahorros es un botón que lleva a Ahorrar.
  await page.click('[data-row="savings"]')
  await sleep(450)
  log(
    'ahorros vinculado: tocar la fila lleva a Ahorrar',
    await page.evaluate(
      () => !document.querySelector('[data-row="savings"]') && /Ahorrar|Save/.test(document.body.innerText),
    ),
  )
  await page.goto(`${BASE}#/partition`, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-row="category"]', { timeout: 5000 })
  await sleep(300)

  // v1.3.3.5: ingreso rápido desde la barra de mes, sin tocar la gráfica.
  await page.click('button[aria-label^="Ingreso de este mes"]')
  await sleep(300)
  await page.waitForSelector('#month-income-dialog', { timeout: 5000 })
  await page.evaluate(() => {
    const input = document.querySelector('#month-income-dialog')
    input?.focus()
    input?.select()
  })
  await page.keyboard.press('Backspace')
  await page.type('#month-income-dialog', '5500')
  await sleep(500)
  const monthIncomeNow = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('finanzas-personales::state'))
    return raw.data.budgets[0]?.income
  })
  log('ingreso rápido: la hoja guarda el monto del mes', monthIncomeNow === 5500, `income=${monthIncomeNow}`)
  await page.keyboard.press('Escape')
  await sleep(300)

  // v1.3.2: el tooltip de la gráfica no debe quedarse flotando al hacer scroll.
  const chartRect = await page.evaluate(() => {
    const rect = document.querySelector('canvas')?.getBoundingClientRect()
    return rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null
  })
  let tooltipShown = false
  if (chartRect) {
    await sleep(1200) // sin esto, la sonda cae durante la animación de entrada
    const cx = chartRect.left + chartRect.width / 2
    const cy = chartRect.top + chartRect.height / 2
    const base = Math.min(chartRect.width, chartRect.height)
    for (const frac of [0.3, 0.38, 0.44, 0.24]) {
      if (tooltipShown) break
      const radius = base * frac
      for (let angle = -Math.PI / 2; angle < Math.PI * 1.5 && !tooltipShown; angle += Math.PI / 16) {
        await page.mouse.move(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, { steps: 2 })
        await sleep(120)
        tooltipShown = await page.evaluate(() =>
          Boolean(document.querySelector('.chart-tooltip.is-visible')),
        )
      }
    }
  }
  log('tooltip: aparece sobre una porción', tooltipShown)
  await page.mouse.wheel(0, 600)
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }))
  await sleep(600)
  const tooltipAfterScroll = await page.evaluate(
    () => Boolean(document.querySelector('.chart-tooltip.is-visible')),
  )
  log('tooltip: se esconde al hacer scroll', !tooltipAfterScroll)
  log(
    'FAB: se oculta al bajar con el scroll',
    await page.evaluate(() =>
      (document.querySelector('button[aria-label="Consejo del día"]')?.className ?? '').includes(
        'opacity-0',
      ),
    ),
  )
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await sleep(250)

  await openFilters()
  // Orden por monto: el mayor primero.
  await page.select('select[aria-label="Ordenar por"]', 'amount-desc')
  await sleep(200)
  snapshot = await rowCounts()
  log('orden: monto de mayor a menor', /Hogar/.test(snapshot.first), snapshot.first.slice(0, 24))

  await page.select('select[aria-label="Ordenar por"]', 'amount-asc')
  await sleep(200)
  snapshot = await rowCounts()
  log('orden: monto de menor a mayor', /Deudas/.test(snapshot.first), snapshot.first.slice(0, 24))

  await page.select('select[aria-label="Ordenar por"]', 'name-asc')
  await sleep(200)
  snapshot = await rowCounts()
  log('orden: nombre A–Z', /Comida/.test(snapshot.first), snapshot.first.slice(0, 24))

  await page.select('select[aria-label="Ordenar por"]', 'name-desc')
  await sleep(200)
  snapshot = await rowCounts()
  log('orden: nombre Z–A', /Viaje a la playa/.test(snapshot.first), snapshot.first.slice(0, 24))

  await page.select('select[aria-label="Ordenar por"]', 'date-desc')
  await sleep(200)
  snapshot = await rowCounts()
  log('orden: fecha más reciente primero', /Viaje a la playa/.test(snapshot.first))

  // Checklist: marcar el primer gasto como pagado.
  await page.click('[data-row="category"] button[aria-label="Marcar como pagado"]')
  await sleep(400)
  const paid = await page.evaluate(() => {
    const record = JSON.parse(localStorage.getItem('finanzas-personales::state'))
    return record.data.budgets[0].categories.filter((item) => item.paid).length
  })
  log('checklist: marca un gasto como pagado y persiste', paid === 1, `pagados=${paid}`)
  log(
    'checklist: feedback visual “Pagado” y contador',
    /Pagado/.test((await rowCounts()).text) && /1\/10/.test((await rowCounts()).text),
  )

  // Filtro por estado: pendientes oculta el aporte (siempre pagado).
  await page.select('select[aria-label="Estado"]', 'pending')
  await sleep(250)
  snapshot = await rowCounts()
  log(
    'filtro: solo pendientes',
    snapshot.categories === 9 && snapshot.savings === 0,
    `cat=${snapshot.categories}, ahorros=${snapshot.savings}`,
  )

  await page.select('select[aria-label="Estado"]', 'paid')
  await sleep(250)
  snapshot = await rowCounts()
  log(
    'filtro: solo pagados incluye el aporte vinculado',
    snapshot.categories === 1 && snapshot.savings === 1,
    `cat=${snapshot.categories}, ahorros=${snapshot.savings}`,
  )

  // Limpiar y filtrar por categoría.
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      /Limpiar filtros/.test(item.textContent ?? ''),
    )
    button?.click()
  })
  await sleep(250)
  await page.select('select[aria-label="Categoría"]', 'food')
  await sleep(250)
  snapshot = await rowCounts()
  log(
    'filtro: por categoría (Comida)',
    snapshot.categories === 1 && /Comida/.test(snapshot.text) && snapshot.savings === 0,
    `cat=${snapshot.categories}`,
  )

  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      /Limpiar filtros/.test(item.textContent ?? ''),
    )
    button?.click()
  })
  await sleep(250)
  await page.screenshot({ path: `${tmpdir()}/opencode/v13-partition${SUFFIX}.png`, fullPage: true })

  await page.type('input[aria-label="Nombre"]', 'trans')
  await sleep(250)
  snapshot = await rowCounts()
  log(
    'filtro: búsqueda por nombre',
    snapshot.categories === 1 && /Transporte/.test(snapshot.text),
    `cat=${snapshot.categories}`,
  )

  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      /Limpiar filtros/.test(item.textContent ?? ''),
    )
    button?.click()
  })
  await sleep(250)

  // Flujo completo: aportar en Ahorrar y verlo aparecer en el presupuesto.
  await page.goto(`${BASE}#/savings`, { waitUntil: 'networkidle0' })
  await sleep(350)

  // v1.3.2: filtro compacto de Ahorrar con chips de una sola fila.
  const clickChip = async (label) =>
    page.evaluate((text) => {
      const button = [...document.querySelectorAll('button')].find(
        (item) => (item.textContent ?? '').trim() === text,
      )
      button?.click()
      return Boolean(button)
    }, label)
  await clickChip('Completadas')
  await sleep(250)
  log(
    'ahorros filtro: chip Completadas sin resultados',
    await page.evaluate(() => /Ninguna meta coincide/.test(document.body.innerText)),
  )
  await clickChip('Todas')
  await sleep(250)
  log(
    'ahorros filtro: chip Todas restaura la meta',
    await page.evaluate(() => /Viaje a la playa/.test(document.body.innerText)),
  )

  const openedDetail = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      /Ver detalle|View details/i.test(item.textContent ?? ''),
    )
    button?.click()
    return Boolean(button)
  })
  log('ahorros: abrir detalle de la meta', openedDetail)
  await page.waitForSelector('#contribution-amount', { timeout: 5000 })
  await page.type('#contribution-amount', '50')
  const addedContribution = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      /Registrar aporte|Record contribution/i.test(item.textContent ?? ''),
    )
    button?.click()
    return Boolean(button)
  })
  log('ahorros: registrar un aporte', addedContribution)
  await sleep(500)
  await page.goto(`${BASE}#/partition`, { waitUntil: 'networkidle0' })
  await sleep(350)
  snapshot = await rowCounts()
  const syncedContribution = await page.evaluate(() => {
    try {
      const record = JSON.parse(localStorage.getItem('finanzas-personales::state'))
      const contributions = record.data.goals[0].contributions
      return {
        count: contributions.length,
        last: contributions[contributions.length - 1]?.amount,
      }
    } catch {
      return null
    }
  })
  log(
    'ahorros: el nuevo aporte aparece automáticamente en el presupuesto',
    snapshot.savings === 2 &&
      syncedContribution?.count === 3 &&
      syncedContribution?.last === 50,
    `filas=${snapshot.savings}, aportes=${syncedContribution?.count}, último=${syncedContribution?.last}`,
  )

  // v1.3.2: consejo flotante automático un día nuevo + interruptor en Ajustes.
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('finanzas-personales::state'))
    raw.data.settings.dailyTipPopup = true
    localStorage.setItem('finanzas-personales::state', JSON.stringify(raw))
    localStorage.setItem('financ-ing:daily-tip-day', '2000-01-01')
  })
  const tipPage = await browser.newPage()
  await tipPage.goto(`${BASE}#/home`, { waitUntil: 'networkidle0' })
  await sleep(500)
  log(
    'consejo flotante: aparece solo en un día nuevo',
    await tipPage.evaluate(
      () =>
        Boolean(document.querySelector('[role="dialog"]')) &&
        /Consejo del día/.test(document.body.innerText),
    ),
  )
  await tipPage.keyboard.press('Escape')
  await sleep(300)
  await tipPage.click('button[aria-label="Consejo del día"]')
  await sleep(400)
  log(
    'FAB: tocar el botón flotante abre el consejo',
    await tipPage.evaluate(() => Boolean(document.querySelector('[role="dialog"]'))),
  )

  await tipPage.goto(`${BASE}#/settings`, { waitUntil: 'networkidle0' })
  await tipPage.keyboard.press('Escape')
  await sleep(300)
  await tipPage.click('button[role="switch"][aria-label="Consejo del día al abrir"]')
  await sleep(300)
  const popupDisabled = await tipPage.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('finanzas-personales::state'))
    return raw.data.settings.dailyTipPopup === false
  })
  log('ajustes: el interruptor apaga el consejo automático', popupDisabled)

  await tipPage.click('button[role="switch"][aria-label="Botón flotante del consejo"]')
  await sleep(300)
  const fabHidden = await tipPage.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('finanzas-personales::state'))
    return (
      raw.data.settings.showTipFab === false &&
      !document.querySelector('button[aria-label="Consejo del día"]')
    )
  })
  log('ajustes: el interruptor oculta el FAB', fabHidden)
  await tipPage.click('button[role="switch"][aria-label="Botón flotante del consejo"]')
  await sleep(300)
  log(
    'ajustes: el interruptor vuelve a mostrar el FAB',
    await tipPage.evaluate(() =>
      Boolean(document.querySelector('button[aria-label="Consejo del día"]')),
    ),
  )
  await tipPage.close()

  await page.setViewport({ width: 390, height: 844 })
  await sleep(350)
  await page.screenshot({ path: `${tmpdir()}/opencode/v13-mobile${SUFFIX}.png`, fullPage: true })
  log('sin errores JS en consola', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (error) {
  log('ejecución', false, error.message)
} finally {
  await browser.close()
  const failed = results.filter((result) => !result.ok).length
  console.log(`\n${results.length - failed}/${results.length} comprobaciones OK`)
  process.exit(failed ? 1 : 0)
}
