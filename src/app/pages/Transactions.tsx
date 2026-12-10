import { ArrowDownLeft, ArrowUpRight, Plus, Search, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import { TransactionForm } from '../components/forms'
import { Button, Card, EmptyState, Input, PageHeader, Select, Skeleton } from '../components/ui'
import { useCategories, useTransactions } from '../lib/api'
import { cx } from '../lib/cx'
import { money, monthLabel, monthValue, shortDate } from '../lib/format'
import type { Transaction } from '../../shared/types'

export function Transactions() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const kind = params.get('kind') ?? ''
  const categoryId = params.get('categoryId') ?? ''
  const month = params.get('month') ?? monthValue()
  const months = Array.from({ length: 12 }, (_, index) => {
    const now = new Date()
    return monthValue(new Date(now.getFullYear(), now.getMonth() - index, 1))
  })

  const { data, isLoading } = useTransactions({ q, kind, categoryId, month })
  const { data: categories } = useCategories()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const txParam = params.get('tx')
  useEffect(() => {
    if (!txParam || !data) return
    const found = data.items.find((item) => item.id === txParam)
    if (found) setEditing(found)
    const next = new URLSearchParams(params)
    next.delete('tx')
    setParams(next, { replace: true })
  }, [txParam, data]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = data?.items ?? []
  const subtitle = data ? `${money(data.totals.expense)} de dépenses · ${money(data.totals.income)} de revenus` : 'Toutes vos entrées et sorties d’argent.'

  return (
    <div className="mx-auto max-w-[1200px] p-5 sm:p-8">
      <PageHeader
        title="Transactions"
        subtitle={subtitle}
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            Ajouter
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setFilter('q', e.target.value)}
            placeholder="Rechercher"
            className="w-[200px] pl-9 sm:w-[240px]"
            aria-label="Rechercher une transaction"
          />
        </span>
        <div className="grid h-9 grid-cols-3 rounded-control border border-line-strong bg-surface p-0.5">
          {(
            [
              ['', 'Tout'],
              ['expense', 'Dépenses'],
              ['income', 'Revenus'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={kind === value}
              onClick={() => setFilter('kind', value)}
              className={cx('rounded-[9px] px-3 text-[12.5px] font-medium transition-colors', kind === value ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg')}
            >
              {label}
            </button>
          ))}
        </div>
        <Select value={categoryId} onChange={(e) => setFilter('categoryId', e.target.value)} className="w-[190px]" aria-label="Filtrer par catégorie">
          <option value="">Toutes les catégories</option>
          {categories?.items.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Select value={month} onChange={(e) => setFilter('month', e.target.value)} className="w-[165px]" aria-label="Mois">
          {months.map((value) => (
            <option key={value} value={value}>
              {monthLabel(value)}
            </option>
          ))}
        </Select>
      </div>

      <Card className="mt-3 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col gap-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Wallet />}
            title="Aucune transaction"
            description="Ajoutez une dépense ou un revenu, ou changez les filtres."
            action={
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus />
                Ajouter une transaction
              </Button>
            }
          />
        ) : (
          <table className="w-full table-fixed text-left text-[13.5px]">
            <thead>
              <tr className="h-10 border-b border-line bg-bg/60 text-[12.5px] text-muted">
                <th className="hidden w-[88px] px-4 font-medium sm:table-cell">Date</th>
                <th className="px-4 font-medium">Libellé</th>
                <th className="hidden w-[190px] px-4 font-medium md:table-cell">Catégorie</th>
                <th className="w-[112px] px-4 text-right font-medium sm:w-[130px]">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((transaction) => (
                <tr key={transaction.id} onClick={() => setEditing(transaction)} className="cursor-pointer transition-colors hover:bg-surface-2/60">
                  <td className="hidden px-4 py-2.5 text-[12.5px] tabular-nums text-muted sm:table-cell">{shortDate(transaction.date)}</td>
                  <td className="py-2.5 pl-4 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cx(
                          'grid size-7 shrink-0 place-items-center rounded-[9px] [&_svg]:size-3.5',
                          transaction.kind === 'income' ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted',
                        )}
                      >
                        {transaction.kind === 'income' ? <ArrowDownLeft /> : <ArrowUpRight />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{transaction.label}</span>
                        <span className="block truncate text-[12px] text-faint sm:hidden">{shortDate(transaction.date)}</span>
                        {transaction.note && <span className="hidden truncate text-[12px] text-faint sm:block">{transaction.note}</span>}
                      </span>
                    </div>
                  </td>
                  <td className="hidden truncate px-4 text-muted md:table-cell">
                    {transaction.categoryName ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="round size-2" style={{ background: `hsl(${transaction.categoryHue ?? 220} 58% 58%)` }} />
                        {transaction.categoryName}
                      </span>
                    ) : (
                      <span className="text-faint">Sans catégorie</span>
                    )}
                  </td>
                  <td className={cx('px-4 text-right font-medium tabular-nums', transaction.kind === 'income' ? 'text-success' : 'text-fg')}>
                    {transaction.kind === 'income' ? '+' : '−'} {money(transaction.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="h-11 border-t border-line bg-bg/50 text-[12.5px]">
                <td className="px-4 text-muted" colSpan={2}>
                  {items.length} transaction{items.length > 1 ? 's' : ''}
                </td>
                <td className="hidden px-4 text-muted md:table-cell">Solde</td>
                <td className={cx('px-4 text-right font-semibold tabular-nums', (data?.totals.income ?? 0) - (data?.totals.expense ?? 0) < 0 ? 'text-danger' : 'text-success')}>
                  {money((data?.totals.income ?? 0) - (data?.totals.expense ?? 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </Card>

      <TransactionForm open={creating} onClose={() => setCreating(false)} defaults={{ month }} />
      <TransactionForm open={Boolean(editing)} initial={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  )
}
