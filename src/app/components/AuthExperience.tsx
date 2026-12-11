import { ArrowLeft, PiggyBank } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'

import { BankCard } from './BankCard'
import { ThemeToggle } from './ui'

const MoneyWorld = lazy(() => import('./MoneyWorld'))

function AuthFilm() {
  const ref = useRef<HTMLVideoElement>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    const sync = () => {
      if (preference.matches || document.hidden || !visible) video.pause()
      else void video.play().catch(() => {})
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      sync()
    })
    observer.observe(video)
    preference.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    if (!reduceMotion) sync()
    return () => {
      observer.disconnect()
      preference.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      video.pause()
    }
  }, [reduceMotion])

  return <video ref={ref} className="auth-film" poster="/media/online-payment.jpg" aria-hidden="true" autoPlay muted loop playsInline preload="metadata"><source src="/media/online-payment.mp4" type="video/mp4" /></video>
}

export function AuthExperience({ title, intro, children, footer, visualTitle, visualText, compact = false, hideBottomline = false }: {
  title: string
  intro: string
  children: ReactNode
  footer: ReactNode
  visualTitle?: string
  visualText?: string
  compact?: boolean
  hideBottomline?: boolean
}) {
  const reduceMotion = useReducedMotion()

  return (
    <div className={compact ? 'auth-experience auth-experience-login' : hideBottomline ? 'auth-experience auth-experience-no-bottomline' : 'auth-experience'}>
      <aside className="auth-visual" aria-label="Cap suit votre budget et votre épargne">
        <AuthFilm />
        <div className="auth-visual-shade" />
        <Suspense fallback={null}><MoneyWorld /></Suspense>
        <div className="auth-visual-brand"><Link to="/" aria-label="Cap, accueil"><span className="auth-visual-brand-mark"><PiggyBank size={18} /></span><span className="auth-brand-word">cap<span className="auth-brand-dot">.</span></span></Link><span>FINANCES PERSONNELLES · MADAGASCAR</span></div>
        <motion.div className="auth-visual-message" initial={reduceMotion ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7, delay: .1 }}>
          <p>PLUS DE CLARTÉ, CHAQUE MOIS</p>
          <h2>{visualTitle ?? 'Gardez le cap sur vos projets.'}</h2>
          <span>{visualText ?? 'Vos revenus, vos dépenses et votre épargne réunis au même endroit.'}</span>
        </motion.div>
        <motion.div className="auth-card-stage" initial={reduceMotion ? false : { opacity: 0, x: 24, rotateY: -12 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} transition={{ duration: .9, delay: .18 }}>
          <BankCard eyebrow="Cap · votre espace" balanceLabel="Épargné ce mois-ci" income={1800000} expense={1435000} savings={365000} savingsRate={365000 / 1800000} goal={{ name: 'Vacances à Nosy Be', saved: 2300000, target: 4000000 }} name="Vous" className="auth-bank-card" />
        </motion.div>
        <div className="auth-visual-footer"><span>VOS FINANCES, EN CONFIANCE</span><span>ARIARY · MGA</span></div>
      </aside>

      <section className="auth-form-side">
        <header className="auth-topbar">
          <Link to="/" className="auth-home"><ArrowLeft size={15} /> Accueil</Link>
          <ThemeToggle className="auth-theme-toggle" />
        </header>
        <motion.main className="auth-form-content" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, ease: [.22, 1, .36, 1] }}>
          <Link to="/" className="auth-form-brand"><span className="auth-form-brand-mark"><PiggyBank size={17} /></span><span className="auth-brand-word">cap<span className="auth-brand-dot">.</span></span></Link>
          <p className="auth-kicker">VOTRE ESPACE PERSONNEL</p>
          <h1>{title}</h1>
          <p className="auth-intro">{intro}</p>
          {children}
          <div className="auth-form-footer">{footer}</div>
        </motion.main>
        <footer className="auth-bottomline"><span>© {new Date().getFullYear()} Cap</span><span>Antananarivo, Madagascar</span></footer>
      </section>
    </div>
  )
}
