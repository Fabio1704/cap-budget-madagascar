import { ArrowDown, ArrowRight, BarChart3, Check, PiggyBank, ShieldCheck, Smartphone, Target, Wallet } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'

const MoneyWorld = lazy(() => import('../components/MoneyWorld'))

import { BankCard } from '../components/BankCard'
import { ThemeToggle } from '../components/ui'

const features = [
  { icon: Wallet, title: 'Dépenses et revenus', text: 'Notez ce qui entre et ce qui sort. Cap calcule les totaux du mois.', image: '/media/card-payment.jpg', alt: 'Paiement par carte au comptoir' },
  { icon: BarChart3, title: 'Budgets à votre rythme', text: 'Choisissez vos montants par catégorie. Chaque budget commence à zéro.', image: '/media/budget-planning.jpg', alt: 'Calculatrice et documents de planification budgétaire' },
  { icon: Target, title: 'Objectifs d’épargne', text: 'Suivez un projet, un voyage ou votre réserve de sécurité.', image: '/media/savings-goal.jpg', alt: 'Une jeune pousse grandit au milieu de pièces' },
  { icon: Smartphone, title: 'Sur vos appareils', text: 'Retrouvez votre espace personnel sur téléphone et ordinateur.', image: '/media/mobile-banking.jpg', alt: 'Paiement en ligne avec une carte et un ordinateur' },
]

function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

function HeroFilm() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    const sync = () => {
      if (media.matches || document.hidden || !visible) video.pause()
      else void video.play().catch(() => {})
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      sync()
    }, { threshold: 0.1 })
    observer.observe(video)
    media.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    if (!reduce) sync()
    return () => {
      observer.disconnect()
      media.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      video.pause()
    }
  }, [reduce])

  return <video ref={videoRef} className="hero-film" aria-hidden="true" poster="/media/online-payment.jpg" autoPlay muted loop playsInline preload="metadata"><source src="/media/online-payment.mp4" type="video/mp4" /></video>
}

function MoneyStory({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
  const sectionRef = useRef<HTMLElement>(null)
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({ container: containerRef, target: sectionRef, offset: ['start start', 'end end'] })
  const firstImage = useTransform(scrollYProgress, [0, 0.27, 0.4], [1, 1, 0])
  const secondImage = useTransform(scrollYProgress, [0.24, 0.42, 0.62, 0.76], [0, 1, 1, 0])
  const thirdImage = useTransform(scrollYProgress, [0.6, 0.8, 1], [0, 1, 1])
  const firstText = useTransform(scrollYProgress, [0, 0.23, 0.34], [1, 1, 0])
  const secondText = useTransform(scrollYProgress, [0.28, 0.43, 0.61, 0.73], [0, 1, 1, 0])
  const thirdText = useTransform(scrollYProgress, [0.66, 0.82, 1], [0, 1, 1])
  const imageY = useTransform(scrollYProgress, [0, 1], [34, -34])
  const progressScale = useTransform(scrollYProgress, [0, 1], [0.03, 1])

  const stories = [
    { image: '/media/card-payment.jpg', alt: 'Paiement par carte au comptoir', label: 'MOUVEMENTS DU QUOTIDIEN', title: <>Chaque dépense<br />trouve sa <em>place.</em></>, text: 'Notez vos achats et vos revenus au fil du mois. Vous voyez ce qui entre et ce qui sort, au même endroit.' },
    { image: '/media/budget-planning.jpg', alt: 'Documents et calculatrice pour organiser un budget', label: 'VOTRE PLAN DU MOIS', title: <>Donnez un rôle<br />à chaque <em>ariary.</em></>, text: 'Fixez vous-même vos budgets par catégorie. Ils commencent à zéro et évoluent selon vos choix.' },
    { image: '/media/savings-goal.jpg', alt: 'Une jeune pousse grandit parmi des pièces', label: 'CAP SUR VOS PROJETS', title: <>Un peu à la fois,<br />vous allez <em>plus loin.</em></>, text: 'Créez un objectif d’épargne, suivez votre progression et gardez le cap sur ce qui compte pour vous.' },
  ]
  const imageOpacity = [firstImage, secondImage, thirdImage]
  const textOpacity = [firstText, secondText, thirdText]

  if (reduceMotion) {
    return <section id="projects" className="money-story-static" aria-label="Comment Cap vous aide à suivre votre argent">{stories.map((story, index) => <article key={story.label}><img src={story.image} alt={story.alt} loading="lazy" /><div><p className="story-step">ÉTAPE 0{index + 1} <span>/ 03</span></p><h2>{story.title}</h2><p className="story-description">{story.text}</p>{index === 2 && <Link to="/inscription" className="text-link">Créer mon premier objectif <ArrowRight size={16} /></Link>}</div></article>)}</section>
  }

  return (
    <section id="projects" ref={sectionRef} className="money-story" aria-label="Comment Cap vous aide à suivre votre argent">
      <div className="story-sticky">
        <div className="story-visual">
          <div className="story-visual-frame">
            {stories.map((story, index) => <motion.figure key={story.image} className="story-photo" style={{ opacity: reduceMotion ? Number(index === 0) : imageOpacity[index], y: reduceMotion ? 0 : imageY }}><img src={story.image} alt={story.alt} loading="lazy" /><span className="story-photo-shade" /><figcaption><span className="story-photo-mark"><span /> CAP · ARIARY</span><span>{story.label}</span></figcaption></motion.figure>)}
            <div className="story-orbit" aria-hidden="true"><span>Ar</span></div>
            <div className="story-visual-caption"><span>UNE VISION PLUS CLAIRE</span><span>01 — 03</span></div>
          </div>
          <span className="story-visual-index">CAP / FINANCES PERSONNELLES</span>
        </div>
        <div className="story-copy">
          <p className="section-kicker"><span /> VOTRE ARGENT, VOTRE HISTOIRE</p>
          <div className="story-panels">
            {stories.map((story, index) => <motion.article key={story.label} className="story-panel" style={{ opacity: reduceMotion ? Number(index === 0) : textOpacity[index] }} aria-label={`Étape ${index + 1} sur 3`}><p className="story-step">ÉTAPE 0{index + 1} <span>/ 03</span></p><h2>{story.title}</h2><p className="story-description">{story.text}</p>{index === 2 && <Link to="/inscription" className="text-link">Créer mon premier objectif <ArrowRight size={16} /></Link>}</motion.article>)}
          </div>
          <div className="story-progress" aria-hidden="true"><span><motion.i style={{ scaleX: reduceMotion ? 1 : progressScale }} /></span><small>FAITES DÉFILER POUR CONTINUER</small></div>
        </div>
      </div>
    </section>
  )
}

export function Landing() {
  const reduceMotion = useReducedMotion()
  const scrollRef = useRef<HTMLDivElement>(null)

  return (
    <div ref={scrollRef} data-landing-scroll className="cap-landing scrollbar-thin h-full overflow-y-auto">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-brand" aria-label="Cap, accueil">
            <span className="landing-brand-mark"><PiggyBank size={18} /></span>
            <span>cap<span className="brand-period">.</span></span>
          </Link>
          <nav className="landing-links" aria-label="Navigation principale">
            <a href="#capabilities">Ce que Cap fait</a>
            <a href="#projects">Vos projets</a>
          </nav>
          <div className="landing-nav-actions">
            <ThemeToggle className="landing-theme-toggle" />
            <Link to="/connexion" className="landing-login">Connexion</Link>
            <Link to="/inscription" className="landing-nav-cta">Créer mon espace <ArrowRight size={15} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="cap-hero">
          <HeroFilm />
          <div className="hero-shade" aria-hidden="true" />
          <Suspense fallback={null}><MoneyWorld /></Suspense>
          <div className="hero-grain" aria-hidden="true" />
          <div className="hero-inner">
            <motion.div className="hero-copy" initial={reduceMotion ? false : { opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
              <p className="hero-location"><span className="location-dot" /> FAIT POUR MADAGASCAR <span className="location-line" /> MGA · ARIARY</p>
              <h1>Votre argent.<br /><span>Votre cap.</span></h1>
              <p className="hero-description">Voyez clairement ce que vous gagnez, dépensez et mettez de côté. Chaque mois, un peu plus près de vos projets.</p>
              <div className="hero-actions">
                <Link to="/inscription" className="hero-cta">Commencer gratuitement <ArrowRight size={17} /></Link>
                <a href="#capabilities" className="hero-secondary"><span className="play-mark"><ArrowDown size={14} /></span> Découvrir Cap</a>
              </div>
              <div className="hero-trust"><ShieldCheck size={15} /><span>Un espace privé, à votre nom</span><span className="trust-separator" /><span>Sans publicité</span></div>
            </motion.div>

            <motion.div className="hero-card-stage" initial={reduceMotion ? false : { opacity: 0, x: 36, rotateY: -12 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} transition={{ duration: 1.1, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}>
              <div className="card-halo" aria-hidden="true" />
              <div className="card-float-label"><span className="live-orb" /> VOTRE MOIS, EN UN COUP D’ŒIL</div>
              <div className="card-depth-float"><BankCard eyebrow="Cap · votre espace" balanceLabel="Épargné ce mois-ci" income={1800000} expense={1435000} savings={365000} savingsRate={365000 / 1800000} goal={{ name: 'Vacances à Nosy Be', saved: 2300000, target: 4000000 }} name="Vous" className="hero-bank-card" /></div>
              <div className="card-side-note"><span className="note-line" /> Des chiffres clairs.<br />Des choix plus sereins.</div>
            </motion.div>
          </div>
          <div className="hero-bottomline"><span>01 / 03</span><span className="hero-bottom-rule" /><span>UN MEILLEUR RAPPORT À L’ARGENT COMMENCE ICI</span></div>
          <a href="#capabilities" className="hero-scroll" aria-label="Défiler vers les fonctionnalités"><span>FAIRE DÉFILER</span><span className="scroll-track"><span /></span></a>
        </section>

        <section id="capabilities" className="cap-features">
          <div className="features-heading">
            <Reveal><p className="section-kicker"><span /> SIMPLE À TENIR, FACILE À LIRE</p><h2>Reprendre la main<br />commence <em>ici.</em></h2></Reveal>
            <Reveal delay={0.12}><p className="features-intro">Pas besoin d’être expert. Notez vos mouvements, donnez un rôle à votre argent, puis regardez votre mois prendre forme.</p></Reveal>
          </div>
          <div className="features-grid">
            {features.map(({ icon: Icon, title, text, image, alt }, index) => (
              <Reveal key={title} delay={index * 0.07}>
                <article className="feature-scene">
                  <div className="feature-image-wrap"><img src={image} alt={alt} loading="lazy" /><span className="feature-image-index">0{index + 1}</span><span className="feature-icon"><Icon size={17} /></span></div>
                  <div className="feature-copy"><h3>{title}</h3><p>{text}</p><span className="feature-rule" /></div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <MoneyStory containerRef={scrollRef} />

        <section className="closing-section"><div className="closing-orb" aria-hidden="true" /><Reveal className="closing-content"><p className="section-kicker"><span /> VOTRE PROCHAIN MOIS COMMENCE MAINTENANT</p><h2>Faites de la place<br />pour <em>ce qui compte.</em></h2><Link to="/inscription" className="hero-cta">Créer mon espace gratuitement <ArrowRight size={17} /></Link><p className="closing-note"><Check size={14} /> Gratuit · Privé · En ariary</p></Reveal></section>
      </main>

      <footer className="cap-footer"><Link to="/" className="landing-brand"><span className="landing-brand-mark"><PiggyBank size={16} /></span><span>cap<span className="brand-period">.</span></span></Link><span>Vos finances, en confiance. · Antananarivo, Madagascar</span><div><Link to="/connexion">Connexion</Link><Link to="/inscription">Créer un espace</Link></div></footer>
    </div>
  )
}
