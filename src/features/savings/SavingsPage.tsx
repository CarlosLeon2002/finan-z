import { useState } from 'react'
import { useI18n } from '../../app/i18n'
import { useAppState } from '../../app/state'
import { resolveBudget } from '../../domain/budget'
import { buildSmartAlerts } from '../../domain/insights'
import { SAVINGS_METHODS } from '../../domain/methods'
import { findObjective } from '../../domain/objectives'
import { computeGoal } from '../../domain/savings'
import { ProgressRing } from '../../charts/ProgressRing'
import { TERM_LABEL_KEY } from '../../i18n/keys'
import { cn } from '../../lib/cn'
import type { SavingsGoal } from '../../types'
import { Button } from '../../components/ui/Button'
import { SectionHeader } from '../../components/ui/Card'
import { Badge, Chip, EmptyState, ProgressBar } from '../../components/ui/Feedback'
import { CheckIcon, PencilIcon, PlusIcon } from '../../components/ui/Icon'
import { SmartAlerts } from '../../components/finance/SmartAlerts'
import { GoalDetailDialog } from './GoalDetailDialog'
import { GoalDialog } from './GoalDialog'
import { describePerPeriod } from './periodText'

interface GoalShowProps {
  goal: SavingsGoal
  onOpen: () => void
  onEdit: () => void
}

function useGoalView(goal: SavingsGoal) {
  const i18n = useI18n()
  const { t, formatDate } = i18n
  const math = computeGoal(goal)
  const objective = findObjective(goal.objective)
  const isComplete = math.target > 0 && math.currentSaved >= math.target
  const tone: 'success' | 'danger' | 'warning' = isComplete || math.isOnTrack
    ? 'success'
    : math.isOverdue
      ? 'danger'
      : 'warning'
  const dueText = isComplete
    ? null
    : math.isOverdue
      ? t('savings.overdue')
      : math.daysLeft === 1
        ? t('savings.daysLeftOne')
        : t('savings.daysLeft', { days: math.daysLeft })
  return { i18n, t, formatDate, math, objective, isComplete, tone, dueText }
}

/**
 * La meta más próxima, abierta en la página: cifra grande, barra y tres datos.
 * Sin caja ni sombra; la separa el aire y un filete inferior.
 */
function FeaturedGoal({ goal, onOpen, onEdit }: GoalShowProps) {
  const { i18n, t, formatDate, math, objective, isComplete, tone } = useGoalView(goal)
  const { formatMoney, formatPercent } = i18n

  const stats = isComplete
    ? null
    : [
        { label: t('savings.falta'), value: formatMoney(math.remaining, 0) },
        { label: t('savings.perPeriod'), value: formatMoney(math.requiredPerPeriod, 0) },
        { label: t('savings.deadline'), value: formatDate(math.endDate) },
      ]

  return (
    <section aria-label={goal.title} className="border-b border-border pb-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{t(objective.titleKey)}</p>
          <h3 className="mt-1 truncate text-xl font-semibold text-text">{goal.title}</h3>
        </div>
        <button
          type="button"
          aria-label={t('common.edit')}
          onClick={onEdit}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text"
        >
          <PencilIcon className="h-4.5 w-4.5" />
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-x-3 gap-y-1">
        <span className="figure text-4xl font-semibold leading-none text-text sm:text-5xl">
          {formatMoney(math.currentSaved, 0)}
        </span>
        <span className="mb-1 text-sm text-muted">
          {t('savings.targetLine')} {formatMoney(math.target, 0)}
        </span>
        <span
          className={cn(
            'figure mb-1 ml-auto text-lg font-semibold',
            isComplete ? 'text-success' : 'text-primary-strong',
          )}
        >
          {formatPercent(math.progress)}
        </span>
      </div>

      <ProgressBar value={math.progress} tone={tone} className="mt-4 h-2.5" label={goal.title} />

      {stats ? (
        <dl className="mt-7 grid grid-cols-3 divide-x divide-border border-y border-border py-4">
          {stats.map((stat, index) => (
            <div key={stat.label} className={cn('min-w-0 px-3', index === 0 && 'pl-0', index === stats.length - 1 && 'pr-0 text-right')}>
              <dt className="truncate text-xs text-muted">{stat.label}</dt>
              <dd className="figure mt-1 break-words text-sm font-semibold text-text">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-6 flex items-start gap-2 text-sm leading-relaxed text-on-success-soft">
          <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
          {t('savings.completedHint')}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Badge tone={tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'primary'}>
          {isComplete ? t('savings.completedBadge') : t(TERM_LABEL_KEY[math.term])}
        </Badge>
        <Button size="sm" variant="secondary" onClick={onOpen}>
          {t('savings.openDetail')}
        </Button>
      </div>

      {isComplete ? null : (
        <p className="mt-3 text-sm leading-relaxed text-muted">{describePerPeriod(i18n, math)}</p>
      )}
    </section>
  )
}

/** Fila de lista para las demás metas: anillo, título, monto y acción. */
function GoalRow({ goal, onOpen, onEdit }: GoalShowProps) {
  const { t, math, objective, isComplete, tone, dueText } = useGoalView(goal)
  const { formatMoney, formatPercent } = useI18n()

  return (
    <li className="flex items-center gap-3.5 py-4">
      <ProgressRing
        value={math.progress}
        size={42}
        strokeWidth={4}
        className={tone === 'danger' ? 'text-danger' : tone === 'success' ? 'text-success' : 'text-warning'}
      >
        {isComplete ? (
          <CheckIcon className="h-4 w-4" strokeWidth={2.4} />
        ) : (
          <span className="text-base leading-none">{objective.emoji}</span>
        )}
      </ProgressRing>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-text">{goal.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted">
          {[t(objective.titleKey), dueText].filter(Boolean).join(' · ')}
        </p>
      </div>

      {/* Editar siempre visible en móvil (antes solo en escritorio); monto y
          detalle se apilan a la derecha para no estrangular el título. */}
      <button
        type="button"
        aria-label={t('common.edit')}
        onClick={onEdit}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text"
      >
        <PencilIcon className="h-4 w-4" />
      </button>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <p className="figure text-[15px] font-semibold text-text">{formatMoney(math.currentSaved, 0)}</p>
        <p className="text-xs text-muted">{formatPercent(math.progress)}</p>
        <Button size="sm" variant="ghost" onClick={onOpen} className="shrink-0 px-3">
          {t('savings.openDetail')}
        </Button>
      </div>
    </li>
  )
}

/** Sección de metas: destacada, lista, alta/edición y catálogo de métodos. */
export function SavingsPage() {
  const { t, formatMoney, formatPercent } = useI18n()
  const { state, saveGoal, removeGoal } = useAppState()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [showCatalog, setShowCatalog] = useState(false)
  const [showAllMethods, setShowAllMethods] = useState(false)
  const [goalFilter, setGoalFilter] = useState<'all' | 'active' | 'overdue' | 'complete'>('all')

  const view = resolveBudget(state)
  const alerts = buildSmartAlerts(state, view, {
    money: formatMoney,
    percent: formatPercent,
  }).filter((alert) => alert.scope === 'goal')

  const detailGoal = state.goals.find((goal) => goal.id === detailId) ?? null
  const goals = state.goals
    .map((goal) => ({ goal, math: computeGoal(goal) }))
    .sort((a, b) => a.math.endDate.getTime() - b.math.endDate.getTime())
    .map(({ goal }) => goal)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (goal: SavingsGoal) => {
    setEditing(goal)
    setFormOpen(true)
  }

  const handleSave = (goal: SavingsGoal) => {
    saveGoal(goal)
    setFormOpen(false)
  }

  const handleRemove = (id: string) => {
    removeGoal(id)
    if (detailId === id) setDetailId(null)
  }

  const shownGoals = goals.filter((goal) => {
    if (goalFilter === 'all') return true
    const math = computeGoal(goal)
    const complete = math.target > 0 && math.currentSaved >= math.target
    if (goalFilter === 'complete') return complete
    if (complete) return false
    return goalFilter === 'overdue' ? math.isOverdue : !math.isOverdue
  })
  const [featured, ...rest] = shownGoals

  return (
    <div className="animate-fade-up space-y-8">
      <SectionHeader
        title={t('savings.title')}
        description={t('savings.subtitle')}
        action={
          <Button icon={<PlusIcon className="h-4 w-4" />} onClick={openCreate}>
            {t('savings.newGoal')}
          </Button>
        }
      />

      {alerts.length > 0 ? (
        <section aria-labelledby="savings-alerts" className="-mt-4">
          <h2 id="savings-alerts" className="mb-3 text-sm font-medium text-text">
            {t('dashboard.alertsTitle')}
          </h2>
          <SmartAlerts alerts={alerts} scope="goal" limit={2} />
        </section>
      ) : null}

      {goals.length === 0 ? (
        <EmptyState
          title={t('savings.emptyTitle')}
          description={t('savings.emptyText')}
          action={
            <Button icon={<PlusIcon className="h-4 w-4" />} onClick={openCreate}>
              {t('savings.createFirst')}
            </Button>
          }
        />
      ) : (
        <>
          {/* Filtro compacto: una sola fila de chips con desplazamiento lateral. */}
          <div
            className="no-scrollbar -mx-4 -mt-4 flex gap-2 overflow-x-auto px-4 pb-1"
            role="group"
            aria-label={t('dashboard.goalsTitle')}
          >
            <Chip selected={goalFilter === 'all'} onClick={() => setGoalFilter('all')} className="shrink-0">
              {t('savings.filterAll')}
            </Chip>
            <Chip selected={goalFilter === 'active'} onClick={() => setGoalFilter('active')} className="shrink-0">
              {t('savings.filterActive')}
            </Chip>
            <Chip selected={goalFilter === 'overdue'} onClick={() => setGoalFilter('overdue')} className="shrink-0">
              {t('savings.filterOverdue')}
            </Chip>
            <Chip selected={goalFilter === 'complete'} onClick={() => setGoalFilter('complete')} className="shrink-0">
              {t('savings.filterComplete')}
            </Chip>
          </div>

          {featured ? (
            <>
              <FeaturedGoal
                goal={featured}
                onOpen={() => setDetailId(featured.id)}
                onEdit={() => openEdit(featured)}
              />

              {rest.length > 0 ? (
                <section aria-label={t('dashboard.goalsTitle')}>
                  <h3 className="text-sm font-medium text-muted">{t('dashboard.goalsTitle')}</h3>
                  <ul className="mt-2 divide-y divide-border border-b border-border">
                    {rest.map((goal) => (
                      <GoalRow
                        key={goal.id}
                        goal={goal}
                        onOpen={() => setDetailId(goal.id)}
                        onEdit={() => openEdit(goal)}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          ) : (
            <p className="py-8 text-center text-sm text-muted">{t('savings.filteredEmpty')}</p>
          )}
        </>
      )}

      {/* Catálogo de métodos, en texto corrido: se lee, no se “expande” en tarjetas. */}
      <section className="border-t border-border pt-8" aria-labelledby="savings-methods">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-60">
            <h2 id="savings-methods" className="text-lg font-semibold tracking-tight text-text">
              {t('savings.methodsCatalog')}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
              {t('savings.methodsCatalogHint')}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={showCatalog}
            onClick={() => {
              if (!showCatalog) setShowCatalog(true)
              else if (!showAllMethods) setShowAllMethods(true)
              else {
                setShowCatalog(false)
                setShowAllMethods(false)
              }
            }}
          >
            {showCatalog && showAllMethods ? t('common.close') : t('savings.allMethods')}
          </Button>
        </div>

        {showCatalog ? (
          <ul className="mt-3 divide-y divide-border/70">
            {SAVINGS_METHODS.slice(0, showAllMethods ? SAVINGS_METHODS.length : 3).map((method) => (
              <li key={method.id} className="py-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-[15px] font-medium text-text">{t(method.titleKey)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {method.horizons.map((horizon) => (
                      <Badge key={horizon} tone="neutral">
                        {t(TERM_LABEL_KEY[horizon])}
                      </Badge>
                    ))}
                  </div>
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                  {t(method.summaryKey)}
                </p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted">
                  <span className="font-medium text-text">{t('savings.methodSource')}:</span>{' '}
                  {t(method.sourceKey)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">{t('savings.recommendedHint')}</p>
        )}
      </section>

      <GoalDialog
        open={formOpen}
        goal={editing}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      <GoalDetailDialog
        open={detailGoal !== null}
        goal={detailGoal}
        onClose={() => setDetailId(null)}
        onRemove={handleRemove}
      />
    </div>
  )
}
