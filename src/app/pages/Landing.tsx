import { ArrowRight, BarChart3, Check, PiggyBank, Smartphone, Target, Wallet } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router'

import { Button, ThemeToggle } from '../components/ui'

const features = [
  {
    icon: Wallet,
    title: 'Dépenses et revenus',
    text: 'Notez chaque dépense en ariary. Cap calcule le total du mois et le compare au mois dernier.',
  },
  {
    icon: BarChart3,
    title: 'Budgets par catégorie',
    text: 'Fixez un plafond pour l’alimentation, le transport, le loyer. Vous voyez tout de suite ce qui reste.',
  },
  {
    icon: Target,
    title: 'Objectifs d’épargne',
    text: 'Préparez les frais de scolarité, un voyage ou un fonds d’urgence, et suivez la progression.',
  },
  {
    icon: Smartphone,
    title: 'Sur tous vos appareils',
    text: 'Un compte e-mail et mot de passe retrouve vos données sur votre téléphone comme sur un ordinateur.',
  },
]

export function Landing() {
  return (
    <div className="scrollbar-thin h-full overflow-y-auto bg-bg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[10px] bg-strong text-on-strong">
              <PiggyBank className="size-4.5" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">Cap</span>
          </Link>
          <nav className="ml-6 hidden items-center gap-5 text-[13.5px] text-muted sm:flex">
            <a href="#fonctionnalites" className="hover:text-fg">
              Fonctionnalités
            </a>
            <a href="#comment" className="hover:text-fg">
              Comment ça marche
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link to="/connexion" className="hidden rounded-control px-3 py-2 text-[13.5px] font-medium text-muted hover:text-fg sm:block">
              Se connecter
            </Link>
            <Link to="/inscription">
              <Button variant="primary">Créer un compte</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pb-24 lg:pt-20">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[12.5px] font-medium text-accent">
              Fait pour Madagascar — montants en ariary
            </span>
            <h1 className="mt-4 text-balance text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[46px]">
              Votre budget, clair et simple.
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
              Cap suit vos dépenses, vos budgets et votre épargne en ariary. Vous savez chaque mois où part votre argent, sans tableur.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/inscription">
                <Button variant="primary" className="h-10 px-4">
                  Créer mon compte
                  <ArrowRight />
                </Button>
              </Link>
              <Link to="/tableau-de-bord">
                <Button className="h-10 px-4">Voir l’application</Button>
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted">
              {['Gratuit', 'Sans publicité', 'Vos données restent privées'].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-success" />
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <div className="absolute -inset-6 -z-10 rounded-[40px] bg-[radial-gradient(70%_60%_at_60%_30%,rgb(90_85_222/0.16),transparent),radial-gradient(50%_50%_at_20%_80%,rgb(29_154_102/0.14),transparent)]" />
            <div className="rounded-card bg-surface p-5 shadow-dialog">
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-semibold">Budget de décembre</p>
                <span className="text-[12px] text-faint">Ce mois-ci</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  ['Revenus', '1 800 000 Ar', 'text-success'],
                  ['Dépenses', '1 435 000 Ar', 'text-fg'],
                  ['Épargne', '365 000 Ar', 'text-accent'],
                ].map(([label, value, tone]) => (
                  <div key={label} className="rounded-[14px] bg-bg p-3">
                    <p className="text-[12px] text-muted">{label}</p>
                    <p className={`mt-1 text-[16px] font-semibold tracking-tight sm:text-[19px] ${tone}`}>{value}</p>
                  </div>
                ))}
              </div>
              <ul className="mt-4 flex flex-col gap-3">
                {[
                  ['Alimentation', 72, '#e8843c'],
                  ['Logement', 100, '#7f8ad6'],
                  ['Restaurants', 54, '#e06b5d'],
                  ['Loisirs', 38, '#b47ad6'],
                ].map(([label, ratio, color]) => (
                  <li key={label as string} className="grid grid-cols-[92px_1fr_44px] items-center gap-3">
                    <span className="truncate text-[13px] text-muted">{label}</span>
                    <span className="h-2 overflow-hidden rounded-[4px] bg-bg">
                      <span className="block h-full rounded-[4px]" style={{ width: `${ratio}%`, background: color as string }} />
                    </span>
                    <span className="text-right text-[12px] tabular-nums text-faint">{ratio} %</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between rounded-[14px] bg-bg px-4 py-3">
                <span className="text-[13px] font-medium">Vacances à Nosy Be</span>
                <span className="text-[12.5px] tabular-nums text-muted">2 300 000 / 4 000 000 Ar</span>
              </div>
            </div>
          </motion.div>
        </section>

        <section id="fonctionnalites" className="border-t border-line bg-surface py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[30px]">Tout ce qu’il faut pour suivre votre argent</h2>
            <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
              Quatre outils, un seul écran. Chaque montant est en ariary, sans conversion.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-card border border-line bg-bg p-5">
                  <span className="grid size-9 place-items-center rounded-[10px] bg-surface-2 text-fg">
                    <Icon className="size-4.5" />
                  </span>
                  <h3 className="mt-3 text-[14px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="comment" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[30px]">Trois étapes</h2>
            <ol className="mt-8 grid gap-6 sm:grid-cols-3">
              {[
                ['Créez votre compte', 'Une adresse e-mail et un mot de passe de 8 caractères. Pas de carte bancaire.'],
                ['Notez vos dépenses', 'Ajoutez une dépense en quelques secondes, puis fixez un budget par catégorie.'],
                ['Suivez le mois', 'Le tableau de bord montre ce que vous avez gagné, dépensé et mis de côté.'],
              ].map(([title, text], index) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-strong text-[13px] font-semibold text-on-strong">{index + 1}</span>
                  <div>
                    <h3 className="text-[14px] font-semibold">{title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-5 rounded-card bg-strong px-6 py-8 text-on-strong sm:flex-row sm:items-center sm:px-10">
            <div>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] sm:text-[24px]">Commencez dès ce mois-ci</h2>
              <p className="mt-1.5 text-[13.5px] text-on-strong/70">Votre espace est prêt en une minute. Vos données restent privées.</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/inscription">
                <Button variant="secondary" className="h-10 px-4">
                  Créer mon compte
                  <ArrowRight />
                </Button>
              </Link>
              <Link to="/tableau-de-bord" className="inline-flex h-10 items-center rounded-control px-3.5 text-[13.5px] font-medium text-on-strong/70 hover:text-on-strong">
                Essayer sans compte
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-[12.5px] text-faint sm:px-8">
          <p className="inline-flex items-center gap-2">
            <PiggyBank className="size-4" />
            Cap — Antananarivo, Madagascar
          </p>
          <div className="flex items-center gap-4">
            <Link to="/connexion" className="hover:text-fg">
              Se connecter
            </Link>
            <Link to="/inscription" className="hover:text-fg">
              Créer un compte
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
