import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeftRight, LayoutDashboard, Search, Target, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { useSearch } from '../lib/api'
import { cx } from '../lib/cx'
import { moneyCompact } from '../lib/format'
import { Badge } from './ui'

type Item = { key: string; label: string; detail?: string; to: string; icon: React.ReactNode }

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const { data } = useSearch(q)

  useEffect(() => {
    if (!open) {
      setQ('')
      setActive(0)
    }
  }, [open])

  const items = useMemo<Item[]>(() => {
    if (!data) return []
    return [
      ...data.transactions.map((t) => ({
        key: `t-${t.id}`,
        label: t.label,
        detail: `${t.kind === 'income' ? '+' : '−'} ${moneyCompact(t.amount)}`,
        to: `/transactions?tx=${t.id}`,
        icon: (
          <span className="grid size-6 place-items-center rounded-[8px] bg-surface-2 text-muted">
            <ArrowLeftRight className="size-3.5" />
          </span>
        ),
      })),
      ...data.categories.map((c) => ({
        key: `c-${c.id}`,
        label: c.name,
        detail: 'Catégorie',
        to: `/budgets?cat=${c.id}`,
        icon: <span className="round size-6 rounded-full" style={{ background: `hsl(${c.hue} 58% 58%)` }} />,
      })),
      ...data.goals.map((g) => ({
        key: `g-${g.id}`,
        label: g.name,
        detail: `${moneyCompact(g.saved)} / ${moneyCompact(g.target)}`,
        to: `/objectifs?goal=${g.id}`,
        icon: (
          <span className="grid size-6 place-items-center rounded-[8px] bg-surface-2 text-muted">
            <Target className="size-3.5" />
          </span>
        ),
      })),
    ]
  }, [data])

  const shortcuts: Item[] = [
    { key: 's-overview', label: 'Aller au tableau de bord', to: '/', icon: <LayoutDashboard className="size-4 text-muted" /> },
    { key: 's-transactions', label: 'Aller aux transactions', to: '/transactions', icon: <ArrowLeftRight className="size-4 text-muted" /> },
    { key: 's-budgets', label: 'Aller aux budgets', to: '/budgets', icon: <Wallet className="size-4 text-muted" /> },
    { key: 's-goals', label: 'Aller aux objectifs', to: '/objectifs', icon: <Target className="size-4 text-muted" /> },
  ]
  const list = q.trim() ? items : shortcuts

  useEffect(() => setActive(0), [q, list.length])

  function go(item: Item) {
    onClose()
    navigate(item.to)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-fg/25 px-4 pt-[12vh] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-label="Rechercher"
            className="w-full max-w-[560px] overflow-hidden rounded-dialog bg-surface shadow-dialog"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex h-12 items-center gap-3 border-b border-line px-4">
              <Search className="size-4 text-faint" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => Math.min(a + 1, list.length - 1)))
                  if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)))
                  if (e.key === 'Enter' && list[active]) go(list[active])
                  if (e.key === 'Escape') onClose()
                }}
                placeholder="Rechercher une transaction, une catégorie, un objectif"
                className="h-full flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
              />
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-1.5">
              {list.length === 0 && <li className="px-3 py-8 text-center text-[13.5px] text-muted">Rien ne correspond à « {q} »</li>}
              {list.map((item, i) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(item)}
                    className={cx('flex h-10 w-full items-center gap-3 rounded-control px-2.5 text-left', i === active && 'bg-surface-2')}
                  >
                    {item.icon}
                    <span className="min-w-0 flex-1 truncate text-[13.5px]">{item.label}</span>
                    {item.detail && <Badge tone="neutral">{item.detail}</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
