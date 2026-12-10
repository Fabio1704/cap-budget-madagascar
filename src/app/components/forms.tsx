import { useEffect, useState, type ComponentPropsWithoutRef } from 'react'

import { api, useApiMutation, useCategories } from '../lib/api'
import { amountInput, money, parseAmount, todayInput, monthValue } from '../lib/format'
import { cx } from '../lib/cx'
import { Button, ConfirmDialog, Dialog, Field, Input, Select, Textarea, useFieldId, useToast } from './ui'
import type { Category, Goal, Transaction, TransactionKind } from '../../shared/types'

// Each form works for create and edit: pass `initial` to edit.

function FieldInput(props: ComponentPropsWithoutRef<typeof Input>) {
  const id = useFieldId()
  return <Input id={id} {...props} />
}

function FieldSelect(props: ComponentPropsWithoutRef<typeof Select>) {
  const id = useFieldId()
  return <Select id={id} {...props} />
}

function DialogFooter({ deleting, onDelete, onClose, submitForm, label, pending }: { deleting?: boolean; onDelete: () => void; onClose: () => void; submitForm: string; label: string; pending: boolean }) {
  return (
    <div className="flex w-full items-center gap-2">
      {deleting && (
        <Button variant="ghost" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={onDelete}>
          Supprimer
        </Button>
      )}
      <span className="flex-1" />
      <Button onClick={onClose}>Annuler</Button>
      <Button variant="primary" type="submit" form={submitForm} loading={pending}>
        {label}
      </Button>
    </div>
  )
}

// Transactions

export function TransactionForm({
  open,
  onClose,
  initial,
  defaults,
}: {
  open: boolean
  onClose: () => void
  initial?: Transaction
  defaults?: { kind?: TransactionKind; categoryId?: string | null; month?: string }
}) {
  const toast = useToast()
  const { data: categories } = useCategories()
  const [form, setForm] = useState(blankTransaction(initial, defaults))
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (open) {
      setForm(blankTransaction(initial, defaults))
      setConfirming(false)
    }
  }, [open, initial, defaults])

  const save = useApiMutation(
    (input: typeof form) => {
      const payload = {
        label: input.label,
        amount: parseAmount(input.amount),
        kind: input.kind,
        categoryId: input.categoryId || null,
        date: input.date,
        note: input.note,
      }
      return initial ? api(`/transactions/${initial.id}`, { method: 'PATCH', json: payload }) : api('/transactions', { method: 'POST', json: payload })
    },
    ['transactions', 'overview', 'categories', 'search'],
    {
      onSuccess: () => {
        toast(initial ? 'Transaction modifiée' : inputKind(form.kind))
        onClose()
      },
    },
  )

  const remove = useApiMutation(() => api(`/transactions/${initial?.id}`, { method: 'DELETE' }), ['transactions', 'overview', 'categories', 'search'], {
    onSuccess: () => {
      setConfirming(false)
      toast('Transaction supprimée')
      onClose()
    },
  })

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={initial ? 'Modifier la transaction' : 'Nouvelle transaction'}
        footer={<DialogFooter deleting={Boolean(initial)} onDelete={() => setConfirming(true)} onClose={onClose} submitForm="transaction-form" label={initial ? 'Enregistrer' : 'Ajouter'} pending={save.isPending} />}
      >
        <form
          id="transaction-form"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate(form)
          }}
          className="grid gap-4"
        >
          <div className="grid grid-cols-2 gap-1 rounded-control bg-bg p-1">
            {(
              [
                ['expense', 'Dépense'],
                ['income', 'Revenu'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setForm({ ...form, kind: key })}
                className={cx('h-8 rounded-[9px] text-[13px] font-medium transition-colors', form.kind === key ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}
              >
                {label}
              </button>
            ))}
          </div>
          <Field label="Libellé">
            <FieldInput required autoFocus placeholder="Courses, loyer, salaire…" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Montant">
              <span className="relative block">
                <FieldInput type="number" min="0" step="1" inputMode="numeric" className="pr-9" placeholder="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Ar</span>
              </span>
            </Field>
            <Field label="Date">
              <FieldInput type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
          </div>
          <Field label="Catégorie">
            <FieldSelect value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Sans catégorie</option>
              {categories?.items.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </FieldSelect>
          </Field>
          <Field label="Note" hint="Facultatif — un détail pour vous plus tard.">
            <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Ex. achat groupé pour le mois" />
          </Field>
          {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
        </form>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Supprimer cette transaction ?"
        description="Elle sera retirée de votre historique et de vos totaux."
      />
    </>
  )
}

const inputKind = (kind: TransactionKind) => (kind === 'income' ? 'Revenu ajouté' : 'Dépense ajoutée')

function blankTransaction(initial?: Transaction, defaults?: { kind?: TransactionKind; categoryId?: string | null; month?: string }) {
  const today = todayInput()
  const inMonth = defaults?.month && defaults.month !== monthValue() ? `${defaults.month}-01` : today
  return {
    label: initial?.label ?? '',
    amount: initial ? amountInput(initial.amount) : '',
    kind: initial?.kind ?? defaults?.kind ?? ('expense' as TransactionKind),
    categoryId: initial?.categoryId ?? defaults?.categoryId ?? '',
    date: initial?.date ?? inMonth,
    note: initial?.note ?? '',
  }
}

// Categories

export const HUES = [8, 24, 40, 78, 150, 186, 216, 258, 282, 322]

export function CategoryForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Category }) {
  const toast = useToast()
  const [form, setForm] = useState(blankCategory(initial))
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (open) {
      setForm(blankCategory(initial))
      setConfirming(false)
    }
  }, [open, initial])

  const save = useApiMutation(
    (input: typeof form) => {
      const payload = { name: input.name, budget: parseAmount(input.budget), hue: input.hue }
      return initial ? api(`/categories/${initial.id}`, { method: 'PATCH', json: payload }) : api('/categories', { method: 'POST', json: payload })
    },
    ['categories', 'overview', 'transactions', 'search'],
    {
      onSuccess: () => {
        toast(initial ? 'Catégorie modifiée' : 'Catégorie ajoutée')
        onClose()
      },
    },
  )

  const remove = useApiMutation(() => api(`/categories/${initial?.id}`, { method: 'DELETE' }), ['categories', 'overview', 'transactions', 'search'], {
    onSuccess: () => {
      setConfirming(false)
      toast('Catégorie supprimée')
      onClose()
    },
  })

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={initial ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
        footer={<DialogFooter deleting={Boolean(initial)} onDelete={() => setConfirming(true)} onClose={onClose} submitForm="category-form" label={initial ? 'Enregistrer' : 'Ajouter'} pending={save.isPending} />}
      >
        <form
          id="category-form"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate(form)
          }}
          className="grid gap-4"
        >
          <Field label="Nom">
            <FieldInput required autoFocus placeholder="Alimentation, loisirs…" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Budget mensuel" hint="Laissez 0 pour suivre la catégorie sans plafond.">
            <span className="relative block">
              <FieldInput type="number" min="0" step="1" inputMode="numeric" className="pr-9" placeholder="0" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Ar</span>
            </span>
          </Field>
          <Field label="Couleur">
            <div className="flex flex-wrap gap-2">
              {HUES.map((hue) => (
                <button
                  key={hue}
                  type="button"
                  aria-label={`Couleur ${hue}`}
                  aria-pressed={form.hue === hue}
                  onClick={() => setForm({ ...form, hue })}
                  className={cx('round size-7 rounded-full transition-transform', form.hue === hue && 'scale-110 ring-2 ring-fg ring-offset-2 ring-offset-surface')}
                  style={{ background: `hsl(${hue} 58% 58%)` }}
                />
              ))}
            </div>
          </Field>
          {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
        </form>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Supprimer cette catégorie ?"
        description="Ses transactions sont conservées, mais sans catégorie."
      />
    </>
  )
}

function blankCategory(initial?: Category) {
  return {
    name: initial?.name ?? '',
    budget: initial ? amountInput(initial.budget) : '',
    hue: initial?.hue ?? HUES[0],
  }
}

// Goals

export function GoalForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Goal }) {
  const toast = useToast()
  const [form, setForm] = useState(blankGoal(initial))
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (open) {
      setForm(blankGoal(initial))
      setConfirming(false)
    }
  }, [open, initial])

  const save = useApiMutation(
    (input: typeof form) => {
      const payload = { name: input.name, target: parseAmount(input.target), saved: parseAmount(input.saved), targetDate: input.targetDate || null, note: input.note }
      return initial ? api(`/goals/${initial.id}`, { method: 'PATCH', json: payload }) : api('/goals', { method: 'POST', json: payload })
    },
    ['goals', 'overview', 'search'],
    {
      onSuccess: () => {
        toast(initial ? 'Objectif modifié' : 'Objectif ajouté')
        onClose()
      },
    },
  )

  const remove = useApiMutation(() => api(`/goals/${initial?.id}`, { method: 'DELETE' }), ['goals', 'overview', 'search'], {
    onSuccess: () => {
      setConfirming(false)
      toast('Objectif supprimé')
      onClose()
    },
  })

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={initial ? 'Modifier l’objectif' : 'Nouvel objectif'}
        footer={<DialogFooter deleting={Boolean(initial)} onDelete={() => setConfirming(true)} onClose={onClose} submitForm="goal-form" label={initial ? 'Enregistrer' : 'Créer'} pending={save.isPending} />}
      >
        <form
          id="goal-form"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate(form)
          }}
          className="grid gap-4"
        >
          <Field label="Nom">
            <FieldInput required autoFocus placeholder="Vacances, fonds d’urgence…" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Montant cible">
              <span className="relative block">
                <FieldInput type="number" min="0" step="1" inputMode="numeric" className="pr-9" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Ar</span>
              </span>
            </Field>
            <Field label="Déjà épargné">
              <span className="relative block">
                <FieldInput type="number" min="0" step="1" inputMode="numeric" className="pr-9" value={form.saved} onChange={(e) => setForm({ ...form, saved: e.target.value })} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Ar</span>
              </span>
            </Field>
          </div>
          <Field label="Date visée" hint="Facultatif.">
            <FieldInput type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
          </Field>
          <Field label="Note">
            <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="À quoi sert cet argent ?" />
          </Field>
          {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
        </form>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Supprimer cet objectif ?"
        description="L’argent déjà épargné reste dans votre budget, seul l’objectif disparaît."
      />
    </>
  )
}

function blankGoal(initial?: Goal) {
  return {
    name: initial?.name ?? '',
    target: initial ? amountInput(initial.target) : '',
    saved: initial ? amountInput(initial.saved) : '',
    targetDate: initial?.targetDate ?? '',
    note: initial?.note ?? '',
  }
}

export function GoalContribution({ goal, open, onClose }: { goal: Goal | undefined; open: boolean; onClose: () => void }) {
  const toast = useToast()
  const [amount, setAmount] = useState('')
  useEffect(() => {
    if (open) setAmount('')
  }, [open])
  const remaining = Math.max(0, (goal?.target ?? 0) - (goal?.saved ?? 0))
  const add = useApiMutation(
    (value: number) => api(`/goals/${goal?.id}`, { method: 'PATCH', json: { saved: (goal?.saved ?? 0) + value } }),
    ['goals', 'overview'],
    {
      onSuccess: () => {
        toast('Épargne ajoutée')
        onClose()
      },
    },
  )
  const value = parseAmount(amount)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={400}
      title="Ajouter à l’épargne"
      description={goal ? `${goal.name} — il reste ${money(remaining)} pour atteindre l’objectif.` : undefined}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="contribution-form" loading={add.isPending} disabled={value <= 0}>
            Ajouter
          </Button>
        </>
      }
    >
      <form
        id="contribution-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (value > 0) add.mutate(value)
        }}
        className="grid gap-4"
      >
        <Field label="Montant à épargner">
          <span className="relative block">
            <FieldInput autoFocus type="number" min="0" step="1" inputMode="numeric" className="pr-9" placeholder="100 000" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Ar</span>
          </span>
        </Field>
        <div className="flex gap-2">
          {[50_000, 100_000, 500_000].map((preset) => (
            <button key={preset} type="button" onClick={() => setAmount(String(preset))} className="h-8 flex-1 rounded-tile bg-surface-2 text-[12.5px] font-medium text-muted transition-colors hover:text-fg">
              +{money(preset)}
            </button>
          ))}
        </div>
        {add.error && <p className="text-[13px] text-danger">{add.error.message}</p>}
      </form>
    </Dialog>
  )
}
