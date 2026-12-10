import { ArrowDownLeft, ArrowRight, ArrowUpRight, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { BankCard } from '../components/BankCard'
import { CashflowChart, CategoryBars } from '../components/charts'
import { TransactionForm } from '../components/forms'
import { Button, Card, PageHeader, Progress, Skeleton } from '../components/ui'
import { useMe, useOverview } from '../lib/api'
import { cx } from '../lib/cx'
import { money, monthLabel, monthValue, shortDate } from '../lib/format'


export function Overview() {
  const { data, isLoading, refetch } = useOverview()
  const { data: me } = useMe()
  const [creating, setCreating] = useState(false)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'
  const first = me?.user.name?.split(' ')[0]

  const goals = data ? [...data.goals].sort((a, b) => b.saved / Math.max(1, b.target) - a.saved / Math.max(1, a.target)).slice(0, 3) : []
  const topGoal = data && data.goals.length > 0 ? goals[0] : undefined
  const categories = data ? [...data.categories].filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent) : []
  const categoryBars = categories.slice(0, 6)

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
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                <span className="font-medium text-fg">Astuce :</span> touchez Ajouter pour noter une dépense en quelques secondes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus />
                Ajouter une dépense
              </Button>
            </div>
          </div>
        </Card>
      )}

      {data && (
        <BankCard
          eyebrow={`Cap · ${monthLabel(monthValue())}`}
          balanceLabel="Épargné ce mois-ci"
          income={data.kpis.income}
          expense={data.kpis.expense}
          savings={data.kpis.savings}
          savingsRate={data.kpis.savingsRate}
          goal={topGoal}
          name={me?.user.name ?? (me?.capabilities.auth === 'demo' ? 'Invité' : 'Cap')}
          className="rise mt-3"
        />
      )}
      {isLoading && <Skeleton className="mt-3 h-[230px] rounded-[24px]" />}

      {isLoading && !data && (
        <div aria-live="polite" className="sr-only">Chargement de vos chiffres…</div>
      )}
      <div className="mt-3 grid gap-3 lg:grid-cols-3" aria-busy={isLoading}>
        <Card className="border border-line p-5 lg:col-span-2">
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

        <Card className="flex flex-col border border-line p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Objectifs</h2>
            <Link to="/objectifs" className="inline-flex min-h-11 items-center text-[12.5px] text-muted hover:text-fg sm:min-h-0">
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
                  <li className="py-4 text-center text-[13px] text-muted">Aucun objectif pour le moment</li>
                )}
              </ul>
              <Link to="/objectifs" className="mt-auto inline-flex min-h-11 items-center gap-1 pt-4 text-[12.5px] text-muted hover:text-fg sm:min-h-0">
                Ajouter de l’épargne <ArrowRight className="size-3.5" />
              </Link>
            </>
          ) : (
            <Skeleton className="mt-4 h-[220px]" />
          )}
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="border border-line p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Dépenses par catégorie</h2>
            <Link to="/budgets" className="inline-flex min-h-11 items-center text-[12.5px] text-muted hover:text-fg sm:min-h-0">
              Budgets
            </Link>
          </div>
          <div className="mt-4">
            {data ? (
              categoryBars.length > 0 ? (
                <CategoryBars data={categoryBars.map((c) => ({ label: c.name, value: c.spent, hue: c.hue }))} />
              ) : (
                <p className="py-8 text-center text-[13px] text-muted">Aucune dépense ce mois-ci</p>
              )
            ) : (
              <Skeleton className="h-[200px]" />
            )}
          </div>
        </Card>

        <Card className="border border-line p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Transactions récentes</h2>
            <Link to="/transactions" className="inline-flex min-h-11 items-center text-[12.5px] text-muted hover:text-fg sm:min-h-0">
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

      {!isLoading && !data && (
        <div className="mt-3 rounded-card border border-line bg-surface p-6 text-center shadow-card">
          <p className="text-[15px] font-medium">Vos chiffres n’ont pas pu se charger</p>
          <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-muted">Vérifiez votre connexion, puis réessayez. Vos données sont toujours en sécurité.</p>
          <Button variant="primary" className="mt-4" onClick={() => void refetch()}>Réessayer</Button>
        </div>
      )}
      <TransactionForm open={creating} onClose={() => setCreating(false)} defaults={{ kind: 'expense' }} />
    </div>
  )
}
