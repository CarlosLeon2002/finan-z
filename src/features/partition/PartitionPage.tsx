import { useState } from 'react'
import { useI18n } from '../../app/i18n'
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
import type {
  BudgetMode,
  CategoryPreset,
  ExpenseCategory,
  PayFrequency,
} from '../../types'
import { AnimatedNumber } from '../../components/ui/AnimatedNumber'
import { Button } from '../../components/ui/Button'
import { Card, SectionHeader } from '../../components/ui/Card'
import { AffixedInput, Field, Input, Select } from '../../components/ui/Field'
import { Badge, EmptyState } from '../../components/ui/Feedback'
import { Modal } from '../../components/ui/Modal'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import {
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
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
  onRemove: () => void
  onAmount: (value: number) => void
  onTogglePaid: () => void
}

function CategoryRow({
  category,
  share,
  onEdit,
  onRemove,
  onAmount,
  onTogglePaid,
}: CategoryRowProps) {
  const { t, formatPercent, formatDate, currencySymbol } = useI18n()
  const amount = useNumberInput(category.amount, onAmount)

  const label = category.label || t(`presets.${category.preset}.label`)

  return (
    <li
      data-row="category"
      data-category-id={category.id}
      className={cn(
        'rounded-2xl border p-3 transition-colors',
        category.paid
          ? 'border-success/30 bg-success-soft/40'
          : category.amount > 0
            ? 'border-border bg-surface'
            : 'border-dashed border-border',
      )}
    >
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onTogglePaid}
          aria-pressed={category.paid}
          aria-label={category.paid ? t('partition.markPending') : t('partition.markPaid')}
          title={category.paid ? t('partition.markPending') : t('partition.markPaid')}
          className={cn(
            'grid h-6 w-6 shrink-0 place-items-center rounded-full border transition',
            category.paid
              ? 'border-success bg-success text-white shadow-sm shadow-success/30'
              : 'border-border bg-surface text-transparent hover:border-primary hover:text-primary/40',
          )}
        >
          <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.8} />
        </button>

        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg"
          style={{ backgroundColor: `${category.color}26` }}
        >
          {category.emoji}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text">{label}</p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span className="truncate">{t(`presets.${category.preset}.hint`)}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <CalendarIcon className="h-3 w-3" />
              {formatDate(category.date)}
            </span>
          </p>
        </div>

        <Badge tone={category.paid ? 'success' : 'warning'} className="shrink-0">
          {category.paid ? t('partition.paid') : t('partition.pending')}
        </Badge>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <AffixedInput
          inputMode="decimal"
          prefix={currencySymbol}
          value={amount.value}
          onChange={amount.onChange}
          placeholder="0"
          aria-label={`${label} · ${t('common.amount')}`}
          className="h-10"
        />
        <span className="w-12 shrink-0 text-right text-sm font-medium text-muted">
          {formatPercent(share)}
        </span>
        <button
          type="button"
          onClick={onEdit}
          aria-label={t('partition.editCategory')}
          className="shrink-0 rounded-xl p-2 text-muted transition hover:bg-surface-2 hover:text-text"
        >
          <PencilIcon className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('partition.removeCategory')}
          className="shrink-0 rounded-xl p-2 text-muted transition hover:bg-danger-soft hover:text-on-danger-soft"
        >
          <TrashIcon className="h-4.5 w-4.5" />
        </button>
      </div>
    </li>
  )
}

interface LinkedSavingsRowProps {
  entry: LinkedSavingsEntry
}

/** Aporte de ahorro mostrado como movimiento bloqueado (se edita en Ahorrar). */
function LinkedSavingsRow({ entry }: LinkedSavingsRowProps) {
  const { t, formatDate, formatMoney } = useI18n()

  return (
    <li
      data-row="savings"
      data-goal-id={entry.goalId}
      className="rounded-2xl border border-dashed border-primary/30 bg-primary-soft/25 p-3"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface text-primary-strong">
          <LockIcon className="h-3.5 w-3.5" />
        </span>
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg"
          style={{ backgroundColor: `${entry.color}26` }}
        >
          {entry.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text">{entry.label}</p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span>{formatDate(entry.date)}</span>
            <span aria-hidden="true">·</span>
            <span>{t('partition.lockedEntry')}</span>
          </p>
        </div>
        <Badge tone="success" className="shrink-0">
          {t('partition.linkedBadge')}
        </Badge>
      </div>
      <div className="mt-2 flex items-center justify-end">
        <span className="figure text-sm font-semibold text-text">
          {formatMoney(entry.amount)}
        </span>
      </div>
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
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [removeMonthOpen, setRemoveMonthOpen] = useState(false)
  const [filterPreset, setFilterPreset] = useState<'all' | CategoryPreset>('all')
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortValue>('date-desc')
  const [search, setSearch] = useState('')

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
    setIncome({ netAmount: value }),
  )
  const customInterval = useNumberInput(state.income.customIntervalDays, (value) =>
    setIncome({ customIntervalDays: Math.max(1, Math.round(value)) }),
  )
  const monthIncome = useNumberInput(view.income, (value) => {
    if (!view.month) return
    saveBudgetMonth({ ...view.month, income: Math.max(0, value) })
  })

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
    <div className="animate-fade-up space-y-4">
      <SectionHeader title={t('partition.title')} description={t('partition.subtitle')} />

      {/* Modo de presupuesto */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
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
          className="sm:w-auto"
        />
      </Card>

      {alerts.length > 0 ? <SmartAlerts alerts={alerts} limit={2} /> : null}

      <section className="grid gap-4 lg:grid-cols-3">
        {/* Ingreso / mes */}
        <Card className="space-y-4 p-5">
          {view.isVariable ? (
            <>
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-2 p-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('partition.prevMonth')}
                  onClick={() => setActiveMonth(shiftMonth(view.monthKey ?? currentMonthKey(), -1))}
                  className="px-2.5"
                >
                  <ChevronLeftIcon className="h-4.5 w-4.5" />
                </Button>
                <div className="min-w-0 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    {t('partition.monthBudget')}
                  </p>
                  <p className="truncate text-sm font-semibold capitalize text-text">{monthName}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('partition.nextMonth')}
                  onClick={() => setActiveMonth(shiftMonth(view.monthKey ?? currentMonthKey(), 1))}
                  className="px-2.5"
                >
                  <ChevronRightIcon className="h-4.5 w-4.5" />
                </Button>
              </div>

              {!isCurrentMonth ? (
                <button
                  type="button"
                  onClick={() => setActiveMonth(currentMonthKey())}
                  className="mx-auto block text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
                >
                  {t('partition.thisMonth')}
                </button>
              ) : null}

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

                  <div className="rounded-xl bg-surface-2 px-3.5 py-3 text-sm text-muted">
                    {t('partition.payday')}:{' '}
                    <span className="font-medium text-text">
                      {formatDate(nextPayday(state.income))}
                    </span>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-3 text-danger hover:bg-danger-soft hover:text-on-danger-soft"
                    icon={<TrashIcon className="h-4 w-4" />}
                    onClick={() => setRemoveMonthOpen(true)}
                  >
                    {t('partition.removeMonth')}
                  </Button>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-border p-4 text-center">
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
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                  {t('partition.referenceCalendar')}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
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
              <h3 className="text-sm font-semibold text-text">{t('partition.incomeTitle')}</h3>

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

              <div className="rounded-xl bg-surface-2 px-3.5 py-3 text-sm text-muted">
                {t('partition.payday')}:{' '}
                <span className="font-medium text-text">
                  {formatDate(nextPayday(state.income))}
                </span>
              </div>
            </>
          )}
        </Card>

        {/* Torta */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1 basis-48">
              <h3 className="text-sm font-semibold text-text">{t('partition.chartTitle')}</h3>
              <p className="mt-1 text-xs text-muted">
                {view.isVariable ? monthName : t('partition.categoriesHint')}
              </p>
            </div>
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

          <div className="h-64 sm:h-80">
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

          <div className="mt-4 border-t border-border pt-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3 sm:text-center">
              <div className="flex items-center justify-between gap-3 sm:block">
                <p className="text-xs text-muted">{t('partition.totalsIncome')}</p>
                <p className="figure text-sm font-semibold text-text">
                  <AnimatedNumber value={totals.income} format={formatMoney} />
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:block">
                <p className="text-xs text-muted">{t('partition.totalsAssigned')}</p>
                <p className="figure text-sm font-semibold text-primary-strong">
                  <AnimatedNumber value={totals.assigned} format={formatMoney} />
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:block">
                <p className="text-xs text-muted">{t('partition.totalsRemaining')}</p>
                <p
                  className={cn(
                    'figure text-sm font-semibold',
                    totals.remaining >= 0 ? 'text-success' : 'text-danger',
                  )}
                >
                  <AnimatedNumber value={totals.remaining} format={formatMoney} />
                </p>
              </div>
            </div>
          </div>

          {totals.isOverBudget ? (
            <p className="mt-3 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-on-danger-soft">
              {t('partition.overBudget', {
                amount: formatMoney(totals.assigned - totals.income),
              })}
            </p>
          ) : null}
        </Card>
      </section>

      {/* Categorías */}
      <Card className="p-5">
        <SectionHeader
          title={t('partition.categories')}
          description={view.isVariable ? monthName : t('partition.categoriesHint')}
          action={
            <div className="flex flex-wrap items-center justify-end gap-2">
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

        {!needsMonth && (view.categories.length > 0 || linkedEntries.length > 0) ? (
          <div className="mb-4 rounded-2xl border border-border bg-surface-2/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                {t('partition.filtersTitle')}
              </p>
              {filtersActive ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
                >
                  {t('partition.clearFilters')}
                </button>
              ) : null}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`${t('common.name')}…`}
                aria-label={t('common.name')}
                className="h-10"
              />
              <Select
                value={filterPreset}
                onChange={(event) =>
                  setFilterPreset(event.target.value as 'all' | CategoryPreset)
                }
                aria-label={t('partition.filterCategory')}
                className="h-10"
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
                className="h-10"
              >
                <option value="all">{t('partition.allStatuses')}</option>
                <option value="paid">{t('partition.paid')}</option>
                <option value="pending">{t('partition.pending')}</option>
              </Select>
              <Select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortValue)}
                aria-label={t('partition.sortBy')}
                className="h-10"
              >
                <option value="date-desc">{t('partition.sortDateDesc')}</option>
                <option value="date-asc">{t('partition.sortDateAsc')}</option>
                <option value="name-asc">{t('partition.sortNameAsc')}</option>
                <option value="name-desc">{t('partition.sortNameDesc')}</option>
                <option value="amount-desc">{t('partition.sortAmountDesc')}</option>
                <option value="amount-asc">{t('partition.sortAmountAsc')}</option>
              </Select>
            </div>
          </div>
        ) : null}

        {needsMonth ? (
          <EmptyState
            emoji="🗓️"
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
            emoji="🥧"
            title={t('partition.emptyTitle')}
            description={t('partition.emptyText')}
            action={
              <Button onClick={openCreate} icon={<PlusIcon className="h-4 w-4" />}>
                {t('partition.addFirst')}
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
            {t('partition.filteredEmpty')}
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) =>
              row.kind === 'category' ? (
                <CategoryRow
                  key={row.id}
                  category={row.category}
                  share={
                    totals.assigned > 0 ? Math.max(0, row.category.amount) / totals.assigned : 0
                  }
                  onEdit={() => openEdit(row.category.id)}
                  onRemove={() => handleRemove(row.category.id)}
                  onAmount={(value) => saveCategory({ ...row.category, amount: value })}
                  onTogglePaid={() => togglePaid(row.category)}
                />
              ) : (
                <LinkedSavingsRow key={row.id} entry={row.entry} />
              ),
            )}
          </ul>
        )}

        {linkedEntries.length > 0 ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary-soft/25 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
            <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
            <p>
              <span className="font-semibold text-text">{t('partition.linkedSavings')}:</span>{' '}
              <span className="figure font-semibold text-text">{formatMoney(linkedTotal)}</span>.{' '}
              {t('partition.linkedSavingsHint')}
            </p>
          </div>
        ) : null}
      </Card>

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
