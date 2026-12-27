// Verificación funcional de la v1.3.0 sobre el build de producción.
// Uso: node scripts/verify-v1.3.mjs [url]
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
  await page.screenshot({ path: `/tmp/opencode/v13-partition${SUFFIX}.png`, fullPage: true })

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

  await page.setViewport({ width: 390, height: 844 })
  await sleep(350)
  await page.screenshot({ path: `/tmp/opencode/v13-mobile${SUFFIX}.png`, fullPage: true })
  log('sin errores JS en consola', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (error) {
  log('ejecución', false, error.message)
} finally {
  await browser.close()
  const failed = results.filter((result) => !result.ok).length
  console.log(`\n${results.length - failed}/${results.length} comprobaciones OK`)
  process.exit(failed ? 1 : 0)
}
