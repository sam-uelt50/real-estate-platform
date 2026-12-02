import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LeadManagement } from '../components/LeadManagement'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../contexts/AuthContext'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { agencyConfig } from '../config/agency.config'
import { getAgencyProperties, type DashboardProperty } from '../services/properties'

export function AgencyDashboardPage() {
  const { user, membership, signOut } = useAuth()
  const [result, setResult] = useState<{ agencyId: string; properties?: DashboardProperty[]; error?: boolean } | null>(null)
  const [retry, setRetry] = useState(0)
  const [signOutError, setSignOutError] = useState('')
  usePageMetadata(`Agency dashboard | ${agencyConfig.brand.name}`, 'Manage and review your agency property catalog.')

  useEffect(() => {
    if (!membership) return
    let active = true
    void getAgencyProperties(membership.agencyId)
      .then((properties) => {
        if (active) setResult({ agencyId: membership.agencyId, properties })
      })
      .catch(() => {
        if (active) setResult({ agencyId: membership.agencyId, error: true })
      })

    return () => {
      active = false
    }
  }, [membership, retry])

  async function handleSignOut() {
    setSignOutError('')
    try {
      await signOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Unable to sign out.')
    }
  }

  const loading = !membership || result?.agencyId !== membership.agencyId
  const error = !loading && result?.error === true
  const properties = !loading && !error ? result?.properties ?? [] : []
  const publishedCount = properties.filter((property) => property.isPublished).length
  const draftCount = properties.length - publishedCount

  return (
    <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
      <Navbar />
      <main className="px-5 pb-24 pt-32 sm:px-8 lg:px-12 lg:pt-40">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">Agency workspace</p>
              <h1 className="mt-4 font-serif-display text-5xl tracking-[-0.04em]">Property overview.</h1>
              <p className="mt-3 text-sm text-white/55">{user?.email} · {membership?.role}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/properties" className="border border-white/20 px-5 py-3 text-center text-[10px] uppercase tracking-[0.14em] hover:border-[var(--agency-color-accent)] hover:text-[var(--agency-color-accent-light)]">View public site</Link>
              <button type="button" onClick={() => void handleSignOut()} className="border border-[var(--agency-color-accent)]/60 px-5 py-3 text-[10px] uppercase tracking-[0.14em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Sign out</button>
            </div>
          </div>

          {signOutError && <p role="alert" className="mt-5 text-sm text-red-300">{signOutError}</p>}

          <section aria-label="Property totals" className="mt-8 grid gap-4 sm:grid-cols-3">
            <MetricCard label="Total properties" value={loading ? '—' : properties.length.toString()} />
            <MetricCard label="Published" value={loading ? '—' : publishedCount.toString()} />
            <MetricCard label="Draft / hidden" value={loading ? '—' : draftCount.toString()} />
          </section>

          <section className="mt-12">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-serif-display text-3xl">Property catalog</h2>
                <p className="mt-2 text-sm text-white/45">Read-only overview. Property writes are not enabled in this phase.</p>
              </div>
            </div>

            {loading ? (
              <div role="status" className="space-y-3">
                <div className="h-20 animate-pulse bg-white/5" />
                <div className="h-20 animate-pulse bg-white/5" />
                <div className="h-20 animate-pulse bg-white/5" />
              </div>
            ) : error ? (
              <div role="alert" className="border border-red-300/25 bg-red-300/5 p-7">
                <h3 className="font-serif-display text-2xl">The property catalog could not be loaded.</h3>
                <p className="mt-3 text-sm text-white/60">Confirm your membership and database access, then try again.</p>
                <button type="button" onClick={() => setRetry((current) => current + 1)} className="mt-5 border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.14em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Try again</button>
              </div>
            ) : properties.length === 0 ? (
              <div className="border border-white/10 px-6 py-14 text-center">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--agency-color-accent)]">No properties yet</p>
                <p className="mt-4 text-sm text-white/55">Add properties to this agency in Supabase to see them here.</p>
              </div>
            ) : (
              <div className="divide-y divide-white/10 border-y border-white/10">
                {properties.map((property) => (
                  <article key={property.id} className="grid gap-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="flex items-start gap-4">
                      {property.images[0] && <img src={property.images[0].src} alt="" className="size-20 shrink-0 object-cover" loading="lazy" />}
                      <div>
                        <h3 className="font-serif-display text-xl">{property.name}</h3>
                        <p className="mt-1 text-xs text-white/50">{property.neighborhood}, {property.location} · {property.type} · {property.transactionType}</p>
                        <p className="mt-2 text-[10px] uppercase tracking-[0.13em] text-white/45">Updated {new Date(property.updatedAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 sm:justify-end">
                      <span className={`text-[9px] uppercase tracking-[0.15em] ${property.isPublished ? 'text-emerald-200/80' : 'text-white/45'}`}>
                        {property.isPublished ? 'Published' : 'Draft'}
                      </span>
                      {property.isPublished && <Link to={`/properties/${property.slug}`} className="border border-white/15 px-4 py-2 text-[9px] uppercase tracking-[0.12em] hover:border-[var(--agency-color-accent)]">View listing</Link>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {membership && user && (
            <LeadManagement
              agencyId={membership.agencyId}
              userId={user.id}
              properties={properties}
            />
          )}
        </div>
      </main>
    </div>
  )
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-white/10 bg-white/[0.025] p-5">
      <p className="text-[9px] uppercase tracking-[0.16em] text-white/45">{label}</p>
      <p className="mt-3 font-serif-display text-3xl text-[var(--agency-color-accent-light)]">{value}</p>
    </div>
  )
}
