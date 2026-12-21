import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useReducedMotion } from 'framer-motion'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import './App.css'
import { Navbar } from './components/Navbar'
import { PropertyCard } from './components/PropertyCard'
import { PropertyImageShowcase } from './components/PropertyImageShowcase'
import { PropertyDetailPage } from './pages/PropertyDetailPage'
import { PropertiesPage } from './pages/PropertiesPage'
import { AgencyDashboardPage } from './pages/AgencyDashboardPage'
import { SignInPage } from './pages/SignInPage'
import { ProtectedAgencyRoute } from './components/ProtectedAgencyRoute'
import { usePageMetadata } from './hooks/usePageMetadata'
import {
  formatPropertyPrice,
  getProperties,
  getPropertyLoadErrorCategory,
  type Property,
  type PropertyLoadErrorCategory,
} from './services/properties'
import { isDemoMode } from './services/demoMode'
import { agencyConfig } from './config/agency.config'

const HeroScene = lazy(() => import('./components/HeroScene'))

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function isLowPowerDevice() {
  const extendedNavigator = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
    deviceMemory?: number
  }
  const connection = extendedNavigator.connection
  return Boolean(
    connection?.saveData
    || connection?.effectiveType === '2g'
    || connection?.effectiveType === 'slow-2g'
    || (extendedNavigator.deviceMemory !== undefined && extendedNavigator.deviceMemory <= 4),
  )
}

function StaticArchitecture() {
  return (
    <div className="hero-architecture-fallback" aria-hidden="true">
      <span className="hero-architecture-fallback__wall" />
      <span className="hero-architecture-fallback__glass" />
      <span className="hero-architecture-fallback__roof" />
    </div>
  )
}

function DemoModeBanner() {
  if (!isDemoMode()) return null

  return (
    <div className="demo-mode-banner fixed inset-x-0 top-0 z-[60] px-4 py-2 text-center text-[9px] uppercase tracking-[0.16em]" role="status">
      {agencyConfig.copy.demoBanner}
    </div>
  )
}

function HomePage() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [coarsePointer] = useState(() => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 640)
  const [lowPower] = useState(isLowPowerDevice)
  const [webglAvailable] = useState(supportsWebGL)
  const prefersReducedMotion = useReducedMotion()
  const useFallback = coarsePointer || lowPower || !webglAvailable || prefersReducedMotion
  const [properties, setProperties] = useState<Property[]>([])
  const [heroProperty, setHeroProperty] = useState<Property>()
  const [propertiesLoading, setPropertiesLoading] = useState(true)
  const [propertiesError, setPropertiesError] = useState<PropertyLoadErrorCategory | null>(null)
  const photographProperties = useMemo(
    () => properties.filter((property) => property.images.length > 0),
    [properties],
  )
  const featuredProperty = heroProperty ?? photographProperties[0]
  const setActiveHeroProperty = useCallback((property: Property | undefined) => {
    setHeroProperty(property)
  }, [])

  usePageMetadata(agencyConfig.brand.browserTitle, agencyConfig.brand.description)

  useEffect(() => {
    if (!prefersReducedMotion) {
      gsap.registerPlugin(ScrollTrigger)
      const context = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
          gsap.fromTo(
            element,
            { y: 36, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.9,
              ease: 'power3.out',
              scrollTrigger: { trigger: element, start: 'top 86%', once: true },
            },
          )
        })

        if (!coarsePointer) {
          const heroVisual = rootRef.current?.querySelector<HTMLElement>('[data-hero-parallax]')
          if (heroVisual) {
            gsap.to(heroVisual, {
              yPercent: 6,
              ease: 'none',
              scrollTrigger: {
                trigger: '#home-hero',
                start: 'top top',
                end: 'bottom top',
                scrub: 0.7,
              },
            })
          }
        }
      }, rootRef)

      return () => context.revert()
    }
  }, [coarsePointer, prefersReducedMotion])

  useEffect(() => {
    let active = true
    void getProperties()
      .then((items) => {
        if (active) setProperties(items)
      })
      .catch((error: unknown) => {
        if (active) setPropertiesError(getPropertyLoadErrorCategory(error))
      })
      .finally(() => {
        if (active) setPropertiesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div ref={rootRef} className="overflow-hidden bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
      <Navbar />

      <main>
        <section
          id="home-hero"
          className="hero-section relative isolate min-h-[780px] overflow-hidden border-b border-white/8 pt-20 lg:min-h-[min(920px,100svh)]"
        >
          <PropertyImageShowcase
            properties={photographProperties}
            reducedMotion={Boolean(prefersReducedMotion)}
            onActiveProperty={setActiveHeroProperty}
          />
          <div className="hero-scrim" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_76%_44%,var(--agency-color-accent-glow),transparent_30rem)]" />
          <div className="relative z-10 mx-auto grid grid-cols-1 min-h-[700px] max-w-[1440px] items-center px-5 sm:px-8 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)] lg:px-12">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.9, ease: 'easeOut' }}
              className="relative z-10 min-w-0 w-full pt-16 lg:pt-0"
            >
              <p className="mb-7 flex items-center gap-3 text-[10px] uppercase tracking-[0.32em] text-[var(--agency-color-accent)]">
                <span className="h-px w-10 bg-[var(--agency-color-accent)]" />
                {agencyConfig.brand.collectionLabel}
              </p>
              <h1 className="w-full min-w-0 max-w-[720px] font-serif-display text-[clamp(3rem,7.4vw,7.7rem)] leading-[0.88] tracking-[-0.06em]">
                {agencyConfig.copy.homeHeadlineFirst}
                <span className="block italic text-[var(--agency-color-accent-light)]">{agencyConfig.copy.homeHeadlineSecond}</span>
              </h1>
              <p className="mt-8 max-w-md text-sm leading-7 text-white/70 sm:text-base">
                {agencyConfig.copy.homeIntroduction}
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link to="/properties" className="group inline-flex items-center gap-4 bg-[var(--agency-color-accent)] px-6 py-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--agency-color-ink)] transition hover:bg-[var(--agency-color-accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--agency-color-accent-light)]">
                  {agencyConfig.copy.exploreProperties}
                  <span aria-hidden="true" className="text-base transition-transform group-hover:translate-x-1">↗</span>
                </Link>
                <a
                  href={`mailto:${agencyConfig.contact.email}?subject=${encodeURIComponent(`List a property with ${agencyConfig.brand.name}`)}`}
                  className="border border-white/35 bg-black/10 px-6 py-4 text-center text-[10px] uppercase tracking-[0.16em] text-white transition hover:border-[var(--agency-color-accent-light)] hover:text-[var(--agency-color-accent-light)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--agency-color-accent-light)]"
                >
                  {agencyConfig.copy.listProperty}
                </a>
              </div>
              <a href="#residences" className="mt-12 inline-flex items-center gap-3 text-[9px] uppercase tracking-[0.2em] text-white/60 transition hover:text-white">
                <span className="grid size-8 place-items-center rounded-full border border-white/25 text-sm" aria-hidden="true">↓</span>
                {agencyConfig.copy.discoverCollection}
              </a>
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: prefersReducedMotion ? 0 : 1.2, delay: prefersReducedMotion ? 0 : 0.15 }}
              className="relative -mx-5 h-[340px] sm:-mx-8 sm:h-[480px] lg:mx-0 lg:h-[min(680px,78svh)]"
              data-hero-parallax
            >
              {useFallback ? (
                <StaticArchitecture />
              ) : (
                <SceneErrorBoundary fallback={<StaticArchitecture />}>
                  <Suspense fallback={<StaticArchitecture />}>
                    <HeroScene />
                  </Suspense>
                </SceneErrorBoundary>
              )}
              {featuredProperty ? (
                <Link
                  to={`/properties/${featuredProperty.slug}`}
                  className="hero-property-card absolute bottom-4 right-5 z-10 block w-[min(340px,calc(100%-2.5rem))] p-5 text-white sm:bottom-8 sm:right-8 lg:bottom-12 lg:right-2"
                >
                  <span className="flex items-center justify-between gap-4 text-[8px] uppercase tracking-[0.2em] text-[var(--agency-color-accent-light)]">
                    <span>{featuredProperty.isDemo ? `${agencyConfig.copy.sampleListingLabel} · Demo` : 'A selected residence'}</span>
                    <span aria-hidden="true">↗</span>
                  </span>
                  <span className="mt-3 block font-serif-display text-2xl">{featuredProperty.name}</span>
                  <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-white/55">{featuredProperty.neighborhood}, {featuredProperty.location}</span>
                  <span className="mt-4 block border-t border-white/15 pt-3 text-sm text-white/85">{formatPropertyPrice(featuredProperty)}</span>
                </Link>
              ) : (
                <span className="absolute bottom-4 right-5 z-10 border border-white/15 bg-black/45 px-3 py-2 text-[8px] uppercase tracking-[0.2em] text-white/65 backdrop-blur sm:bottom-8 sm:right-8">
                  Architectural study
                </span>
              )}
            </motion.div>
          </div>
        </section>

        <section id="residences" className="bg-[var(--agency-color-paper)] px-5 py-24 text-[var(--agency-color-text-dark)] sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto max-w-[1440px]">
            <div data-reveal className="mb-12 flex items-end justify-between">
              <div>
                <p className="mb-4 text-[10px] uppercase tracking-[0.28em] text-[var(--agency-color-accent-dark)]">{agencyConfig.copy.collectionEyebrow}</p>
                <h2 className="font-serif-display text-5xl tracking-[-0.04em] sm:text-6xl">{agencyConfig.copy.collectionHeadline}</h2>
              </div>
              <Link to="/properties" className="hidden border-b border-[var(--agency-color-text-dark)]/30 pb-2 text-xs uppercase tracking-[0.18em] sm:block">View all properties</Link>
            </div>

            {propertiesLoading ? (
              <div role="status" className="py-12 text-sm text-[var(--agency-color-text-dark)]/60">Loading residences…</div>
            ) : propertiesError ? (
              <div role="alert" className="py-12 text-sm text-[var(--agency-color-text-dark)]/70">Residences could not be loaded. Cause category: <span className="font-semibold capitalize">{propertiesError}</span>.</div>
            ) : (
              properties.length === 0 ? (
                <p className="py-12 text-sm text-[var(--agency-color-text-dark)]/60">No residences are currently published.</p>
              ) : (
                <div className="grid gap-5 lg:grid-cols-3">
                  {properties.map((property) => (
                    <div data-reveal key={property.id}>
                      <PropertyCard property={property} />
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </section>

        <section id="approach" className="border-b border-white/8 px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
          <div data-reveal className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[1fr_1.15fr] lg:items-end">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--agency-color-accent)]">{agencyConfig.copy.approachEyebrow}</p>
            <h2 className="font-serif-display max-w-4xl text-5xl leading-[1.02] tracking-[-0.045em] sm:text-7xl">
          {agencyConfig.copy.approachHeadlineFirst}
          <span className="block italic text-white/42">{agencyConfig.copy.approachHeadlineSecond}</span>
            </h2>
          </div>
        </section>

        <section id="journal" className="px-5 py-20 sm:px-8 lg:px-12">
          <div data-reveal className="mx-auto flex max-w-[1440px] flex-col gap-8 border-t border-white/12 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-sm leading-7 text-white/55">
              {agencyConfig.brand.description}
            </p>
            <span className="text-[9px] uppercase tracking-[0.24em] text-[var(--agency-color-accent)]">{agencyConfig.brand.name} · Demo</span>
          </div>
        </section>

        <section id="contact" className="bg-[var(--agency-color-accent)] px-5 py-16 text-[var(--agency-color-ink)] sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-serif-display text-4xl sm:text-5xl">{agencyConfig.copy.contactHeadline}</h2>
            <div className="grid gap-5 sm:justify-items-end">
              <div className="grid gap-2 text-sm">
                <p>{agencyConfig.contact.officeAddress}</p>
                <a href={`tel:${agencyConfig.contact.phone.replace(/[^\d+]/g, '')}`} className="hover:underline">{agencyConfig.contact.phone}</a>
              </div>
              <a href={`mailto:${agencyConfig.contact.email}`} className="border border-[var(--agency-color-ink)]/35 px-6 py-4 text-center text-xs font-bold uppercase tracking-[0.16em] transition hover:bg-[var(--agency-color-ink)] hover:text-white">
                {agencyConfig.copy.contactAction}
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

function ScrollToLocation() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return null
}

function NotFoundPage() {
  usePageMetadata(`Page not found | ${agencyConfig.brand.name} Demo`, 'The requested demo page could not be found.')

  return (
    <main className="min-h-screen bg-[var(--agency-color-ink)] px-5 pb-24 pt-36 text-[var(--agency-color-text)] sm:px-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs uppercase tracking-[0.22em] text-[var(--agency-color-accent)]">Demo · 404</p>
        <h1 className="mt-5 font-serif-display text-5xl">This page is not here.</h1>
        <Link to="/" className="mt-8 inline-flex border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.16em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">
          Return home
        </Link>
      </div>
    </main>
  )
}

function App() {
  return (
    <>
      <DemoModeBanner />
      <ScrollToLocation />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/properties" element={<PropertiesPage />} />
        <Route path="/properties/:slug" element={<PropertyDetailPage />} />
        <Route path="/login" element={<SignInPage />} />
        <Route path="/dashboard" element={<ProtectedAgencyRoute><AgencyDashboardPage /></ProtectedAgencyRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}

export default App
