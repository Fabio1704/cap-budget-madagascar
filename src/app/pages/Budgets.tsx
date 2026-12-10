import { Eraser, Plus, Wallet } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router'

import { CategoryForm } from '../components/forms'
import { Button, Card, ConfirmDialog, EmptyState, PageHeader, Progress, Skeleton, useToast } from '../components/ui'
import { api, useApiMutation, useCategories } from '../lib/api'
import { cx } from '../lib/cx'
import { money, monthLabel, monthValue } from '../lib/format'
import type { Category } from '../../shared/types'

export function Budgets() {
  const { data, isLoading } = useCategories()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [confirmingReset, setConfirmingReset] = useState(false)
  const toast = useToast()
  const resetBudgets = useApiMutation(() => api('/categories/budgets/reset', { method: 'POST' }), ['categories', 'overview'], {
    onSuccess: () => {
      setConfirmingReset(false)
      toast('Tous les budgets sont à zéro')
    },
  })

  const catParam = params.get('cat')
  useEffect(() => {
    if (!catParam || !data) return
    const found = data.items.find((item) => item.id === catParam)
    if (found) setEditing(found)
    const next = new URLSearchParams(params)
    next.delete('cat')
    setParams(next, { replace: true })
  }, [catParam, data]) // eslint-disable-line react-hooks/exhaustive-deps

  const categories = (data?.items ?? []).filter((category) => category.budget > 0 || (category.spent ?? 0) > 0)
  const budget = categories.reduce((sum, category) => sum + category.budget, 0)
  const spent = categories.reduce((sum, category) => sum + (category.spent ?? 0), 0)
  const remaining = budget - spent

  return (
    <div className="mx-auto max-w-[1200px] p-5 sm:p-8">
      <PageHeader
        title="Budgets"
        subtitle={`${money(spent)} dépensés sur ${money(budget)} — ${monthLabel(monthValue())}`}
        actions={
          <>
            {budget > 0 && (
              <Button variant="danger" onClick={() => setConfirmingReset(true)}>
                <Eraser />
                Tout effacer
              </Button>
            )}
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus />
              Nouvelle catégorie
            </Button>
          </>
        }
      />

      <Card className="mt-6 border border-transparent p-5 dark:border-white/10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[180px]">
            <p className="text-[13px] text-muted">Budget restant</p>
            <p className={cx('mt-0.5 text-[26px] font-semibold tracking-tight tabular-nums', remaining < 0 && 'text-danger')}>{money(remaining)}</p>
          </div>
          <dl className="flex gap-8">
            <div>
              <dt className="text-[12.5px] text-faint">Dépensé</dt>
              <dd className="mt-0.5 text-[15px] font-medium tabular-nums">{money(spent)}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-faint">Budget total</dt>
              <dd className="mt-0.5 text-[15px] font-medium tabular-nums">{money(budget)}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-faint">Catégories</dt>
              <dd className="mt-0.5 text-[15px] font-medium tabular-nums">{categories.length}</dd>
            </div>
          </dl>
        </div>
        <Progress className="mt-4 h-2" value={budget > 0 ? spent / budget : 0} tone={remaining < 0 ? 'danger' : spent / Math.max(1, budget) > 0.85 ? 'warning' : 'accent'} />
      </Card>

      {isLoading ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[158px] rounded-card" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <Card className="mt-3 border border-transparent dark:border-white/10">
          <EmptyState
            icon={<Wallet />}
            title="Aucune catégorie"
            description="Créez des catégories comme Alimentation ou Logement, avec un budget mensuel."
            action={
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus />
                Créer une catégorie
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => {
            const used = category.spent ?? 0
            const rest = category.budget - used
            const over = category.budget > 0 && rest < 0
            return (
              <Card key={category.id} className="border border-transparent p-4 dark:border-white/10">
                <button type="button" onClick={() => setEditing(category)} className="w-full text-left">
                  <div className="flex items-center gap-3">
                    <span className="hue-chip grid size-9 shrink-0 place-items-center rounded-tile text-[14px] font-semibold" style={{ '--hue': category.hue } as CSSProperties}>
                      {category.name.trim()[0]?.toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{category.name}</span>
                      <span className="block text-[12px] text-faint">{category.budget > 0 ? `Budget ${money(category.budget)}` : 'Sans budget défini'}</span>
                    </span>
                    {over && <span className="rounded-[8px] bg-danger-soft px-2 py-0.5 text-[11.5px] font-medium text-danger">Dépassé</span>}
                  </div>
                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-[19px] font-semibold tabular-nums">{money(used)}</span>
                    {category.budget > 0 && <span className="text-[12.5px] tabular-nums text-faint">sur {money(category.budget)}</span>}
                  </div>
                  <Progress className="mt-2" value={category.budget > 0 ? used / category.budget : 0} tone={over ? 'danger' : category.budget > 0 && used / category.budget > 0.85 ? 'warning' : 'accent'} />
                  <p className={cx('mt-2 text-[12.5px]', over ? 'text-danger' : 'text-muted')}>
                    {category.budget > 0 ? (over ? `Dépassement de ${money(-rest)}` : `Reste ${money(rest)} ce mois-ci`) : 'Ajoutez un budget pour suivre vos limites'}
                  </p>
                </button>
              </Card>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmingReset}
        onClose={() => setConfirmingReset(false)}
        onConfirm={() => resetBudgets.mutate(undefined)}
        loading={resetBudgets.isPending}
        title="Effacer tous les budgets ?"
        description={`Le budget de chaque catégorie passe à zéro. Total actuel : ${money(budget)}. Les catégories et les dépenses restent.`}
        confirmLabel="Tout effacer"
      />
      <CategoryForm open={creating} onClose={() => setCreating(false)} />
      <CategoryForm open={Boolean(editing)} initial={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  )
}
