import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { CapLogo } from './CapLogo'
import { ThemeToggle } from './ui'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

// Sign-in frame in the white editorial style: the form on the left, one tall
// arch of light on the right. Only the /connexion page uses it; the sign-up
// and password forms keep the shared AuthExperience.
export function EditorialAuth({ title, intro, children, footer, visualTitle, visualText }: {
  title: ReactNode
  intro: string
  children: ReactNode
  footer?: ReactNode
  visualTitle?: string
  visualText?: string
}) {
  const reduce = useReducedMotion()

  return (
    <div className="ed-page ed-auth">
      <section className="ed-auth-form">
        <header className="ed-auth-top">
          <Link to="/" className="ed-auth-home">
            <ArrowLeft size={15} /> Accueil
          </Link>
          <ThemeToggle className="ed-auth-theme" />
        </header>

        <motion.main
          className="ed-auth-main"
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <Link to="/" aria-label="Cap, accueil">
            <CapLogo className="cap-logo-image ed-logo cap-logo-on-light" />
          </Link>
          <p className="ed-eyebrow ed-kicker">Votre espace personnel</p>
          <h1>{title}</h1>
          <p className="ed-auth-intro">{intro}</p>
          {children}
          {footer && <div className="ed-auth-footer">{footer}</div>}
        </motion.main>
      </section>

      <aside className="ed-auth-aside" aria-hidden="true">
        <motion.img
          src="/media/hero-3.jpg"
          alt=""
          loading="lazy"
          initial={reduce ? false : { scale: 1.08, opacity: 0 }}
          animate={{ scale: 1.02, opacity: 1 }}
          transition={{ duration: 1.4, ease: EASE }}
        />
        <div className="ed-auth-aside-veil" />
        <span className="ed-auth-mark">CAP · ARIARY · MADAGASCAR</span>
        <div className="ed-auth-quote">
          <p>Un espace privé, à votre nom</p>
          <strong>{visualTitle ?? 'Retrouvez votre équilibre.'}</strong>
          <em>{visualText ?? 'Vos revenus, vos dépenses et votre épargne vous attendent.'}</em>
        </div>
      </aside>
    </div>
  )
}
