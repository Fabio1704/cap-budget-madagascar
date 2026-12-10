import { motion } from 'motion/react'
import { useId, useState } from 'react'

import { cx } from '../lib/cx'
import { money, moneyCompact } from '../lib/format'

// Small SVG charts: no dependency, crisp at any size, easy to restyle.

export function CashflowChart({ data, height = 230, className }: { data: { label: string; income: number; expense: number }[]; height?: number; className?: string }) {
  const gradientId = useId()
  const [hover, setHover] = useState<number | null>(null)
  const w = 600
  const h = height
  const padX = 8
  const padTop = 16
  const padBottom = 28
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense])) * 1.15
  const step = data.length > 1 ? (w - padX * 2) / (data.length - 1) : 0
  const y = (value: number) => padTop + (h - padTop - padBottom) * (1 - value / max)
  const line = (key: 'income' | 'expense') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${padX + i * step},${y(d[key])}`).join(' ')
  const incomeLine = line('income')
  const expenseLine = line('expense')
  const area = `${expenseLine} L${padX + (data.length - 1) * step},${h - padBottom} L${padX},${h - padBottom} Z`
  const ticks = [0.25, 0.5, 0.75, 1]

  return (
    <div className={cx('relative', className)}>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <line key={t} x1={padX} x2={w - padX} y1={y(max * t)} y2={y(max * t)} stroke="var(--color-line)" strokeDasharray="2 4" />
        ))}
        <motion.path d={area} fill={`url(#${gradientId})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
        <motion.path
          d={incomeLine}
          fill="none"
          stroke="var(--color-success)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, ease: 'easeInOut' }}
        />
        <motion.path
          d={expenseLine}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, delay: 0.08, ease: 'easeInOut' }}
        />
        {data.map((d, i) => {
          const x = padX + i * step
          return (
            <g key={d.label}>
              <rect x={x - step / 2} y={0} width={step || w} height={h - padBottom} fill="transparent" onMouseEnter={() => setHover(i)} />
              {hover === i && (
                <>
                  <line x1={x} x2={x} y1={padTop} y2={h - padBottom} stroke="var(--color-line-strong)" />
                  <circle cx={x} cy={y(d.income)} r="4.5" fill="var(--color-surface)" stroke="var(--color-success)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  <circle cx={x} cy={y(d.expense)} r="4.5" fill="var(--color-surface)" stroke="var(--color-accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                </>
              )}
            </g>
          )
        })}
        {data.map((d, i) => (
          <text key={d.label} x={padX + i * step} y={h - 8} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize="12" fill="var(--color-faint)">
            {d.label}
          </text>
        ))}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -top-1 z-10 -translate-x-1/2 rounded-tile bg-strong px-2.5 py-2 text-[12px] text-on-strong shadow-pop"
          style={{ left: `${Math.min(88, Math.max(12, ((padX + hover * step) / w) * 100))}%` }}
        >
          <p className="mb-1 font-medium capitalize">{data[hover].label}</p>
          <p className="flex items-center justify-between gap-3">
            <span className="text-on-strong/60">Revenus</span>
            <span className="tabular-nums">{money(data[hover].income)}</span>
          </p>
          <p className="flex items-center justify-between gap-3">
            <span className="text-on-strong/60">Dépenses</span>
            <span className="tabular-nums">{money(data[hover].expense)}</span>
          </p>
        </div>
      )}
    </div>
  )
}

export function CategoryBars({ data }: { data: { label: string; value: number; budget: number; hue: number }[] }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.budget)))
  return (
    <ul className="flex flex-col gap-3.5">
      {data.map((d, i) => {
        const over = d.budget > 0 && d.value > d.budget
        return (
          <li key={d.label} className="grid grid-cols-[92px_1fr_auto] items-center gap-3 text-[13px]">
            <span className="truncate text-muted">{d.label}</span>
            <span className="h-2 overflow-hidden rounded-[4px] bg-surface-2">
              <motion.span
                className="block h-full rounded-[4px]"
                style={{ background: over ? 'var(--color-danger)' : `hsl(${d.hue} 58% 58%)` }}
                initial={{ width: 0 }}
                animate={{ width: `${(d.value / max) * 100}%` }}
                transition={{ duration: 0.8, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              />
            </span>
            <span className="w-[92px] text-right tabular-nums">
              <span className="font-medium">{moneyCompact(d.value)}</span>
              {d.budget > 0 && <span className="ml-1 text-faint">/ {moneyCompact(d.budget)}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
