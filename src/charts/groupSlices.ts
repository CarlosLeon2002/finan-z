/** Identificador reservado para el grupo “Otros” de las gráficas. */
export const OTHER_SLICE_ID = '__other__'

export interface GroupableSlice {
  id: string
  label: string
  amount: number
  color: string
}

/**
 * Agrupa los importes más pequeños cuando hay demasiadas categorías.
 * Conserva las `max - 1` mayores y suma el resto en una sola porción, de modo
 * que la gráfica siga siendo legible con decenas de gastos.
 */
export function groupSlices<T extends GroupableSlice>(
  slices: T[],
  max: number,
  otherLabel: string,
  otherColor = '#64748b',
): GroupableSlice[] {
  const positive = slices.filter((slice) => slice.amount > 0)
  if (positive.length <= max) {
    return positive.sort((a, b) => b.amount - a.amount)
  }

  const sorted = [...positive].sort((a, b) => b.amount - a.amount)
  const keep = sorted.slice(0, Math.max(1, max - 1))
  const rest = sorted.slice(Math.max(1, max - 1))
  const amount = rest.reduce((sum, slice) => sum + slice.amount, 0)

  return [
    ...keep,
    {
      id: OTHER_SLICE_ID,
      label: `${otherLabel} · ${rest.length}`,
      amount,
      color: otherColor,
    },
  ]
}
