import { useState, type ChangeEvent } from 'react'

/**
 * Convierte lo que se escribe en un input monetario a número, aceptando el
 * separador decimal del idioma activo y los de miles del otro formato:
 * "1.234,56" → 1234.56 · "1,500" → 1500 · "0,027" → 0.027 (¡no 27!)
 *
 * La coma/punto decimal según el locale manda; el otro separador solo se
 * trata como miles cuando agrupa de a tres (o hay varios), nunca cuando el
 * entero es «0»: así las tasas menores que 1 sobreviven en ambos idiomas.
 */
export function parseAmount(raw: string, locale = 'es-419'): number {
  const text = raw.replace(/[^\d.,]/g, '')
  if (!text) return 0

  const decimalSep = locale.toLowerCase().startsWith('en') ? '.' : ','
  const otherSep = decimalSep === '.' ? ',' : '.'

  if (text.includes(decimalSep)) {
    const idx = text.lastIndexOf(decimalSep)
    const intPart = text.slice(0, idx).replace(/[.,]/g, '')
    const decPart = text.slice(idx + 1).replace(/[.,]/g, '')
    return Number(`${intPart || '0'}.${decPart || '0'}`) || 0
  }

  if (!text.includes(otherSep)) return Number(text) || 0

  const parts = text.split(otherSep)
  const isThousands =
    parts.length > 2 ||
    (parts[0] !== '' && parts[0] !== '0' && parts[1]?.length === 3)
  if (isThousands) return Number(text.replace(/[.,]/g, '')) || 0

  const idx = text.lastIndexOf(otherSep)
  const intPart = text.slice(0, idx).replace(/[.,]/g, '')
  return Number(`${intPart || '0'}.${text.slice(idx + 1) || '0'}`) || 0
}

export interface NumberInputOptions {
  /** Decimales aceptados al escribir (monedas secundarias: 4). */
  maxDecimals?: number
  /** Locale para decidir el separador decimal (`es-419` por defecto). */
  locale?: string
}

/**
 * Input monetario controlado que conserva mientras se escribe lo que la
 * persona teclea (p. ej. "1500.") sin perder el valor numérico ya guardado.
 * Rechaza en vivo cualquier escritura que supere `maxDecimals`.
 */
export function useNumberInput(
  value: number,
  onChange: (value: number) => void,
  options: NumberInputOptions = {},
) {
  const { maxDecimals = 6, locale = 'es-419' } = options
  const [draft, setDraft] = useState(() => (value ? String(value) : ''))
  // Último valor que ESTE hook emitió hacia arriba. Cuando el padre devuelve
  // la cifra convertida/redondeada (p. ej. teclear en una moneda secundaria
  // con tasa 36.5), ese eco no debe pisar lo que se está escribiendo tecla a
  // tecla; solo un cambio externo real (otra moneda, otra entrada) resincroniza.
  const [lastEmitted, setLastEmitted] = useState<number | null>(null)

  const [prevValue, setPrevValue] = useState(value)
  if (prevValue !== value) {
    setPrevValue(value)
    const parsedDraft = parseAmount(draft, locale)
    if (lastEmitted !== null && parsedDraft === lastEmitted) {
      setLastEmitted(null)
    } else if (parsedDraft !== value) {
      setDraft(value ? String(value) : '')
    }
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value
    if (raw !== '' && !new RegExp(`^\\d*[.,]?\\d{0,${maxDecimals}}$`).test(raw)) return
    setDraft(raw)
    const parsed = parseAmount(raw, locale)
    setLastEmitted(parsed)
    onChange(parsed)
  }

  return { value: draft, onChange: handleChange }
}
