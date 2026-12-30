import { useState } from 'react'
import { useI18n } from '../../app/i18n'
import { useRoute } from '../../app/router'
import { useAppState } from '../../app/state'
import { IncomeChart, type DoughnutSlice } from '../../charts/IncomeChart'
import {
  createMonthBudget,
  currentMonthKey,
  monthLabel,
  resolveBudget,
  shiftMonth,
} from '../../domain/budget'
import { nextPayday } from '../../domain/income'
import { buildSmartAlerts } from '../../domain/insights'
import {
  collectSavingsEntries,
  computeTotals,
  type LinkedSavingsEntry,
} from '../../domain/partition'
import { useNumberInput } from '../../hooks/useNumberInput'
import { cn } from '../../lib/cn'
import { formatSecondaryValue } from '../../domain/secondaryCurrencies'
import type {
  BudgetMode,
  CategoryPreset,
  ExpenseCategory,
  PayFrequency,
} from '../../types'
import { Button } from '../../components/ui/Button'
import { SectionHeader } from '../../components/ui/Card'
import { AffixedInput, Field, Input, Select } from '../../components/ui/Field'
import { Badge, EmptyState } from '../../components/ui/Feedback'
import { Modal } from '../../components/ui/Modal'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  SlidersIcon,
  TrashIcon,
  WalletIcon,
} from '../../components/ui/Icon'
import { SmartAlerts } from '../../components/finance/SmartAlerts'
import { CategoryDialog } from './CategoryDialog'

interface CategoryRowProps {
  category: ExpenseCategory
  /** Participación dentro del total asignado (0..1). */
  share: number
  onEdit: () => void
  onAmount: (value: number) => void
  onTogglePaid: () => void
}

function CategoryRow({
  category,
  share,
  onEdit,
  onAmount,
  onTogglePaid,
}: CategoryRowProps) {
  const { t, formatPercent, formatDate, currencySymbol, locale } = useI18n()
  const amount = useNumberInput(category.amount, onAmount, { locale })

  const label = category.label || t(`presets.${category.preset}.label`)

  return (
    <li data-row="category" data-category-id={category.id} className="py-3.5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="w-7 shrink-0 text-center text-xl leading-none">
          {category.emoji}
        </span>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`${t('partition.editCategory')} · ${label}`}
            className={cn(
              'flex min-h-11 min-w-0 max-w-full items-center truncate text-left text-[15px] font-medium text-text underline-offset-4 hover:underline',
              category.paid && 'text-muted line-through decoration-success/70',
            )}
          >
            {label}
          </button>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted">
            <span className="inline-flex shrink-0 items-center gap-1">
              <CalendarIcon className="h-3 w-3" />
              {formatDate(category.date)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{formatPercent(share)}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onTogglePaid}
              aria-pressed={category.paid}
              aria-label={category.paid ? t('partition.markPending') : t('partition.markPaid')}
              title={category.paid ? t('partition.markPending') : t('partition.markPaid')}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95',
                category.paid
                  ? 'bg-success text-on-success hover:brightness-95'
                  : 'bg-warning-soft text-on-warning-soft hover:brightness-95',
              )}
            >
              {category.paid ? (
                <CheckIcon className="h-3 w-3" strokeWidth={3} />
              ) : (
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-current" />
              )}
              {category.paid ? t('partition.paid') : t('partition.pending')}
            </button>
          </p>
        </div>

        {/* Monto inline: 128 px a 48 px de alto y 16 px de texto — los
            números largos no se truncan en 360 px ni disparan auto-zoom. */}
        <div className="w-32 shrink-0">
          <AffixedInput
            inputMode="decimal"
            prefix={currencySymbol}
            value={amount.value}
            onChange={amount.onChange}
            placeholder="0"
            aria-label={`${label} · ${t('common.amount')}`}
            className="pr-3 text-right font-medium"
          />
        </div>
        <ChevronRightIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted/60" />
      </div>
    </li>
  )
}

interface LinkedSavingsRowProps {
  entry: LinkedSavingsEntry
  onOpen: () => void
}

/** Aporte de ahorro bloqueado: no se edita aquí; tocarlo lleva a Ahorrar. */
function LinkedSavingsRow({ entry, onOpen }: LinkedSavingsRowProps) {
  const { t, formatDate, formatMoney } = useI18n()

  return (
    <li
      data-row="savings"
      data-goal-id={entry.goalId}
      className="border-l-2 border-dashed border-primary/40 py-4 pl-4"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${entry.label} · ${t('partition.linkedBadge')}`}
        className="flex w-full items-center gap-3 rounded-r-xl py-1 pr-2 text-left transition hover:bg-primary-soft/40"
      >
        <span className="grid h-6 w-6 shrink-0 place-items-center text-primary-strong">
          <LockIcon className="h-4 w-4" />
        </span>
        <span aria-hidden="true" className="w-7 shrink-0 text-center text-xl leading-none">
          {entry.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-text">{entry.label}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span>{formatDate(entry.date)}</span>
            <span aria-hidden="true">·</span>
            <span>{t('partition.lockedEntry')}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-primary-strong">{t('nav.savings')}</span>
          </span>
        </span>
        <span className="shrink-0 text-right">
          <Badge tone="success">{t('partition.linkedBadge')}</Badge>
          <span className="figure mt-1.5 block text-sm font-semibold text-text">
            {formatMoney(entry.amount)}
          </span>
        </span>
        <ChevronRightIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted/60" />
      </button>
    </li>
  )
}

type StatusFilter = 'all' | 'paid' | 'pending'
type SortValue =
  | 'date-desc'
  | 'date-asc'
  | 'name-asc'
  | 'name-desc'
  | 'amount-desc'
  | 'amount-asc'

type BudgetRow =
  | { kind: 'category'; id: string; category: ExpenseCategory }
  | { kind: 'savings'; id: string; entry: LinkedSavingsEntry }

function rowLabel(row: BudgetRow, t: ReturnType<typeof useI18n>['t']): string {
  if (row.kind === 'savings') return row.entry.label
  return row.category.label || t(`presets.${row.category.preset}.label`)
}

function rowAmount(row: BudgetRow): number {
  return row.kind === 'savings' ? row.entry.amount : row.category.amount
}

function rowDate(row: BudgetRow): string {
  return row.kind === 'savings' ? row.entry.date : row.category.date
}

function compareRows(a: BudgetRow, b: BudgetRow, sort: SortValue, t: ReturnType<typeof useI18n>['t']): number {
  switch (sort) {
    case 'date-asc':
      return rowDate(a) < rowDate(b) ? -1 : rowDate(a) > rowDate(b) ? 1 : 0
    case 'name-asc':
      return rowLabel(a, t).localeCompare(rowLabel(b, t), undefined, { sensitivity: 'base' })
    case 'name-desc':
      return rowLabel(b, t).localeCompare(rowLabel(a, t), undefined, { sensitivity: 'base' })
    case 'amount-asc':
      return rowAmount(a) - rowAmount(b)
    case 'amount-desc':
      return rowAmount(b) - rowAmount(a)
    default:
      return rowDate(a) < rowDate(b) ? 1 : rowDate(a) > rowDate(b) ? -1 : 0
  }
}

/**
 * Partición del ingreso.
 * En modo fijo usa el perfil de ingreso único; en modo variable cada mes tiene
 * su propio ingreso y sus categorías, sin heredar montos de otros meses.
 */
export function PartitionPage() {
  const {
    state,
    setIncome,
    upsertCategory,
    removeCategory,
    setBudgetMode,
    setActiveMonth,
    saveBudgetMonth,
    removeBudgetMonth,
    upsertBudgetCategory,
    removeBudgetCategory,
  } = useAppState()
  const { t, locale, formatMoney, formatPercent, currencySymbol, formatDate } = useI18n()
  const { navigate } = useRoute()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [removeMonthOpen, setRemoveMonthOpen] = useState(false)
  const [filterPreset, setFilterPreset] = useState<'all' | CategoryPreset>('all')
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortValue>('date-desc')
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(true)
  const [configOpen, setConfigOpen] = useState(false)
  const [incomeDialogOpen, setIncomeDialogOpen] = useState(false)

  const view = resolveBudget(state)
  const totals = computeTotals(view.categories, view.income)
  const editing = view.categories.find((category) => category.id === editingId) ?? null
  const needsMonth = view.isVariable && !view.month

  const linkedEntries = collectSavingsEntries(state.goals, view.monthKey)
  const linkedTotal = linkedEntries.reduce((sum, entry) => sum + entry.amount, 0)
  const paidCount = view.categories.filter((category) => category.paid).length
  const presetOptions = [
    ...new Set([
      ...view.categories.map((category) => category.preset),
      ...(linkedEntries.length > 0 ? (['savings'] as CategoryPreset[]) : []),
    ]),
  ]

  const rows: BudgetRow[] = [
    ...view.categories.map<BudgetRow>((category) => ({
      kind: 'category',
      id: category.id,
      category,
    })),
    ...linkedEntries.map<BudgetRow>((entry) => ({
      kind: 'savings',
      id: entry.id,
      entry,
    })),
  ]
    .filter((row) => {
      if (filterPreset !== 'all') {
        const matches =
          row.kind === 'savings'
            ? filterPreset === 'savings'
            : row.category.preset === filterPreset
        if (!matches) return false
      }
      if (filterStatus !== 'all') {
        const paid = row.kind === 'savings' ? true : row.category.paid
        if (filterStatus === 'paid' ? !paid : paid) return false
      }
      const term = search.trim().toLocaleLowerCase()
      if (term && !rowLabel(row, t).toLocaleLowerCase().includes(term)) return false
      return true
    })
    .sort((a, b) => compareRows(a, b, sort, t))

  const filtersActive =
    filterPreset !== 'all' || filterStatus !== 'all' || search.trim().length > 0
  const activeFilterCount = [
    filterPreset !== 'all',
    filterStatus !== 'all',
    search.trim().length > 0,
  ].filter(Boolean).length

  const clearFilters = () => {
    setFilterPreset('all')
    setFilterStatus('all')
    setSearch('')
  }

  const alerts = buildSmartAlerts(state, view, {
    money: formatMoney,
    percent: formatPercent,
  }).filter((alert) => alert.scope === 'budget' && alert.id !== 'month-missing')

  const netAmount = useNumberInput(state.income.netAmount, (value) =>
    setIncome({ netAmount: value }), { locale })
  const customInterval = useNumberInput(state.income.customIntervalDays, (value) =>
    setIncome({ customIntervalDays: Math.max(1, Math.round(value)) }), { locale })
  const monthIncome = useNumberInput(view.income, (value) => {
    if (!view.month) return
    saveBudgetMonth({ ...view.month, income: Math.max(0, value) })
  }, { locale })

  const slices: DoughnutSlice[] = view.categories
    .filter((category) => category.amount > 0)
    .map((category) => ({
      id: category.id,
      label: category.label || t(`presets.${category.preset}.label`),
      amount: category.amount,
      color: category.color,
    }))

  const openCreate = () => {
    if (needsMonth) return
    setEditingId(null)
    setDialogOpen(true)
  }

  const openEdit = (id: string) => {
    setEditingId(id)
    setDialogOpen(true)
  }

  const saveCategory = (category: ExpenseCategory) => {
    if (view.isVariable) {
      if (view.monthKey) upsertBudgetCategory(view.monthKey, category)
    } else {
      upsertCategory(category)
    }
  }

  const handleSave = (category: ExpenseCategory) => {
    saveCategory(category)
    setDialogOpen(false)
    setSelectedId(category.id)
  }

  const handleRemove = (id: string) => {
    if (view.isVariable) {
      if (view.monthKey) removeBudgetCategory(view.monthKey, id)
    } else {
      removeCategory(id)
    }
    setSelectedId((current) => (current === id ? null : current))
    setDialogOpen(false)
  }

  const togglePaid = (category: ExpenseCategory) => {
    saveCategory({ ...category, paid: !category.paid })
  }

  const handleModeChange = (mode: BudgetMode) => {
    if (mode === state.settings.budgetMode) return

    // El primer mes variable parte del presupuesto fijo para no perder datos.
    if (mode === 'variable' && state.budgets.length === 0) {
      const key = currentMonthKey()
      saveBudgetMonth(
        createMonthBudget(key, state.income.netAmount, state.categories, true),
      )
      setActiveMonth(key)
    }
    setBudgetMode(mode)
  }

  const createSelectedMonth = () => {
    const key = view.monthKey ?? currentMonthKey()
    const template = state.budgets.at(-1)?.categories ?? state.categories
    const seedAmounts = state.budgets.length === 0
    saveBudgetMonth(
      createMonthBudget(
        key,
        seedAmounts ? state.income.netAmount : 0,
        template,
        seedAmounts,
      ),
    )
    setActiveMonth(key)
  }

  const monthName = view.monthKey ? monthLabel(view.monthKey, locale) : ''
  const isCurrentMonth = view.monthKey === currentMonthKey()

  return (
    <div className="animate-fade-up space-y-8">
      <SectionHeader title={t('partition.title')} description={t('partition.subtitle')} />

      {/* Resumen de dinero: la vía rápida al monto, arriba de todo.
          Tocar grande (ingreso) abre la hoja; lo demás solo informa. */}
      <section className="border-b border-border pb-6">
        {view.isVariable ? (
          <div className="mb-4 flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label={t('partition.prevMonth')}
              onClick={() => setActiveMonth(shiftMonth(view.monthKey ?? currentMonthKey(), -1))}
              className="h-11 w-11 rounded-full border border-border bg-surface p-0 hover:border-primary/50"
            >
              <ChevronLeftIcon className="h-4.5 w-4.5" />
            </Button>
            <div className="min-w-0 text-center">
              <p className="truncate text-base font-semibold capitalize text-text">{monthName}</p>
              <p className="mt-0.5 text-xs text-muted">
                {t('partition.totalsIncome')} {formatMoney(totals.income, 0)} · {t('partition.payday')}{' '}
                {formatDate(nextPayday(state.income))}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t('partition.nextMonth')}
              onClick={() => setActiveMonth(shiftMonth(view.monthKey ?? currentMonthKey(), 1))}
              className="h-11 w-11 rounded-full border border-border bg-surface p-0 hover:border-primary/50"
            >
              <ChevronRightIcon className="h-4.5 w-4.5" />
            </Button>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => setIncomeDialogOpen(true)}
          aria-label={`${view.isVariable ? t('partition.monthIncome') : t('partition.netAmount')} · ${t('common.edit')}`}
          className="grid w-full min-h-16 grid-cols-[1fr_auto] items-center gap-x-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left transition hover:border-primary/50"
        >
          <span className="min-w-0">
            <span className="block text-xs text-muted">
              {view.isVariable ? t('partition.monthIncome') : t('partition.netAmount')}
            </span>
            <span
              className={cn(
                'figure block truncate text-[26px] font-semibold leading-tight tracking-tight',
                totals.income > 0 ? 'text-text' : 'text-muted',
              )}
            >
              {formatMoney(totals.income, 0)}
            </span>
            {/* Equivalencias secundarias: línea propia y discreta bajo el
                monto (nunca dentro del número truncado), todas las monedas. */}
            {state.settings.showSecondaryCurrencies &&
            state.settings.secondaryCurrencies.length > 0 ? (
              <span className="mt-0.5 block break-words text-xs leading-relaxed text-muted">
                {state.settings.secondaryCurrencies
                  .map((item) =>
                    formatSecondaryValue(
                      totals.income,
                      item,
                      locale,
                      state.settings.secondaryRounding,
                    ),
                  )
                  .join(' · ')}
              </span>
            ) : null}
          </span>
          <span className="flex shrink-0 items-center gap-1 self-center text-xs font-medium text-primary-strong">
            {t('partition.editIncome')}
            <PencilIcon className="h-3.5 w-3.5" />
          </span>
        </button>

        <dl className="mt-4 grid grid-cols-2 divide-x divide-border">
          <div className="min-w-0 pr-4">
            <dt className="text-xs text-muted">{t('partition.totalsAssigned')}</dt>
            <dd className="figure mt-0.5 truncate text-base font-semibold text-text">
              {formatMoney(totals.assigned, 0)}
            </dd>
          </div>
          <div className="min-w-0 pl-4">
            <dt className="text-xs text-muted">{t('partition.totalsRemaining')}</dt>
            <dd
              className={cn(
                'figure mt-0.5 truncate text-base font-semibold',
                totals.remaining >= 0 ? 'text-success' : 'text-danger',
              )}
            >
              {formatMoney(totals.remaining, 0)}
            </dd>
          </div>
        </dl>
        {totals.income <= 0 ? (
          <p className="mt-2 text-xs text-muted">{t('partition.incomeHint')}</p>
        ) : null}
        {!view.isVariable ? (
          <p className="mt-2 text-xs text-muted">
            {t('partition.payday')}: {formatDate(nextPayday(state.income))}
          </p>
        ) : null}
        {!isCurrentMonth && view.isVariable ? (
          <button
            type="button"
            onClick={() => setActiveMonth(currentMonthKey())}
            className="mt-1 inline-flex min-h-11 items-center text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
          >
            {t('partition.thisMonth')}
          </button>
        ) : null}
      </section>

        {/* Torta */}
        <section className="border-b border-border pb-8">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1 basis-48">
              <h3 className="text-lg font-semibold text-text">{t('partition.chartTitle')}</h3>
              <p className="mt-1 text-xs text-muted">{t('partition.chartHint')}</p>
            </div>
          </div>

          <div className="min-h-72 min-[420px]:min-h-80">
            <IncomeChart
              style={state.settings.chartStyle}
              slices={slices}
              income={totals.income}
              assigned={totals.assigned}
              available={totals.remaining}
              centerValue={formatMoney(totals.assigned, 0)}
              labels={{
                emptyLabel: t('partition.chartEmpty'),
                centerLabel: t('partition.chartCenter'),
                gaugeOf: t('partition.gaugeOf'),
                availableLabel: t('partition.stackedAvailable'),
                otherLabel: t('partition.chartOther'),
              }}
              ariaSummary={slices
                .map((slice) => `${slice.label} ${formatMoney(slice.amount)}`)
                .join(', ')}
              formatAmount={formatMoney}
              formatPercent={formatPercent}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id)}
            />
          </div>
        </section>

      {alerts.length > 0 ? <SmartAlerts alerts={alerts} limit={1} /> : null}

      {/* Categorías */}
      <section className="min-w-0">
        <SectionHeader
          title={t('partition.categories')}
                      action={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                aria-expanded={categoriesOpen}
                aria-label={t('partition.categories')}
                onClick={() => setCategoriesOpen((value) => !value)}
                className="flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted transition hover:bg-surface-2 hover:text-text"
              >
                {categoriesOpen ? t('partition.hideCategories') : t('partition.showCategories')}
                <ChevronDownIcon
                  className={cn('h-3.5 w-3.5 transition-transform', !categoriesOpen && '-rotate-90')}
                />
              </button>
              {view.categories.length > 0 ? (
                <Badge tone={paidCount === view.categories.length ? 'success' : 'neutral'}>
                  {paidCount}/{view.categories.length} {t('partition.paid').toLocaleLowerCase(locale)}
                </Badge>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                icon={<PlusIcon className="h-4 w-4" />}
                onClick={openCreate}
                disabled={needsMonth}
              >
                {t('partition.addCategory')}
              </Button>
            </div>
          }
        />

        {
          categoriesOpen ? (
            <>
        {!needsMonth && (view.categories.length > 0 || linkedEntries.length > 0) ? (
          <div className="mb-5 border-b border-border pb-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((value) => !value)}
                className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-text"
              >
                <SlidersIcon className="h-4 w-4 text-muted" />
                {t('partition.filtersTitle')}
                {activeFilterCount > 0 ? <Badge tone="primary">{activeFilterCount}</Badge> : null}
                <ChevronDownIcon
                  className={cn('h-4 w-4 text-muted transition-transform', filtersOpen && 'rotate-180')}
                />
              </button>
              {filtersActive ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex min-h-11 items-center px-2 text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
                >
                  {t('partition.clearFilters')}
                </button>
              ) : null}
            </div>
            {filtersOpen ? (
            <div className="mt-3 grid gap-2.5 min-[420px]:grid-cols-2">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`${t('common.name')}…`}
                aria-label={t('common.name')}
              />
              <Select
                value={filterPreset}
                onChange={(event) =>
                  setFilterPreset(event.target.value as 'all' | CategoryPreset)
                }
                aria-label={t('partition.filterCategory')}
              >
                <option value="all">{t('partition.allCategories')}</option>
                {presetOptions.map((preset) => (
                  <option key={preset} value={preset}>
                    {t(`presets.${preset}.label`)}
                  </option>
                ))}
              </Select>
              <Select
                value={filterStatus}
                onChange={(event) => setFilterStatus(event.target.value as StatusFilter)}
                aria-label={t('partition.filterStatus')}
              >
                <option value="all">{t('partition.allStatuses')}</option>
                <option value="paid">{t('partition.paid')}</option>
                <option value="pending">{t('partition.pending')}</option>
              </Select>
              <Select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortValue)}
                aria-label={t('partition.sortBy')}
              >
                <option value="date-desc">{t('partition.sortDateDesc')}</option>
                <option value="date-asc">{t('partition.sortDateAsc')}</option>
                <option value="name-asc">{t('partition.sortNameAsc')}</option>
                <option value="name-desc">{t('partition.sortNameDesc')}</option>
                <option value="amount-desc">{t('partition.sortAmountDesc')}</option>
                <option value="amount-asc">{t('partition.sortAmountAsc')}</option>
              </Select>
            </div>
            ) : null}
          </div>
        ) : null}

        {needsMonth ? (
          <EmptyState
            title={t('partition.monthMissingTitle')}
            description={t('partition.monthMissingText')}
            action={
              <Button onClick={createSelectedMonth} icon={<PlusIcon className="h-4 w-4" />}>
                {t('partition.createMonthBudget', { month: monthName })}
              </Button>
            }
          />
        ) : view.categories.length === 0 && linkedEntries.length === 0 ? (
          <EmptyState
            title={t('partition.emptyTitle')}
            description={t('partition.emptyText')}
            action={
              <Button onClick={openCreate} icon={<PlusIcon className="h-4 w-4" />}>
                {t('partition.addFirst')}
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">{t('partition.filteredEmpty')}</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {rows.map((row) =>
              row.kind === 'category' ? (
                <CategoryRow
                  key={row.id}
                  category={row.category}
                  share={
                    totals.assigned > 0 ? Math.max(0, row.category.amount) / totals.assigned : 0
                  }
                  onEdit={() => openEdit(row.category.id)}
                  onAmount={(value) => saveCategory({ ...row.category, amount: value })}
                  onTogglePaid={() => togglePaid(row.category)}
                />
              ) : (
                <LinkedSavingsRow
                  key={row.id}
                  entry={row.entry}
                  onOpen={() => navigate('savings')}
                />
              ),
            )}
          </ul>
        )}

        {linkedEntries.length > 0 ? (
          <div className="mt-6 flex items-start gap-2.5 border-t border-border pt-5 text-sm leading-relaxed text-muted">
            <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
            <p>
              <span className="font-semibold text-text">{t('partition.linkedSavings')}:</span>{' '}
              <span className="figure font-semibold text-text">{formatMoney(linkedTotal)}</span>.{' '}
              {t('partition.linkedSavingsHint')}
            </p>
          </div>
        ) : null}
            </>
          ) : null
        }

      </section>

      <section className="border-t border-border pt-6">
        <button
          type="button"
          aria-expanded={configOpen}
          onClick={() => setConfigOpen((value) => !value)}
          className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
        >
          <span>
            <span className="block text-base font-semibold text-text">
              {t('partition.incomeAndDates')}
            </span>
            <span className="mt-0.5 block text-xs text-muted">
              {state.settings.budgetMode === 'variable'
                ? t('partition.modeVariable')
                : t('partition.modeFixed')}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-primary-strong">
              {t('common.edit')}
            </span>
            <ChevronDownIcon
              className={cn('h-5 w-5 text-muted transition-transform', configOpen && 'rotate-180')}
            />
          </span>
        </button>
        {configOpen ? (
          <div className="mt-6 space-y-6">
      {/* Modo de presupuesto: una fila abierta, sin caja. */}
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text">{t('partition.mode')}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {state.settings.budgetMode === 'variable'
              ? t('partition.modeVariableHint')
              : t('partition.modeFixedHint')}
          </p>
        </div>
        <SegmentedControl
          value={state.settings.budgetMode}
          onChange={handleModeChange}
          ariaLabel={t('partition.mode')}
          options={[
            {
              value: 'fixed',
              label: t('partition.modeFixed'),
              icon: <WalletIcon className="h-4 w-4" />,
            },
            {
              value: 'variable',
              label: t('partition.modeVariable'),
              icon: <CalendarIcon className="h-4 w-4" />,
            },
          ]}
        />
      </div>

        {/* Ingreso / mes */}
        <div className="space-y-5">
          {view.isVariable ? (
            <>
              {view.month ? (
                <>
                  <Field
                    label={t('partition.monthIncome')}
                    htmlFor="month-income"
                    hint={t('partition.netAmountHint')}
                  >
                    <AffixedInput
                      id="month-income"
                      inputMode="decimal"
                      prefix={currencySymbol}
                      value={monthIncome.value}
                      onChange={monthIncome.onChange}
                      placeholder="0"
                    />
                  </Field>

                  <div className="border-t border-border pt-3 text-sm text-muted">
                    {t('partition.payday')}:{' '}
                    <span className="font-medium text-text">
                      {formatDate(nextPayday(state.income))}
                    </span>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-3 min-h-11 text-danger hover:bg-danger-soft hover:text-on-danger-soft"
                    icon={<TrashIcon className="h-4 w-4" />}
                    onClick={() => setRemoveMonthOpen(true)}
                  >
                    {t('partition.removeMonth')}
                  </Button>
                </>
              ) : (
                <div className="border-l-2 border-dashed border-border py-1 pl-4">
                  <p className="text-sm font-semibold text-text">{t('partition.monthMissingTitle')}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {t('partition.monthMissingText')}
                  </p>
                  <Button
                    size="sm"
                    className="mt-3"
                    icon={<PlusIcon className="h-4 w-4" />}
                    onClick={createSelectedMonth}
                  >
                    {t('partition.createMonthBudget', { month: monthName })}
                  </Button>
                </div>
              )}

              <div className="border-t border-border pt-3">
                <p className="text-sm font-medium text-text">{t('partition.referenceCalendar')}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  {t('partition.referenceHint')}
                </p>
                <div className="mt-3 space-y-3">
                  <Field label={t('partition.payFrequency')} htmlFor="pay-frequency">
                    <Select
                      id="pay-frequency"
                      value={state.income.payFrequency}
                      onChange={(event) =>
                        setIncome({ payFrequency: event.target.value as PayFrequency })
                      }
                    >
                      <option value="weekly">{t('partition.frequencyWeekly')}</option>
                      <option value="biweekly">{t('partition.frequencyBiweekly')}</option>
                      <option value="monthly">{t('partition.frequencyMonthly')}</option>
                      <option value="custom">{t('partition.frequencyCustom')}</option>
                    </Select>
                  </Field>

                  {state.income.payFrequency === 'custom' ? (
                    <Field label={t('partition.customInterval')} htmlFor="custom-interval">
                      <Input
                        id="custom-interval"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={365}
                        value={customInterval.value}
                        onChange={customInterval.onChange}
                      />
                    </Field>
                  ) : null}

                  <Field label={t('partition.payday')} htmlFor="payday-date">
                    <Input
                      id="payday-date"
                      type="date"
                      value={state.income.paydayDate}
                      onChange={(event) => setIncome({ paydayDate: event.target.value })}
                    />
                  </Field>
                </div>
              </div>
            </>
          ) : (
            <>

              <Field
                label={t('partition.netAmount')}
                htmlFor="net-amount"
                hint={t('partition.netAmountHint')}
              >
                <AffixedInput
                  id="net-amount"
                  inputMode="decimal"
                  prefix={currencySymbol}
                  value={netAmount.value}
                  onChange={netAmount.onChange}
                  placeholder="0"
                />
              </Field>

              <Field label={t('partition.payFrequency')} htmlFor="pay-frequency">
                <Select
                  id="pay-frequency"
                  value={state.income.payFrequency}
                  onChange={(event) =>
                    setIncome({ payFrequency: event.target.value as PayFrequency })
                  }
                >
                  <option value="weekly">{t('partition.frequencyWeekly')}</option>
                  <option value="biweekly">{t('partition.frequencyBiweekly')}</option>
                  <option value="monthly">{t('partition.frequencyMonthly')}</option>
                  <option value="custom">{t('partition.frequencyCustom')}</option>
                </Select>
              </Field>

              {state.income.payFrequency === 'custom' ? (
                <Field label={t('partition.customInterval')} htmlFor="custom-interval">
                  <Input
                    id="custom-interval"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={365}
                    value={customInterval.value}
                    onChange={customInterval.onChange}
                  />
                </Field>
              ) : null}

              <Field
                label={t('partition.payday')}
                htmlFor="payday-date"
                hint={t('partition.paydayHint')}
              >
                <Input
                  id="payday-date"
                  type="date"
                  value={state.income.paydayDate}
                  onChange={(event) => setIncome({ paydayDate: event.target.value })}
                />
              </Field>

              <div className="border-t border-border pt-3 text-sm text-muted">
                {t('partition.payday')}:{' '}
                <span className="font-medium text-text">
                  {formatDate(nextPayday(state.income))}
                </span>
              </div>
            </>
          )}
        </div>

          </div>
        ) : null}
      </section>

      {/* Ingreso rápido desde la barra de mes: una hoja enfocada, sin salir
          de la gráfica ni abrir toda la configuración. */}
      <Modal
        open={incomeDialogOpen}
        onClose={() => setIncomeDialogOpen(false)}
        title={view.isVariable ? t('partition.monthIncome') : t('partition.netAmount')}
        description={t('partition.netAmountHint')}
        size="sm"
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setIncomeDialogOpen(false)}>{t('common.close')}</Button>
          </div>
        }
      >
        {needsMonth ? (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-text">{t('partition.monthMissingTitle')}</p>
            <p className="text-sm leading-relaxed text-muted">{t('partition.monthMissingText')}</p>
            <Button
              icon={<PlusIcon className="h-4 w-4" />}
              onClick={() => {
                createSelectedMonth()
                setIncomeDialogOpen(false)
              }}
            >
              {t('partition.createMonthBudget', { month: monthName })}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <AffixedInput
              id="month-income-dialog"
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              inputMode="decimal"
              prefix={currencySymbol}
              value={view.isVariable ? monthIncome.value : netAmount.value}
              onChange={view.isVariable ? monthIncome.onChange : netAmount.onChange}
              placeholder="0"
              aria-label={view.isVariable ? t('partition.monthIncome') : t('partition.netAmount')}
              className="h-12 text-lg"
            />
            <p className="border-t border-border pt-3 text-sm text-muted">
              {t('partition.payday')}:{' '}
              <span className="font-medium text-text">{formatDate(nextPayday(state.income))}</span>
            </p>
          </div>
        )}
      </Modal>

      <CategoryDialog
        open={dialogOpen}
        category={editing}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        onRemove={handleRemove}
      />

      <Modal
        open={removeMonthOpen}
        onClose={() => setRemoveMonthOpen(false)}
        title={t('partition.removeMonth')}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRemoveMonthOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (view.monthKey) removeBudgetMonth(view.monthKey)
                setRemoveMonthOpen(false)
              }}
            >
              {t('common.delete')}
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          {t('partition.removeMonthConfirm', { month: monthName })}
        </p>
      </Modal>
    </div>
  )
}
