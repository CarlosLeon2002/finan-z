import { cn } from '../lib/cn'

export interface ChartLegendItem {
  id: string
  label: string
  amount: number
  color: string
}

interface ChartLegendProps {
  items: ChartLegendItem[]
  formatAmount: (value: number) => string
  formatShare: (amount: number) => string
  /** `null` = soltar la selección (volver al resumen). */
  onSelect?: (id: string | null) => void
  selectedId?: string | null
  className?: string
}

/**
 * Leyenda desplazable para gráficas con muchas categorías.
 * Cada fila es un botón: al pulsarla se resalta la porción correspondiente.
 * El alto máximo evita que la leyenda empuje la tarjeta fuera de la pantalla.
 */
export function ChartLegend({
  items,
  formatAmount,
  formatShare,
  onSelect,
  selectedId,
  className,
}: ChartLegendProps) {
  if (items.length === 0) return null

  return (
    <div
      className={cn(
        'max-h-24 shrink-0 overflow-y-auto overscroll-contain rounded-xl border border-border/70 bg-surface-2/60 p-1',
        className,
      )}
      style={
        items.length > 4
          ? {
              WebkitMaskImage:
                'linear-gradient(to bottom, black calc(100% - 16px), transparent 100%)',
              maskImage:
                'linear-gradient(to bottom, black calc(100% - 16px), transparent 100%)',
            }
          : undefined
      }
    >
      <ul className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect?.(selectedId === item.id ? null : item.id)}
              aria-pressed={selectedId === item.id}
              title={item.label}
              className={cn(
                'flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition',
                selectedId === item.id
                  ? 'bg-surface shadow-sm ring-1 ring-primary/50'
                  : 'hover:bg-surface',
              )}
            >
              <span
                className="h-3 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {/* Truncado inteligente: el nombre completo vive en `title` y en
                  el resumen central al seleccionar la fila. */}
              <span className="min-w-0 flex-1 truncate text-text">{item.label}</span>
              <span className="figure shrink-0 font-semibold text-text">
                {formatAmount(item.amount)}
              </span>
              <span className="w-10 shrink-0 text-right text-muted">
                {formatShare(item.amount)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
