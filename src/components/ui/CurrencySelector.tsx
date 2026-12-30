import { useI18n } from '../../app/i18n'
import { useAppState } from '../../app/state'
import type { CurrencyCode } from '../../types'
import { entryCurrencyOptions } from '../../domain/secondaryCurrencies'
import { Field, Select } from './Field'

interface CurrencySelectorProps {
  id: string
  /** Denominación elegida (principal o código secundario guardado). */
  value: string
  onChange: (code: string) => void
}

/**
 * Selector de denominación para los formularios de edición: lista la moneda
 * principal y todas las secundarias guardadas en Ajustes. Solo cambia la
 * cifra visible; el monto guardado sigue siendo el canónico (principal) y
 * la conversión usa la tasa manual vigente (ver `secondaryCurrencies`).
 */
export function CurrencySelector({ id, value, onChange }: CurrencySelectorProps) {
  const { t, currency, currencyName, locale } = useI18n()
  const { state } = useAppState()
  const secondaries = state.settings.secondaryCurrencies

  const options = entryCurrencyOptions(currency, secondaries)
  // El valor guardado puede venir en minúscula («usd»): se presenta con el
  // código canónico de la opción para no duplicar ni perder la tasa.
  const canonicalValue =
    options.find((code) => code.toUpperCase() === value.toUpperCase()) ?? value
  // Una secundaria eliminada después de guardar la entrada sigue visible
  // (con tasa 1, a modo seguro) para no perder su código al reabrir.
  const allOptions = options.includes(canonicalValue)
    ? options
    : [canonicalValue, ...options]
  const rateOf = (code: string) =>
    secondaries.find((item) => item.code.toUpperCase() === code.toUpperCase())?.rate

  return (
    <Field label={t('settings.currency')} htmlFor={id}>
      <Select
        id={id}
        value={canonicalValue}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t('settings.currency')}
      >
        {allOptions.map((code) => {
          if (code === currency) {
            return (
              <option key={code} value={code}>
                {code} — {currencyName(code as CurrencyCode)}
              </option>
            )
          }
          const rate = rateOf(code)
          const rateText =
            rate !== undefined
              ? ` · 1 ${currency} = ${new Intl.NumberFormat(locale, {
                  maximumFractionDigits: 6,
                }).format(rate)} ${code}`
              : ''
          return (
            <option key={code} value={code}>
              {code}
              {rateText}
            </option>
          )
        })}
      </Select>
    </Field>
  )
}
