import type { SecondaryCurrency, SecondaryRounding } from '../types'

/** Tope y reglas compartidas de las monedas secundarias. */
export const MAX_SECONDARY_CURRENCIES = 12
export const MAX_RATE = 1_000_000_000
export const SECONDARY_CODE_PATTERN = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .'-]{1,12}$/

/**
 * Valida un código de moneda secundaria y lo normaliza a mayúsculas.
 * Devuelve `null` si el texto no sirve (vacío, demasiado largo o con símbolos).
 */
export function normalizeSecondaryCode(raw: string): string | null {
  const code = raw.trim()
  if (!SECONDARY_CODE_PATTERN.test(code)) return null
  return code.toUpperCase()
}

/** Tasa válida: número finito y estrictamente positivo (y no absurdo). */
export function isValidRate(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= MAX_RATE
}

/** Convierte un monto de la moneda principal a una secundaria. */
export function convertAmount(amountPrimary: number, currency: SecondaryCurrency): number {
  return amountPrimary * currency.rate
}

/**
 * Tasa de una denominación de edición frente a la principal:
 * 1 para la principal (o para una secundaria ya eliminada, a modo seguro).
 */
export function rateForCurrency(
  code: string | null | undefined,
  primaryCode: string,
  secondaries: readonly SecondaryCurrency[],
): number {
  if (!code) return 1
  // Sin distinguir mayúsculas: un respaldo viejo puede traer «usd».
  const wanted = code.trim().toUpperCase()
  if (wanted === primaryCode.trim().toUpperCase()) return 1
  const found = secondaries.find((item) => item.code.toUpperCase() === wanted)
  return found && isValidRate(found.rate) ? found.rate : 1
}

/** Decimales máximos al trabajar en moneda secundaria (ingreso y conversión). */
export const SECONDARY_MAX_DECIMALS = 4

/**
 * Redondeo de conversiones: la cifra visible en secundaria va a 4 decimales
 * y el canónico guarda decimales extra según el tamaño de la tasa (con tasa
 * 36.5 hacen falta 6 para que al volver se recupere exactamente lo tecleado).
 * Sin esto, la ida y vuelta dejaba cifras como `100.00000000000001` o
 * corrimientos de centésimas al reabrir la edición.
 */
function roundConverted(value: number, rate: number, canonical: boolean): number {
  if (rate === 1) return Math.round(value * 1_000_000) / 1_000_000
  const decimals = canonical
    ? Math.min(
        8,
        SECONDARY_MAX_DECIMALS + Math.max(0, Math.ceil(Math.log10(rate))),
      )
    : SECONDARY_MAX_DECIMALS
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Monto canónico (principal) → cifra visible en la denominación elegida. */
export function toDisplayAmount(
  amountPrimary: number,
  code: string | null | undefined,
  primaryCode: string,
  secondaries: readonly SecondaryCurrency[],
): number {
  const rate = rateForCurrency(code, primaryCode, secondaries)
  return roundConverted(amountPrimary * rate, rate, false)
}

/** Cifra escrita en la denominación elegida → monto canónico (principal). */
export function toPrimaryAmount(
  amountDisplay: number,
  code: string | null | undefined,
  primaryCode: string,
  secondaries: readonly SecondaryCurrency[],
): number {
  const rate = rateForCurrency(code, primaryCode, secondaries)
  return roundConverted(amountDisplay / rate, rate, true)
}

/** Opciones del selector de edición: principal primero, luego las guardadas. */
export function entryCurrencyOptions(
  primaryCode: string,
  secondaries: readonly SecondaryCurrency[],
): string[] {
  return [primaryCode, ...secondaries.map((item) => item.code)]
}

/**
 * Formato de equivalencias según el redondeo elegido en Ajustes:
 * `smart` = sin decimales si es grande (≥100) y 2 si es chico (histórico),
 * `units` = siempre entero, `cents` = siempre 2 decimales,
 * `exact` = hasta 4 decimales sin rellenar ceros. Nunca usa la principal.
 */
export function formatSecondaryValue(
  amountPrimary: number,
  currency: SecondaryCurrency,
  locale: string,
  rounding: SecondaryRounding = 'smart',
): string {
  const converted = convertAmount(amountPrimary, currency)
  const opts: Intl.NumberFormatOptions =
    rounding === 'units'
      ? { minimumFractionDigits: 0, maximumFractionDigits: 0 }
      : rounding === 'cents'
        ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        : rounding === 'exact'
          ? { minimumFractionDigits: 0, maximumFractionDigits: SECONDARY_MAX_DECIMALS }
          : {
              minimumFractionDigits: Math.abs(converted) >= 100 ? 0 : 2,
              maximumFractionDigits: Math.abs(converted) >= 100 ? 0 : 2,
            }
  const number = new Intl.NumberFormat(locale, opts).format(converted)
  return `${currency.code} ${number}`
}
