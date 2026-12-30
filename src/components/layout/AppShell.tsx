import { useEffect, useState, type ComponentType, type CSSProperties, type ReactNode, type SVGProps } from 'react'
import { useAppState } from '../../app/state'
import { useI18n } from '../../app/i18n'
import { useRoute, type Route } from '../../app/router'
import { useTheme } from '../../theme/theme'
import { cn } from '../../lib/cn'
import type { TranslationKey } from '../../i18n/types'
import { BrandLockup } from '../brand/BrandLogo'
import { DailyTipDialog } from '../../features/tips/DailyTipDialog'
import {
  BulbIcon,
  GlobeIcon,
  HomeIcon,
  PieChartIcon,
  SlidersIcon,
  WalletIcon,
} from '../ui/Icon'

interface NavItem {
  route: Route
  labelKey: TranslationKey
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  /** Tinte propio de cada acceso; se adapta al tema claro/oscuro. */
  tint: { light: string; dark: string }
}

const NAV_ITEMS: NavItem[] = [
  {
    route: 'home',
    labelKey: 'nav.home',
    Icon: HomeIcon,
    // Verde de marca: el resumen es la puerta de entrada a todo.
    tint: { light: '#0f7a55', dark: '#6ee7b7' },
  },
  {
    route: 'savings',
    labelKey: 'nav.savings',
    Icon: WalletIcon,
    tint: { light: '#0f766e', dark: '#5eead4' },
  },
  {
    route: 'partition',
    labelKey: 'nav.partition',
    Icon: PieChartIcon,
    tint: { light: '#be185d', dark: '#f9a8d4' },
  },
  {
    route: 'settings',
    labelKey: 'nav.settings',
    Icon: SlidersIcon,
    tint: { light: '#475569', dark: '#cbd5e1' },
  },
]

/**
 * Estructura de la app, pensada primero para móvil:
 * - cabecera compacta con marca y acceso rápido al idioma,
 * - barra inferior flotante (dock) con iconos grandes, etiqueta y estado
 *   activo bien marcado, siempre al alcance del pulgar,
 * - respeto al área segura (notch/home bar) en iOS.
 */
/** Día local `YYYY-MM-DD`: el consejo automático se muestra una vez por día local. */
function localDayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const TIP_SHOWN_KEY = 'financ-ing:daily-tip-day'

export function AppShell({ children }: { children: ReactNode }) {
  const { t, locale } = useI18n()
  const { state, setLocale } = useAppState()
  const { route, navigate } = useRoute()
  const { isDark } = useTheme()
  const [tipOpen, setTipOpen] = useState(false)
  const [fabHidden, setFabHidden] = useState(false)

  // El FAB se esconde al bajar (deja libre el contenido) y vuelve al subir.
  useEffect(() => {
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y > lastY && y > 48) setFabHidden(true)
      else if (y < lastY) setFabHidden(false)
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Consejo flotante: al abrir la app un día nuevo (si está activado en
  // Ajustes) y también si el día cambia con la app abierta. Se marca el día
  // al mostrarlo, así no reaparece al cerrar o al volver a esta pantalla.
  useEffect(() => {
    if (!state.settings.dailyTipPopup) return
    const check = () => {
      const today = localDayKey(new Date())
      let shown: string | null = null
      try {
        shown = window.localStorage.getItem(TIP_SHOWN_KEY)
      } catch {
        shown = null
      }
      if (shown !== today) {
        try {
          window.localStorage.setItem(TIP_SHOWN_KEY, today)
        } catch {
          /* sin almacenamiento: se muestra esta vez */
        }
        setTipOpen(true)
      }
    }
    check()
    const timer = window.setInterval(check, 30_000)
    return () => window.clearInterval(timer)
  }, [state.settings.dailyTipPopup])

  // Botón rápido de idioma en la cabecera (los detalles viven en Ajustes).
  const toggleLocale = () => setLocale(locale === 'es-419' ? 'en-US' : 'es-419')

  return (
    <div className="min-h-dvh">
      {/* Android-first: el contenido vive en una columna móvil centrada
          (también en escritorio); el header respeta el área segura superior. */}
      <header className="sticky top-0 z-40 border-b border-border bg-bg pt-[env(safe-area-inset-top)]">
        <div className="mx-auto grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3">
          <span className="h-9" aria-hidden="true" />

          <button
            type="button"
            onClick={() => navigate('home')}
            className="col-start-2 min-w-0 max-w-full justify-self-center rounded-2xl px-1 py-1 text-left transition hover:opacity-80"
          >
            <BrandLockup
              subtitle={t('common.tagline')}
              subtitleClassName="hidden min-[420px]:block"
            />
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            className="col-start-3 flex h-11 items-center gap-1.5 justify-self-end rounded-xl border border-border bg-surface px-3 text-sm font-medium text-muted transition hover:text-text"
            title={t('settings.language')}
            aria-label={t('settings.language')}
          >
            <GlobeIcon className="h-4.5 w-4.5" />
            <span className="uppercase">{locale === 'es-419' ? 'es' : 'en'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-6">
        {children}
      </main>

      {/* Dock inferior: misma navegación en móvil y escritorio. */}
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.7rem)]"
        aria-label={t('nav.primary')}
      >
        <div className="pointer-events-auto mx-auto flex w-full max-w-md items-center gap-1 rounded-2xl border border-border bg-surface p-1.5">
          {NAV_ITEMS.map(({ route: target, labelKey, Icon, tint }) => {
            const isActive = route === target
            const color = isDark ? tint.dark : tint.light
            const style = isActive
              ? ({ '--nav-tint': color } as CSSProperties)
              : undefined

            return (
              <button
                key={target}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(target)}
                style={style}
                className={cn(
                  'group relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.05rem] px-1 pb-1 pt-1.5 text-xs font-medium transition-colors duration-200',
                  isActive
                    ? 'text-[var(--nav-tint)]'
                    : 'text-muted hover:text-text',
                )}
              >
                <span className="grid place-items-center">
                  <span
                    className={cn(
                      'grid h-8 w-12 place-items-center rounded-full transition-colors',
                      !isActive && 'group-hover:bg-surface-2',
                    )}
                    style={
                      isActive
                        ? {
                            backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`,
                          }
                        : undefined
                    }
                  >
                    <Icon className="h-[21px] w-[21px]" />
                  </span>
                </span>
                <span className={cn('relative transition-colors', isActive && 'font-semibold')}>
                  {t(labelKey)}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* FAB del consejo: anclado abajo a la derecha, siempre por encima del
          dock (su base suma el área segura, igual que la barra inferior). */}
      {state.settings.showTipFab ? (
        <button
          type="button"
          aria-label={t('tips.title')}
          title={t('tips.title')}
          onClick={() => setTipOpen(true)}
          style={{ bottom: 'calc(6.75rem + env(safe-area-inset-bottom))' }}
          className={cn(
            'fixed right-4 z-40 grid h-12 w-12 place-items-center rounded-full border border-warning/40 bg-surface text-warning shadow-[0_12px_28px_-12px_rgba(10,14,26,0.5)] transition hover:bg-warning-soft active:scale-95 min-[480px]:right-[calc(50vw-13rem)]',
            fabHidden && 'pointer-events-none translate-y-3 opacity-0',
          )}
        >
          <BulbIcon className="h-6 w-6" />
        </button>
      ) : null}

      <DailyTipDialog open={tipOpen} onClose={() => setTipOpen(false)} />
    </div>
  )
}
