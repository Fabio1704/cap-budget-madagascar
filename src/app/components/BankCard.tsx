import { Nfc } from 'lucide-react'
import { memo, useCallback, useRef } from 'react'
import type { CSSProperties, MouseEvent, PointerEvent } from 'react'

import { cx } from '../lib/cx'
import { money, percent } from '../lib/format'

export type BankCardGoal = { name: string; saved: number; target: number }

/** A real 3D bank-card surface: CSS `preserve-3d` layers float at different
 *  depths, a holographic foil light follows the pointer angle, and the card
 *  tilts toward the viewer. Values are written straight to CSS variables,
 *  so there is no re-render on pointer move. */
export const BankCard = memo(function BankCard({
  eyebrow,
  balanceLabel,
  income,
  expense,
  savings,
  savingsRate,
  goal,
  name,
  className,
}: {
  eyebrow: string
  balanceLabel: string
  income: number
  expense: number
  savings: number
  savingsRate: number
  goal?: BankCardGoal
  name: string
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const valid = new Date()
  valid.setMonth(valid.getMonth() + 1)
  const validText = `${String(valid.getMonth() + 1).padStart(2, '0')}/${String(valid.getFullYear()).slice(-2)}`

  const onMove = useCallback((event: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width - 0.5
    const py = (event.clientY - rect.top) / rect.height - 0.5
    el.style.setProperty('--tilt-x', `${(-py * 9).toFixed(2)}deg`)
    el.style.setProperty('--tilt-y', `${(px * 12).toFixed(2)}deg`)
    el.style.setProperty('--depth-x', `${(px * 14).toFixed(1)}px`)
    el.style.setProperty('--depth-y', `${(py * 10).toFixed(1)}px`)
    el.style.setProperty('--glow-x', `${((px + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--glow-y', `${((py + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--foil-x', `${((px + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--foil-y', `${((py + 0.5) * 100).toFixed(1)}%`)
  }, [])

  const onLeave = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.setProperty('--tilt-x', '0deg')
    el.style.setProperty('--tilt-y', '0deg')
    el.style.setProperty('--depth-x', '0px')
    el.style.setProperty('--depth-y', '0px')
    el.style.setProperty('--foil-x', '50%')
    el.style.setProperty('--foil-y', '50%')
  }, [])

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') onMove(event)
      }}
      onMouseLeave={onLeave}
      style={{ '--glow-x': '72%', '--glow-y': '18%', '--foil-x': '70%', '--foil-y': '25%' } as CSSProperties}
      className={cx('bank-card relative overflow-hidden rounded-[24px] p-5 text-white sm:p-7', className)}
    >
      <div aria-hidden className="bank-glow pointer-events-none absolute inset-0" />
      <div aria-hidden className="bank-foil pointer-events-none absolute inset-0" />
      <div aria-hidden className="bank-sheen pointer-events-none absolute inset-y-0 w-1/2" />
      <div aria-hidden className="bank-blob-a pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-white/10 blur-3xl" />
      <div aria-hidden className="bank-blob-b pointer-events-none absolute -bottom-24 -left-10 size-64 rounded-full bg-white/5 blur-3xl" />

      <div className="bank-face relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">{eyebrow}</p>
          <p className="mt-1.5 text-[27px] font-semibold leading-none tracking-tight tabular-nums sm:text-[34px]">{money(savings)}</p>
          <p className="mt-1.5 text-[12.5px] text-white/75">{balanceLabel}</p>
        </div>
        <div className="bank-puck flex shrink-0 flex-col items-end gap-2">
          <Nfc className="size-6 rotate-90 text-white/80" aria-hidden />
          <span className="relative flex size-11 items-center overflow-hidden rounded-[9px] bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 shadow-inner" aria-hidden>
            <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-black/25" />
            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/25" />
            <span className="absolute inset-0 m-auto size-4 rounded-[4px] border border-black/25" />
          </span>
        </div>
      </div>

      <div className="bank-glass bank-chip-zone relative mt-5 grid grid-cols-3 divide-x divide-white/15 rounded-2xl px-2 py-4 sm:mt-6">
        <div className="min-w-0 px-3">
          <p className="text-[11px] font-medium tracking-[0.08em] text-white/80">Revenus</p>
          <p className="mt-1 truncate text-[15px] font-semibold tabular-nums sm:text-[19px]">{money(income)}</p>
        </div>
        <div className="min-w-0 px-3">
          <p className="text-[11px] font-medium tracking-[0.08em] text-white/80">Dépenses</p>
          <p className="mt-1 truncate text-[15px] font-semibold tabular-nums sm:text-[19px]">{money(expense)}</p>
        </div>
        <div className="min-w-0 px-3">
          <p className="text-[11px] font-medium tracking-[0.08em] text-white/80">Épargne</p>
          <p className={cx('mt-1 truncate text-[15px] font-semibold tabular-nums sm:text-[19px]', savings < 0 && 'text-red-300')}>{money(savings)}</p>
          <p className="mt-0.5 truncate text-[11.5px] tabular-nums text-white/75">{percent(savingsRate)} % des revenus</p>
        </div>
      </div>

      {goal && (
        <div className="relative mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/15 pt-4">
          <p className="text-[13px] text-white/85">
            <span className="font-medium text-white">{goal.name}</span> · {money(goal.saved)} / {money(goal.target)}
          </p>
          <span className="text-[12px] tabular-nums text-white/80">{percent(goal.target > 0 ? goal.saved / goal.target : 0)} % épargné</span>
        </div>
      )}

      <div className="relative mt-5 flex flex-wrap items-end justify-between gap-3 text-[11px] font-medium tracking-[0.08em] text-white/80">
        <span>Client · {name || 'Cap'}</span>
        <span>Expire {validText}</span>
        <span className="text-[13px] font-semibold normal-case tracking-[0.2em] text-white/85">•••• 2026</span>
      </div>
    </div>
  )
})
