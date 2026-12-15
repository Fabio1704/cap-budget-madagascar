import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Download } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { CapLogo } from '../components/CapLogo'
import { Magnetic } from '../components/Magnetic'
import { ThemeToggle } from '../components/ui'

// Three.js and GSAP stay out of the first download: the scene arrives only on
// the home page, and the page reads fine while it loads.
const ScrollWorld = lazy(() => import('../components/ScrollWorld').then((module) => ({ default: module.ScrollWorld })))

// White editorial home page: a fading hero, a sentence with a clip inside it,
// then five arch-shaped pictures. The inner panel scrolls, so the parallax
// reads from that panel and not from the window.

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const gallery = [
  { image: '/media/cartes-paiement.webp', alt: 'Deux cartes bancaires posées côte à côte', label: 'Cartes et paiements', text: 'Vos cartes et vos achats, notés au même endroit.', height: '56%' },
  { image: '/media/ariary-billets.webp', alt: 'Billets de différentes valeurs en ariary malgache', label: 'Dépenses du quotidien', text: 'Ce qui entre et ce qui sort, en ariary, chaque mois.', height: '74%' },
  { image: '/media/online-payment.jpg', alt: 'Un paiement en ligne en cours sur un ordinateur', label: 'Votre mois en un regard', text: 'Revenus, dépenses et épargne dans une seule vue claire.', height: '100%' },
  { image: '/media/budget-calculator.webp', alt: 'Une personne prépare un budget avec une calculatrice', label: 'Budgets par catégorie', text: 'Vous fixez les montants. Chaque budget part de zéro.', height: '74%' },
  { image: '/media/epargne-ariary.webp', alt: 'Billets en ariary malgache mis de côté', label: 'Objectifs d’épargne', text: 'Un projet, un voyage, une réserve : suivez la progression.', height: '56%' },
]

const PARALLAX = [18, 8, 0, -8, -18]

// The browser's install prompt is not a typed DOM event yet.
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

// Shows the install button only when the browser offers an install prompt.
// iPhone and iPad never send that event, so they get a short hint instead.
function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [ios, setIos] = useState(false)

  useEffect(() => {
    if (isInstalled()) return
    const isiOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (isiOS) setIos(true)

    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setPromptEvent(null)
      setIos(false)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = useCallback(async () => {
    if (!promptEvent) return
    await promptEvent.prompt()
    await promptEvent.userChoice.catch(() => null)
    // A prompt can only be used once; the browser sends a new one if needed.
    setPromptEvent(null)
  }, [promptEvent])

  return { canInstall: promptEvent !== null, ios, install }
}

function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.75, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

// Words rise one after another when the line enters the screen.
function RiseLine({ text, className, inline = false }: { text: string; className?: string; inline?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.span
      className={className}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, amount: 0.5 }}
      variants={{ show: { transition: { staggerChildren: 0.055 } } }}
      style={{ display: inline ? 'inline' : 'block' }}
    >
      {text.split(' ').map((word, index, words) => (
        <Fragment key={`${word}-${index}`}>
          <motion.span
            style={{ display: 'inline-block', willChange: 'transform' }}
            variants={{ hidden: { opacity: 0, y: '0.55em' }, show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } } }}
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </motion.span>
  )
}

function HeroFilm() {
  const reduce = useReducedMotion()
  const filmRef = useRef<HTMLVideoElement>(null)

  // Some browsers hold the autoplay until the first tap or key press.
  useEffect(() => {
    const video = filmRef.current
    if (!video || reduce) return
    const play = () => {
      if (video.paused) void video.play().catch(() => {})
    }
    play()
    window.addEventListener('pointerdown', play, { once: true })
    window.addEventListener('keydown', play, { once: true })
    return () => {
      window.removeEventListener('pointerdown', play)
      window.removeEventListener('keydown', play)
    }
  }, [reduce])

  return (
    <>
      <img src="/media/hero-film-poster.jpg" alt="" loading="eager" />
      {!reduce && (
        <video ref={filmRef} autoPlay muted loop playsInline preload="metadata" poster="/media/hero-film-poster.jpg" aria-hidden="true">
          <source src="/media/hero-film.mp4" type="video/mp4" />
        </video>
      )}
    </>
  )
}

function Arch({ item, index, active, progress, onSelect }: { item: (typeof gallery)[number]; index: number; active: boolean; progress: MotionValue<number>; onSelect: () => void }) {
  const y = useTransform(progress, [0, 1], [PARALLAX[index] ?? 0, -(PARALLAX[index] ?? 0)])
  return (
    <motion.button
      type="button"
      className="ed-arch"
      data-active={active}
      style={{ height: item.height, y }}
      onClick={onSelect}
      aria-label={`Voir ${item.label}`}
      aria-pressed={active}
    >
      <img src={item.image} alt={item.alt} loading="lazy" />
    </motion.button>
  )
}

export function Landing() {
  const reduce = useReducedMotion()
  const scrollRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const galleryRef = useRef<HTMLElement>(null)
  const [active, setActive] = useState(2)
  const { canInstall, ios, install } = useInstallPrompt()

  const heroScroll = useScroll({ container: scrollRef, target: heroRef, offset: ['start start', 'end start'] })
  const galleryScroll = useScroll({ container: scrollRef, target: galleryRef, offset: ['start end', 'end start'] })

  const mediaY = useTransform(heroScroll.scrollYProgress, [0, 1], ['0%', '14%'])
  const mediaScale = useTransform(heroScroll.scrollYProgress, [0, 1], [1, 1.08])
  const titleY = useTransform(heroScroll.scrollYProgress, [0, 1], [0, -60])
  const titleFade = useTransform(heroScroll.scrollYProgress, [0, 0.75], [1, 0])

  const current = gallery[active] ?? gallery[2]!

  const step = (direction: number) => setActive((index) => (index + direction + gallery.length) % gallery.length)

  return (
    <div ref={scrollRef} data-landing-scroll className="ed-page ed-landing scrollbar-thin">
      <Suspense fallback={null}>
        <ScrollWorld scrollerRef={scrollRef} />
      </Suspense>
      <header className="ed-nav">
        <div className="ed-nav-inner">
          <Link to="/" className="ed-nav-brand" aria-label="Cap, accueil">
            <CapLogo className="cap-logo-image ed-logo cap-logo-on-light" />
          </Link>
          <nav className="ed-nav-links" aria-label="Navigation principale">
            <a href="#decouvrir" className="ed-link">Découvrir</a>
            <a href="#explorer" className="ed-link">Explorer</a>
            <a href="#realisations" className="ed-link">Vos projets</a>
            <a href="#commencer" className="ed-link">Commencer</a>
          </nav>
          <div className="ed-nav-actions">
            <ThemeToggle className="ed-nav-theme" />
            <Magnetic strength={4}>
              <Link to="/connexion" className="ed-pill ed-pill-ghost ed-pill-sm">
                Connexion
              </Link>
            </Magnetic>
            <Magnetic strength={4}>
              <Link to="/inscription" className="ed-pill ed-pill-sm">
                Créer mon espace
                <ArrowUpRight size={14} />
              </Link>
            </Magnetic>
          </div>
        </div>
      </header>

      <main>
        <section className="ed-hero" ref={heroRef}>
          <motion.div className="ed-hero-media" style={reduce ? undefined : { y: mediaY, scale: mediaScale }} aria-hidden="true">
            <HeroFilm />
          </motion.div>
          <div className="ed-hero-veil" aria-hidden="true" />
          <motion.div className="ed-hero-copy" style={reduce ? undefined : { y: titleY, opacity: titleFade }}>
            <motion.p className="ed-eyebrow" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
              Finances personnelles · Antananarivo
            </motion.p>
            <h1>
              <RiseLine text="Votre argent." />
              <motion.span
                className="ed-hero-line-dim"
                initial={reduce ? false : { opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: 0.18, ease: EASE }}
                style={{ display: 'block' }}
              >
                Votre cap.
              </motion.span>
            </h1>
            <motion.p className="ed-hero-sub" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.3, ease: EASE }}>
              Voyez clairement ce que vous gagnez, dépensez et mettez de côté. Chaque mois, un peu plus près de vos projets.
            </motion.p>
            <motion.div className="ed-hero-actions" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.4, ease: EASE }}>
              <Magnetic>
                <Link to="/inscription" className="ed-pill">
                  Commencer gratuitement
                  <ArrowUpRight size={16} />
                </Link>
              </Magnetic>
              <Magnetic>
                <a href="#decouvrir" className="ed-pill ed-pill-ghost">
                  Découvrir Cap
                  <ArrowRight size={16} />
                </a>
              </Magnetic>
              {canInstall && (
                <Magnetic>
                  <button type="button" className="ed-pill ed-pill-ghost" onClick={() => void install()}>
                    Installer l'application
                    <Download size={16} />
                  </button>
                </Magnetic>
              )}
            </motion.div>
            {ios && (
              <motion.p className="ed-install-ios" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.5 }}>
                Sur iPhone : touchez Partager, puis « Sur l'écran d'accueil ».
              </motion.p>
            )}
            <motion.div className="ed-hero-meta" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.6 }}>
              <span /> Ariary · MGA <span /> Espace privé <span /> Sans publicité
            </motion.div>
          </motion.div>
          <a href="#decouvrir" className="ed-hero-scroll" aria-label="Défiler vers la suite">
            DÉFILER
            <span className="ed-scroll-track"><span /></span>
          </a>
        </section>

        <section id="decouvrir" className="ed-manifesto">
          <h2 className="ed-manifesto-head">
            <RiseLine text="Là où votre" />
            <span className="ed-manifesto-line">
              <RiseLine text="vision rencontre" inline />
              <span className="ed-capsule" aria-hidden="true">
                {reduce ? <img src="/media/hero-2.jpg" alt="" /> : <video autoPlay muted loop playsInline preload="metadata" poster="/media/hero-2.jpg"><source src="/media/hero-film.mp4" type="video/mp4" /></video>}
              </span>
              <RiseLine text="votre argent." inline />
            </span>
          </h2>
          <Reveal delay={0.1}>
            <p className="ed-manifesto-copy">
              Cap réunit vos dépenses, vos budgets et votre épargne au même endroit. Vous voyez clair, sans tableur et sans calcul.
            </p>
          </Reveal>
          <Reveal delay={0.18}>
            <Magnetic>
              <Link to="/inscription" className="ed-pill">
                Créer mon espace
                <ArrowUpRight size={16} />
              </Link>
            </Magnetic>
          </Reveal>
        </section>

        <section id="explorer" className={reduce ? 'ed-stage is-static' : 'ed-stage'} aria-label="Cap en volume">
          <div className="ed-stage-pin">
            <div className="ed-stage-chapters">
              <article className="ed-stage-chapter">
                <p className="ed-eyebrow">01 · Dépenses</p>
                <h2>
                  Chaque ariary
                  <br />
                  <span>gardé en vue.</span>
                </h2>
                <p className="ed-stage-copy">Une dépense, un revenu. Tout se range au même endroit, le jour même.</p>
              </article>
              <article className="ed-stage-chapter">
                <p className="ed-eyebrow">02 · Budgets</p>
                <h2>
                  Un cadre clair,
                  <br />
                  <span>mois après mois.</span>
                </h2>
                <p className="ed-stage-copy">Vous fixez un plafond par catégorie. Cap montre ce qu'il reste, sans calcul.</p>
              </article>
              <article className="ed-stage-chapter">
                <p className="ed-eyebrow">03 · Objectifs</p>
                <h2>
                  Vos projets
                  <br />
                  <span>prennent forme.</span>
                </h2>
                <p className="ed-stage-copy">Un montant, une date, une progression. L'épargne devient visible.</p>
              </article>
            </div>
            <p className="ed-stage-note">Défilez · la scène tourne avec vous</p>
          </div>
        </section>

        <section id="realisations" className="ed-gallery" ref={galleryRef}>
          <h2 className="ed-gallery-title">
            <span className="ed-gallery-line"><RiseLine text="Des mois faits pour" /></span>
            <span className="ed-gallery-line ed-dim"><RiseLine text="être vécus." /></span>
          </h2>
          <div className="ed-arches">
            {gallery.map((item, index) => (
              <Arch key={item.label} item={item} index={index} active={index === active} progress={galleryScroll.scrollYProgress} onSelect={() => setActive(index)} />
            ))}
          </div>
          <div className="ed-gallery-caption" aria-live="polite">
            <strong>{current.label}</strong>
            <span>{current.text}</span>
          </div>
          <div className="ed-gallery-controls">
            <Magnetic strength={5}>
              <button type="button" className="ed-round" onClick={() => step(-1)} aria-label="Visuel précédent">
                <ArrowLeft size={16} />
              </button>
            </Magnetic>
            <Magnetic strength={5}>
              <button type="button" className="ed-round" onClick={() => step(1)} aria-label="Visuel suivant">
                <ArrowRight size={16} />
              </button>
            </Magnetic>
            <span className="ed-gallery-count">0{active + 1} / 0{gallery.length}</span>
          </div>
        </section>

        <section id="commencer" className="ed-closing">
          <Reveal>
            <p className="ed-eyebrow">Votre prochain mois commence maintenant</p>
            <h2>
              Faites de la place<br />
              <span>pour ce qui compte.</span>
            </h2>
            <Magnetic>
              <Link to="/inscription" className="ed-pill">
                Créer mon espace gratuitement
                <ArrowUpRight size={16} />
              </Link>
            </Magnetic>
            <p className="ed-closing-note">
              <Check size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
              Gratuit · Privé · En ariary
            </p>
          </Reveal>
        </section>
      </main>

      <footer className="ed-footer">
        <Link to="/" aria-label="Cap, accueil">
          <CapLogo className="cap-logo-image cap-logo-footer ed-logo cap-logo-on-light" />
        </Link>
        <span>Vos finances, en confiance. · Antananarivo, Madagascar</span>
        <div>
          <Link to="/connexion" className="ed-link">Connexion</Link>
          <Link to="/inscription" className="ed-link">Créer un espace</Link>
        </div>
      </footer>
    </div>
  )
}
