import { ArrowLeftRight, Info, LayoutDashboard, LogOut, Menu as MenuIcon, PiggyBank, Search, Settings, Target, Wallet, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'

import { api, useMe } from '../lib/api'
import { cx } from '../lib/cx'
import { CommandPalette } from './CommandPalette'
import { Avatar, ThemeToggle } from './ui'

const links = [
  { to: '/tableau-de-bord', label: 'Vue d’ensemble', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: Wallet },
  { to: '/objectifs', label: 'Objectifs', icon: Target },
]

export function Shell() {
  const { data: me } = useMe()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [bannerHidden, setBannerHidden] = useState(() => sessionStorage.getItem('cap-demo-banner') === '1')
  const location = useLocation()

  useEffect(() => setMobileOpen(false), [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  const sidebar = (
    <div className="flex h-full flex-col px-3 py-3">
      <div className="flex h-11 items-center gap-2.5 px-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-strong text-on-strong">
          <PiggyBank className="size-4.5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-semibold tracking-tight">{me?.workspace.name ?? 'Mon budget'}</span>
          <span className="block text-[11.5px] text-faint">Épargne et dépenses</span>
        </span>
      </div>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="mt-3 flex min-h-11 items-center gap-2 rounded-control border border-line-strong bg-surface px-2.5 text-[13px] text-muted shadow-card transition-colors hover:bg-surface-2 lg:min-h-9"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Rechercher</span>
        <kbd className="rounded-[6px] border border-line bg-bg px-1.5 py-0.5 font-sans text-[11px] text-faint">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>

      <nav className="mt-4 flex flex-col gap-0.5">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex min-h-11 items-center gap-2.5 rounded-control px-2.5 text-[13.5px] font-medium transition-colors lg:min-h-9',
                isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:bg-raised/60 hover:text-fg',
              )
            }
          >
            <Icon className="size-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5">
        <div className="mb-1 flex items-center justify-between rounded-control px-2 py-1">
          <span className="text-[12.5px] text-faint">Apparence</span>
          <ThemeToggle />
        </div>
        <NavLink
          to="/reglages"
          className={({ isActive }) =>
            cx(
              'flex h-9 items-center gap-2.5 rounded-control px-2.5 text-[13.5px] font-medium transition-colors',
              isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:bg-raised/60 hover:text-fg',
            )
          }
        >
          <Settings className="size-4" />
          Réglages
        </NavLink>
        {me && (
          <div className="mt-1 flex items-center gap-1">
            <NavLink to="/reglages" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 py-2 transition-colors hover:bg-raised/60">
            <Avatar name={me.user.name ?? me.user.email ?? 'Vous'} hue={210} src={me.user.picture} size={28} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{me.user.name ?? 'Connecté'}</span>
              {me.user.email && <span className="block truncate text-[11.5px] text-faint">{me.user.email}</span>}
              </span>
            </NavLink>
            {me.capabilities.auth === 'freebuff' ? (
              <form method="post" action="/auth/freebuff/signout">
                <input type="hidden" name="returnTo" value="/" />
                <button type="submit" aria-label="Se déconnecter" title="Se déconnecter" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors hover:bg-raised/60 hover:text-fg lg:size-9">
                  <LogOut className="size-4" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                aria-label="Se déconnecter"
                title="Se déconnecter"
                onClick={async () => {
                  await api('/auth/logout', { method: 'POST' }).catch(() => undefined)
                  window.location.assign('/connexion')
                }}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors hover:bg-raised/60 hover:text-fg lg:size-9"
              >
                <LogOut className="size-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex h-full">
      <aside className="hidden w-[236px] shrink-0 lg:block">{sidebar}</aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-12 items-center justify-between border-b border-line bg-bg/90 px-3 backdrop-blur lg:hidden">
        <button type="button" aria-label="Ouvrir le menu" onClick={() => setMobileOpen(true)} className="grid size-11 cursor-pointer place-items-center rounded-control">
          <MenuIcon className="size-5" />
        </button>
        <span className="text-[14px] font-semibold">{me?.workspace.name ?? 'Mon budget'}</span>
        <span className="flex items-center gap-1">
          <ThemeToggle />
          <button type="button" aria-label="Rechercher" onClick={() => setPaletteOpen(true)} className="grid size-11 cursor-pointer place-items-center rounded-control">
            <Search className="size-5" />
          </button>
        </span>
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-scrim" />
          <aside className="absolute inset-y-0 left-0 w-[280px] bg-bg shadow-dialog" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Fermer le menu" onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 grid size-11 cursor-pointer place-items-center rounded-control">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <main id="contenu-principal" tabIndex={-1} className="min-w-0 flex-1 pt-12 outline-none lg:p-2 lg:pl-0 lg:pt-2">
        <div className="scrollbar-thin h-full overflow-y-auto bg-surface lg:rounded-card lg:border lg:border-line">
          {me?.capabilities.auth === 'demo' && !bannerHidden && (
            <div className="flex items-start gap-3 border-b border-line bg-accent-soft/50 px-4 py-2.5 sm:items-center sm:px-6">
              <Info className="mt-0.5 size-4 shrink-0 text-accent sm:mt-0" />
              <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-fg">
                <span className="font-semibold">Sans compte</span> — tout ce que vous saisissez est enregistré pour ce navigateur. Personne d’autre ne le voit, et un espace inutilisé depuis 30 jours est effacé.{' '}
                <a href="/inscription" className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-2 sm:min-h-0">
                  Créer un compte pour le garder
                </a>
                .
              </p>
              <button
                type="button"
                aria-label="Fermer le bandeau"
                onClick={() => {
                  sessionStorage.setItem('cap-demo-banner', '1')
                  setBannerHidden(true)
                }}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-muted hover:bg-surface hover:text-fg sm:size-9"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </div>
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
