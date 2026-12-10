import { Pencil, PiggyBank, Plus, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import { GoalContribution, GoalForm } from '../components/forms'
import { Badge, Button, Card, EmptyState, PageHeader, Progress, Skeleton } from '../components/ui'
import { useGoals } from '../lib/api'
import { money, monthYear, percent } from '../lib/format'
import type { Goal } from '../../shared/types'

export function Goals() {
  const { data, isLoading } = useGoals()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [contributing, setContributing] = useState<Goal | null>(null)

  const goalParam = params.get('goal')
  useEffect(() => {
    if (!goalParam || !data) return
    const found = data.items.find((item) => item.id === goalParam)
    if (found) setEditing(found)
    const next = new URLSearchParams(params)
    next.delete('goal')
    setParams(next, { replace: true })
  }, [goalParam, data]) // eslint-disable-line react-hooks/exhaustive-deps

  const goals = data?.items ?? []
  const saved = goals.reduce((sum, goal) => sum + goal.saved, 0)
  const target = goals.reduce((sum, goal) => sum + goal.target, 0)

  return (
    <div className="mx-auto max-w-[1200px] p-5 sm:p-8">
      <PageHeader
        title="Objectifs d’épargne"
        subtitle={goals.length > 0 ? `${money(saved)} épargnés sur ${money(target)}` : 'Mettez de l’argent de côté pour un projet.'}
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            Nouvel objectif
          </Button>
        }
      />

      {isLoading ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[210px] rounded-card" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={<Target />}
            title="Aucun objectif pour le moment"
            description="Un fonds d’urgence, des vacances, un nouvel ordinateur — mettez un montant cible et suivez la progression."
            action={
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus />
                Créer un objectif
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="mt-6 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[13px] text-muted">Total épargné</p>
                <p className="mt-0.5 text-[26px] font-semibold tracking-tight tabular-nums">{money(saved)}</p>
              </div>
              <p className="text-[13px] text-muted">
                <span className="font-semibold text-fg">{percent(target > 0 ? saved / target : 0)} %</span> de {money(target)}
              </p>
            </div>
            <Progress className="mt-4 h-2" value={target > 0 ? saved / target : 0} tone="success" />
          </Card>

          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {goals.map((goal) => {
              const ratio = goal.target > 0 ? goal.saved / goal.target : 0
              const done = goal.saved >= goal.target
              return (
                <Card key={goal.id} className="flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-tile text-[15px] font-semibold" style={{ background: `hsl(${goal.hue} 60% 94%)`, color: `hsl(${goal.hue} 50% 36%)` }}>
                      {goal.name.trim()[0]?.toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[14.5px] font-semibold">{goal.name}</h2>
                      {goal.note ? <p className="line-clamp-2 text-[12.5px] text-muted">{goal.note}</p> : <p className="text-[12.5px] text-faint">Sans note</p>}
                    </div>
                    {done && <Badge tone="success">Atteint</Badge>}
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[21px] font-semibold tracking-tight tabular-nums">{money(goal.saved)}</p>
                      <p className="text-[12.5px] tabular-nums text-faint">sur {money(goal.target)}</p>
                    </div>
                    <Progress className="mt-2 h-2" value={ratio} tone={done ? 'success' : 'accent'} />
                    <p className="mt-2 text-[12.5px] text-muted">
                      {done ? 'Objectif atteint' : `Reste ${money(goal.target - goal.saved)}`}
                      {goal.targetDate ? ` · visé ${monthYear(goal.targetDate)}` : ''}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-1">
                    <Button size="sm" variant="primary" onClick={() => setContributing(goal)}>
                      <PiggyBank />
                      Épargner
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Modifier ${goal.name}`} onClick={() => setEditing(goal)}>
                      <Pencil />
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}

      <GoalForm open={creating} onClose={() => setCreating(false)} />
      <GoalForm open={Boolean(editing)} initial={editing ?? undefined} onClose={() => setEditing(null)} />
      <GoalContribution goal={contributing ?? undefined} open={Boolean(contributing)} onClose={() => setContributing(null)} />
    </div>
  )
}
