import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  /** Icono opcional antes del texto. */
  icon?: ReactNode
}

const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:brightness-95 active:scale-[0.98]',
  secondary:
    'bg-surface text-text border border-border hover:border-primary/40 hover:text-primary-strong active:scale-[0.98]',
  ghost: 'text-muted hover:bg-surface-2 hover:text-text active:scale-[0.98]',
  danger: 'bg-danger text-on-danger hover:opacity-90 active:scale-[0.98]',
  success: 'bg-success text-on-success hover:opacity-90 active:scale-[0.98]',
}

/** Android-first: ningún botón baja de 44 px de alto (targets táctiles). */
const SIZE_CLASS: Record<Size, string> = {
  sm: 'min-h-11 px-4 text-sm rounded-xl gap-1.5',
  md: 'min-h-12 px-4 text-base rounded-xl gap-2',
  lg: 'min-h-13 px-5 text-base rounded-2xl gap-2',
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex select-none items-center justify-center font-medium transition-all duration-150',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}
