import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { agencyConfig } from '../config/agency.config'

const links = [
  { label: 'Residences', href: '/properties' },
  { label: 'Approach', href: '/#approach' },
  { label: 'Journal', href: '/#journal' },
  { label: 'Agency portal', href: '/login' },
]

export function Navbar() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/8 bg-[var(--agency-color-ink)]/75 backdrop-blur-xl">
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
            <Link key={link.href} to={link.href} className="text-sm text-white/70 transition hover:text-[var(--agency-color-accent-light)]">
              {link.label}
            </Link>
          ))}
        </div>

        <Link to="/#contact" className="hidden border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.18em] text-[var(--agency-color-accent-pale)] transition hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)] md:inline-flex">
          Private enquiry
        </Link>

        <button
          type="button"
          className="grid size-11 place-items-center border border-white/15 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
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
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/8 bg-[var(--agency-color-ink)] md:hidden"
          >
            <div className="flex flex-col px-5 py-6">
              {links.map((link) => (
                <Link key={link.href} to={link.href} onClick={() => setOpen(false)} className="border-b border-white/8 py-4 text-lg text-white/80">
                  {link.label}
                </Link>
              ))}
              <Link to="/#contact" onClick={() => setOpen(false)} className="mt-5 bg-[var(--agency-color-accent)] px-5 py-4 text-center text-xs font-bold uppercase tracking-[0.18em] text-[var(--agency-color-ink)]">
                Private enquiry
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
