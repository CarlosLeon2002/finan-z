import { cn } from '../../lib/cn'

interface BrandMarkProps {
  className?: string
  /** Cuando se indica, el icono se anuncia con ese nombre. */
  label?: string
}

/**
 * Marca de Financ-ING. El PNG es un cuadrado a sangre completa (sin esquinas
 * horneadas): el radio del 22 % de aquí es el único recorte visible, el mismo
 * que lleva el favicon, para que cabecera, pestaña e instalación coincidan.
 */
export function BrandMark({ className, label }: BrandMarkProps) {
  return (
    <img
      src="/icons/icon-192.png"
      alt={label ?? ''}
      role={label ? 'img' : undefined}
      aria-hidden={label ? undefined : true}
      draggable={false}
      className={cn('shrink-0 rounded-[22%] object-cover', className)}
    />
  )
}

interface BrandLockupProps {
  className?: string
  markClassName?: string
  subtitle?: string
  subtitleClassName?: string
}

/** Icono + nombre, listos para la cabecera o una pantalla de bienvenida. */
export function BrandLockup({
  className,
  markClassName,
  subtitle,
  subtitleClassName,
}: BrandLockupProps) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <BrandMark className={cn('h-9 w-9', markClassName)} />
      <span className="min-w-0 leading-tight">
        <span className="block font-heading text-[15px] font-semibold tracking-[-0.02em] text-text">
          Financ-ING
        </span>
        {subtitle ? (
          <span className={cn('mt-0.5 block truncate text-[11px] text-muted', subtitleClassName)}>
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  )
}
