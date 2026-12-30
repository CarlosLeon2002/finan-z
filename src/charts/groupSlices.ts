/** Identificador reservado para el grupo “Otros” de las gráficas. */
export const OTHER_SLICE_ID = '__other__'

export interface GroupableSlice {
  id: string
  label: string
  amount: number
  color: string
}

/**
 * Agrupa porciones ilegibles en un solo grupo “Otros”:
 * - las que quedan por debajo de `minShare` del total (p. ej. < 2 %),
 * - y el excedente cuando hay más de `max - 1` porciones grandes.
 * Con pocas categorías o sin porciones diminutas no cambia nada. Así ningún
 * sector diminuto pelea por espacio ni por etiquetas en pantallas de 360 px.
 */
export function groupSlices<T extends GroupableSlice>(
  slices: T[],
  max: number,
  otherLabel: string,
  otherColor = '#64748b',
  minShare = 0.02,
): GroupableSlice[] {
  const positive = slices.filter((slice) => slice.amount > 0)
  const sorted = [...positive].sort((a, b) => b.amount - a.amount)
  if (sorted.length <= 3) return sorted

  const total = sorted.reduce((sum, slice) => sum + slice.amount, 0)
  if (total <= 0) return sorted

  // Prefijo a conservar: como mucho `max - 1` y solo mientras la porción
  // siga siendo legible; al menos la mayor siempre se queda.
  let keepCount = 0
  for (const slice of sorted) {
    if (keepCount >= Math.max(1, max - 1)) break
    if (keepCount > 0 && slice.amount / total < minShare) break
    keepCount += 1
  }

  const rest = sorted.slice(keepCount)
  if (rest.length === 0) return sorted

  const amount = rest.reduce((sum, slice) => sum + slice.amount, 0)
  return [
    ...sorted.slice(0, keepCount),
    {
      id: OTHER_SLICE_ID,
      label: `${otherLabel} · ${rest.length}`,
      amount,
      color: otherColor,
    },
  ]
}
