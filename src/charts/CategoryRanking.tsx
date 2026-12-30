import { cn } from '../lib/cn'
import { useChartPalette } from './chartTheme'

export interface RankRow {
  id: string
  label: string
  emoji: string
  amount: number
  color: string
}

interface CategoryRankingProps {
  rows: RankRow[]
  emptyLabel: string
  ariaSummary: string
  formatAmount: (value: number) => string
  formatShare: (amount: number) => string
  /** `null` = soltar la selección. */
  onSelect?: (id: string | null) => void
  selectedId?: string | null
  className?: string
}

/**
 * Barras horizontales como DOM (no canvas): cada fila muestra el nombre con
 * truncado limpio, el importe y su participación, y una barra proporcional
 * al mayor gasto. Así, con un gasto desproporcionado o nombres larguísimos,
 * nada se recorta ni se monta sobre otra cosa a 360 px — la fila simplemente
 * crece en alto, nunca en ancho. Tocar una fila la selecciona (misma
 * interacción que la leyenda de la dona).
 */
export function CategoryRanking({
  rows,
  emptyLabel,
  ariaSummary,
  formatAmount,
  formatShare,
  onSelect,
  selectedId,
  className,
}: CategoryRankingProps) {
  const palette = useChartPalette()
  const sorted = [...rows].sort((a, b) => b.amount - a.amount)
  const max = sorted[0]?.amount ?? 0

  if (sorted.length === 0) {
    return (
      <div
        className={cn(
          'flex h-full min-h-48 items-center justify-center rounded-2xl border border-dashed border-border px-6 text-center',
          className,
        )}
      >
        <span className="text-sm font-medium text-muted">{emptyLabel}</span>
      </div>
    )
  }

  return (
    <div
      role="group"
      aria-label={ariaSummary}
      className={cn('flex w-full flex-col justify-center', className)}
    >
      <ul className="space-y-1">
        {sorted.map((row) => {
          const isSelected = selectedId === row.id
          const pct = max > 0 ? (row.amount / max) * 100 : 0
          return (
            <li key={row.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                title={row.label}
                onClick={() => onSelect?.(isSelected ? null : row.id)}
                className={cn(
                  'flex min-h-11 w-full flex-col justify-center gap-1.5 rounded-xl px-2.5 py-2 text-left transition',
                  isSelected
                    ? 'bg-surface-2 ring-1 ring-primary/50'
                    : 'hover:bg-surface-2',
                )}
              >
                <span className="flex w-full items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">
                    {row.label}
                  </span>
                  <span className="figure shrink-0 text-sm font-semibold text-text">
                    {formatAmount(row.amount)}
                  </span>
                  <span className="w-10 shrink-0 text-right text-xs text-muted">
                    {formatShare(row.amount)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="block h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: palette.track }}
                >
                  <span
                    className="block h-full rounded-full transition-[width] duration-700 ease-out"
                    style={{
                      width: `${pct > 0 ? Math.max(pct, 2) : 0}%`,
                      backgroundColor: isSelected ? palette.primaryStrong : row.color,
                    }}
                  />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
