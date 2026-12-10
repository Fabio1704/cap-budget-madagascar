import { ArrowDownLeft, ArrowDownRight, ArrowRight, ArrowUpRight, Plus, Sparkles, Target } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { CashflowChart, CategoryBars } from '../components/charts'
import { TransactionForm } from '../components/forms'
import { Button, Card, PageHeader, Progress, Skeleton, useToast } from '../components/ui'
import { api, useApiMutation, useMe, useOverview } from '../lib/api'
import { cx } from '../lib/cx'
import { money, monthLabel, monthValue, percent, shortDate } from '../lib/format'

function Delta({ value, invert }: { value: number | null; invert?: boolean }) {
  if (value === null) return null
  const up = value >= 0
  const good = invert ? !up : up
  return (
    <span className={cx('inline-flex items-center font-medium', good ? 'text-success' : 'text-danger')}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {Math.abs(percent(value))} %
    </span>
  )
}

const ratio = (current: number, previous: number) => (previous > 0 ? (current - previous) / previous : null)

export function Overview() {
  const { data, isLoading } = useOverview()
  const { data: me } = useMe()
  const [creating, setCreating] = useState(false)
  const toast = useToast()
  const loadSample = useApiMutation(() => api('/workspace/reset', { method: 'POST' }), ['overview', 'transactions', 'categories', 'goals', 'search'], {
    onSuccess: () => toast('Données d’exemple chargées'),
  })

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'
  const first = me?.user.name?.split(' ')[0]

  const kpis: { label: string; value: string; sub: ReactNode }[] = data
    ? [
        { label: 'Revenus du mois', value: money(data.kpis.income), sub: <span>Ce mois-ci</span> },
        {
          label: 'Dépenses du mois',
          value: money(data.kpis.expense),
          sub: (
            <>
              <Delta value={ratio(data.kpis.expense, data.kpis.expenseLast)} invert />
              <span>vs mois dernier</span>
            </>
          ),
        },
        {
          label: 'Épargne du mois',
          value: money(data.kpis.savings),
          sub: (
            <>
              <Delta value={ratio(data.kpis.savings, data.kpis.savingsLast)} />
              <span>vs mois dernier</span>
            </>
          ),
        },
        { label: 'Taux d’épargne', value: `${percent(data.kpis.savingsRate)} %`, sub: <span>Des revenus gardés</span> },
      ]
    : []

  const goals = data ? [...data.goals].sort((a, b) => b.saved / Math.max(1, b.target) - a.saved / Math.max(1, a.target)).slice(0, 3) : []
  const categories = data ? [...data.categories].filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 6) : []

  return (
    <div className="mx-auto max-w-[1200px] p-5 sm:p-8">
      <PageHeader
        title={`${greeting}${first ? `, ${first}` : ''}`}
        subtitle={`${monthLabel(monthValue())} — vos dépenses, votre épargne et vos objectifs.`}
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            Ajouter
          </Button>
        }
      />

      {data && data.recentTransactions.length === 0 && data.goals.length === 0 && (
        <Card className="mt-6 border border-accent/20 bg-accent-soft/30 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-lg">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                <Sparkles className="size-4 text-accent" />
                Votre espace est prêt
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                {me?.capabilities.auth === 'demo'
                  ? 'Sans compte : ce que vous saisissez est enregistré pour ce navigateur, en privé. Créez un compte pour garder ces données et les retrouver sur un autre appareil.'
                  : 'Ajoutez votre première transaction pour voir vos chiffres du mois.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus />
                Ajouter une dépense
              </Button>
              <Button onClick={() => loadSample.mutate(undefined)} loading={loadSample.isPending}>
                Charger un exemple
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className={cx('grid grid-cols-2 gap-3 lg:grid-cols-4', data ? 'mt-3' : 'mt-6')}>
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[112px] rounded-card" />)
          : kpis.map((kpi) => (
              <Card key={kpi.label} className="flex h-[112px] flex-col justify-between border border-transparent p-4 dark:border-white/10">
                <p className="text-[13px] text-muted">{kpi.label}</p>
                <div>
                  <p className={cx('text-[18px] font-semibold tracking-[-0.02em] tabular-nums sm:text-[22px]', kpi.label === 'Épargne du mois' && data && data.kpis.savings < 0 && 'text-danger')}>
                    {kpi.value}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-[12px] text-faint">{kpi.sub}</p>
                </div>
              </Card>
            ))}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card className="border border-transparent p-5 dark:border-white/10 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold">Revenus et dépenses</h2>
            <div className="flex items-center gap-4 text-[12px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="round size-2 bg-success" /> Revenus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="round size-2 bg-accent" /> Dépenses
              </span>
            </div>
          </div>
          <p className="mt-0.5 text-[12.5px] text-faint">Les 6 derniers mois</p>
          <div className="mt-4">{data ? <CashflowChart data={data.cashflow} /> : <Skeleton className="h-[230px]" />}</div>
        </Card>

        <Card className="flex flex-col border border-transparent p-5 dark:border-white/10">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Objectifs</h2>
            <Link to="/objectifs" className="text-[12.5px] text-muted hover:text-fg">
              Tout voir
            </Link>
          </div>
          {data ? (
            <>
              <div className="mt-4">
                <p className="text-[22px] font-semibold tracking-tight tabular-nums">{money(data.totals.saved)}</p>
                <p className="text-[12.5px] text-faint">épargnés sur {money(data.totals.target)}</p>
                <Progress className="mt-2.5" value={data.totals.target > 0 ? data.totals.saved / data.totals.target : 0} tone="success" />
              </div>
              <ul className="mt-4 flex flex-col gap-3.5">
                {goals.map((goal) => (
                  <li key={goal.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-[13px]">
                        <span className="round size-2 shrink-0" style={{ background: `hsl(${goal.hue} 58% 55%)` }} />
                        <span className="truncate">{goal.name}</span>
                      </span>
                      <span className="shrink-0 text-[12px] tabular-nums text-faint">
                        {money(goal.saved)} / {money(goal.target)}
                      </span>
                    </div>
                    <Progress className="mt-1.5" value={goal.target > 0 ? goal.saved / goal.target : 0} tone={goal.saved >= goal.target ? 'success' : 'accent'} />
                  </li>
                ))}
                {goals.length === 0 && (
                  <li className="flex flex-col items-center py-4 text-center">
                    <Target className="size-5 text-faint" />
                    <p className="mt-2 text-[13px] text-muted">Aucun objectif pour le moment</p>
                  </li>
                )}
              </ul>
              <Link to="/objectifs" className="mt-auto inline-flex items-center gap-1 pt-4 text-[12.5px] text-muted hover:text-fg">
                Ajouter de l’épargne <ArrowRight className="size-3.5" />
              </Link>
            </>
          ) : (
            <Skeleton className="mt-4 h-[220px]" />
          )}
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Dépenses par catégorie</h2>
            <Link to="/budgets" className="text-[12.5px] text-muted hover:text-fg">
              Budgets
            </Link>
          </div>
          <div className="mt-4">
            {data ? (
              categories.length > 0 ? (
                <CategoryBars data={categories.map((c) => ({ label: c.name, value: c.spent, budget: c.budget, hue: c.hue }))} />
              ) : (
                <p className="py-8 text-center text-[13px] text-muted">Aucune dépense ce mois-ci</p>
              )
            ) : (
              <Skeleton className="h-[200px]" />
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Transactions récentes</h2>
            <Link to="/transactions" className="text-[12.5px] text-muted hover:text-fg">
              Tout voir
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {data?.recentTransactions.map((transaction) => (
              <li key={transaction.id}>
                <Link to={`/transactions?tx=${transaction.id}`} className="flex items-center gap-3 py-2.5">
                  <span
                    className={cx(
                      'grid size-8 shrink-0 place-items-center rounded-[10px] [&_svg]:size-4',
                      transaction.kind === 'income' ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted',
                    )}
                  >
                    {transaction.kind === 'income' ? <ArrowDownLeft /> : <ArrowUpRight />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px]">{transaction.label}</span>
                    <span className="block truncate text-[12px] text-faint">
                      {shortDate(transaction.date)}
                      {transaction.categoryName ? ` · ${transaction.categoryName}` : ''}
                    </span>
                  </span>
                  <span className={cx('shrink-0 text-[13px] font-medium tabular-nums', transaction.kind === 'income' ? 'text-success' : 'text-fg')}>
                    {transaction.kind === 'income' ? '+' : '−'} {money(transaction.amount)}
                  </span>
                </Link>
              </li>
            ))}
            {data && data.recentTransactions.length === 0 && <li className="py-8 text-center text-[13px] text-muted">Aucune transaction</li>}
          </ul>
        </Card>
      </div>

      <TransactionForm open={creating} onClose={() => setCreating(false)} defaults={{ kind: 'expense' }} />
    </div>
  )
}
