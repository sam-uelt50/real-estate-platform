import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LeadManagement } from '../components/LeadManagement'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../contexts/AuthContext'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { agencyConfig } from '../config/agency.config'
import {
  formatPropertyPrice,
  getAgencyProperties,
  getPropertyLoadErrorCategory,
  mergePropertySources,
  type AgencyLead,
  type DashboardProperty,
  type PropertyLoadErrorCategory,
} from '../services/properties'
import { PropertyPhoto } from '../components/PropertyPhoto'
import { demoProperties } from '../data/demoProperties'

export function AgencyDashboardPage() {
  const { user, membership, signOut } = useAuth()
  const [result, setResult] = useState<{
    agencyId: string
    properties?: DashboardProperty[]
    errorCategory?: PropertyLoadErrorCategory
  } | null>(null)
  const [retry, setRetry] = useState(0)
  const [signOutError, setSignOutError] = useState('')
  const [leadSummary, setLeadSummary] = useState<{ agencyId: string; newLeadCount: number } | null>(null)
  const localCollectionEnabled =
    import.meta.env.VITE_DASHBOARD_LOCAL_COLLECTION === 'true' &&
    (!import.meta.env.PROD || import.meta.env.VITE_ALLOW_DEMO_IN_PROD === 'true')
  usePageMetadata(`Agency dashboard | ${agencyConfig.brand.name}`, 'Manage and review your agency property catalog.')

  useEffect(() => {
    if (!membership) return
    let active = true
    void getAgencyProperties(membership.agencyId)
      .then((databaseProperties) => {
        const properties = localCollectionEnabled
          ? mergePropertySources(databaseProperties, demoProperties)
          : databaseProperties
        if (active) setResult({ agencyId: membership.agencyId, properties })
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            agencyId: membership.agencyId,
            properties: localCollectionEnabled
              ? mergePropertySources([], demoProperties)
              : undefined,
            errorCategory: getPropertyLoadErrorCategory(error),
          })
        }
      })

    return () => {
      active = false
    }
  }, [localCollectionEnabled, membership, retry])

  async function handleSignOut() {
    setSignOutError('')
    try {
      await signOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Unable to sign out.')
    }
  }

  const loading = !membership || result?.agencyId !== membership.agencyId
  const error = !loading && result?.errorCategory !== undefined && !localCollectionEnabled
  const properties = !loading && !error ? result?.properties ?? [] : []
  const agencyId = membership?.agencyId
  const draftCount = properties.filter(
    (property) => property.source !== 'front-end' && property.isPublished === false,
  ).length
  const newLeadCount = agencyId && leadSummary?.agencyId === agencyId
    ? leadSummary.newLeadCount
    : null
  const handleLeadsLoaded = useCallback((leads: AgencyLead[]) => {
    if (!agencyId) return
    setLeadSummary({
      agencyId,
      newLeadCount: leads.filter((lead) => lead.status === 'New').length,
    })
  }, [agencyId])

  return (
    <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
      <Navbar />
      <main className="px-5 pb-24 pt-32 sm:px-8 lg:px-12 lg:pt-40">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">{agencyConfig.copy.dashboardLabel}</p>
              <h1 className="mt-4 font-serif-display text-5xl tracking-[-0.04em]">{agencyConfig.copy.dashboardHeadline}</h1>
              <p className="mt-3 text-sm text-white/55">{user?.email} · {membership?.role}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/properties" className="border border-white/20 px-5 py-3 text-center text-[10px] uppercase tracking-[0.14em] hover:border-[var(--agency-color-accent)] hover:text-[var(--agency-color-accent-light)]">View public site</Link>
              <button type="button" onClick={() => void handleSignOut()} className="border border-[var(--agency-color-accent)]/60 px-5 py-3 text-[10px] uppercase tracking-[0.14em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Sign out</button>
            </div>
          </div>

          {signOutError && <p role="alert" className="mt-5 text-sm text-red-300">{signOutError}</p>}

          <section aria-label="Agency summary" className="dashboard-summary mt-8 grid gap-4 sm:grid-cols-3">
            <MetricCard label="New leads" value={newLeadCount === null ? '—' : newLeadCount.toString()} description="Awaiting first contact" />
            <MetricCard label="Average score" value="—" description="Not available in current lead data" />
            <MetricCard label="Drafts waiting" value={loading ? '—' : draftCount.toString()} description="Properties not yet published" />
          </section>

          <section className="mt-12" aria-labelledby="dashboard-properties-heading">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 id="dashboard-properties-heading" className="font-serif-display text-3xl">Properties</h2>
                <p className="mt-2 text-sm text-white/45">Current listings and availability. Property edits are not enabled in this view.</p>
              </div>
            </div>

            {!loading && localCollectionEnabled && result?.errorCategory && (
              <p role="alert" className="mb-5 border border-amber-200/20 bg-amber-200/5 p-4 text-sm text-amber-100/85">
                Live listings could not be loaded; showing front-end sample listings. Error category: {result.errorCategory}.
              </p>
            )}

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
              <div className="dashboard-property-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {properties.map((property) => {
                  const cardContent = (
                    <>
                      <div className="relative aspect-[3/2] overflow-hidden bg-white/5">
                        <PropertyPhoto
                          image={property.images[0]}
                          propertyName={property.name}
                          propertySlug={property.slug}
                          propertyType={property.type}
                          neighborhood={property.neighborhood}
                          location={property.location}
                          imageWidth={320}
                          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                          className="h-full w-full object-cover"
                          fallbackClassName="property-photo-placeholder"
                          isDemo={property.isDemo}
                        />
                        <span className="absolute left-3 top-3 bg-[var(--agency-color-ink)]/85 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-[var(--agency-color-accent-light)]">{property.availability}</span>
                      </div>
                      <div className="p-5">
                        <h3 className="font-serif-display text-xl">{property.name}</h3>
                        {property.source === 'front-end' && (
                          <span
                            className="mt-3 inline-flex border border-[var(--agency-color-accent)]/45 bg-[var(--agency-color-accent)]/5 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-[var(--agency-color-accent-light)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent-light)]"
                            title={agencyConfig.copy.frontEndSampleTooltip}
                            aria-label={`${agencyConfig.copy.frontEndSampleLabel}. ${agencyConfig.copy.frontEndSampleTooltip}`}
                            tabIndex={0}
                          >
                            {agencyConfig.copy.frontEndSampleLabel}
                          </span>
                        )}
                        <p className="mt-2 text-xs text-white/55">{property.neighborhood}, {property.location}</p>
                        <p className="mt-4 font-serif-display text-lg text-[var(--agency-color-accent-light)]">{formatPropertyPrice(property)}</p>
                        {property.source !== 'front-end' && (
                          <p className="mt-3 text-[9px] uppercase tracking-[0.15em] text-white/40">{property.isPublished ? 'Published listing' : 'Draft'}</p>
                        )}
                      </div>
                    </>
                  )

                  return (
                    <article key={property.id} className="dashboard-property-card overflow-hidden border border-white/10 bg-white/[0.025]">
                      {property.source === 'front-end' ? (
                        <div>{cardContent}</div>
                      ) : property.isPublished ? (
                        <Link to={`/properties/${property.slug}`} className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--agency-color-accent-light)]">
                          {cardContent}
                        </Link>
                      ) : (
                        <div>{cardContent}</div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {membership && user && (
            <LeadManagement
              agencyId={membership.agencyId}
              userId={user.id}
              properties={properties}
              onLeadsLoaded={handleLeadsLoaded}
            />
          )}
        </div>
      </main>
    </div>
  )
}

function MetricCard({ label, value, description }: { label: string; value: string; description: string }) {
  return (
    <div className="dashboard-metric border border-white/10 bg-white/[0.025] p-5">
      <p className="text-[9px] uppercase tracking-[0.16em] text-white/45">{label}</p>
      <p className="mt-3 font-serif-display text-3xl text-[var(--agency-color-accent-light)]">{value}</p>
      <p className="mt-2 text-xs text-white/45">{description}</p>
    </div>
  )
}
