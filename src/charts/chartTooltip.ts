import type { Chart, Plugin } from 'chart.js'
import type { ChartPalette } from './chartTheme'

/**
 * Tooltip flotante en HTML (en lugar del que dibuja Chart.js sobre el canvas).
 * Así se puede estilizar con desenfoque, sombra y tipografía del tema, y se
 * mantiene nítido en pantallas de alta densidad.
 *
 * El elemento vive en <body> con posición fija: nunca lo recorta una tarjeta
 * con overflow oculto.
 *
 * Ojo (bug v1.3.1): al ser fijo, si la página hace scroll el tooltip se quedaba
 * congelado en pantalla mientras la gráfica se movía debajo. Por eso hay un
 * único juego de escuchas globales que lo esconde al hacer scroll, al tocar o
 * hacer clic en cualquier parte, al cambiar de ruta/pestaña, al redimensionar
 * o al perder el foco de la ventana. Chart.js lo vuelve a mostrar en el
 * siguiente movimiento del puntero, así que no se pierde la lectura.
 */

const HOSTS = new WeakMap<Chart, HTMLDivElement>()
const ALIVE_HOSTS = new Set<HTMLDivElement>()
/** Canvas registrados: un toque SOBRE la gráfica debe poder mostrar su
 *  tooltip; solo el toque fuera (o el scroll) lo cierra. */
const CHART_CANVASES = new Set<HTMLCanvasElement>()
let dismissersInstalled = false
/**
 * Tras esconderlo, Chart.js puede volver a llamarnos en el mismo gesto (al
 * hacer scroll re-renderiza el tooltip). Con esta marca el handler externo
 * no lo vuelve a mostrar hasta el próximo gesto válido: mover el ratón,
 * tocar de nuevo la gráfica o un nuevo hover de lápiz/ratón.
 */
let tooltipSuppressed = false

function dismissAllTooltips() {
  tooltipSuppressed = true
  ALIVE_HOSTS.forEach((host) => host.classList.remove('is-visible'))
}

function ensureDismissers() {
  if (dismissersInstalled || typeof document === 'undefined') return
  dismissersInstalled = true
  document.addEventListener('scroll', dismissAllTooltips, { capture: true, passive: true })
  document.addEventListener(
    'pointerdown',
    (event) => {
      // Toque sobre un canvas: Chart.js mostrará el tooltip en este gesto.
      // Toque en cualquier otro sitio: cerrar y no reabrir hasta el próximo.
      if (event.target instanceof HTMLCanvasElement && CHART_CANVASES.has(event.target)) {
        tooltipSuppressed = false
      } else {
        dismissAllTooltips()
      }
    },
    { capture: true, passive: true },
  )
  document.addEventListener(
    'pointermove',
    (event) => {
      // El arrastre táctil también emite pointermove: no debe «des-suprimir»
      // el tooltip mientras la página se desplaza bajo el dedo.
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        tooltipSuppressed = false
      }
    },
    { capture: true, passive: true },
  )
  document.addEventListener('hashchange', dismissAllTooltips)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') dismissAllTooltips()
  })
  window.addEventListener('resize', dismissAllTooltips, { passive: true })
  window.addEventListener('blur', dismissAllTooltips)
}

/** Plugin global que limpia el tooltip cuando la gráfica se desmonta. */
export const chartTooltipCleanup: Plugin = {
  id: 'chartTooltipCleanup',
  beforeDestroy(chart) {
    const host = HOSTS.get(chart)
    if (host) {
      host.remove()
      ALIVE_HOSTS.delete(host)
    }
    HOSTS.delete(chart)
    CHART_CANVASES.delete(chart.canvas)
  },
}

/**
 * Con `external` activo, Chart.js seguiría dibujando su tooltip de canvas.
 * Este plugin cancela ese dibujo para dejar solo el flotante HTML.
 */
export const chartTooltipSuppressCanvas: Plugin = {
  id: 'chartTooltipSuppressCanvas',
  beforeTooltipDraw(chart) {
    const tooltipOptions = chart.options.plugins?.tooltip
    if (tooltipOptions?.external) return false
    return undefined
  },
}

function hostFor(chart: Chart): HTMLDivElement {
  const existing = HOSTS.get(chart)
  if (existing?.isConnected) return existing

  const host = document.createElement('div')
  host.className = 'chart-tooltip'
  host.setAttribute('aria-hidden', 'true')
  document.body.appendChild(host)
  HOSTS.set(chart, host)
  ALIVE_HOSTS.add(host)
  CHART_CANVASES.add(chart.canvas)
  ensureDismissers()
  return host
}

/** Forma mínima que se necesita del modelo de tooltip de Chart.js. */
interface TooltipLike {
  opacity: number
  caretX: number
  caretY: number
  title: string[]
  body: { before: string[]; lines: string[]; after: string[] }[]
  dataPoints: { dataIndex: number; datasetIndex: number }[]
}

export interface TooltipPoint {
  dataIndex: number
  datasetIndex: number
}

/**
 * Crea el handler `external` de Chart.js. `resolveColor` permite pintar el
 * punto de cada fila con el color real de la categoría (los degradados de
 * Chart.js no son un string, por eso se resuelve desde los datos).
 */
export function createExternalTooltip(
  palette: ChartPalette,
  resolveColor?: (point: TooltipPoint) => string,
) {
  return ({ chart, tooltip }: { chart: Chart; tooltip: TooltipLike }) => {
    const host = hostFor(chart)

    if (tooltipSuppressed) {
      host.classList.remove('is-visible')
      return
    }

    if (tooltip.opacity === 0 || tooltip.body.length === 0) {
      host.classList.remove('is-visible')
      return
    }

    const nodes: HTMLElement[] = []

    const title = tooltip.title?.[0]
    if (title) {
      const heading = document.createElement('p')
      heading.className = 'chart-tooltip__title'
      heading.textContent = title
      nodes.push(heading)
    }

    tooltip.body.forEach((item, index) => {
      const point = tooltip.dataPoints[index]
      const color =
        point && resolveColor
          ? resolveColor({ dataIndex: point.dataIndex, datasetIndex: point.datasetIndex })
          : palette.primary

      const row = document.createElement('div')
      row.className = 'chart-tooltip__row'

      const dot = document.createElement('span')
      dot.className = 'chart-tooltip__dot'
      dot.style.backgroundColor = color

      const value = document.createElement('span')
      value.className = 'chart-tooltip__value'
      value.textContent = item.lines.join(' ')

      row.append(dot, value)
      nodes.push(row)
    })

    host.replaceChildren(...nodes)
    host.classList.add('is-visible')

    const canvasRect = chart.canvas.getBoundingClientRect()
    const ownRect = host.getBoundingClientRect()
    const padding = 10
    const gap = 16

    const half = ownRect.width / 2
    const anchorX = canvasRect.left + tooltip.caretX
    const anchorY = canvasRect.top + tooltip.caretY
    const left = Math.min(
      Math.max(anchorX, half + padding),
      window.innerWidth - half - padding,
    )

    // Si no cabe arriba del punto, se muestra debajo (con la flecha arriba).
    const below = anchorY - ownRect.height - gap < padding

    // Clamp vertical: debajo tampoco puede salirse por abajo (dock/FAB).
    const wantedTop = below ? anchorY + gap : anchorY - gap
    const maxTop = Math.max(padding, window.innerHeight - ownRect.height - padding)
    const top = below ? Math.min(wantedTop, maxTop) : wantedTop

    host.style.left = `${left}px`
    host.style.top = `${top}px`
    host.classList.toggle('is-below', below)
  }
}
