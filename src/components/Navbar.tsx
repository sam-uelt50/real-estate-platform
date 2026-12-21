import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Link, useLocation } from 'react-router-dom'
import { agencyConfig } from '../config/agency.config'
import { isDemoMode } from '../services/demoMode'

const links = [
  { label: agencyConfig.copy.navigationCollection, href: '/properties' },
  { label: agencyConfig.copy.navigationApproach, href: '/#approach' },
  { label: agencyConfig.copy.navigationContact, href: '/#contact' },
  { label: agencyConfig.copy.navigationPortal, href: '/login' },
]

export function Navbar() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const routeKey = `${location.pathname}${location.hash}`
  const [openRoute, setOpenRoute] = useState<string | null>(null)
  const open = openRoute === routeKey

  useEffect(() => {
    if (!open) return

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenRoute(null)
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  return (
    <header className={`fixed inset-x-0 ${isDemoMode() ? 'top-8' : 'top-0'} z-50 border-b border-white/8 bg-[var(--agency-color-ink)]/75 backdrop-blur-xl`}>
      <nav className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12" aria-label="Primary navigation">
        <Link to="/" className="flex items-center gap-3 text-white" aria-label={`${agencyConfig.brand.name} home`}>
          <span className="grid size-9 place-items-center border border-[var(--agency-color-accent)]/70 text-[11px] tracking-[0.18em]">{agencyConfig.brand.monogram}</span>
          <span>
            <span className="block font-serif-display text-lg leading-none">{agencyConfig.brand.wordmarkPrimary}</span>
            <span className="mt-1 block text-[8px] uppercase tracking-[0.38em] text-[var(--agency-color-accent)]">{agencyConfig.brand.wordmarkSecondary}</span>
          </span>
        </Link>

        <div className="hidden items-center gap-9 md:flex">
          {links.map((link) => (
            <Link key={link.href} to={link.href} className="nav-link relative py-3 text-[10px] uppercase tracking-[0.16em] text-white/65 transition hover:text-[var(--agency-color-accent-light)]">
              {link.label}
            </Link>
          ))}
        </div>

        <a
          href={`mailto:${agencyConfig.contact.email}?subject=${encodeURIComponent(`List a property with ${agencyConfig.brand.name}`)}`}
          className="hidden border border-[var(--agency-color-accent)]/55 px-5 py-3 text-[9px] uppercase tracking-[0.16em] text-[var(--agency-color-accent-pale)] transition hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--agency-color-accent-light)] lg:inline-flex"
        >
          List a property
        </a>

        <button
          type="button"
          className="grid size-11 place-items-center border border-white/15 transition hover:border-[var(--agency-color-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--agency-color-accent-light)] md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpenRoute(open ? null : routeKey)}
        >
          <span className="relative block h-4 w-5">
            <span className={`absolute left-0 top-1 block h-px w-5 bg-white transition ${open ? 'translate-y-[6px] rotate-45' : ''}`} />
            <span className={`absolute left-0 top-[7px] block h-px w-5 bg-white transition ${open ? 'opacity-0' : ''}`} />
            <span className={`absolute left-0 top-[13px] block h-px w-5 bg-white transition ${open ? '-translate-y-[6px] -rotate-45' : ''}`} />
          </span>
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/8 bg-[var(--agency-color-ink)] md:hidden"
          >
            <div className="flex flex-col px-5 py-5">
              {links.map((link) => (
                <Link key={link.href} to={link.href} onClick={() => setOpenRoute(null)} className="border-b border-white/8 py-4 text-sm uppercase tracking-[0.1em] text-white/80 transition hover:text-[var(--agency-color-accent-light)]">
                  {link.label}
                </Link>
              ))}
              <a
                href={`mailto:${agencyConfig.contact.email}?subject=${encodeURIComponent(`List a property with ${agencyConfig.brand.name}`)}`}
                onClick={() => setOpenRoute(null)}
                className="mt-5 bg-[var(--agency-color-accent)] px-5 py-4 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--agency-color-ink)] transition hover:bg-[var(--agency-color-accent-hover)]"
              >
                List a property
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
