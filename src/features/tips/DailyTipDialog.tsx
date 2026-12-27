import { useI18n } from '../../app/i18n'
import { useNow } from '../../hooks/useNow'
import { pickText, quoteOfTheDay, tipOfTheDay, type TipTheme } from '../../domain/tips'
import type { TranslationKey } from '../../i18n/types'
import { Badge } from '../../components/ui/Feedback'
import { BulbIcon, SparklesIcon } from '../../components/ui/Icon'
import { Modal } from '../../components/ui/Modal'

const THEME_KEY: Record<TipTheme, TranslationKey> = {
  mindset: 'tips.themes.mindset',
  habits: 'tips.themes.habits',
  budget: 'tips.themes.budget',
  saving: 'tips.themes.saving',
  debt: 'tips.themes.debt',
  investing: 'tips.themes.investing',
  income: 'tips.themes.income',
  protection: 'tips.themes.protection',
  giving: 'tips.themes.giving',
}

function untilMidnight(now: Date, locale: string): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const minutes = Math.max(0, Math.round((midnight.getTime() - now.getTime()) / 60_000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return locale === 'en-US' ? `${hours}h ${rest}m` : `${hours} h ${rest} min`
}

/**
 * Contenido del consejo del día en una sola tarjeta: la idea, su fuente, un
 * paso concreto y, como pie discreto, la frase del día y la cuenta atrás.
 * Es el único lugar donde vive este contenido (modal del FAB).
 */
export function DailyTipCard() {
  const { t, locale } = useI18n()
  const now = useNow()
  const tip = tipOfTheDay(now)
  const quote = quoteOfTheDay(now)

  return (
    <article className="relative flex flex-col overflow-hidden rounded-3xl border border-warning/25 bg-surface p-4 sm:p-6">
        <div className="relative flex items-center justify-between gap-3">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-warning-soft text-on-warning-soft">
            <BulbIcon className="h-4.5 w-4.5" />
          </span>
          <Badge tone="warning">{t(THEME_KEY[tip.theme])}</Badge>
        </div>

        <p className="relative mt-4 font-heading text-[clamp(1.18rem,2.7vw,1.55rem)] font-medium leading-[1.35] tracking-tight text-text">
          {pickText(tip.text, locale)}
        </p>

        <p className="relative mt-3 text-xs leading-relaxed text-muted">
          <span className="font-semibold text-text">{t('tips.source')}:</span>{' '}
          {pickText(tip.source, locale)}
        </p>

        <div className="relative mt-3 flex items-start gap-2.5 rounded-2xl border border-dashed border-warning/35 bg-warning-soft/40 px-3.5 py-2.5">
          <SparklesIcon className="mt-0.5 h-4 w-4 shrink-0 text-on-warning-soft" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-on-warning-soft">{t('tips.applyTitle')}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('tips.applyBody')}</p>
          </div>
        </div>

        <div className="relative mt-4 flex items-end justify-between gap-4 border-t border-warning/20 pt-3">
          <blockquote className="min-w-0 font-heading text-sm italic leading-relaxed text-text">
            “{pickText(quote.text, locale)}”{' '}
            <span className="whitespace-nowrap font-sans text-xs not-italic text-muted">
              — {quote.author}
            </span>
          </blockquote>
          <p className="shrink-0 text-right">
            <span className="block text-[11px] text-muted">{t('tips.nextInLabel')}</span>
            <span className="figure mt-0.5 block text-base font-semibold text-text">
              {untilMidnight(now, locale)}
            </span>
          </p>
        </div>
    </article>
  )
}

/** Tarjeta flotante del consejo del día: se abre al empezar un día nuevo o con el FAB. */
export function DailyTipDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, formatDate } = useI18n()
  const now = useNow()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('tips.title')}
      description={t('tips.today', { date: formatDate(now) })}
      size="md"
    >
      <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5">
        <DailyTipCard />
      </div>
    </Modal>
  )
}
