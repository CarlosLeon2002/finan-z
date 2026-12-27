import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

/** Superficie sobria: borde fino y sin sombra. Las secciones con aire separan mejor que las cajas. */
export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn('min-w-0 rounded-xl border border-border/80 bg-surface', className)}
      {...props}
    >
      {children}
    </div>
  )
}

interface SectionHeaderProps {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
}

/** Título de sección con acción a la derecha (botón “agregar”, etc.). */
export function SectionHeader({ title, description, action }: SectionHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-44 sm:basis-60">
        <h2 className="text-xl font-semibold tracking-tight text-text">{title}</h2>
        {description ? (
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="min-w-0">{action}</div> : null}
    </div>
  )
}
