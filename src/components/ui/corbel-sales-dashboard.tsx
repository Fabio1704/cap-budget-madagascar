"use client"

import { motion, MotionConfig, useReducedMotion } from 'motion/react'
import { CalendarDays, ChartNoAxesCombined, FolderOpen, Target, Wallet, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { useId } from 'react'

import { CashflowChart } from '@/app/components/charts'
import { money, moneyCompact } from '@/app/lib/format'
import type { CashflowPoint, Goal } from '@/shared/types'

type SpendCategory = { id: string; name: string; hue: number; spent: number }

export interface CorbelSalesDashboardProps {
  income: number
  expense: number
  cashflow: CashflowPoint[]
  categories: SpendCategory[]
  goals: Goal[]
  saved: number
  target: number
  className?: string
}

const GAUGE_PATH = 'M 30 118 A 90 90 0 0 1 210 118'
const GAUGE_TICKS = Array.from({ length: 25 }, (_, i) => {
  const angle = Math.PI - (i / 24) * Math.PI
  const inner = 101
  const outer = i % 4 === 0 ? 111 : 107
  return {
    x1: 120 + inner * Math.cos(angle),
    y1: 118 - inner * Math.sin(angle),
    x2: 120 + outer * Math.cos(angle),
    y2: 118 - outer * Math.sin(angle),
  }
})

const TILE_STYLES = [
  { bg: 'bg-info-soft', icon: 'text-info', color: 'var(--color-info)' },
  { bg: 'bg-success-soft', icon: 'text-success', color: 'var(--color-success)' },
  { bg: 'bg-warning-soft', icon: 'text-warning', color: 'var(--color-warning)' },
  { bg: 'bg-accent-soft', icon: 'text-accent', color: 'var(--color-accent)' },
]

function SummaryTile({
  index,
  label,
  value,
  detail,
  icon: Icon,
}: {
  index: number
  label: string
  value: string
  detail: string
  icon: LucideIcon
}) {
  const reduce = useReducedMotion()
  const style = TILE_STYLES[index % TILE_STYLES.length]!
  return (
    <motion.article
      className={`min-w-0 rounded-[20px] border border-line/70 ${style.bg} p-4 sm:p-5`}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.55, delay: reduce ? 0 : 0.08 + index * 0.07, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reduce ? undefined : { y: -3, transition: { duration: 0.22 } }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-muted sm:text-[13px]">{label}</h3>
        <span className={`grid size-8 shrink-0 place-items-center rounded-full bg-surface/70 ${style.icon}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 truncate text-[22px] font-semibold tracking-tight tabular-nums sm:text-[26px]" style={{ color: style.color }} title={value}>{value}</p>
      <p className="mt-1 truncate text-xs text-muted sm:text-[12.5px]" title={detail}>{detail}</p>
    </motion.article>
  )
}

function SavingsGauge({ saved, target }: { saved: number; target: number }) {
  const reduce = useReducedMotion()
  const pct = target > 0 ? saved / target : 0
  const shownPct = Math.round(pct * 100)
  const score = Math.max(0, Math.min(1, pct))
  return (
    <div className="flex h-full min-w-0 flex-col rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <header>
        <h2 className="text-sm font-semibold sm:text-[15px]">Objectifs d’épargne</h2>
        <p className="mt-1 text-xs text-muted">Épargne cumulée par rapport à vos objectifs</p>
      </header>
      <div className="relative mx-auto mt-3 w-full max-w-[290px]">
        <svg viewBox="0 0 240 132" className="block h-auto w-full overflow-visible" role="img" aria-label={`Objectifs d’épargne : ${shownPct} pour cent`}>
          <defs>
            <linearGradient id="savings-gauge-gradient" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--color-success)" />
              <stop offset="1" stopColor="var(--color-accent)" />
            </linearGradient>
          </defs>
          <g aria-hidden="true">
            {GAUGE_TICKS.map((tick, i) => (
              <line key={i} {...tick} stroke="var(--color-line-strong)" strokeWidth="2" strokeLinecap="round" />
            ))}
          </g>
          <path d={GAUGE_PATH} fill="none" stroke="var(--color-surface-2)" strokeWidth="14" strokeLinecap="round" />
          <motion.path
            d={GAUGE_PATH}
            fill="none"
            stroke="url(#savings-gauge-gradient)"
            strokeWidth="14"
            strokeLinecap="round"
            pathLength={1}
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: score }}
            transition={{ duration: reduce ? 0 : 1.1, ease: [0.65, 0, 0.35, 1] }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 grid justify-items-center">
          <motion.p
            className="text-[34px] font-semibold leading-none tracking-tight tabular-nums sm:text-[38px]"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : 0.2 }}
          >
            {shownPct}%
          </motion.p>
          <p className="mt-1 text-xs text-muted">{money(saved)} sur {money(target)}</p>
        </div>
      </div>
      {target <= 0 && <p className="mt-3 text-center text-xs text-muted">Ajoutez un objectif pour suivre votre progression.</p>}
    </div>
  )
}

function SpendingDonut({ categories, expense }: { categories: SpendCategory[]; expense: number }) {
  const id = useId().replace(/:/g, '')
  const total = categories.reduce((sum, category) => sum + category.spent, 0)
  const radius = 48
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <section className="min-w-0 rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5" aria-labelledby={`${id}-heading`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${id}-heading`} className="text-sm font-semibold sm:text-[15px]">Dépenses par catégorie</h2>
          <p className="mt-1 text-xs text-muted">Répartition de vos dépenses du mois</p>
        </div>
        <ChartNoAxesCombined className="size-4 shrink-0 text-muted" aria-hidden="true" />
      </header>
      <div className="mt-4 grid items-center gap-4 sm:grid-cols-[minmax(130px,0.9fr)_minmax(0,1.1fr)] sm:gap-5">
        <div className="relative mx-auto aspect-square w-full max-w-[185px]" role="img" aria-label={`Dépenses totales : ${money(expense)}. ${categories.map(c => `${c.name}, ${money(c.spent)}`).join('; ')}`}>
          <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90">
            <circle cx="56" cy="56" r={radius} fill="none" stroke="var(--color-surface-2)" strokeWidth="13" />
            {categories.map((category, index) => {
              const fraction = total > 0 ? category.spent / total : 0
              const length = Math.max(0, fraction * circumference - 2.5)
              const start = offset
              offset += fraction * circumference
              return (
                <motion.circle
                  key={category.id}
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={`hsl(${category.hue} 58% 55%)`}
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-start}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.08 * index }}
                />
              )
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <strong className="max-w-[120px] truncate text-[17px] font-semibold tabular-nums sm:text-lg">{moneyCompact(expense)}</strong>
            <span className="text-[11px] text-muted">dépensés</span>
          </div>
        </div>
        <ul className="m-0 grid list-none gap-2 p-0">
          {categories.slice(0, 5).map((category) => (
            <li key={category.id} className="flex min-w-0 items-center gap-2 text-xs sm:text-[12.5px]">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${category.hue} 58% 55%)` }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-muted">{category.name}</span>
              <span className="shrink-0 font-medium tabular-nums">{moneyCompact(category.spent)}</span>
            </li>
          ))}
          {categories.length === 0 && <li className="py-4 text-center text-xs text-muted">Aucune dépense ce mois-ci</li>}
        </ul>
      </div>
    </section>
  )
}

function GoalList({ goals }: { goals: Goal[] }) {
  const sorted = [...goals].sort((a, b) => b.saved / Math.max(1, b.target) - a.saved / Math.max(1, a.target)).slice(0, 4)
  return (
    <section className="min-w-0 rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5" aria-labelledby="corbel-goals-heading">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="corbel-goals-heading" className="text-sm font-semibold sm:text-[15px]">Vos projets</h2>
          <p className="mt-1 text-xs text-muted">Avancement des objectifs d’épargne</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link to="/objectifs" className="inline-flex min-h-11 items-center text-xs text-muted hover:text-fg">Tout voir</Link>
          <Target className="size-4 text-muted" aria-hidden="true" />
        </div>
      </header>
      <ul className="m-0 mt-4 grid list-none gap-4 p-0">
        {sorted.map((goal, index) => {
          const progress = goal.target > 0 ? Math.min(1, goal.saved / goal.target) : 0
          return (
            <motion.li
              key={goal.id}
              className="min-w-0"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: index * 0.06 }}
            >
              <div className="flex min-w-0 items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-xs sm:text-[12.5px]">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${goal.hue} 58% 55%)` }} />
                  <span className="truncate font-medium">{goal.name}</span>
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted">{Math.round(progress * 100)}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${goal.name} : ${money(goal.saved)} sur ${money(goal.target)}`}>
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: `hsl(${goal.hue} 58% 55%)` }}
                  initial={{ width: 0 }}
                  animate={{ width: `${progress * 100}%` }}
                  transition={{ duration: 0.8, delay: 0.12 + index * 0.07, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <p className="mt-1.5 text-[11px] tabular-nums text-muted">{moneyCompact(goal.saved)} sur {moneyCompact(goal.target)}</p>
            </motion.li>
          )
        })}
        {sorted.length === 0 && <li className="py-6 text-center text-xs text-muted">Aucun objectif pour le moment</li>}
      </ul>
    </section>
  )
}

export default function CorbelSalesDashboard({
  income,
  expense,
  cashflow,
  categories,
  goals,
  saved,
  target,
  className = '',
}: CorbelSalesDashboardProps) {
  const daysElapsed = Math.max(1, new Date().getDate())
  const biggestCategory = categories[0]
  const stats = [
    { label: 'Dépense moyenne par jour', value: moneyCompact(expense / daysElapsed), detail: 'Depuis le début du mois', icon: CalendarDays },
    { label: 'Catégorie principale', value: biggestCategory?.name ?? 'Aucune', detail: biggestCategory ? moneyCompact(biggestCategory.spent) + ' dépensés' : 'Aucune dépense', icon: FolderOpen },
    { label: 'Catégories actives', value: String(categories.length), detail: 'Avec des dépenses ce mois-ci', icon: ChartNoAxesCombined },
    { label: 'Objectifs en cours', value: String(goals.length), detail: 'Projets d’épargne', icon: Target },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <div className={`grid min-w-0 gap-4 ${className}`}>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4" aria-label="Indicateurs du mois">
          {stats.map((stat, index) => <SummaryTile key={stat.label} index={index} {...stat} />)}
        </section>

        <div className="grid min-w-0 grid-cols-12 gap-3 sm:gap-4">
          <section className="col-span-12 min-w-0 rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5 lg:col-span-7" aria-labelledby="corbel-cashflow-heading">
            <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="corbel-cashflow-heading" className="text-sm font-semibold sm:text-[15px]">Revenus et dépenses</h2>
                <p className="mt-1 text-xs text-muted">Évolution sur les six derniers mois</p>
              </div>
              <Wallet className="size-4 shrink-0 text-muted" aria-hidden="true" />
            </header>
            <CashflowChart data={cashflow} height={230} />
          </section>

          <div className="col-span-12 min-w-0 lg:col-span-5">
            <SavingsGauge saved={saved} target={target} />
          </div>

          <div className="col-span-12 min-w-0 md:col-span-6">
            <SpendingDonut categories={categories} expense={expense} />
          </div>
          <div className="col-span-12 min-w-0 md:col-span-6">
            <GoalList goals={goals} />
          </div>
        </div>
        <p className="sr-only" aria-live="polite">Revenus du mois : {money(income)}. Dépenses du mois : {money(expense)}.</p>
      </div>
    </MotionConfig>
  )
}
