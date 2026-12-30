import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { useI18n } from '../../app/i18n'
import { useAppState } from '../../app/state'
import { CURRENCY_CODES, type AccentId, type ChartStyle, type CurrencyCode, type SecondaryCurrency, type SecondaryRounding, type ThemeMode } from '../../types'
import { ACCENT_OPTIONS } from '../../theme/accents'
import { getStateSize } from '../../storage/localStore'
import {
  BackupError,
  MAX_BACKUP_BYTES,
  parseBackupText,
  type BackupErrorCode,
  type BackupPreview,
} from '../backup/backupFormat'
import { downloadExport } from '../export/exportText'
import { APP_VERSION } from '../../lib/appVersion'
import { cn } from '../../lib/cn'
import type { TranslationKey } from '../../i18n/types'
import { Button } from '../../components/ui/Button'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Field, Input, Select } from '../../components/ui/Field'
import { PlusIcon, TrashIcon, PencilIcon } from '../../components/ui/Icon'
import { useNumberInput } from '../../hooks/useNumberInput'
import {
  formatSecondaryValue,
  isValidRate,
  MAX_SECONDARY_CURRENCIES,
  normalizeSecondaryCode,
  SECONDARY_MAX_DECIMALS,
} from '../../domain/secondaryCurrencies'
import {
  AlertTriangleIcon,
  BarChartIcon,
  BulbIcon,
  CheckIcon,
  ChevronDownIcon,
  DeviceIcon,
  DownloadIcon,
  GaugeIcon,
  LayersIcon,
  MoonIcon,
  PieChartIcon,
  RotateIcon,
  ShieldIcon,
  SlidersIcon,
  SparklesIcon,
  SunIcon,
  UploadIcon,
  WalletIcon,
} from '../../components/ui/Icon'
import { Modal } from '../../components/ui/Modal'
import { SegmentedControl } from '../../components/ui/SegmentedControl'

type ImportViewError = BackupErrorCode | 'read'

const IMPORT_ERROR_KEY: Record<ImportViewError, TranslationKey> = {
  empty: 'settings.importErrorEmpty',
  tooLarge: 'settings.importErrorTooLarge',
  notBackup: 'settings.importErrorNotBackup',
  unsupported: 'settings.importErrorUnsupported',
  checksum: 'settings.importErrorChecksum',
  corrupt: 'settings.importErrorCorrupt',
  schema: 'settings.importErrorSchema',
  encrypted: 'settings.importErrorEncrypted',
  password: 'settings.importErrorPassword',
  read: 'settings.importErrorRead',
}

/** Nombre traducido de cada preset de acento. */
const ACCENT_LABEL: Record<AccentId, TranslationKey> = {
  indigo: 'settings.accentIndigo',
  vrock: 'settings.accentVrock',
  ocean: 'settings.accentOcean',
  emerald: 'settings.accentEmerald',
  violet: 'settings.accentViolet',
  amber: 'settings.accentAmber',
  rose: 'settings.accentRose',
  graphite: 'settings.accentGraphite',
}

/** Nombre traducido de cada modo de tema (para el resumen de la sección). */
const THEME_LABEL: Record<ThemeMode, TranslationKey> = {
  auto: 'settings.themeAuto',
  light: 'settings.themeLight',
  dark: 'settings.themeDark',
}

/** Cada estilo de gráfica: icono, etiqueta y descripción corta. */
const CHART_META: Record<
  ChartStyle,
  { icon: ReactNode; label: TranslationKey; desc: TranslationKey }
> = {
  donut: {
    icon: <PieChartIcon className="h-5 w-5" />,
    label: 'settings.chartDonut',
    desc: 'settings.chartDonutDesc',
  },
  ranking: {
    icon: <BarChartIcon className="h-5 w-5" />,
    label: 'settings.chartRanking',
    desc: 'settings.chartRankingDesc',
  },
  gauge: {
    icon: <GaugeIcon className="h-5 w-5" />,
    label: 'settings.chartGauge',
    desc: 'settings.chartGaugeDesc',
  },
  stacked: {
    icon: <LayersIcon className="h-5 w-5" />,
    label: 'settings.chartStacked',
    desc: 'settings.chartStackedDesc',
  },
}

/** Tarjetas para elegir el estilo de la gráfica principal. */
function ChartStylePicker({
  value,
  onChange,
  label,
}: {
  value: ChartStyle
  onChange: (style: ChartStyle) => void
  label: string
}) {
  const { t } = useI18n()
  const styles: ChartStyle[] = ['donut', 'ranking', 'gauge', 'stacked']
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {styles.map((style) => {
        const meta = CHART_META[style]
        const isActive = style === value
        return (
          <button
            key={style}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(style)}
            className={cn(
              'flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition-all',
              isActive
                ? 'border-primary bg-primary-soft'
                : 'border-border hover:border-primary/40 hover:bg-surface-2',
            )}
          >
            <span className="flex w-full items-center justify-between">
              <span className={isActive ? 'text-on-primary-soft' : 'text-muted'}>
                {meta.icon}
              </span>
              {isActive ? <CheckIcon className="h-4 w-4 text-on-primary-soft" /> : null}
            </span>
            <span
              className={cn(
                'text-sm font-medium leading-tight',
                isActive ? 'text-on-primary-soft' : 'text-text',
              )}
            >
              {t(meta.label)}
            </span>
            <span className="text-xs leading-tight text-muted">{t(meta.desc)}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Muestras de color para elegir el acento; el activo muestra un check. */
function AccentPicker({
  value,
  onChange,
  label,
}: {
  value: AccentId
  onChange: (accent: AccentId) => void
  label: string
}) {
  const { t } = useI18n()
  return (
    <div role="group" aria-label={label} className="grid grid-cols-4 gap-2">
      {ACCENT_OPTIONS.map((option) => {
        const isActive = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={isActive}
            aria-label={t(ACCENT_LABEL[option.id])}
            title={t(ACCENT_LABEL[option.id])}
            onClick={() => onChange(option.id)}
            className={cn(
              'flex min-w-0 flex-col items-center gap-1.5 rounded-xl border p-2 transition-all',
              isActive
                ? 'border-primary bg-primary-soft'
                : 'border-border hover:border-primary/40',
            )}
          >
            <span
              className="grid h-7 w-7 place-items-center rounded-full"
              style={{ backgroundColor: option.swatch, color: option.onSwatch }}
            >
              {isActive ? <CheckIcon className="h-4 w-4" /> : null}
            </span>
            <span
              className={cn(
                'w-full break-words text-center text-xs leading-tight',
                isActive ? 'font-semibold text-on-primary-soft' : 'text-muted',
              )}
            >
              {t(ACCENT_LABEL[option.id])}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Evento de instalación que emite el navegador (PWA). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function useInstallPrompt(): [InstallPromptEvent | null, () => void] {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const install = () => {
    if (!promptEvent) return
    void promptEvent.prompt()
    setPromptEvent(null)
  }

  return [promptEvent, install]
}

/** Fila con interruptor para ajustes sí/no (consejo automático, botón flotante). */
function SettingsSwitch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-text">{label}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p>
      </div>
      {/* Área táctil de 48 px; la pista visual conserva su tamaño compacto. */}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="grid min-h-12 min-w-12 shrink-0 place-items-center rounded-full transition-colors"
      >
        <span
          className={cn(
            'relative block h-6 w-11 rounded-full transition-colors',
            checked ? 'bg-primary' : 'bg-border',
          )}
        >
          <span
            className={cn(
              'absolute left-0.5 top-0.5 block h-5 w-5 rounded-full bg-surface transition-transform',
              checked && 'translate-x-5',
            )}
          />
        </span>
      </button>
    </div>
  )
}

type SettingsSectionId =
  | 'interface'
  | 'secondary'
  | 'appearance'
  | 'charts'
  | 'tips'
  | 'backups'
  | 'data'
  | 'app'

const SETTINGS_SECTION_IDS: SettingsSectionId[] = [
  'interface',
  'secondary',
  'appearance',
  'charts',
  'tips',
  'backups',
  'data',
  'app',
]

const OPEN_SECTIONS_KEY = 'financ-ing:settings-open-sections'

function loadOpenSections(fallback: SettingsSectionId[]): SettingsSectionId[] {
  try {
    const raw = window.localStorage.getItem(OPEN_SECTIONS_KEY)
    if (!raw) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return fallback
    return parsed.filter(
      (id): id is SettingsSectionId =>
        typeof id === 'string' && SETTINGS_SECTION_IDS.includes(id as SettingsSectionId),
    )
  } catch {
    return fallback
  }
}

interface SettingsSectionProps {
  id: SettingsSectionId
  title: string
  /** Resumen de una línea visible con la sección cerrada. */
  summary: string
  icon: ReactNode
  open: boolean
  onToggle: () => void
  children: ReactNode
}

/**
 * Sección agrupada y colapsable: cabecera táctil (56 px) con título, icono,
 * resumen del estado actual y chevron; el contenido se monta solo al abrir.
 */
function SettingsSection({
  id,
  title,
  summary,
  icon,
  open,
  onToggle,
  children,
}: SettingsSectionProps) {
  return (
    <Card id={`settings-sec-${id}`} className="scroll-mt-24 overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`settings-sec-${id}-body`}
        onClick={onToggle}
        className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left"
      >
        <span className="shrink-0 text-muted">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-text">{title}</span>
          <span className="mt-0.5 block truncate text-xs text-muted">{summary}</span>
        </span>
        <ChevronDownIcon
          className={cn(
            'h-5 w-5 shrink-0 text-muted transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>
      {open ? (
        <div
          id={`settings-sec-${id}-body`}
          className="space-y-4 border-t border-border px-5 py-4"
        >
          {children}
        </div>
      ) : null}
    </Card>
  )
}

/** Preferencias (idioma/moneda), datos locales, exportación e instalación. */
interface ImportSummary {
  categories: number
  goals: number
  months: number
}

export function SettingsPage() {
  const {
    state,
    savedAt,
    setLocale,
    setCurrency,
    setAccent,
    setThemeMode,
    setChartStyle,
    setDailyTipPopup,
    setShowTipFab,
    setShowSecondaryCurrencies,
    setSecondaryRounding,
    upsertSecondaryCurrency,
    removeSecondaryCurrency,
    resetData,
    replaceState,
    replayOnboarding,
  } = useAppState()
  const i18n = useI18n()
  const { t, locale, currency, currencyName, formatDateTime, formatMoney } = i18n

  const [confirmReset, setConfirmReset] = useState(false)
  const [promptEvent, install] = useInstallPrompt()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [importFileName, setImportFileName] = useState('')
  const [importError, setImportError] = useState<ImportViewError | null>(null)
  const [importSuccess, setImportSuccess] = useState<ImportSummary | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const [encryptExport, setEncryptExport] = useState(false)
  const [exportPassword, setExportPassword] = useState('')
  const [pendingText, setPendingText] = useState<string | null>(null)
  const [importPassword, setImportPassword] = useState('')
  const [unlockError, setUnlockError] = useState(false)
  const [secondaryOpen, setSecondaryOpen] = useState(false)
  const [secondaryEditingId, setSecondaryEditingId] = useState<string | null>(null)
  const [secondaryCode, setSecondaryCode] = useState('')
  const [secondaryRate, setSecondaryRate] = useState(1)
  const [secondaryError, setSecondaryError] = useState<string | null>(null)
  const [secondaryToRemove, setSecondaryToRemove] = useState<SecondaryCurrency | null>(null)
  const secondaryRateInput = useNumberInput(secondaryRate, setSecondaryRate, {
    maxDecimals: SECONDARY_MAX_DECIMALS,
    locale,
  })

  // Secciones abiertas (persistidas): abiertas por defecto las frecuentes
  // (interfaz, consejos, copias) y monedas secundarias solo si aún no hay.
  const [openSections, setOpenSections] = useState<SettingsSectionId[]>(() =>
    loadOpenSections([
      'interface',
      ...(state.settings.secondaryCurrencies.length === 0
        ? (['secondary'] as SettingsSectionId[])
        : []),
      'tips',
      'backups',
    ]),
  )
  const isSectionOpen = (id: SettingsSectionId) => openSections.includes(id)
  const toggleSection = (id: SettingsSectionId) => {
    setOpenSections((previous) => {
      const next = previous.includes(id)
        ? previous.filter((section) => section !== id)
        : [...previous, id]
      try {
        window.localStorage.setItem(OPEN_SECTIONS_KEY, JSON.stringify(next))
      } catch {
        /* sin almacenamiento: la elección dura solo esta visita */
      }
      return next
    })
  }
  const goToSection = (id: SettingsSectionId) => {
    if (!isSectionOpen(id)) toggleSection(id)
    window.setTimeout(() => {
      document
        .getElementById(`settings-sec-${id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  const secondaryEditingItem = secondaryEditingId
    ? (state.settings.secondaryCurrencies.find((item) => item.id === secondaryEditingId) ?? null)
    : null

  const closeSecondaryDialog = () => {
    setSecondaryOpen(false)
    setSecondaryEditingId(null)
    setSecondaryCode('')
    setSecondaryRate(1)
    setSecondaryError(null)
  }

  /** Valida con mensaje específico (código, duplicado, límite, tasa) antes de guardar. */
  const saveSecondary = () => {
    const code = normalizeSecondaryCode(secondaryCode)
    if (!code || !isValidRate(secondaryRate)) {
      setSecondaryError(t('settings.secondaryInvalid'))
      return
    }
    const duplicate = state.settings.secondaryCurrencies.some(
      (item) => item.id !== secondaryEditingId && item.code === code,
    )
    if (duplicate) {
      setSecondaryError(t('settings.secondaryDuplicate'))
      return
    }
    if (!secondaryEditingId && state.settings.secondaryCurrencies.length >= MAX_SECONDARY_CURRENCIES) {
      setSecondaryError(t('settings.secondaryLimit'))
      return
    }
    const ok = secondaryEditingId
      ? upsertSecondaryCurrency({ id: secondaryEditingId, code, rate: secondaryRate })
      : upsertSecondaryCurrency({ code, rate: secondaryRate })
    if (!ok) {
      setSecondaryError(t('settings.secondaryInvalid'))
      return
    }
    closeSecondaryDialog()
  }

  const sizeBytes = getStateSize(state)
  const sizeText =
    sizeBytes < 1024
      ? `${sizeBytes} B`
      : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(sizeBytes / 1024)} KB`

  const previewAssignedTotal = preview
    ? (() => {
        const st = preview.state
        const cats =
          st.settings.budgetMode === 'variable' && st.budgets.length > 0
            ? (st.budgets.find((budget) => budget.id === st.settings.activeMonth) ?? st.budgets[0])
                .categories
            : st.categories
        return cats.reduce((sum, category) => sum + category.amount, 0)
      })()
    : 0

  const handleExport = async () => {
    setExporting(true)
    setExportError(false)
    try {
      await downloadExport(state, i18n, encryptExport ? exportPassword : undefined)
      setExportPassword('')
      setEncryptExport(false)
    } catch (error) {
      console.warn('No se pudo generar el respaldo', error)
      setExportError(true)
    } finally {
      setExporting(false)
    }
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    setImportSuccess(null)
    setImportError(null)
    setPreview(null)
    setImportFileName(file.name)

    if (file.size > MAX_BACKUP_BYTES) {
      setImportError('tooLarge')
      return
    }

    setReading(true)
    let fileText = ''
    try {
      fileText = await file.text()
      const parsed = await parseBackupText(fileText)
      setPreview(parsed)
    } catch (error) {
      if (error instanceof BackupError && error.code === 'encrypted') {
        setPendingText(fileText)
        setImportPassword('')
        setUnlockError(false)
      } else {
        setImportError(error instanceof BackupError ? error.code : 'read')
      }
    } finally {
      setReading(false)
    }
  }

  const unlockBackup = async () => {
    if (!pendingText) return
    setReading(true)
    setUnlockError(false)
    try {
      const parsed = await parseBackupText(pendingText, importPassword)
      setPreview(parsed)
      setPendingText(null)
      setImportPassword('')
    } catch {
      setUnlockError(true)
    } finally {
      setReading(false)
    }
  }

  const confirmImport = () => {
    if (!preview) return
    const summary: ImportSummary = {
      categories: preview.state.categories.length,
      goals: preview.state.goals.length,
      months: preview.state.budgets.length,
    }
    replaceState(preview.state)
    setPreview(null)
    setImportError(null)
    setImportSuccess(summary)
  }

  const sectionLinks: { id: SettingsSectionId; label: string }[] = [
    { id: 'interface', label: t('settings.sectionInterface') },
    { id: 'secondary', label: t('settings.secondaryCurrencies') },
    { id: 'appearance', label: t('settings.sectionAppearance') },
    { id: 'tips', label: t('settings.sectionTips') },
    { id: 'backups', label: t('settings.sectionBackups') },
    { id: 'data', label: t('settings.storage') },
    { id: 'app', label: t('settings.sectionApp') },
  ]

  return (
    <div className="animate-fade-up space-y-4">
      <SectionHeader title={t('settings.title')} description={t('settings.subtitle')} />

      {/* Accesos rápidos: abren la sección y desplazan hasta ella. */}
      <nav
        aria-label={t('settings.title')}
        className="no-scrollbar -mx-4 -mt-2 flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {sectionLinks.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => goToSection(id)}
            className="min-h-11 shrink-0 rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-muted transition hover:border-primary/40 hover:text-text"
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Interfaz */}
      <SettingsSection
        id="interface"
        title={t('settings.sectionInterface')}
        summary={`${locale === 'es-419' ? t('gate.languageEs') : t('gate.languageEn')} · ${currency}`}
        icon={<SlidersIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('interface')}
        onToggle={() => toggleSection('interface')}
      >
        <Field label={t('settings.language')} hint={t('settings.languageHint')}>
          <SegmentedControl
            ariaLabel={t('settings.language')}
            value={locale}
            onChange={(value) => setLocale(value)}
            options={[
              { value: 'es-419', label: t('gate.languageEs') },
              { value: 'en-US', label: t('gate.languageEn') },
            ]}
          />
        </Field>

        <Field label={t('settings.currency')} htmlFor="currency" hint={t('settings.currencyHint')}>
          <Select
            id="currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
          >
            {CURRENCY_CODES.map((code) => (
              <option key={code} value={code}>
                {code} — {currencyName(code)}
              </option>
            ))}
          </Select>
        </Field>
      </SettingsSection>

      {/* Monedas secundarias */}
      <SettingsSection
        id="secondary"
        title={t('settings.secondaryCurrencies')}
        summary={`${state.settings.secondaryCurrencies.length} · ${
          state.settings.showSecondaryCurrencies
            ? t('settings.secondaryVisible')
            : t('settings.secondaryHidden')
        }`}
        icon={<WalletIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('secondary')}
        onToggle={() => toggleSection('secondary')}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <p className="min-w-0 flex-1 basis-60 text-sm leading-relaxed text-muted">
            {t('settings.secondaryHint')}
          </p>
          <Button
            size="sm"
            icon={<PlusIcon className="h-4 w-4" />}
            onClick={() => {
              setSecondaryEditingId(null)
              setSecondaryCode('')
              setSecondaryRate(1)
              setSecondaryError(null)
              setSecondaryOpen(true)
            }}
            disabled={state.settings.secondaryCurrencies.length >= MAX_SECONDARY_CURRENCIES}
          >
            {t('settings.secondaryAdd')}
          </Button>
        </div>

        <SettingsSwitch
          label={t('settings.secondaryShow')}
          hint={t('settings.secondaryRateAuto')}
          checked={state.settings.showSecondaryCurrencies}
          onChange={setShowSecondaryCurrencies}
        />

        <Field label={t('settings.secondaryRounding')}>
          <SegmentedControl<SecondaryRounding>
            ariaLabel={t('settings.secondaryRounding')}
            value={state.settings.secondaryRounding}
            onChange={setSecondaryRounding}
            options={[
              { value: 'smart', label: t('settings.themeAuto') },
              { value: 'units', label: t('settings.secondaryRoundingUnits') },
              { value: 'cents', label: t('settings.secondaryRoundingCents') },
              { value: 'exact', label: t('settings.secondaryRoundingExact') },
            ]}
          />
        </Field>

        {state.settings.secondaryCurrencies.length === 0 ? (
          <p className="text-sm text-muted">{t('settings.secondaryEmpty')}</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {state.settings.secondaryCurrencies.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{item.code}</p>
                  <p className="mt-0.5 break-words text-xs leading-relaxed text-muted">
                    1 {currency} = {formatSecondaryValue(1, item, locale, state.settings.secondaryRounding)}
                    {' · '}
                    {formatSecondaryValue(100, item, locale, state.settings.secondaryRounding)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={t('settings.secondaryEdit', { code: item.code })}
                  onClick={() => {
                    setSecondaryEditingId(item.id)
                    setSecondaryCode(item.code)
                    setSecondaryRate(item.rate)
                    setSecondaryError(null)
                    setSecondaryOpen(true)
                  }}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text"
                >
                  <PencilIcon className="h-4.5 w-4.5" />
                </button>
                <button
                  type="button"
                  aria-label={t('settings.secondaryRemove', { code: item.code })}
                  onClick={() => setSecondaryToRemove(item)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-danger-soft hover:text-on-danger-soft"
                >
                  <TrashIcon className="h-4.5 w-4.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </SettingsSection>

      {/* Moneda secundaria (dialogo) */}
      {secondaryOpen && (
        <Modal
          open
          onClose={closeSecondaryDialog}
          title={secondaryEditingId
            ? t('settings.secondaryEditDialogTitle', { code: secondaryCode || '' })
            : t('settings.secondaryAddDialogTitle')}
          description={secondaryEditingId
            ? t('settings.secondaryEditDialogDesc', { code: secondaryCode || '' })
            : t('settings.secondaryAddDialogDesc')}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={closeSecondaryDialog}>
                {t('common.cancel')}
              </Button>
              <Button
                onClick={saveSecondary}
                disabled={!secondaryCode.trim() || !isValidRate(secondaryRate)}
              >
                {secondaryEditingId
                  ? t('settings.secondaryEdit', { code: secondaryCode || '' })
                  : t('settings.secondaryAdd')}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <Field
              label={t('settings.secondaryCode')}
              hint={t('settings.secondaryCodeHint')}
            >
              <Input
                id="secondary-code"
                value={secondaryCode}
                onChange={(event) => {
                  setSecondaryCode(event.target.value)
                  setSecondaryError(null)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') saveSecondary()
                }}
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={12}
                placeholder="USD"
              />
            </Field>

            <Field
              label={t('settings.secondaryRate', { primary: currency })}
              hint={t('settings.secondaryRateHint')}
            >
              <Input
                id="secondary-rate"
                inputMode="decimal"
                autoComplete="off"
                onFocus={(event) => event.currentTarget.select()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') saveSecondary()
                }}
                {...secondaryRateInput}
              />
            </Field>

            {secondaryError && (
              <p role="alert" className="text-sm font-medium text-danger">
                {secondaryError}
              </p>
            )}

            {secondaryEditingItem && (
              <p className="text-xs leading-relaxed text-muted">
                {t('settings.secondaryCurrentRate', {
                  primary: currency,
                  rate: new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(
                    secondaryEditingItem.rate,
                  ),
                  secondary: secondaryEditingItem.code,
                })}
              </p>
            )}
          </div>
        </Modal>
      )}

      {/* Confirmación de baja de moneda secundaria */}
      <Modal
        open={secondaryToRemove !== null}
        onClose={() => setSecondaryToRemove(null)}
        size="sm"
        title={secondaryToRemove ? t('settings.secondaryRemove', { code: secondaryToRemove.code }) : ''}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSecondaryToRemove(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (secondaryToRemove) removeSecondaryCurrency(secondaryToRemove.id)
                setSecondaryToRemove(null)
              }}
            >
              {t('common.delete')}
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          {secondaryToRemove
            ? t('settings.secondaryRemoveConfirm', { code: secondaryToRemove.code })
            : ''}
        </p>
      </Modal>

      {/* Apariencia */}
      <SettingsSection
        id="appearance"
        title={t('settings.sectionAppearance')}
        summary={`${t(THEME_LABEL[state.settings.themeMode])} · ${t(ACCENT_LABEL[state.settings.accent])}`}
        icon={<SunIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('appearance')}
        onToggle={() => toggleSection('appearance')}
      >
        <Field label={t('settings.themeMode')} hint={t('settings.themeModeHint')}>
          <SegmentedControl<ThemeMode>
            ariaLabel={t('settings.themeMode')}
            value={state.settings.themeMode}
            onChange={setThemeMode}
            options={[
              {
                value: 'auto',
                label: t('settings.themeAuto'),
                icon: <DeviceIcon className="h-4 w-4" />,
              },
              {
                value: 'light',
                label: t('settings.themeLight'),
                icon: <SunIcon className="h-4 w-4" />,
              },
              {
                value: 'dark',
                label: t('settings.themeDark'),
                icon: <MoonIcon className="h-4 w-4" />,
              },
            ]}
          />
        </Field>

        <Field label={t('settings.accent')} hint={t('settings.accentHint')}>
          <AccentPicker
            label={t('settings.accent')}
            value={state.settings.accent}
            onChange={setAccent}
          />
        </Field>

      </SettingsSection>

      {/* Visualizaciones */}
      <SettingsSection
        id="charts"
        title={t('settings.sectionCharts')}
        summary={t(CHART_META[state.settings.chartStyle].label)}
        icon={<BarChartIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('charts')}
        onToggle={() => toggleSection('charts')}
      >
        <Field label={t('settings.chartStyle')} hint={t('settings.chartStyleHint')}>
          <ChartStylePicker
            label={t('settings.chartStyle')}
            value={state.settings.chartStyle}
            onChange={setChartStyle}
          />
        </Field>
      </SettingsSection>

      {/* Consejos y botón flotante */}
      <SettingsSection
        id="tips"
        title={t('settings.sectionTips')}
        summary={`${t('settings.dailyTip')}: ${
          state.settings.dailyTipPopup ? t('common.active') : t('common.inactive')
        } · ${t('settings.tipFab')}: ${
          state.settings.showTipFab ? t('common.active') : t('common.inactive')
        }`}
        icon={<BulbIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('tips')}
        onToggle={() => toggleSection('tips')}
      >
        <SettingsSwitch
          label={t('settings.dailyTip')}
          hint={t('settings.dailyTipHint')}
          checked={state.settings.dailyTipPopup}
          onChange={setDailyTipPopup}
        />
        <SettingsSwitch
          label={t('settings.tipFab')}
          hint={t('settings.tipFabHint')}
          checked={state.settings.showTipFab}
          onChange={setShowTipFab}
        />
      </SettingsSection>

      {/* Copias de seguridad */}
      <SettingsSection
        id="backups"
        title={t('settings.sectionBackups')}
        summary={
          savedAt
            ? `${t('settings.lastSaved')}: ${formatDateTime(savedAt)}`
            : t('settings.neverSaved')
        }
        icon={<DownloadIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('backups')}
        onToggle={() => toggleSection('backups')}
      >
        {importSuccess ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-success/30 bg-success-soft p-4 text-on-success-soft"
          >
            <CheckIcon className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            <p className="text-sm leading-relaxed">
              {t('settings.importSuccess', {
                categories: importSuccess.categories,
                goals: importSuccess.goals,
                months: importSuccess.months,
              })}
            </p>
          </div>
        ) : null}

        <div className="grid gap-3">
          <div className="rounded-2xl border border-border p-4">
            <p className="text-sm font-semibold text-text">{t('settings.exportTitle')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('settings.exportHint')}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted">
              <ShieldIcon className="h-3.5 w-3.5 text-success" />
              {t('settings.exportFormat')}
            </p>
            <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 py-1 text-sm text-text">
              <input
                type="checkbox"
                checked={encryptExport}
                onChange={(event) => setEncryptExport(event.target.checked)}
                className="h-5 w-5 shrink-0 accent-primary"
              />
              {t('settings.exportEncrypt')}
            </label>
            {encryptExport ? (
              <div className="mt-2">
                <Field label={t('settings.exportPassword')} htmlFor="export-password">
                  <Input
                    id="export-password"
                    type="password"
                    autoComplete="new-password"
                    value={exportPassword}
                    onChange={(event) => setExportPassword(event.target.value)}
                    placeholder={t('settings.exportPasswordPlaceholder')}
                  />
                </Field>
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {t('settings.exportPlainWarning')}
              </p>
            )}
            <Button
              className="mt-3"
              icon={<DownloadIcon className="h-4 w-4" />}
              onClick={handleExport}
              disabled={exporting || (encryptExport && exportPassword.length < 8)}
            >
              {exporting ? t('settings.exportWorking') : t('settings.exportAction')}
            </Button>
            {exportError ? (
              <p role="alert" className="mt-2 text-xs font-medium text-danger">
                {t('settings.exportError')}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-border p-4">
            <p className="text-sm font-semibold text-text">{t('settings.importTitle')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('settings.importHint')}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted">
              <ShieldIcon className="h-3.5 w-3.5 text-success" />
              {t('settings.importSignatureHint')}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain"
              className="sr-only"
              onChange={handleFile}
            />
            <Button
              className="mt-3"
              variant="secondary"
              icon={<UploadIcon className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
              disabled={reading}
            >
              {reading ? t('settings.importReading') : t('settings.importAction')}
            </Button>
          </div>
        </div>

      </SettingsSection>

      {/* Datos locales */}
      <SettingsSection
        id="data"
        title={t('settings.storage')}
        summary={`${t('settings.storageUsed')}: ${sizeText}`}
        icon={<ShieldIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('data')}
        onToggle={() => toggleSection('data')}
      >
        <p className="text-sm leading-relaxed text-muted">{t('settings.storageHint')}</p>

        <dl className="grid gap-3 min-[420px]:grid-cols-2">
          <div className="rounded-2xl bg-surface-2 p-3.5">
            <dt className="text-xs text-muted">{t('settings.storageUsed')}</dt>
            <dd className="mt-1 text-sm font-semibold text-text">{sizeText}</dd>
          </div>
          <div className="rounded-2xl bg-surface-2 p-3.5">
            <dt className="text-xs text-muted">{t('settings.lastSaved')}</dt>
            <dd className="mt-1 truncate text-sm font-semibold text-text">
              {savedAt ? formatDateTime(savedAt) : t('settings.neverSaved')}
            </dd>
          </div>
        </dl>

        <div className="rounded-2xl border border-warning/35 bg-warning-soft/55 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-on-warning-soft">
            <AlertTriangleIcon className="h-4.5 w-4.5" />
            {t('settings.storageWarningTitle')}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {t('settings.storageWarning')}
          </p>
        </div>

        <div className="rounded-2xl border border-danger/30 bg-danger-soft/50 p-4">
          <p className="text-sm font-semibold text-on-danger-soft">{t('settings.resetTitle')}</p>
          <p className="mt-1 text-sm leading-relaxed text-on-danger-soft/80">
            {t('settings.resetHint')}
          </p>
          <Button variant="danger" className="mt-3" onClick={() => setConfirmReset(true)}>
            {t('settings.resetAction')}
          </Button>
        </div>
      </SettingsSection>

      {/* Aplicación */}
      <SettingsSection
        id="app"
        title={t('settings.sectionApp')}
        summary={`v${APP_VERSION}`}
        icon={<LayersIcon className="h-4.5 w-4.5" />}
        open={isSectionOpen('app')}
        onToggle={() => toggleSection('app')}
      >
        {promptEvent ? (
          <div className="rounded-2xl border border-primary/30 bg-primary-soft/50 p-4">
            <p className="text-sm font-semibold text-text">{t('settings.installTitle')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('settings.installHint')}</p>
            <Button className="mt-3" onClick={install}>
              {t('settings.installAction')}
            </Button>
          </div>
        ) : null}

        <div className="flex items-start gap-3 text-sm leading-relaxed text-muted">
          <ShieldIcon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-success" />
          <p>
            <span className="font-medium text-text">{t('settings.privacy')}:</span>{' '}
            {t('settings.privacyText')}
          </p>
        </div>

        <div className="rounded-2xl border border-border p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-text">
            <RotateIcon className="h-4 w-4 text-primary-strong" />
            {t('settings.onboardingTitle')}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {t('settings.onboardingHint')}
          </p>
          <Button
            variant="secondary"
            className="mt-3"
            icon={<SparklesIcon className="h-4 w-4" />}
            onClick={replayOnboarding}
          >
            {t('settings.onboardingAction')}
          </Button>
        </div>

        <p className="border-t border-border pt-3 text-xs text-muted">
          {t('settings.version')} {APP_VERSION} · {t('common.appName')}
        </p>
      </SettingsSection>

      {pendingText && !preview ? (
        <Modal
          open
          onClose={() => {
            setPendingText(null)
            setImportPassword('')
            setUnlockError(false)
          }}
          title={t('settings.importPasswordTitle')}
          description={importFileName}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setPendingText(null)
                  setImportPassword('')
                  setUnlockError(false)
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={unlockBackup}
                icon={<CheckIcon className="h-4 w-4" />}
                disabled={reading || importPassword.length === 0}
              >
                {t('settings.importPasswordAction')}
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-muted">{t('settings.importPasswordHint')}</p>
            <Field label={t('settings.exportPassword')} htmlFor="import-password">
              <Input
                id="import-password"
                type="password"
                autoComplete="current-password"
                value={importPassword}
                onChange={(event) => setImportPassword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && importPassword.length > 0) void unlockBackup()
                }}
              />
            </Field>
            {unlockError ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {t('settings.importErrorPassword')}
              </p>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {preview ? (
        <Modal
          open
          onClose={() => setPreview(null)}
          title={t('settings.importPreviewTitle')}
          description={importFileName}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPreview(null)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={confirmImport} icon={<CheckIcon className="h-4 w-4" />}>
                {t('settings.importConfirm')}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="rounded-2xl bg-surface-2 p-3.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">{t('settings.importGenerated')}</span>
                <span className="font-medium text-text">
                  {formatDateTime(preview.exportedAt)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-muted">{t('settings.version')}</span>
                <span className="font-medium text-text">v{preview.appVersion}</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-muted">
                {t('settings.importContents')}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-border p-2.5 text-center">
                  <p className="figure text-sm font-semibold text-text">
                    {preview.state.categories.length}
                  </p>
                  <p className="mt-0.5 text-xs leading-tight text-muted">
                    {t('settings.importCategories', {
                      count: preview.state.categories.length,
                    })}
                  </p>
                </div>
                <div className="rounded-xl border border-border p-2.5 text-center">
                  <p className="figure text-sm font-semibold text-text">
                    {preview.state.goals.length}
                  </p>
                  <p className="mt-0.5 text-xs leading-tight text-muted">
                    {t('settings.importGoals', { count: preview.state.goals.length })}
                  </p>
                </div>
                <div className="rounded-xl border border-border p-2.5 text-center">
                  <p className="figure text-sm font-semibold text-text">
                    {preview.state.budgets.length}
                  </p>
                  <p className="mt-0.5 text-xs leading-tight text-muted">
                    {t('settings.importMonths', { count: preview.state.budgets.length })}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5 text-sm">
              <span className="text-muted">{t('settings.importIncome')}</span>
              <span className="figure font-semibold text-text">
                {formatMoney(preview.state.income.netAmount)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5 text-sm">
              <span className="text-muted">{t('partition.totalsAssigned')}</span>
              <span className="figure font-semibold text-text">
                {formatMoney(previewAssignedTotal)}
              </span>
            </div>

            {preview.encrypted ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5 text-sm">
                <span className="text-muted">{t('settings.importPasswordTitle')}</span>
                <span className="font-medium text-text">AES-256-GCM</span>
              </div>
            ) : null}

            <p className="flex items-start gap-2 rounded-2xl border border-success/30 bg-success-soft p-3 text-xs leading-relaxed text-on-success-soft">
              <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {t('settings.importSignature')}
            </p>

            <p className="rounded-2xl border border-danger/30 bg-danger-soft/55 p-3 text-xs leading-relaxed text-on-danger-soft">
              {t('settings.importReplaceWarning')}
            </p>
          </div>
        </Modal>
      ) : null}

      {importError ? (
        <Modal
          open
          onClose={() => setImportError(null)}
          size="sm"
          title={t('settings.importErrorTitle')}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setImportError(null)}>
                {t('common.close')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setImportError(null)
                  window.setTimeout(() => fileInputRef.current?.click(), 0)
                }}
              >
                {t('settings.importTryAgain')}
              </Button>
            </div>
          }
        >
          <div className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-soft/55 p-4 text-on-danger-soft">
            <AlertTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="text-sm leading-relaxed">{t(IMPORT_ERROR_KEY[importError])}</p>
          </div>
        </Modal>
      ) : null}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        size="sm"
        title={t('settings.resetTitle')}
        description={t('settings.resetConfirm')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetData()
                setConfirmReset(false)
              }}
            >
              {t('settings.resetAction')}
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-muted">{t('settings.resetHint')}</p>
      </Modal>
    </div>
  )
}
