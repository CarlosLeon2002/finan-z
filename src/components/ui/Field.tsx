import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'
import { cn } from '../../lib/cn'
import { ChevronDownIcon } from './Icon'

interface FieldProps {
  label?: ReactNode
  hint?: ReactNode
  htmlFor?: string
  children: ReactNode
  className?: string
}

/** Etiqueta + control + ayuda: mantiene todos los formularios alineados. */
export function Field({ label, hint, htmlFor, children, className }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-text">
          {label}
        </label>
      ) : null}
      {children}
      {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
    </div>
  )
}

/**
 * Control base (Android-first): 48 px de alto y texto de 16 px para que el
 * teclado no dispare el auto-zoom en Android/Chrome al recibir foco.
 */
const CONTROL_CLASS =
  'h-12 w-full rounded-xl border border-border bg-surface-2 px-3.5 text-base text-text ' +
  'placeholder:text-muted transition-colors focus:border-primary focus:bg-surface ' +
  'focus:outline-none focus:ring-4 focus:ring-primary/10 disabled:opacity-60'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

export function Input({ className, invalid, ...props }: InputProps) {
  return <input className={cn(CONTROL_CLASS, invalid && 'border-danger', className)} {...props} />
}

interface AffixedInputProps extends Omit<InputProps, 'prefix'> {
  /** Símbolo monetario mostrado a la izquierda (no afecta el valor). */
  prefix?: ReactNode
  suffix?: ReactNode
}

export function AffixedInput({ prefix, suffix, className, style, ...props }: AffixedInputProps) {
  // El relleno izquierdo crece con el prefijo: un símbolo («$) ocupa 1ch,
  // pero un código secundario («USD», «Bs») no debe montarse sobre la cifra.
  const prefixText = typeof prefix === 'string' ? prefix : null
  return (
    <div className="relative">
      {prefix ? (
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-medium text-muted">
          {prefix}
        </span>
      ) : null}
      <Input
        {...props}
        style={{
          ...style,
          ...(prefixText
            ? { paddingLeft: `calc(0.75rem + ${prefixText.length}ch + 0.5rem)` }
            : {}),
        }}
        className={cn(
          Boolean(prefix) && !prefixText && 'pl-9',
          Boolean(suffix) && 'pr-14',
          className,
        )}
      />
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-medium text-muted">
          {suffix}
        </span>
      ) : null}
    </div>
  )
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  children: ReactNode
}

/** `select` nativo (teclado y accesibilidad incluidos) con flecha propia. */
export function Select({ className, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select className={cn(CONTROL_CLASS, 'appearance-none pr-10', className)} {...props}>
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute inset-y-0 right-3.5 my-auto h-4.5 w-4.5 text-muted" />
    </div>
  )
}
