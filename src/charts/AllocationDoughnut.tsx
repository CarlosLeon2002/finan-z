import type { ChartOptions, ScriptableContext } from 'chart.js'
import { Doughnut } from 'react-chartjs-2'
import { cn } from '../lib/cn'
import { chartGradient, useChartPalette } from './chartTheme'
import { createExternalTooltip } from './chartTooltip'
import { ChartLegend } from './ChartLegend'
import './register'

export interface DoughnutSlice {
  id: string
  label: string
  amount: number
  color: string
}

interface AllocationDoughnutProps {
  slices: DoughnutSlice[]
  /** Total sobre el que se calculan los porcentajes (asignado o ingreso). */
  total: number
  centerValue: string
  centerLabel: string
  /** Resumen secundario bajo el sello central (p. ej. lo disponible). */
  centerSub?: string
  emptyLabel: string
  ariaSummary: string
  formatAmount: (value: number) => string
  /** Formato compacto (sin decimales) para la cifra central al seleccionar. */
  formatCenterAmount?: (value: number) => string
  /** Porcentaje del total ya formateado según el idioma activo. */
  formatShare: (amount: number) => string
  /** `null` = soltar la selección (volver al resumen). */
  onSelect?: (id: string | null) => void
  selectedId?: string | null
  className?: string
}

/**
 * Torta interactiva de la partición:
 * - sectores con degradado y separación fina entre ellos,
 * - total asignado en el centro (HTML, no canvas: hereda la tipografía),
 * - sector seleccionado destacado hacia afuera,
 * - tooltip flotante HTML al pasar el puntero o tocar.
 */
export function AllocationDoughnut({
  slices,
  total,
  centerValue,
  centerLabel,
  emptyLabel,
  ariaSummary,
  formatAmount,
  formatCenterAmount,
  formatShare,
  onSelect,
  selectedId,
  className,
}: AllocationDoughnutProps) {
  const palette = useChartPalette()

  if (total <= 0 || slices.length === 0) {
    return (
      <div className={cn('mx-auto flex aspect-square w-full max-w-64 items-center justify-center', className)}>
        <div
          className="flex h-full w-full items-center justify-center rounded-full border-[18px] px-8 text-center"
          style={{ borderColor: palette.track }}
        >
          <span className="text-sm font-medium leading-snug" style={{ color: palette.text }}>
            {emptyLabel}
          </span>
        </div>
      </div>
    )
  }

  const colorAt = (context: ScriptableContext<'doughnut'>) =>
    slices[context.dataIndex]?.color ?? palette.primary

  const data = {
    labels: slices.map((slice) => slice.label),
    datasets: [
      {
        data: slices.map((slice) => slice.amount),
        backgroundColor: (context: ScriptableContext<'doughnut'>) =>
          chartGradient(context.chart, colorAt(context), {
            axis: 'diagonal',
            light: palette.isDark ? 0.3 : 0.26,
            dark: palette.isDark ? 0.28 : 0.2,
          }),
        borderWidth: 0,
        borderRadius: 12,
        spacing: 2,
        offset: slices.map((slice) => (slice.id === selectedId ? 10 : 0)),
        hoverOffset: 14,
        hoverBorderWidth: 0,
      },
    ],
  }

  const options: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '66%',
    // Aire para que el sector seleccionado (desplazado) no se recorte.
    layout: { padding: 14 },
    interaction: { mode: 'nearest', intersect: true },
    animation: { animateRotate: true, animateScale: false, duration: 850, easing: 'easeOutQuart' },
    onClick: (_event, elements) => {
      const element = elements[0]
      if (!element || !onSelect) return
      const id = slices[element.index]?.id
      if (id) onSelect(id === selectedId ? null : id)
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        external: createExternalTooltip(palette, (point) =>
          slices[point.dataIndex]?.color ?? palette.primary,
        ),
        callbacks: {
          label(context) {
            const amount = Number(context.parsed)
            return `${formatAmount(amount)} · ${formatShare(amount)}`
          },
        },
      },
    },
  }

  // Resumen único central: al seleccionar un sector (o su fila de leyenda)
  // muestra esa porción; al soltar, vuelve al total asignado.
  const selectedSlice = selectedId
    ? (slices.find((slice) => slice.id === selectedId) ?? null)
    : null
  const shownValue = selectedSlice
    ? (formatCenterAmount ?? formatAmount)(selectedSlice.amount)
    : centerValue
  const shownLabel = selectedSlice ? selectedSlice.label : centerLabel
  // Sin selección no se dibuja el sub-resumen dentro del anillo: el hueco a
  // 360 px no lo admite sin montarse sobre el aro (ya se ve sobre la gráfica).
  const shownSub = selectedSlice ? formatShare(selectedSlice.amount) : undefined

  return (
    <div className={cn('flex h-full min-h-48 w-full flex-col', className)}>
      <div
        role="img"
        aria-label={ariaSummary}
        className="relative min-h-44 flex-1 [container-type:inline-size]"
      >
        <Doughnut data={data} options={options} />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          {/* El sello central se dimensiona con `cqw` del contenedor: el monto
              nunca se monta sobre el anillo, tenga el valor que tenga. */}
          <div className="max-w-[32cqw] text-center">
            <p
              key={`${shownValue}|${shownLabel}`}
              className="figure animate-pop text-[clamp(0.95rem,4.4cqw,1.3rem)] font-semibold leading-tight tracking-tight text-primary-strong [overflow-wrap:anywhere]"
            >
              {shownValue}
            </p>
            <p
              title={shownLabel}
              className="mt-1.5 line-clamp-2 break-words text-[clamp(0.7rem,3cqw,0.82rem)] leading-snug text-muted"
            >
              {shownLabel}
            </p>
            {shownSub ? (
              <>
                <span aria-hidden="true" className="mx-auto mt-2.5 block h-px w-10 bg-border" />
                <p className="mt-2 break-words text-[clamp(0.65rem,2.6cqw,0.72rem)] leading-snug text-muted">
                  {shownSub}
                </p>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <ChartLegend
        className="mt-2"
        items={slices}
        selectedId={selectedId}
        onSelect={onSelect}
        formatAmount={formatAmount}
        formatShare={formatShare}
      />
    </div>
  )
}
