import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { PropertyCard } from '../components/PropertyCard'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { agencyConfig } from '../config/agency.config'
import {
  getProperties,
  getPropertyLoadErrorCategory,
  type Availability,
  type Property,
  type PropertyLoadErrorCategory,
  type PropertyType,
  type TransactionType,
} from '../services/properties'

interface PropertyFilters {
  location: string
  minBudget: string
  maxBudget: string
  propertyType: string
  bedrooms: string
  transactionType: string
  availability: string
}

const initialFilters: PropertyFilters = {
  location: '',
  minBudget: '',
  maxBudget: '',
  propertyType: '',
  bedrooms: '',
  transactionType: '',
  availability: '',
}

const propertyTypes: PropertyType[] = ['Apartment', 'House', 'Villa', 'Penthouse']
const availabilityOptions: Availability[] = ['Available', 'Coming soon', 'Under offer', 'Rented']
const transactionTypes: TransactionType[] = ['Sale', 'Rent']
const noProperties: Property[] = []

function filterProperties(properties: Property[], filters: PropertyFilters) {
  const location = filters.location.trim().toLowerCase()
  const minBudget = filters.minBudget ? Number(filters.minBudget) : undefined
  const maxBudget = filters.maxBudget ? Number(filters.maxBudget) : undefined

  return properties.filter((property) => {
    const matchesLocation = !location || `${property.location} ${property.neighborhood}`.toLowerCase().includes(location)
    const matchesMin = minBudget === undefined || property.price >= minBudget
    const matchesMax = maxBudget === undefined || property.price <= maxBudget
    const matchesType = !filters.propertyType || property.type === filters.propertyType
    const matchesBedrooms = !filters.bedrooms || property.bedrooms >= Number(filters.bedrooms)
    const matchesTransaction = !filters.transactionType || property.transactionType === filters.transactionType
    const matchesAvailability = !filters.availability || property.availability === filters.availability

    return matchesLocation && matchesMin && matchesMax && matchesType && matchesBedrooms && matchesTransaction && matchesAvailability
  })
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
}) {
  return (
    <label htmlFor={id} className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
      {label}
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]"
      >
        <option value="">Any</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  )
}

export function PropertiesPage() {
  const [loadResult, setLoadResult] = useState<{ attempt: number; properties?: Property[]; error?: PropertyLoadErrorCategory } | null>(null)
  const [filters, setFilters] = useState(initialFilters)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    void getProperties()
      .then((items) => {
        if (active) setLoadResult({ attempt: retry, properties: items })
      })
      .catch((cause: unknown) => {
        if (active) setLoadResult({ attempt: retry, error: getPropertyLoadErrorCategory(cause) })
      })

    return () => {
      active = false
    }
  }, [retry])

  const loading = loadResult?.attempt !== retry
  const errorCategory = !loading ? loadResult?.error : undefined
  const error = errorCategory !== undefined
  const properties = !loading && !error ? loadResult?.properties ?? noProperties : noProperties
  const hasDemoListings = properties.some((property) => property.isDemo)
  usePageMetadata(
    `${hasDemoListings ? 'Demo ' : ''}properties | ${agencyConfig.brand.name}`,
    `Filter ${hasDemoListings ? 'demo ' : ''}homes for sale and rent by location, budget, type, bedrooms, and availability.`,
  )
  const filteredProperties = useMemo(() => filterProperties(properties, filters), [properties, filters])
  const setFilter = (key: keyof PropertyFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return (
    <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
      <Navbar />
      <main className="collection-page relative isolate overflow-hidden px-5 pb-24 pt-32 sm:px-8 lg:px-12 lg:pt-40">
        <div className="mx-auto max-w-[1440px]">
          <div className="collection-intro mb-12">
            <p className="mb-4 text-[10px] uppercase tracking-[0.28em] text-[var(--agency-color-accent)]">{agencyConfig.brand.collectionLabel}{hasDemoListings ? ' · Demo' : ''}</p>
            <h1 className="font-serif-display text-5xl tracking-[-0.045em] sm:text-7xl">{agencyConfig.copy.propertyCollectionHeadline}</h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/55">{hasDemoListings ? agencyConfig.copy.propertyCollectionDemoIntroduction : agencyConfig.copy.propertyCollectionIntroduction}</p>
          </div>

          <section aria-label="Filter properties" className="collection-filter-panel mb-12 border border-white/10 p-5 sm:p-7">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label htmlFor="location-filter" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
                Location
                <input id="location-filter" value={filters.location} onChange={(event) => setFilter('location', event.target.value)} placeholder="City or neighborhood" className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white placeholder:text-white/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
              </label>
              <label htmlFor="min-budget" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
                Minimum budget
                <input id="min-budget" type="number" min="0" inputMode="numeric" value={filters.minBudget} onChange={(event) => setFilter('minBudget', event.target.value)} placeholder="ETB 0" className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white placeholder:text-white/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
              </label>
              <label htmlFor="max-budget" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
                Maximum budget
                <input id="max-budget" type="number" min="0" inputMode="numeric" value={filters.maxBudget} onChange={(event) => setFilter('maxBudget', event.target.value)} placeholder="No limit" className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white placeholder:text-white/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
              </label>
              <FilterSelect id="type-filter" label="Property type" value={filters.propertyType} onChange={(value) => setFilter('propertyType', value)} options={propertyTypes} />
              <FilterSelect id="bedrooms-filter" label="Bedrooms" value={filters.bedrooms} onChange={(value) => setFilter('bedrooms', value)} options={['1', '2', '3', '4', '5']} />
              <FilterSelect id="transaction-filter" label="Sale or rent" value={filters.transactionType} onChange={(value) => setFilter('transactionType', value)} options={transactionTypes} />
              <FilterSelect id="availability-filter" label="Availability" value={filters.availability} onChange={(value) => setFilter('availability', value)} options={availabilityOptions} />
              <button type="button" onClick={() => setFilters(initialFilters)} className="mt-auto h-12 border border-[var(--agency-color-accent)]/65 px-4 text-[10px] uppercase tracking-[0.16em] text-[var(--agency-color-accent-pale)] transition hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]">
                Clear filters
              </button>
            </div>
          </section>

          <div className="collection-result-bar mb-6 flex items-center justify-between border-b border-white/10 pb-4">
            <p className="text-sm text-white/65">{loading ? 'Loading properties…' : `${filteredProperties.length} ${hasDemoListings ? 'demo ' : ''}${filteredProperties.length === 1 ? 'property' : 'properties'}`}</p>
            <Link to="/" className="text-[10px] uppercase tracking-[0.16em] text-[var(--agency-color-accent-light)] hover:text-white">Back to home</Link>
          </div>

          {loading ? (
            <div role="status" className="property-card-grid grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => <div key={item} className="aspect-[4/5] animate-pulse bg-white/5" />)}
            </div>
          ) : error ? (
            <div role="alert" className="border border-red-300/25 bg-red-300/5 p-8">
              <h2 className="font-serif-display text-2xl">Properties are unavailable.</h2>
              <p className="mt-3 text-sm text-white/60">Cause category: <span className="font-semibold capitalize text-white/80">{errorCategory}</span>. The collection could not be loaded; please try again.</p>
              <button type="button" onClick={() => setRetry((current) => current + 1)} className="mt-6 border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.15em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Try again</button>
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="border border-white/10 px-6 py-16 text-center">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">No matching {hasDemoListings ? 'demo ' : ''}properties</p>
              <h2 className="mt-4 font-serif-display text-3xl">Try broadening your search.</h2>
              <button type="button" onClick={() => setFilters(initialFilters)} className="mt-6 border border-[var(--agency-color-accent)]/60 px-5 py-3 text-xs uppercase tracking-[0.15em] text-[var(--agency-color-accent-pale)] hover:bg-[var(--agency-color-accent)] hover:text-[var(--agency-color-ink)]">Clear filters</button>
            </div>
          ) : (
            <div className="property-card-grid grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProperties.map((property) => <PropertyCard key={property.id} property={property} />)}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
