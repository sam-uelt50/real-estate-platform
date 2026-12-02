import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion } from 'framer-motion'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { PropertyCard } from './components/PropertyCard'
import { PropertyDetailPage } from './pages/PropertyDetailPage'
import { PropertiesPage } from './pages/PropertiesPage'
import { AgencyDashboardPage } from './pages/AgencyDashboardPage'
import { SignInPage } from './pages/SignInPage'
import { ProtectedAgencyRoute } from './components/ProtectedAgencyRoute'
import { usePageMetadata } from './hooks/usePageMetadata'
import { getProperties, type Property } from './services/properties'
import { agencyConfig } from './config/agency.config'

const HeroScene = lazy(() => import('./components/HeroScene'))

function HomePage() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [useFallback] = useState(() =>
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [properties, setProperties] = useState<Property[]>([])
  const [propertiesLoading, setPropertiesLoading] = useState(true)
  const [propertiesError, setPropertiesError] = useState(false)

  usePageMetadata(`${agencyConfig.brand.name} | Demo residences`, `Explore a curated collection of illustrative demo properties from ${agencyConfig.brand.name}.`)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!reduced) {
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
      }, rootRef)

      return () => context.revert()
    }
  }, [])

  useEffect(() => {
    let active = true
    void getProperties()
      .then((items) => {
        if (active) setProperties(items.slice(0, 3))
      })
      .catch(() => {
        if (active) setPropertiesError(true)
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
        <section className="relative min-h-[780px] border-b border-white/8 pt-20 lg:min-h-[820px]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_45%,var(--agency-color-accent-glow),transparent_28rem)]" />
          <div className="mx-auto grid min-h-[700px] max-w-[1440px] items-center px-5 sm:px-8 lg:grid-cols-[44%_56%] lg:px-12">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              className="relative z-10 pt-16 lg:pt-0"
            >
              <p className="mb-7 flex items-center gap-3 text-[10px] uppercase tracking-[0.32em] text-[var(--agency-color-accent)]">
                <span className="h-px w-10 bg-[var(--agency-color-accent)]" />
                Distinctive residences
              </p>
              <h1 className="max-w-[650px] font-serif-display text-[clamp(3.6rem,7vw,7.4rem)] leading-[0.88] tracking-[-0.055em]">
                Space to
                <span className="block italic text-[var(--agency-color-accent-light)]">live beautifully.</span>
              </h1>
              <p className="mt-8 max-w-md text-base leading-7 text-white/58">
                Exceptional homes, quietly presented. A curated demonstration of considered property representation.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link to="/properties" className="bg-[var(--agency-color-accent)] px-6 py-4 text-xs font-bold uppercase tracking-[0.16em] text-[var(--agency-color-ink)] transition hover:bg-[var(--agency-color-accent-hover)]">
                  Explore residences
                </Link>
                <a href="#approach" className="border border-white/18 px-6 py-4 text-xs uppercase tracking-[0.16em] text-white transition hover:border-[var(--agency-color-accent)]">
                  Our approach
                </a>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.2, delay: 0.15 }}
              className="relative h-[360px] sm:h-[470px] lg:h-[620px]"
            >
              {useFallback ? (
                <div className="absolute inset-[8%] rounded-[50%_50%_8%_8%] bg-[linear-gradient(145deg,var(--agency-color-hero-stone)_0%,var(--agency-color-hero-roof)_55%,var(--agency-color-frame)_56%,var(--agency-color-ink)_100%)] shadow-[0_40px_100px_rgba(0,0,0,0.5)]">
                  <div className="absolute bottom-0 left-[18%] h-[68%] w-[64%] border-x border-t border-[var(--agency-color-ink)]/25 bg-white/10" />
                </div>
              ) : (
                <Suspense fallback={<div className="absolute inset-0 animate-pulse rounded-full bg-white/5" />}>
                  <HeroScene />
                </Suspense>
              )}
              <span className="absolute bottom-4 right-4 border border-white/10 bg-[var(--agency-color-ink)]/70 px-3 py-2 text-[9px] uppercase tracking-[0.22em] text-white/55 backdrop-blur">
                Architectural study · Demo
              </span>
            </motion.div>
          </div>
        </section>

        <section id="residences" className="bg-[var(--agency-color-paper)] px-5 py-24 text-[var(--agency-color-text-dark)] sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto max-w-[1440px]">
            <div data-reveal className="mb-12 flex items-end justify-between">
              <div>
                <p className="mb-4 text-[10px] uppercase tracking-[0.28em] text-[var(--agency-color-accent-dark)]">The collection</p>
                <h2 className="font-serif-display text-5xl tracking-[-0.04em] sm:text-6xl">Remarkable by nature.</h2>
              </div>
              <Link to="/properties" className="hidden border-b border-[var(--agency-color-text-dark)]/30 pb-2 text-xs uppercase tracking-[0.18em] sm:block">View all properties</Link>
            </div>

            {propertiesLoading ? (
              <div role="status" className="py-12 text-sm text-[var(--agency-color-text-dark)]/60">Loading residences…</div>
            ) : propertiesError ? (
              <div role="alert" className="py-12 text-sm text-[var(--agency-color-text-dark)]/70">Residences could not be loaded. Please try again later.</div>
            ) : (
              properties.length === 0 ? (
                <p className="py-12 text-sm text-[var(--agency-color-text-dark)]/60">No demo residences are currently published.</p>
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
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--agency-color-accent)]">A considered service</p>
            <h2 className="font-serif-display max-w-4xl text-5xl leading-[1.02] tracking-[-0.045em] sm:text-7xl">
              Guided by context.
              <span className="block italic text-white/42">Defined by discretion.</span>
            </h2>
          </div>
        </section>

        <section id="journal" className="px-5 py-20 sm:px-8 lg:px-12">
          <div data-reveal className="mx-auto flex max-w-[1440px] flex-col gap-8 border-t border-white/12 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-sm leading-7 text-white/55">
              This is demo presentation content for a reusable real-estate platform. Listings, locations, and imagery are illustrative.
            </p>
            <span className="text-[9px] uppercase tracking-[0.24em] text-[var(--agency-color-accent)]">{agencyConfig.brand.name} · Demo</span>
          </div>
        </section>

        <section id="contact" className="bg-[var(--agency-color-accent)] px-5 py-16 text-[var(--agency-color-ink)] sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-serif-display text-4xl sm:text-5xl">Begin a private conversation.</h2>
            <a href={`mailto:${agencyConfig.contact.email}`} className="border border-[var(--agency-color-ink)]/35 px-6 py-4 text-center text-xs font-bold uppercase tracking-[0.16em] transition hover:bg-[var(--agency-color-ink)] hover:text-white">
              Make an enquiry
            </a>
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
